import { z } from "zod";
import { type GameDefinition, type PlayerId, ranked } from "./core.ts";

/**
 * Rodzaje kolejnych kształtów, od zwykłych do dziwnych. Zestaw i kolejność są stałe, żeby każda partia była tak samo trudna;
 * losuje się wygląd. Dziura i druga wyspa są dołączone do wielokąta mostkiem o zerowej szerokości (tam i z powrotem),
 * więc każdy kształt to jeden wielokąt, a mostek nie ma pola i nie widać go (wypełnienie bez obrysu).
 */
export const KINDS = ["plama", "plama", "dziura", "wyspy", "dlugi"] as const;
const TURN_SECONDS = 60;
export const SHAPES = KINDS.length;
/** Wierzchołki plamy: tyle, żeby brzeg wyglądał gładko, a stan został mały. */
const VERTICES = 64;
/** Odstęp kształtu od krawędzi pola, w ułamkach boku. */
export const MARGIN = 0.05;
/** Najkrótszy ruch palca, w ułamkach boku pola: przy krótszym kierunek prostej byłby przypadkowy. */
export const MIN_CUT = 0.05;
/** Najmniejsza część kształtu po cięciu (ułamek pola): poniżej prosta minęła kształt albo ledwie go drasnęła. */
export const MIN_PART = 0.01;
/** Kara za kształt po limicie czasu, w punktach procentowych: tyle co cięcie obok kształtu. */
export const MAX_ERROR = 50;
/** Dłuższy bok kształtu w ułamkach pola: duży, żeby liczyło się oko, a nie grubość palca. */
const SIZE_MIN = 0.68;
const SIZE_MAX = 0.8;
/** Plama: promień × (1 + suma WAVES fal cos(kθ + faza)). Fala k = 1 przesuwa środek ciężkości, wyższe dają wypustki; suma amplitud poniżej 1 trzyma promień nad zerem. */
const WAVES = 4;
const WAVY = [0.08, 0.16] as const;
/** Spokojniejszy brzeg dla plamy z dziurą (dziura zawsze mieści się w środku) i dla wysp. */
const CALM = [0.05, 0.1] as const;

/** Pozycja na polu, 0-1 w obu osiach. */
export type Point = { x: number; y: number };
/** Prosta przez punkt dotknięcia i punkt puszczenia palca. */
export type Cut = { a: Point; b: Point };

/** `progress` niesie dotychczasowe odpowiedzi, na wypadek limitu czasu; brakująca runda to MAX_ERROR. */
export type Move = { type: "result" | "progress"; cuts: Cut[] };

export interface State {
  players: PlayerId[];
  shapes: Point[][];
  /** Suma błędów w dziesiątych częściach punktu procentowego (int). */
  results: Record<PlayerId, number>;
  cuts: Record<PlayerId, Cut[]>;
  /** Odpowiedzi z ruchów `progress`: po limicie wynik liczy się z nich. Brak w partiach zapisanych przed wersją 2.4.1. */
  partial?: Record<PlayerId, Cut[]>;
}

export type View = State;

/** Pole wielokąta (wzór sznurowadłowy), niezależnie od kierunku obiegu. */
export const area = (shape: Point[]): number => Math.abs(shape.reduce((sum, p, i) => sum + p.x * shape[(i + 1) % shape.length].y - shape[(i + 1) % shape.length].x * p.y, 0)) / 2;

/** Część wielokąta po jednej stronie prostej (Sutherland-Hodgman dla jednej półpłaszczyzny); `sign` wybiera stronę. */
function clip(shape: Point[], { a, b }: Cut, sign: number): Point[] {
  const side = (p: Point) => sign * ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x));
  return shape.flatMap((p, i) => {
    const q = shape[(i + 1) % shape.length];
    const [sp, sq] = [side(p), side(q)];
    const cross = sp * sq < 0 ? [{ x: p.x + ((q.x - p.x) * sp) / (sp - sq), y: p.y + ((q.y - p.y) * sp) / (sp - sq) }] : [];
    return sp >= 0 ? [p, ...cross] : cross;
  });
}

/**
 * Obie strony kształtu po cięciu. Przy kształcie wklęsłym jedna strona może być kilkoma kawałkami połączonymi wzdłuż prostej
 * odcinkami o zerowej szerokości: pole i tak wychodzi dobrze, a na ekranie nie widać ich (wypełnienie bez obrysu).
 */
export const split = (shape: Point[], cut: Cut): [Point[], Point[]] => [clip(shape, cut, 1), clip(shape, cut, -1)];

/** Udział jednej strony prostej w polu kształtu, 0-1 (druga strona to reszta). */
export const share = (shape: Point[], cut: Cut): number => area(clip(shape, cut, 1)) / area(shape);

/** Błąd cięcia w punktach procentowych: o ile udział części odbiega od połowy (części 53% i 47% = 3). */
export const error = (shape: Point[], cut: Cut): number => Math.abs(share(shape, cut) - 0.5) * 100;

/** Prosta równoległa do cięcia, która dzieli kształt dokładnie po równo: „gdzie była połowa”. Bisekcja, bo udział zmienia się monotonicznie z przesunięciem. */
export function half(shape: Point[], { a, b }: Cut): Cut {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const [nx, ny] = [-(b.y - a.y) / length, (b.x - a.x) / length];
  const moved = (d: number): Cut => ({ a: { x: a.x + nx * d, y: a.y + ny * d }, b: { x: b.x + nx * d, y: b.y + ny * d } });
  const along = shape.map((p) => (p.x - a.x) * nx + (p.y - a.y) * ny);
  let [lo, hi] = [Math.min(...along), Math.max(...along)];
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    // Im dalej w stronę normalnej, tym mniej zostaje po dodatniej stronie.
    if (share(shape, moved(mid)) > 0.5) lo = mid;
    else hi = mid;
  }
  return moved((lo + hi) / 2);
}

/** Czy ruch jest cięciem: dość długi, żeby wyznaczyć prostą, i naprawdę dzieli kształt. NaN i nieskończoność odpadają na porównaniach. */
export function accepts(shape: Point[], cut: Cut): boolean {
  const part = share(shape, cut);
  return Math.hypot(cut.b.x - cut.a.x, cut.b.y - cut.a.y) >= MIN_CUT && Math.min(part, 1 - part) >= MIN_PART;
}

const at = (r: number, angle: number): Point => ({ x: r * Math.cos(angle), y: r * Math.sin(angle) });
const shift = (list: Point[], by: Point) => list.map((p) => ({ x: p.x + by.x, y: p.y + by.y }));
/** Dokłada drugi wielokąt mostkiem: do jego pierwszego punktu i z powrotem do ostatniego własnego. */
const bridge = (outer: Point[], inner: Point[]) => [...outer, outer[0], ...inner, inner[0]];

function blob(rng: () => number, radius: number, [min, max]: readonly [number, number], vertices = VERTICES): Point[] {
  const waves = Array.from({ length: WAVES }, () => ({ amp: min + rng() * (max - min), phase: rng() * 2 * Math.PI }));
  return Array.from({ length: vertices }, (_, i) => {
    const angle = (i / vertices) * 2 * Math.PI;
    return at(radius * waves.reduce((sum, w, k) => sum + w.amp * Math.cos((k + 1) * angle + w.phase), 1), angle);
  });
}

/** Długi i powyginany: pas o zmiennej szerokości wzdłuż fali, z zaokrąglonymi końcami, obrócony o dowolny kąt. */
function band(rng: () => number): Point[] {
  const [phase, thick, turn, bend] = [rng() * 2 * Math.PI, rng() * 2 * Math.PI, rng() * 2 * Math.PI, 2.6 + rng() * 0.7];
  const spine = (t: number): Point => ({ x: t, y: 0.24 * Math.sin(bend * t + phase) });
  const slope = (t: number) => Math.atan(0.24 * bend * Math.cos(bend * t + phase));
  const width = (t: number) => 0.27 * (1 + 0.25 * Math.cos(2.2 * t + thick));
  const edge = (t: number, side: number) => shift([at(width(t), slope(t) + (side * Math.PI) / 2)], spine(t))[0];
  /** Półkole na końcu `t`, od kąta `from` względem kierunku pasa. */
  const cap = (t: number, from: number) => Array.from({ length: 7 }, (_, i) => shift([at(width(t), slope(t) + from + ((i + 1) * Math.PI) / 8)], spine(t))[0]);
  const steps = Array.from({ length: 21 }, (_, i) => -1 + i / 10);
  const outline = [...steps.map((t) => edge(t, -1)), ...cap(1, -Math.PI / 2), ...steps.toReversed().map((t) => edge(t, 1)), ...cap(-1, Math.PI / 2)];
  return outline.map((p) => ({ x: p.x * Math.cos(turn) - p.y * Math.sin(turn), y: p.x * Math.sin(turn) + p.y * Math.cos(turn) }));
}

const OUTLINES: Record<(typeof KINDS)[number], (rng: () => number) => Point[]> = {
  plama: (rng) => blob(rng, 1, WAVY),
  dziura: (rng) => {
    const outer = blob(rng, 1, CALM);
    // Dziura obok środka: sama przesuwa połowę. Obiegana odwrotnie, więc jej pole się odejmuje.
    return bridge(outer, shift(blob(rng, 0.28, CALM, 32), at(0.2, rng() * 2 * Math.PI)).reverse());
  },
  wyspy: (rng) => {
    const big = blob(rng, 1, CALM);
    const small = blob(rng, 0.6 + rng() * 0.12, CALM, 40);
    const turn = rng() * 2 * Math.PI;
    const along = (p: Point) => p.x * Math.cos(turn) + p.y * Math.sin(turn);
    return bridge(big, shift(small, at(Math.max(...big.map(along)) - Math.min(...small.map(along)) + 0.15, turn)));
  },
  dlugi: band,
};

function shape(kind: (typeof KINDS)[number], rng: () => number): Point[] {
  const raw = OUTLINES[kind](rng);
  const range = (values: number[]) => ({ min: Math.min(...values), size: Math.max(...values) - Math.min(...values) });
  const [x, y] = [range(raw.map((p) => p.x)), range(raw.map((p) => p.y))];
  const scale = (SIZE_MIN + rng() * (SIZE_MAX - SIZE_MIN)) / Math.max(x.size, y.size);
  // Losowe miejsce w polu, na ile pozwala rozmiar: środek kafla nie podpowiada, gdzie jest połowa.
  const place = ({ min, size }: typeof x) => MARGIN - min * scale + rng() * (1 - 2 * MARGIN - size * scale);
  const [dx, dy] = [place(x), place(y)];
  const round = (v: number) => Math.round(v * 1000) / 1000;
  return raw.map((p) => ({ x: round(p.x * scale + dx), y: round(p.y * scale + dy) }));
}

const point = z.object({ x: z.number(), y: z.number() });

// ponytail: kształty są w widoku od startu (jak odcinki w Środku), da się podejrzeć i policzyć; między znajomymi wystarczy.
export const nozyczki: GameDefinition<State, Move> = {
  id: "nozyczki",
  name: "Nożyczki",
  minPlayers: 1,
  maxPlayers: 6,
  live: { kind: "round", total: SHAPES },
  turnSeconds: TURN_SECONDS,
  // Stały klucz: ruch progress nie odnawia limitu, nawet gdy gra już tylko jedna osoba.
  turn: () => ({ key: "run", seconds: TURN_SECONDS }),
  moveSchema: z.discriminatedUnion("type", [
    z.object({ type: z.literal("result"), cuts: z.array(z.object({ a: point, b: point })).max(SHAPES) }),
    z.object({ type: z.literal("progress"), cuts: z.array(z.object({ a: point, b: point })).min(1).max(SHAPES) }),
  ]),

  setup: (players, rng) => ({
    players,
    shapes: KINDS.map((kind) => shape(kind, rng)),
    results: {},
    partial: {},
    cuts: {},
  }),

  // Niepełny wynik daje tylko zegar serwera: klient kończy partię kompletem rund.
  validateMove: (state, player, { type, cuts }, context) =>
    state.players.includes(player) &&
    !(player in state.results) &&
    cuts.length <= SHAPES &&
    cuts.every((cut, i) => accepts(state.shapes[i], cut)) &&
    (type === "progress" ? cuts.length > 0 : cuts.length === 0 || cuts.length === SHAPES || context?.source === "timeout"),

  applyMove: (state, player, { type, cuts }) => {
    if (type === "progress") return { ...state, partial: { ...state.partial, [player]: cuts } };
    const sum = state.shapes.reduce((s, sh, i) => s + (cuts[i] ? error(sh, cuts[i]) : MAX_ERROR), 0);
    return {
      ...state,
      results: { ...state.results, [player]: Math.round(sum * 10) },
      cuts: { ...state.cuts, [player]: cuts },
    };
  },

  playerView: (state): View => state,

  ...ranked((state: State) => state.results, (a, b) => a - b, { lower: true, score: (r) => r }),

  waitingFor: (state) => state.players.filter((p) => !(p in state.results)),

  timeoutMove: (state, player) => ({ type: "result", cuts: state.partial?.[player] ?? [] }),
};

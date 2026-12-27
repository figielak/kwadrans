import { z } from "zod";
import { type GameDefinition, type PlayerId, ranked, type Rng, shuffle } from "./core.ts";

const TURN_SECONDS = 60;
export const ROUNDS = 10;
/** Tyle rund się liczy: najgorsza odpada, żeby jedna wpadka nie przekreślała partii. */
export const COUNTED = ROUNDS - 1;
/** Rodzaje linii po kolei, od najłatwiejszych; zawsze takie same, żeby partie były porównywalne. */
export const KINDS = [...Array(4).fill("prosta"), ...Array(3).fill("luk"), ...Array(3).fill("lamana")] as ("prosta" | "luk" | "lamana")[];
/** Bok pola w umownych px (do strefy akceptacji): nie zależy od rozmiaru telefonu. */
export const FIELD = 300;
/** Kara za rundę po limicie czasu, w % długości linii; więcej niż najgorsza uczciwa runda (koniec linii = 50%). */
export const MAX_ERROR = 100;
/**
 * Strefa akceptacji w umownych px (dotyczy palca, nie oka): dotknięcie dalej od odcinka nie jest odpowiedzią (przypadkowe stuknięcie, próba nadużycia rzutowania).
 * Szeroka, żeby dało się celować obok odcinka i nie zasłaniać go palcem.
 */
export const ACCEPT_PX = 60;
/**
 * Długość prostej i odstęp końców od krawędzi, w ułamkach boku pola. Długie, bo niedokładność palca jest stała,
 * a pomyłka oka rośnie z długością: na krótkim odcinku gra mierzyłaby palec.
 */
export const MIN_LEN = 0.5;
export const MAX_LEN = 0.9;
export const MARGIN = 0.05;

/** Pozycja na polu, 0-1 w obu osiach. */
export type Point = { x: number; y: number };
/** Linia jako łamana: prosta ma 2 punkty, łamana 4, łuk to gęsta łamana. */
export type Line = Point[];

/** `progress` niesie dotychczasowe odpowiedzi, na wypadek limitu czasu; brakująca runda to MAX_ERROR. */
export type Move = { type: "result" | "progress"; taps: Point[] };

export interface State {
  players: PlayerId[];
  segments: Line[];
  /** Suma 9 najmniejszych błędów w dziesiątych częściach procenta (int). */
  results: Record<PlayerId, number>;
  taps: Record<PlayerId, Point[]>;
  /** Odpowiedzi z ruchów `progress`: po limicie wynik liczy się z nich. Brak w partiach zapisanych przed wersją 2.4.1. */
  partial?: Record<PlayerId, Point[]>;
}

export type View = State;

/** Linie partii; rekordowe partie sprzed łuków i łamanych trzymają odcinki jako { a, b }. */
export const lines = ({ segments }: { segments: (Line | { a: Point; b: Point })[] }): Line[] => segments.map((s) => (Array.isArray(s) ? s : [s.a, s.b]));

const lengths = (line: Line) => line.slice(1).map((p, i) => Math.hypot(p.x - line[i].x, p.y - line[i].y));
const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);

/** Punkt linii w części `t` jej długości (0 = początek, 1 = koniec). */
export function pointAt(line: Line, t: number): Point {
  const parts = lengths(line);
  let left = t * sum(parts);
  let i = 0;
  while (i < parts.length - 1 && left > parts[i]) left -= parts[i++];
  const k = left / parts[i];
  return { x: line[i].x + (line[i + 1].x - line[i].x) * k, y: line[i].y + (line[i + 1].y - line[i].y) * k };
}

/** Punkt linii najbliższy dotknięciu: `t` to część długości linii, `distance` odległość w ułamkach pola (nieskończona dla NaN). */
export function nearest(line: Line, tap: Point): { t: number; distance: number } {
  const parts = lengths(line);
  let best = { along: 0, distance: Number.POSITIVE_INFINITY };
  let before = 0;
  parts.forEach((part, i) => {
    const [a, b] = [line[i], line[i + 1]];
    const k = Math.min(1, Math.max(0, ((tap.x - a.x) * (b.x - a.x) + (tap.y - a.y) * (b.y - a.y)) / (part * part)));
    const distance = Math.hypot(tap.x - a.x - (b.x - a.x) * k, tap.y - a.y - (b.y - a.y) * k);
    if (distance < best.distance) best = { along: before + part * k, distance };
    before += part;
  });
  return { t: best.along / before, distance: best.distance };
}

export const project = (line: Line, tap: Point): Point => pointAt(line, nearest(line, tap).t);

/**
 * Błąd rundy w % długości linii: odległość od połowy mierzona po linii (koniec = 50). Odchylenie w bok nic nie kosztuje,
 * a każda runda waży tyle samo niezależnie od długości.
 */
export const error = (line: Line, tap: Point): number => Math.abs(nearest(line, tap).t - 0.5) * 100;

/** Odległość dotknięcia od linii w umownych px (do strefy akceptacji). */
export const offset = (line: Line, tap: Point): number => nearest(line, tap).distance * FIELD;

/** Numer najgorszej rundy, która odpada; przy równych wcześniejsza. */
export const dropped = (errors: number[]): number => errors.indexOf(Math.max(...errors));

/** Wynik: suma błędów bez najgorszej rundy, w dziesiątych częściach procenta. */
export const total = (errors: number[]): number => Math.round((sum(errors) - Math.max(...errors)) * 10);

// Najpierw kąt i długość, potem środek tam, gdzie oba końce mieszczą się w marginesie: każdy kąt i długość są równie częste
// (losowanie z odrzucaniem przy długich odcinkach zostawiałoby prawie same przekątne).
function straight(rng: Rng): Line {
  const angle = rng() * Math.PI;
  const length = MIN_LEN + rng() * (MAX_LEN - MIN_LEN);
  return place([{ x: 0, y: 0 }, { x: Math.cos(angle) * length, y: Math.sin(angle) * length }], 1, rng);
}

/** Gęstość łuku i zakres jego całkowitego skrętu. */
const ARC_STEPS = 32;
const ARC_TURN = [2, 3.2];
/** Łuk z krzywizną rosnącą ku jednemu końcowi: nie ma osi symetrii, która zdradzałaby połowę. */
function arc(rng: Rng): Line {
  const turn = (ARC_TURN[0] + rng() * (ARC_TURN[1] - ARC_TURN[0])) * (rng() < 0.5 ? -1 : 1);
  const skew = (0.5 + rng() * 0.4) * (rng() < 0.5 ? -1 : 1);
  const steps = Array.from({ length: ARC_STEPS }, (_, i) => 1 + skew * ((2 * i + 1) / ARC_STEPS - 1));
  return walk(rng() * 2 * Math.PI, steps.map((k) => ({ turn: (turn * k) / ARC_STEPS, length: 1 })), rng);
}

/** Trzy różne ramiona, zagięcia w przeciwne strony, więc linia nigdy się nie przecina. */
function broken(rng: Rng): Line {
  const short = 0.18 + rng() * 0.07;
  const middle = 0.3 + rng() * 0.05;
  const arms = shuffle([short, middle, 1 - short - middle], rng);
  const side = rng() < 0.5 ? -1 : 1;
  const bend = () => 0.8 + rng() * 1.1;
  const turns = [0, side * bend(), -side * bend()];
  return walk(rng() * 2 * Math.PI, arms.map((length, i) => ({ turn: turns[i], length })), rng);
}

/** Dłuższy bok ramki łuku i łamanej, w ułamkach pola. */
const SIZE = [0.65, 0.85];
/** Linia z kolejnych kroków (skręt, potem długość), powiększona do losowego rozmiaru. */
function walk(heading: number, steps: { turn: number; length: number }[], rng: Rng): Line {
  const line: Line = [{ x: 0, y: 0 }];
  for (const { turn, length } of steps) {
    heading += turn;
    const { x, y } = line[line.length - 1];
    line.push({ x: x + Math.cos(heading) * length, y: y + Math.sin(heading) * length });
  }
  const span = (v: number[]) => Math.max(...v) - Math.min(...v);
  return place(line, (SIZE[0] + rng() * (SIZE[1] - SIZE[0])) / Math.max(span(line.map((p) => p.x)), span(line.map((p) => p.y))), rng);
}

/** Linia w losowym miejscu pola, cała w marginesie. Zaokrąglona, bo leci do każdego gracza. */
function place(line: Line, scale: number, rng: Rng): Line {
  const axis = (values: number[]) => {
    const low = Math.min(...values) * scale;
    const start = MARGIN + rng() * (1 - 2 * MARGIN - (Math.max(...values) * scale - low));
    return values.map((v) => Math.round((v * scale - low + start) * 1e4) / 1e4);
  };
  const xs = axis(line.map((p) => p.x));
  const ys = axis(line.map((p) => p.y));
  return xs.map((x, i) => ({ x, y: ys[i] }));
}

const DRAW = { prosta: straight, luk: arc, lamana: broken };

// ponytail: odcinki są w widoku od startu (jak kropki w Policz kropki), da się podejrzeć; między znajomymi wystarczy.
export const srodek: GameDefinition<State, Move> = {
  id: "srodek",
  name: "Środek",
  stateVersion: 1,
  minPlayers: 1,
  maxPlayers: 6,
  live: { kind: "round", total: ROUNDS },
  turnSeconds: TURN_SECONDS,
  // Stały klucz: ruch progress nie odnawia limitu, nawet gdy gra już tylko jedna osoba.
  turn: () => ({ key: "run", seconds: TURN_SECONDS }),
  moveSchema: z.discriminatedUnion("type", [
    z.object({ type: z.literal("result"), taps: z.array(z.object({ x: z.number(), y: z.number() })).max(ROUNDS) }),
    z.object({ type: z.literal("progress"), taps: z.array(z.object({ x: z.number(), y: z.number() })).min(1).max(ROUNDS) }),
  ]),

  setup: (players, rng) => ({
    players,
    segments: KINDS.map((kind) => DRAW[kind](rng)),
    results: {},
    partial: {},
    taps: {},
  }),

  // Niepełny wynik daje tylko zegar serwera: klient kończy partię kompletem rund.
  validateMove: (state, player, { type, taps }, context) =>
    state.players.includes(player) &&
    !(player in state.results) &&
    taps.length <= ROUNDS &&
    // NaN i nieskończoność też tu odpadają: porównanie z NaN jest fałszywe.
    taps.every((t, i) => offset(state.segments[i], t) <= ACCEPT_PX) &&
    (type === "progress" ? taps.length > 0 : taps.length === 0 || taps.length === ROUNDS || context?.source === "timeout"),

  applyMove: (state, player, { type, taps }) => {
    if (type === "progress") return { ...state, partial: { ...state.partial, [player]: taps } };
    const errors = state.segments.map((line, i) => (taps[i] ? error(line, taps[i]) : MAX_ERROR));
    return {
      ...state,
      results: { ...state.results, [player]: total(errors) },
      taps: { ...state.taps, [player]: taps },
    };
  },

  playerView: (state): View => state,

  ...ranked((state: State) => state.results, (a, b) => a - b, { lower: true, score: (r) => r }),

  waitingFor: (state) => state.players.filter((p) => !(p in state.results)),

  timeoutMove: (state, player) => ({ type: "result", taps: state.partial?.[player] ?? [] }),
};

import { z } from "zod";
import { type GameDefinition, type PlayerId, ranked, type Rng } from "./core.ts";

const TURN_SECONDS = 180;
export const COUNT = 5;
/** Tyle ms widać kolor przed odtwarzaniem. */
export const SHOW_MS = 2000;
/** Od tej rundy (liczonej od 0) widać dwa kolory naraz, a który odtworzyć, wiadomo dopiero po ich zniknięciu. */
export const PAIR_FROM = 3;
/** Odległość drugiego koloru od celu: da się je pomylić w pamięci, ale nie na oko. */
export const DECOY_RANGE = [30, 70];
/** ΔE razy tyle: typowa pomyłka z pamięci kosztuje około 15 punktów, a losowy strzał około 70. */
const SCALE = 2;
/** Większy błąd i tak znaczy „zupełnie inny kolor” (czarny i biały to 100). */
const MAX_DISTANCE = 100;

/** Barwa 0-359, nasycenie i jasność 0-100. */
export type Hsb = { h: number; s: number; b: number };

/** `progress` niesie dotychczasowe odpowiedzi, na wypadek limitu czasu; brakująca runda to kara jak za zupełnie inny kolor. */
export type Move = { type: "result" | "progress"; guesses: Hsb[] };

export interface State {
  players: PlayerId[];
  targets: Hsb[];
  /** Drugi kolor rundy i czy cel stoi po lewej; null = runda z jednym kolorem. Brak w rekordowych partiach sprzed par. */
  decoys: ({ color: Hsb; left: boolean } | null)[];
  /** Suma odległości w dziesiątych częściach (int). */
  results: Record<PlayerId, number>;
  guesses: Record<PlayerId, Hsb[]>;
  /** Odpowiedzi z ruchów `progress`: po limicie wynik liczy się z nich. Brak w partiach zapisanych przed wersją 2.4.1. */
  partial?: Record<PlayerId, Hsb[]>;
}

export type View = State;

const int = (rng: () => number, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));

export function hsbToRgb({ h, s, b }: Hsb): [number, number, number] {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return (b / 100) * (1 - (s / 100) * Math.max(0, Math.min(k, 4 - k, 1)));
  };
  return [f(5), f(3), f(1)].map((c) => Math.round(c * 255)) as [number, number, number];
}

/** sRGB → CIE Lab (D65). */
function lab(c: Hsb) {
  const [r, g, bl] = hsbToRgb(c).map((v) => {
    const x = v / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * bl) / 0.95047);
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * bl);
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * bl) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

const RAD = Math.PI / 180;
/** Różnica dwóch kolorów Lab według CIEDE2000: bliższa temu, co widzi oko, niż zwykła odległość. */
export function deltaE([l1, a1, b1]: number[], [l2, a2, b2]: number[]): number {
  const seventh = (c: number) => Math.sqrt(c ** 7 / (c ** 7 + 25 ** 7));
  const stretch = 1 + 0.5 * (1 - seventh((Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2));
  const [c1, c2] = [Math.hypot(a1 * stretch, b1), Math.hypot(a2 * stretch, b2)];
  const hue = (a: number, b: number) => (Math.atan2(b, a * stretch) / RAD + 360) % 360;
  const [h1, h2] = [hue(a1, b1), hue(a2, b2)];
  const gray = c1 * c2 === 0;
  const turn = gray ? 0 : ((h2 - h1 + 540) % 360) - 180;
  const h = gray ? h1 + h2 : h1 + turn / 2;
  const [l, c] = [(l1 + l2) / 2, (c1 + c2) / 2];
  const t = 1 - 0.17 * Math.cos((h - 30) * RAD) + 0.24 * Math.cos(2 * h * RAD) + 0.32 * Math.cos((3 * h + 6) * RAD) - 0.2 * Math.cos((4 * h - 63) * RAD);
  const light = (l2 - l1) / (1 + (0.015 * (l - 50) ** 2) / Math.sqrt(20 + (l - 50) ** 2));
  const chroma = (c2 - c1) / (1 + 0.045 * c);
  const tone = (2 * Math.sqrt(c1 * c2) * Math.sin((turn / 2) * RAD)) / (1 + 0.015 * c * t);
  const around = (((h % 360) + 360) % 360 - 275) / 25;
  const twist = -2 * seventh(c) * Math.sin(60 * Math.exp(-(around ** 2)) * RAD);
  return Math.sqrt(light ** 2 + chroma ** 2 + tone ** 2 + twist * chroma * tone);
}

/** Odległość kolorów w punktach: podwojone ΔE, ucięte do 100. */
export const distance = (a: Hsb, b: Hsb): number => Math.min(MAX_DISTANCE, SCALE * deltaE(lab(a), lab(b)));

const HUES = ["czerwieni", "żółci", "zieleni", "cyjanu", "niebieskiego", "magenty"];

/** Co poszło nie tak w odpowiedzi („za ciemny”); pusta lista = blisko. Tylko do ekranu, nie wpływa na wynik. */
export function hints(target: Hsb, guess: Hsb): string[] {
  const out: string[] = [];
  const db = guess.b - target.b;
  const ds = guess.s - target.s;
  const dh = ((guess.h - target.h + 540) % 360) - 180;
  if (Math.abs(db) >= 8) out.push(db < 0 ? "za ciemny" : "za jasny");
  if (Math.abs(ds) >= 10) out.push(ds < 0 ? "za mało nasycony" : "zbyt nasycony");
  // Barwa podstawowa najbliższa odpowiedzi, ale zawsze za wzorem w kierunku, w którym odpowiedź odjechała.
  if (Math.abs(dh) >= 10) {
    const side = Math.sign(dh);
    const first = side > 0 ? Math.floor(target.h / 60) + 1 : Math.ceil(target.h / 60) - 1;
    const near = Math.round((target.h + dh) / 60);
    out.push(`za bardzo w stronę ${HUES[((side > 0 ? Math.max(first, near) : Math.min(first, near)) + 12) % 6]}`);
  }
  return out;
}

const valid = ({ h, s, b }: Hsb) =>
  [h, s, b].every(Number.isInteger) && h >= 0 && h < 360 && s >= 0 && s <= 100 && b >= 0 && b <= 100;

// Bez prawie szarych i prawie czarnych: przy nich barwa przestaje mieć znaczenie.
const color = (rng: Rng): Hsb => ({ h: int(rng, 0, 359), s: int(rng, 25, 100), b: int(rng, 30, 100) });

/** Drugi kolor rundy w dozwolonej odległości od celu; trafia się średnio co kilka losowań. */
function decoy(target: Hsb, rng: Rng): Hsb {
  for (;;) {
    const other = color(rng);
    const gap = distance(target, other);
    if (gap >= DECOY_RANGE[0] && gap <= DECOY_RANGE[1]) return other;
  }
}

// ponytail: cele są w widoku od startu (jak sekwencja w Simonie), da się podejrzeć; między znajomymi wystarczy.
export const kolor: GameDefinition<State, Move> = {
  id: "kolor",
  name: "Odcień",
  stateVersion: 1,
  minPlayers: 1,
  maxPlayers: 6,
  live: { kind: "round", total: COUNT },
  turnSeconds: TURN_SECONDS,
  // Stały klucz: ruch progress nie odnawia limitu, nawet gdy gra już tylko jedna osoba.
  turn: () => ({ key: "run", seconds: TURN_SECONDS }),
  moveSchema: z.discriminatedUnion("type", [
    z.object({ type: z.literal("result"), guesses: z.array(z.object({ h: z.number(), s: z.number(), b: z.number() })).max(COUNT) }),
    z.object({ type: z.literal("progress"), guesses: z.array(z.object({ h: z.number(), s: z.number(), b: z.number() })).min(1).max(COUNT) }),
  ]),

  setup: (players, rng) => {
    const targets = Array.from({ length: COUNT }, () => color(rng));
    return {
      players,
      targets,
      decoys: targets.map((t, i) => (i < PAIR_FROM ? null : { color: decoy(t, rng), left: rng() < 0.5 })),
      results: {},
      partial: {},
      guesses: {},
    };
  },

  // Niepełny wynik daje tylko zegar serwera: klient kończy partię kompletem rund.
  validateMove: (state, player, { type, guesses }, context) =>
    state.players.includes(player) &&
    !(player in state.results) &&
    guesses.length <= COUNT &&
    guesses.every(valid) &&
    (type === "progress" ? guesses.length > 0 : guesses.length === 0 || guesses.length === COUNT || context?.source === "timeout"),

  applyMove: (state, player, { type, guesses }) => {
    if (type === "progress") return { ...state, partial: { ...state.partial, [player]: guesses } };
    const sum = state.targets.reduce((s, t, i) => s + (guesses[i] ? distance(t, guesses[i]) : MAX_DISTANCE), 0);
    return {
      ...state,
      results: { ...state.results, [player]: Math.round(sum * 10) },
      guesses: { ...state.guesses, [player]: guesses },
    };
  },

  playerView: (state): View => state,

  ...ranked((state: State) => state.results, (a, b) => a - b, { lower: true, score: (r) => r }),

  waitingFor: (state) => state.players.filter((p) => !(p in state.results)),

  timeoutMove: (state, player) => ({ type: "result", guesses: state.partial?.[player] ?? [] }),
};

import { z } from "zod";
import { type GameDefinition, type PlayerId, ranked, shuffle } from "./core.ts";

export const BALLOONS = 10;
/** Balon wytrzymuje od `MIN_SAFE` do `MAX_SAFE` stuknięć; następne go rozrywa. */
export const MIN_SAFE = 4;
const STEP = 3;
/**
 * Wytrzymałości balonów: zawsze ten sam komplet 4, 7, …, 31, tasowany między partiami. Gracz decyduje, kiedy przestać,
 * więc sama stała suma różnych rozkładów nie wyrównywała ryzyka (najdawniej 1-30 o sumie 155). Komplet jest szeroki,
 * bo przy dawnym 11-20 stop na 11 był najlepszy i niczego nie ryzykował.
 */
export const LIMITS = Array.from({ length: BALLOONS }, (_, i) => MIN_SAFE + i * STEP);
export const MAX_SAFE = LIMITS[BALLOONS - 1];
/** Suma wytrzymałości w każdej partii: tyle da się najwyżej zgarnąć. */
export const TOTAL = 175;

/** Suma zgarniętych punktów i liczba pękniętych balonów. */
export type Result = { score: number; popped: number };
/** `pumps[i]` to liczba stuknięć w balonie `i`; `progress` niesie dotychczasowe balony, na wypadek limitu czasu. */
export type Move = { type: "result" | "progress"; pumps: number[] };

export interface State {
  players: PlayerId[];
  /** Wytrzymałość każdego balonu, ta sama dla wszystkich. */
  limits: number[];
  results: Record<PlayerId, Result>;
  pumps: Record<PlayerId, number[]>;
  /** Ile balonów gracz już zakończył (1-10), do podglądu u rywali. */
  progress: Record<PlayerId, number>;
  /** Stuknięcia z ruchów `progress`: po limicie wynik liczy się z nich. Brak w partiach zapisanych przed wersją 2.4.1. */
  partial?: Record<PlayerId, number[]>;
}

export type View = State;

const TURN_SECONDS = 120;

/** Balon ze stuknięciami ponad wytrzymałość pękł i daje 0; brakujący balon (limit czasu) liczy się jak pęknięty. */
export function score(limits: number[], pumps: number[]): Result {
  const kept = limits.map((limit, i) => (pumps[i] <= limit ? pumps[i] : null));
  return { score: kept.reduce<number>((sum, n) => sum + (n ?? 0), 0), popped: kept.filter((n) => n === null).length };
}

/** Ile stuknięć zgarnięty balon by jeszcze wytrzymał (0: zgarnięty w ostatniej chwili); pęknięty: null. */
export const spare = (limit: number, pumps: number): number | null => (pumps <= limit ? limit - pumps : null);

// ponytail: wytrzymałości są w widoku od startu (partia toczy się na kliencie), da się je podejrzeć; między znajomymi wystarczy.
// Uczciwa wersja to ruch na każde stuknięcie i `playerView` bez `limits`.
export const balon: GameDefinition<State, Move> = {
  id: "balon",
  name: "Balon",
  minPlayers: 1,
  maxPlayers: 6,
  live: { kind: "round", total: BALLOONS },
  turnSeconds: TURN_SECONDS,
  // Stały klucz: ruch progress nie odnawia limitu, nawet gdy gra już tylko jedna osoba.
  turn: () => ({ key: "run", seconds: TURN_SECONDS }),
  moveSchema: z.discriminatedUnion("type", [
    z.object({ type: z.literal("result"), pumps: z.array(z.number().int()).max(BALLOONS) }),
    z.object({ type: z.literal("progress"), pumps: z.array(z.number().int()).max(BALLOONS) }),
  ]),

  setup: (players, rng) => ({
    players,
    limits: shuffle(LIMITS, rng),
    results: {},
    pumps: {},
    progress: {},
    partial: {},
  }),

  // Niepełny wynik daje tylko zegar serwera: klient kończy partię kompletem balonów.
  validateMove: (state, player, { type, pumps }, context) =>
    state.players.includes(player) &&
    !(player in state.results) &&
    pumps.length <= BALLOONS &&
    pumps.every((n) => Number.isInteger(n) && n >= 0 && n <= MAX_SAFE + 1) &&
    (type === "progress" ? pumps.length > 0 : pumps.length === 0 || pumps.length === BALLOONS || context?.source === "timeout"),

  applyMove: (state, player, move) =>
    move.type === "progress"
      ? { ...state, progress: { ...state.progress, [player]: move.pumps.length }, partial: { ...state.partial, [player]: move.pumps } }
      : { ...state, results: { ...state.results, [player]: score(state.limits, move.pumps) }, pumps: { ...state.pumps, [player]: move.pumps } },

  playerView: (state): View => state,

  ...ranked((state: State) => state.results, (a, b) => b.score - a.score || a.popped - b.popped, { lower: false, score: (r) => r.score, tie: { lower: true, score: (r) => r.popped } }),

  waitingFor: (state) => state.players.filter((p) => !(p in state.results)),

  timeoutMove: (state, player) => ({ type: "result", pumps: state.partial?.[player] ?? [] }),
};

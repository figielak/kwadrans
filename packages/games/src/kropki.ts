import { z } from "zod";
import { type GameDefinition, type PlayerId, ranked, withSum } from "./core.ts";

export const ROUNDS = 10;
export const MIN = 8;
export const MAX = 40;
/** Suma kropek w każdej partii: błąd rośnie z liczbą kropek, więc stała suma wyrównuje partie. */
export const TOTAL = 240;
/** Tyle ms widać kropki. */
export const SHOW_MS = 1500;
/** Minimalna odległość środków kropek (pole 0-1), żeby się nie nakładały. */
export const GAP = 0.08;
const MARGIN = 0.05;

export type Dot = { x: number; y: number };

/** Pusta lista = limit czasu (najgorszy błąd każdej rundy). */
export type Move = { type: "result" | "progress"; answers: number[] };

export interface State {
  players: PlayerId[];
  rounds: Dot[][];
  /** Suma błędów. */
  results: Record<PlayerId, number>;
  answers: Record<PlayerId, number[]>;
  /** Ile rund gracz już odpowiedział (1-10), do podglądu u rywali. */
  progress: Record<PlayerId, number>;
  /** Odpowiedzi z ruchów `progress`: po limicie wynik liczy się z nich. Brak w partiach zapisanych przed wersją 2.4.1. */
  partial?: Record<PlayerId, number[]>;
}

export type View = State;

const TURN_SECONDS = 120;

// Przy 40 kropkach zajęte jest ~25% pola, losowanie z odrzucaniem kończy się szybko.
function scatter(rng: () => number, count: number): Dot[] {
  const dots: Dot[] = [];
  while (dots.length < count) {
    const d = { x: MARGIN + rng() * (1 - 2 * MARGIN), y: MARGIN + rng() * (1 - 2 * MARGIN) };
    if (dots.every((e) => Math.hypot(d.x - e.x, d.y - e.y) >= GAP)) dots.push(d);
  }
  return dots;
}

// ponytail: kropki są w widoku od startu (jak cele w Kolorze), da się podejrzeć; między znajomymi wystarczy.
export const kropki: GameDefinition<State, Move> = {
  id: "kropki",
  name: "Policz kropki",
  minPlayers: 1,
  maxPlayers: 6,
  live: { kind: "round", total: ROUNDS },
  turnSeconds: TURN_SECONDS,
  // Stały klucz: ruch progress nie odnawia limitu, nawet gdy gra już tylko jedna osoba.
  turn: () => ({ key: "run", seconds: TURN_SECONDS }),
  moveSchema: z.discriminatedUnion("type", [
    z.object({ type: z.literal("result"), answers: z.array(z.number()).max(ROUNDS) }),
    z.object({ type: z.literal("progress"), answers: z.array(z.number()).max(ROUNDS) }),
  ]),

  setup: (players, rng) => ({
    players,
    // Od najmniejszej liczby do największej: początek rozgrzewa, końcówka rozstrzyga.
    rounds: withSum(rng, ROUNDS, MIN, MAX, TOTAL).sort((a, b) => a - b).map((count) => scatter(rng, count)),
    results: {},
    answers: {},
    progress: {},
    partial: {},
  }),

  // Niepełny wynik daje tylko zegar serwera: klient kończy partię kompletem rund.
  validateMove: (state, player, { type, answers }, context) =>
    state.players.includes(player) &&
    !(player in state.results) &&
    answers.length <= ROUNDS &&
    answers.every((a) => Number.isInteger(a) && a >= 0 && a <= 99) &&
    (type === "progress" ? answers.length > 0 : answers.length === 0 || answers.length === ROUNDS || context?.source === "timeout"),

  applyMove: (state, player, move) =>
    move.type === "progress"
      ? { ...state, progress: { ...state.progress, [player]: move.answers.length }, partial: { ...state.partial, [player]: move.answers } }
      : {
          ...state,
          results: { ...state.results, [player]: state.rounds.reduce((s, dots, i) => s + (move.answers[i] === undefined ? Math.max(dots.length, 99 - dots.length) : Math.abs(move.answers[i] - dots.length)), 0) },
          answers: { ...state.answers, [player]: move.answers },
        },

  playerView: (state): View => state,

  ...ranked((state: State) => state.results, (a, b) => a - b, { lower: true, score: (r) => r }),

  waitingFor: (state) => state.players.filter((p) => !(p in state.results)),

  timeoutMove: (state, player) => ({ type: "result", answers: state.partial?.[player] ?? [] }),
};

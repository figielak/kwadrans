import { z } from "zod";
import { type GameDefinition, type PlayerId, type Rng, ranked, shuffle } from "./core.ts";

export const ROUNDS = 10;
/** Zakres losowanych kątów w stopniach: bez wklęsłych, więc nie trzeba oznaczać mierzonej strony. */
export const MIN = 5;
export const MAX = 175;
/** Największa odpowiedź, jaką przyjmuje serwer. */
export const MAX_ANSWER = 180;
/** Tyle ms widać kąt. */
export const SHOW_MS = 1500;

/** Całe stopnie. `rotation` to kierunek pierwszego ramienia, drugie leży pod `rotation + angle`. */
export type Round = { angle: number; rotation: number };

/** `progress` niesie dotychczasowe odpowiedzi, na wypadek limitu czasu; brakująca runda to najgorszy możliwy błąd. */
export type Move = { type: "result" | "progress"; answers: number[] };

export interface State {
  players: PlayerId[];
  rounds: Round[];
  /** Suma błędów w stopniach. */
  results: Record<PlayerId, number>;
  answers: Record<PlayerId, number[]>;
  /** Ile rund gracz już odpowiedział (1-10), do podglądu u rywali. */
  progress: Record<PlayerId, number>;
  /** Odpowiedzi z ruchów `progress`: po limicie wynik liczy się z nich. Brak w partiach zapisanych przed wersją 2.4.1. */
  partial?: Record<PlayerId, number[]>;
}

export type View = State;

const TURN_SECONDS = 120;

const int = (rng: () => number, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
/** Po jednym kącie z każdego z `ROUNDS` równych przedziałów, więc każda partia ma tak samo różne kąty. */
function spread(rng: Rng): number[] {
  const edge = (i: number) => MIN + Math.ceil((i * (MAX - MIN + 1)) / ROUNDS);
  return shuffle(Array.from({ length: ROUNDS }, (_, i) => int(rng, edge(i), edge(i + 1) - 1)), rng);
}
const worst = (angle: number) => Math.max(angle, MAX_ANSWER - angle);

// ponytail: kąty są w widoku od startu (jak kropki w Policz kropki), da się podejrzeć; między znajomymi wystarczy.
// ponytail: szkielet zasad to trzecia kopia (kropki, rok, kat); wspólny moduł, gdy dojdzie czwarta albo zmieni się kształt ruchu.
export const kat: GameDefinition<State, Move> = {
  id: "kat",
  name: "Kąt",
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
    rounds: spread(rng).map((angle) => ({ angle, rotation: int(rng, 0, 359) })),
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
    answers.every((a) => Number.isInteger(a) && a >= 0 && a <= MAX_ANSWER) &&
    (type === "progress" ? answers.length > 0 : answers.length === 0 || answers.length === ROUNDS || context?.source === "timeout"),

  applyMove: (state, player, move) =>
    move.type === "progress"
      ? { ...state, progress: { ...state.progress, [player]: move.answers.length }, partial: { ...state.partial, [player]: move.answers } }
      : {
          ...state,
          results: {
            ...state.results,
            [player]: state.rounds.reduce((s, r, i) => s + (i < move.answers.length ? Math.abs(move.answers[i] - r.angle) : worst(r.angle)), 0),
          },
          answers: { ...state.answers, [player]: move.answers },
        },

  playerView: (state): View => state,

  ...ranked((state: State) => state.results, (a, b) => a - b, { lower: true, score: (r) => r }),

  waitingFor: (state) => state.players.filter((p) => !(p in state.results)),

  timeoutMove: (state, player) => ({ type: "result", answers: state.partial?.[player] ?? [] }),
};

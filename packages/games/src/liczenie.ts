import { averageMs, byHitsThenAverage, type GameDefinition, type PlayerId, ranked, type Rng, shuffle } from "./core.ts";
import { QUESTIONS, type QuizMove, quizMoveSchema, type QuizResult, validQuiz } from "./quiz.ts";

export { DURATION_MS } from "./quiz.ts";

export type Move = QuizMove;
export type Problem = { text: string; options: number[]; answer: number };

export interface State {
  players: PlayerId[];
  problems: Problem[];
  results: Record<PlayerId, QuizResult>;
}

export type View = State;

const between = (rng: Rng, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));

/** Typowe pomyłki: sąsiad w tabliczce mnożenia, sąsiedni iloraz, zgubiona dziesiątka albo jedność. */
const SLIPS: Record<string, (a: number, b: number) => number[]> = {
  "+": () => [1, 2, 10, 20],
  "−": () => [1, 2, 10, 20],
  "×": (a, b) => [1, 2, a, b],
  ":": () => [1, 2, 3],
};

/**
 * Proste działanie danego rodzaju (0 +, 1 −, 2 ×, 3 :) z czterema odpowiedziami; złe są blisko poprawnej, żeby nie dało się zgadywać na oko.
 * `carry`: czy dodawanie albo odejmowanie ma przeniesienie dziesiątki (mnożenia i dzielenia nie dotyczy).
 */
export function problem(rng: Rng, kind: number, carry: boolean): Problem {
  let a: number, b: number, op: string, result: number, carries: boolean;
  // Wynik równy liczbie z działania (49 : 7 = 7) dałoby się wskazać bez liczenia, więc losujemy od nowa.
  do {
    carries = carry;
    if (kind === 0) {
      [a, b, op] = [between(rng, 10, 99), between(rng, 10, 99), "+"];
      result = a + b;
      carries = (a % 10) + (b % 10) >= 10;
    } else if (kind === 1) {
      a = between(rng, 20, 99);
      [b, op] = [between(rng, 10, a), "−"];
      result = a - b;
      carries = a % 10 < b % 10;
    } else if (kind === 2) {
      [a, b, op] = [between(rng, 2, 9), between(rng, 2, 12), "×"];
      result = a * b;
    } else {
      [b, result, op] = [between(rng, 2, 9), between(rng, 2, 12), ":"];
      a = b * result;
    }
  } while (result === a || result === b || carries !== carry);
  const near = SLIPS[op](a, b).flatMap((d) => [result + d, result - d]);
  const wrong = shuffle([...new Set(near)].filter((n) => n > 0 && n !== result && n !== a && n !== b), rng).slice(0, 3);
  const options = shuffle([result, ...wrong], rng);
  return { text: `${a} ${op} ${b}`, options, answer: options.indexOf(result) };
}

export const liczenie: GameDefinition<State, Move> = {
  id: "liczenie",
  name: "Liczenie",
  minPlayers: 1,
  maxPlayers: 6,
  live: { kind: "score" },
  // 30 s rundy + zapas na przeczytanie zasad i Start; przy 60 s późny Start ucinał rundę w połowie.
  turnSeconds: 90,
  moveSchema: quizMoveSchema,

  // Rodzaje idą potasowanymi czwórkami: w każdej partii tyle samo dodawań, odejmowań, mnożeń i dzieleń.
  // W czwórce przeniesienie ma dokładnie jedno: dodawanie albo odejmowanie, żeby rekord nie zależał od łatwego losowania.
  setup: (players, rng) => ({
    players,
    problems: Array.from({ length: QUESTIONS / 4 }, () => {
      const hard = between(rng, 0, 1);
      return shuffle([0, 1, 2, 3], rng).map((kind) => problem(rng, kind, kind === hard));
    }).flat(),
    results: {},
  }),

  validateMove: (state, player, move) => validQuiz(state, player, move),

  applyMove: (state, player, { times, errors }) => ({ ...state, results: { ...state.results, [player]: { times, errors } } }),

  playerView: (state): View => state,

  ...ranked((state: State) => state.results, byHitsThenAverage, { lower: false, score: (r) => r.times.length, tie: { lower: true, score: (r) => averageMs(r.times) } }),

  waitingFor: (state) => state.players.filter((p) => !(p in state.results)),

  timeoutMove: () => ({ type: "result", times: [], errors: 0 }),
};

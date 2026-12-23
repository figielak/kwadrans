import { averageMs, byHitsThenAverage, type GameDefinition, type PlayerId, ranked } from "./core.ts";
import { DURATION_MS, QUESTIONS, type QuizMove, quizMoveSchema, type QuizResult, validQuiz } from "./quiz.ts";

export { DURATION_MS } from "./quiz.ts";

/** Nazwy kolorów; klient trzyma odcienie w tej samej kolejności. */
export const COLORS = ["CZERWONY", "NIEBIESKI", "ŻÓŁTY", "ZIELONY"] as const;
/** W każdym bloku tylu plansz jedna ma słowo zgodne z kolorem (25%, żeby nie dało się grać „zawsze inny”). */
const BLOCK = 4;
/** Odwrócenie: plansze pokazane od tej chwili rundy (ostatnie 10 s) pytają o słowo, nie o kolor liter. */
export const TWIST_MS = DURATION_MS - 10_000;

export type Trial = { word: number; ink: number };

/** Dobra odpowiedź (indeks COLORS). */
export const answer = ({ word, ink }: Trial, twisted: boolean) => (twisted ? word : ink);

/** Plansza identyczna z sąsiednią wyglądałaby jak brak reakcji: przesuwa oba kolory, więc zgodna zostaje zgodna. */
function unlike(trial: Trial, neighbours: Trial[]): Trial {
  return [0, 1, 2, 3]
    .map((by) => ({ word: (trial.word + by) % 4, ink: (trial.ink + by) % 4 }))
    .find((t) => neighbours.every((n) => n.word !== t.word || n.ink !== t.ink))!;
}

export type Move = QuizMove;

export interface State {
  players: PlayerId[];
  /** Słowo i kolor liter (indeksy COLORS); odpowiedź daje `answer`. */
  trials: Trial[];
  results: Record<PlayerId, QuizResult>;
}

export type View = State;

export const stroop: GameDefinition<State, Move> = {
  id: "stroop",
  name: "Kolor liter",
  minPlayers: 1,
  maxPlayers: 6,
  live: { kind: "score" },
  // 30 s rundy + zapas na przeczytanie zasad i Start; przy 60 s późny Start ucinał rundę w połowie.
  turnSeconds: 90,
  moveSchema: quizMoveSchema,

  setup: (players, rng) => {
    const trials: Trial[] = [];
    for (let block = 0; block < QUESTIONS / BLOCK; block++) {
      // Zgodne plansze są szybsze, więc każda czwórka ma dokładnie jedną: liczba zgodnych nie zależy od losowania.
      const same = Math.floor(rng() * BLOCK);
      for (let i = 0; i < BLOCK; i++) {
        const ink = Math.floor(rng() * 4);
        const trial = { word: i === same ? ink : (ink + 1 + Math.floor(rng() * 3)) % 4, ink };
        // Pula się zapętla, więc ostatnia plansza sąsiaduje też z pierwszą.
        trials.push(unlike(trial, [...trials.slice(-1), ...(trials.length === QUESTIONS - 1 ? [trials[0]] : [])]));
      }
    }
    return { players, trials, results: {} };
  },

  validateMove: (state, player, move) => validQuiz(state, player, move),

  applyMove: (state, player, { times, errors }) => ({ ...state, results: { ...state.results, [player]: { times, errors } } }),

  playerView: (state): View => state,

  ...ranked((state: State) => state.results, byHitsThenAverage, { lower: false, score: (r) => r.times.length, tie: { lower: true, score: (r) => averageMs(r.times) } }),

  waitingFor: (state) => state.players.filter((p) => !(p in state.results)),

  timeoutMove: () => ({ type: "result", times: [], errors: 0 }),
};

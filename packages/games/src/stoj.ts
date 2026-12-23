import { z } from "zod";
import { averageMs, byScoreThenAverage, type GameDefinition, type PlayerId, ranked, shuffle } from "./core.ts";

export const DURATION_MS = 30_000;
/** Odstęp między bodźcami maleje liniowo z czasem partii: to jest „tempo rośnie”. */
const START_INTERVAL_MS = 1000;
const END_INTERVAL_MS = 500;
/** Przez taką część odstępu bodziec świeci; dotknięcie liczy się do pojawienia się następnego. */
export const VISIBLE = 0.6;
/** Szybsze dotknięcie to spóźniony palec z poprzedniego bodźca albo zgadywanie: nikt nie odróżni koloru w tym czasie. */
export const MIN_REACTION_MS = 200;
/** Trafienie do tylu ms jest warte 2 punkty, wolniejsze 1. */
export const FAST_MS = 400;
/** Dwa razy tyle co szybkie trafienie: szybkie klepanie na oślep daje wtedy zero (2 × zielone − 4 × czerwone). */
export const ERROR_COST = 4;

/** Stały harmonogram: kiedy pojawia się bodziec (ms od startu) i ile jest czasu na reakcję. Ostatni kończy się przed 30 s. */
export const SCHEDULE: { at: number; window: number }[] = [];
for (let at = 0; ; ) {
  const window = Math.round(START_INTERVAL_MS - ((START_INTERVAL_MS - END_INTERVAL_MS) * at) / DURATION_MS);
  if (at + window > DURATION_MS) break;
  SCHEDULE.push({ at, window });
  at += window;
}

/** Czasy reakcji na zielone i liczba dotkniętych czerwonych. */
export type Result = { times: number[]; errors: number };
/** `taps[i]` to czas reakcji na bodziec `i` w ms albo null, gdy gracz go nie dotknął. */
export type Move = { type: "result"; taps: (number | null)[] };

export interface State {
  players: PlayerId[];
  /** Które bodźce są czerwone, ta sama kolejność dla wszystkich. */
  reds: boolean[];
  results: Record<PlayerId, Result>;
  /** Oddane dotknięcia, do przebiegu partii na ekranie końcowym. */
  taps: Record<PlayerId, (number | null)[]>;
}

/** Rekordowe partie sprzed punktów za szybkość nie mają dotknięć i liczyły się inaczej (`oldScore`). */
export type View = State | (Omit<State, "taps"> & { taps?: undefined });

export const points = (ms: number) => (ms <= FAST_MS ? 2 : 1);
export const score = ({ times, errors }: Result) => Math.max(0, times.reduce((sum, t) => sum + points(t), 0) - ERROR_COST * errors);
/** Dawne zasady: trafienie to punkt, błąd zabierał 2. */
export const oldScore = ({ times, errors }: Result) => Math.max(0, times.length - 2 * errors);

// ponytail: reakcje mierzy klient (opóźnienie Wi-Fi zjadłoby pomiar), da się je podrobić;
// serwer zna kolejność bodźców, więc sam liczy trafienia i błędy i odrzuca nierealne czasy.
export const stoj: GameDefinition<State, Move> = {
  id: "stoj",
  name: "Stój!",
  minPlayers: 1,
  maxPlayers: 6,
  // 1: dotknięcia w stanie (`taps`) i punkty za szybkość.
  stateVersion: 1,
  turnSeconds: 60,
  moveSchema: z.object({
    type: z.literal("result"),
    taps: z.array(z.number().int().nullable()).max(SCHEDULE.length),
  }),

  setup: (players, rng) => ({
    players,
    // Co trzeci czerwony: klepanie na oślep daje wtedy zero.
    reds: shuffle(
      SCHEDULE.map((_, i) => i < Math.round(SCHEDULE.length / 3)),
      rng,
    ),
    results: {},
    taps: {},
  }),

  validateMove: (state, player, { taps }) =>
    state.players.includes(player) &&
    !(player in state.results) &&
    taps.length <= SCHEDULE.length &&
    taps.every((t, i) => t === null || (t >= MIN_REACTION_MS && t <= SCHEDULE[i].window)),

  applyMove: (state, player, { taps }) => ({
    ...state,
    results: {
      ...state.results,
      [player]: {
        times: taps.filter((t, i): t is number => t !== null && !state.reds[i]),
        errors: taps.filter((t, i) => t !== null && state.reds[i]).length,
      },
    },
    taps: { ...state.taps, [player]: [...taps] },
  }),

  playerView: (state): View => state,

  ...ranked((state: State) => state.results, byScoreThenAverage(score), { lower: false, score, tie: { lower: true, score: (r) => averageMs(r.times) } }),

  waitingFor: (state) => state.players.filter((p) => !(p in state.results)),

  timeoutMove: () => ({ type: "result", taps: [] }),
};

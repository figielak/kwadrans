import { z } from "zod";
import { average, type GameDefinition, type PlayerId, ranked } from "./core.ts";

/** Tyle uderzeń gra metronom w rundzie, zanim ucichnie. */
export const BEATS = 4;
/** Tyle stuknięć oddaje gracz w rundzie. */
export const TAPS = 6;
/** Odstępy metronomu kolejnych rund w ms (80, 120 i 100 BPM), te same w każdej partii, żeby wyniki dało się porównać. */
export const INTERVALS = [750, 500, 600];
/** Dotknięcie wcześniej po ostatnim uderzeniu to jeszcze stukanie razem z metronomem, a nie pierwsze własne stuknięcie. */
export const GUARD_MS = 300;
/** Tyle najdłużej trwa stukanie w rundzie: dwa odstępy zapasu dla grających za wolno. */
export const windowOf = (interval: number) => (TAPS + 2) * interval;

/** Dla każdej rundy czasy stuknięć w ms od ostatniego uderzenia metronomu; pusta lista to limit czasu. */
export type Move = { type: "result"; taps: number[][] };

export interface State {
  players: PlayerId[];
  intervals: number[];
  /** Nic nie losuje, tylko odróżnia partie (tempa w rewanżu są te same). */
  nonce: number;
  /** Średnia odchyłka stuknięcia w ms. */
  results: Record<PlayerId, number>;
  taps: Record<PlayerId, number[][]>;
}

/** Rekordowe partie sprzed trzech temp mają jeden odstęp i płaską listę stuknięć (albo żadnej); ekran wyniku dalej je pokazuje. */
export type View = State | (Omit<State, "intervals" | "taps"> & { intervals?: undefined; interval: number; taps?: Record<PlayerId, number[]> });

/** Średni błąd stuknięcia w rundzie. Błąd odstępu jest ucięty do jego połowy, a brakujące stuknięcie liczy się jak najgorsze. */
export function deviation(interval: number, taps: number[]): number {
  const worst = interval / 2;
  return average(Array.from({ length: TAPS }, (_, i) => (i < taps.length ? Math.min(worst, Math.abs(taps[i] - (taps[i - 1] ?? 0) - interval)) : worst)));
}

/** Wynik partii: średnia z rund w pełnych ms (każda runda ma tyle samo stuknięć). */
export const total = (intervals: number[], taps: number[][]) => Math.round(average(intervals.map((interval, i) => deviation(interval, taps[i] ?? []))));

// ponytail: stuknięcia mierzy klient (opóźnienie Wi-Fi zjadłoby pomiar), da się je podrobić;
// serwer zna tempa, więc sam liczy odchyłkę z surowych czasów.
export const rytm: GameDefinition<State, Move> = {
  id: "rytm",
  name: "Rytm",
  minPlayers: 1,
  maxPlayers: 6,
  // 1: trzy tempa (`intervals`, stuknięcia w rundach) zamiast jednego.
  stateVersion: 1,
  turnSeconds: 60,
  moveSchema: z.object({ type: z.literal("result"), taps: z.array(z.array(z.number().int()).max(TAPS)).max(INTERVALS.length) }),

  setup: (players, rng) => ({ players, intervals: INTERVALS, nonce: Math.floor(rng() * 2 ** 32), results: {}, taps: {} }),

  validateMove: (state, player, { taps }) =>
    state.players.includes(player) &&
    !(player in state.results) &&
    (taps.length === 0 || taps.length === state.intervals.length) &&
    taps.every((round, r) => round.every((t, i) => t >= GUARD_MS && t > (round[i - 1] ?? 0) && t <= windowOf(state.intervals[r]))),

  applyMove: (state, player, { taps }) => ({
    ...state,
    results: { ...state.results, [player]: total(state.intervals, taps) },
    taps: { ...state.taps, [player]: taps.map((round) => [...round]) },
  }),

  playerView: (state): View => state,

  ...ranked((state: State) => state.results, (a, b) => a - b, { lower: true, score: (r) => r }),

  waitingFor: (state) => state.players.filter((p) => !(p in state.results)),

  timeoutMove: () => ({ type: "result", taps: [] }),
};

import { z } from "zod";
import { average, type GameDefinition, type PlayerId, ranked } from "./core.ts";

/** Po tylu ms licznik znika i gracz liczy w głowie. */
export const VISIBLE_MS = 3000;
/** Cele kolejnych prób w ms, te same w każdej partii, żeby wyniki dało się porównać. */
export const TARGETS_MS = [5000, 10_000, 7000];
/** Po tylu ms próba bez dotknięcia kończy się sama; trzy takie próby z przerwami mieszczą się w limicie partii. */
export const giveUp = (target: number) => 1.5 * target;
/** Najgorszy możliwy wynik: dotknięcie w zerze w każdej próbie; tyle daje też limit czasu. */
export const WORST_MS = Math.round(average(TARGETS_MS));

/** Średnia odchyłka od celów w ms; `tries` to czasy zatrzymania w kolejnych próbach. */
export type Move = { type: "result"; deviation: number; tries?: number[] };

export interface State {
  players: PlayerId[];
  targets: number[];
  /** Nic nie losuje, tylko odróżnia partie (rewanż montuje grę na kliencie od nowa). */
  nonce: number;
  results: Record<PlayerId, number>;
  /** Czasy zatrzymania w ms; brak wpisu po timeoucie. */
  tries: Record<PlayerId, number[]>;
}

/** Rekordowe partie sprzed trzech prób mają jeden cel i najwyżej jeden czas zatrzymania; ekran wyniku dalej je pokazuje. */
export type View = State | (Omit<State, "targets" | "tries"> & { targets?: undefined; tries?: undefined; target: number; stops?: Record<PlayerId, number> });

// ponytail: pomiar na kliencie, da się podrobić; między znajomymi wystarczy.
export const stoper: GameDefinition<State, Move> = {
  id: "stoper",
  name: "Stoper",
  minPlayers: 1,
  maxPlayers: 6,
  // 1: trzy próby (`targets`, `tries`) zamiast jednej.
  stateVersion: 1,
  turnSeconds: 60,
  moveSchema: z.object({ type: z.literal("result"), deviation: z.number(), tries: z.array(z.number().int().min(0)).max(TARGETS_MS.length).optional() }),

  setup: (players, rng) => ({ players, targets: TARGETS_MS, nonce: Math.floor(rng() * 2 ** 32), results: {}, tries: {} }),

  validateMove: (state, player, { deviation, tries }) =>
    state.players.includes(player) && !(player in state.results) && Number.isInteger(deviation) && deviation >= 0 && deviation <= WORST_MS &&
    (tries === undefined ||
      (tries.length === state.targets.length &&
        tries.every((t, i) => t <= giveUp(state.targets[i])) &&
        Math.round(average(tries.map((t, i) => Math.abs(t - state.targets[i])))) === deviation)),

  applyMove: (state, player, { deviation, tries }) => ({
    ...state,
    results: { ...state.results, [player]: deviation },
    ...(tries && { tries: { ...state.tries, [player]: tries } }),
  }),

  playerView: (state): View => state,

  ...ranked((state: State) => state.results, (a, b) => a - b, { lower: true, score: (r) => r }),

  waitingFor: (state) => state.players.filter((p) => !(p in state.results)),

  timeoutMove: () => ({ type: "result", deviation: WORST_MS }),
};

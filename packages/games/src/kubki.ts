import { z } from "zod";
import { type GameDefinition, type PlayerId, ranked } from "./core.ts";

const TURN_SECONDS = 180;
export const ROUNDS = 20;
export const SHOW_MS = 1000;
/** W pierwszej rundzie gracz dopiero szuka kulki wzrokiem, potem wystarcza krótszy pokaz. */
export const showMs = (round: number) => (round === 0 ? SHOW_MS : 600);
export const CUPS = 3;
const SWAPS_START = 4;
const SWAP_MS_START = 500;
const SWAP_MS_STEP = 25;
const SWAP_MS_MIN = 150;

/** Zamiana to lista miejsc: kubek z każdego idzie na następne, z ostatniego na pierwsze. Dwa miejsca to para, trzy to karuzela. */
export type Round = { ball: number; swaps: number[][] };
/** Wskazania z kolejnych rozegranych rund; `progress` niesie dotychczasowe, na wypadek limitu czasu. */
export type Move = { type: "result" | "progress"; picks: number[] };

export interface State {
  players: PlayerId[];
  rounds: Round[];
  results: Record<PlayerId, number>;
  /** Odpowiedzi z ruchów `progress`: po limicie wynik liczy się z nich. Brak w partiach zapisanych przed wersją 2.4.1. */
  partial?: Record<PlayerId, number[]>;
}

export type View = State;

export const swapCount = (round: number) => SWAPS_START + round;
export const swapMs = (round: number) => Math.max(SWAP_MS_MIN, SWAP_MS_START - SWAP_MS_STEP * round);

/** Ile razy w rundzie przesuwają się wszystkie trzy kubki naraz: od rundy 5 raz, od 10 dwa, od 15 trzy razy. */
export const carousels = (round: number) => Math.min(3, Math.floor((round + 1) / 5));

/** Dokąd zamiana przenosi kubek z miejsca `at`. */
export const moveCup = (step: number[], at: number) => {
  const i = step.indexOf(at);
  return i === -1 ? at : step[(i + 1) % step.length];
};

/** Gdzie kulka jest po tasowaniu: idzie za kubkiem, pod którym leży. */
export const ballAt = ({ ball, swaps }: Round) => swaps.reduce((at, step) => moveCup(step, at), ball);

/** Para to dwa miejsca bez trzeciego; ta sama para dwa razy z rzędu cofałaby zamianę, więc trzecie miejsce musi się zmienić. */
function swapsFor(rng: () => number, count: number): number[][] {
  const swaps: number[][] = [];
  let skipped = -1;
  for (let i = 0; i < count; i++) {
    let skip = Math.floor(rng() * CUPS);
    if (skip === skipped) skip = (skip + 1 + Math.floor(rng() * (CUPS - 1))) % CUPS;
    skipped = skip;
    const pair = [0, 1, 2].filter((place) => place !== skip);
    swaps.push(rng() < 0.5 ? pair : pair.reverse());
  }
  return swaps;
}

/** Wstawia karuzele w losowe miejsca tasowania: nie na początku i nie jedną po drugiej, żeby każda zaskakiwała. */
function withCarousels(rng: () => number, swaps: number[][], count: number): number[][] {
  const at: number[] = [];
  while (at.length < count) {
    const i = 1 + Math.floor(rng() * (swaps.length - 1));
    if (at.every((other) => Math.abs(other - i) > 1)) at.push(i);
  }
  return swaps.map((step, i) => (at.includes(i) ? (rng() < 0.5 ? [0, 1, 2] : [2, 1, 0]) : step));
}

export const kubki: GameDefinition<State, Move> = {
  id: "kubki",
  name: "Trzy kubki",
  minPlayers: 1,
  maxPlayers: 6,
  live: { kind: "survival" },
  turnSeconds: TURN_SECONDS,
  // Stały klucz: ruch progress nie odnawia limitu, nawet gdy gra już tylko jedna osoba.
  turn: () => ({ key: "run", seconds: TURN_SECONDS }),
  moveSchema: z.discriminatedUnion("type", [
    z.object({ type: z.literal("result"), picks: z.array(z.number().int()).max(ROUNDS) }),
    z.object({ type: z.literal("progress"), picks: z.array(z.number().int()).min(1).max(ROUNDS) }),
  ]),

  setup: (players, rng) => ({
    players,
    rounds: Array.from({ length: ROUNDS }, (_, r) => ({ ball: Math.floor(rng() * CUPS), swaps: withCarousels(rng, swapsFor(rng, swapCount(r)), carousels(r)) })),
    results: {},
    partial: {},
  }),

  validateMove: (state, player, move) =>
    state.players.includes(player) && !(player in state.results) && move.picks.length <= ROUNDS && move.picks.every((pick) => pick >= 0 && pick < CUPS),

  applyMove: (state, player, move) => {
    if (move.type === "progress") return { ...state, partial: { ...state.partial, [player]: move.picks } };
    const hits = move.picks.findIndex((pick, i) => pick !== ballAt(state.rounds[i]));
    return { ...state, results: { ...state.results, [player]: hits === -1 ? move.picks.length : hits } };
  },

  playerView: (state): View => state,

  ...ranked((state: State) => state.results, (a, b) => b - a, { lower: false, score: (rounds) => rounds }),

  waitingFor: (state) => state.players.filter((player) => !(player in state.results)),

  timeoutMove: (state, player) => ({ type: "result", picks: state.partial?.[player] ?? [] }),
};

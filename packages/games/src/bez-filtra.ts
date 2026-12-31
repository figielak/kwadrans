import { z } from "zod";
import { ANSWERS, DECKS, PROMPTS } from "./bez-filtra-deck.ts";
import { ranked, shuffle, type GameDefinition, type PlayerId } from "./core.ts";

export const HAND_SIZE = 6;
export const ROTATIONS = 2;
export const SUBMIT_SECONDS = 40;
/** Limit jednego kroku czytania: odkrycie karty i przeczytanie jej na głos. */
export const READ_SECONDS = 20;
export const PICK_SECONDS = 30;
export const REVEAL_SECONDS = 8;
const MAX_PLAYERS = 6;

const MODES = [
  { id: "oryginalna", name: "Oryginalna", hint: "klasyki z Kart Dżentelmenów i polska codzienność", default: true },
  { id: "ai", name: "Talia AI", hint: "nowe karty napisane przez AI, ostrzej: seks, wulgaryzmy, 18+" },
];

type Phase = "submit" | "read" | "pick" | "reveal" | "over";
type Submission = { player: PlayerId; cardId: string };

export interface State {
  players: PlayerId[];
  scores: Record<PlayerId, number>;
  hands: Record<PlayerId, string[]>;
  round: number;
  phase: Phase;
  promptId: string;
  prompts: string[];
  answers: string[];
  submitted: Partial<Record<PlayerId, string>>;
  ballot: Submission[];
  /** Ile odpowiedzi sędzia już odkrył w tej rundzie. */
  opened: number;
  slot: number | null;
}

export interface View {
  players: PlayerId[];
  judge: PlayerId;
  scores: Record<PlayerId, number>;
  round: number;
  phase: Phase;
  prompt: string;
  count: number;
  opened: number;
  /** Do werdyktu tylko dla sędziego i tylko odkryte, potem u wszystkich sama zwycięska. */
  answers: string[];
  winner: PlayerId | null;
  slot: number | null;
  hand: string[];
  submitted: string | null;
}

const round = z.number().int().min(1).max(MAX_PLAYERS * ROTATIONS);
const moveSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("submit"), round, cardId: z.string().regex(/^a[0-9]{3}$/) }),
  z.object({ type: z.literal("next"), round, step: z.number().int().min(0).max(MAX_PLAYERS - 1) }),
  z.object({ type: z.literal("pick"), round, slot: z.number().int().min(1).max(MAX_PLAYERS - 1) }),
  z.object({ type: z.literal("miss"), round }),
  z.object({ type: z.literal("advance"), round }),
]);
export type Move = z.infer<typeof moveSchema>;

const judge = (state: State) => state.players[(state.round - 1) % state.players.length];
const waitingToSubmit = (state: State) => {
  const currentJudge = judge(state);
  return state.players.filter(player => player !== currentJudge && !Object.hasOwn(state.submitted, player));
};
const ranking = ranked((state: State) => state.scores, (a, b) => b - a);
const seconds = { submit: SUBMIT_SECONDS, read: READ_SECONDS, pick: PICK_SECONDS, reveal: REVEAL_SECONDS, over: 0 };

export const bezFiltra: GameDefinition<State, Move> = {
  id: "bez-filtra",
  name: "Bez filtra",
  minPlayers: 3,
  maxPlayers: MAX_PLAYERS,
  modes: MODES,
  moveSchema,
  setup(seats, rng, mode) {
    const deck = mode === "ai" ? DECKS.ai : DECKS.oryginalna;
    const players = shuffle(seats, rng);
    const [promptId, ...prompts] = shuffle(Object.keys(deck.prompts), rng);
    const answers = shuffle(Object.keys(deck.answers), rng);
    const hands = Object.fromEntries(players.map(player => [player, answers.splice(0, HAND_SIZE)]));
    return {
      players,
      scores: Object.fromEntries(players.map(player => [player, 0])),
      hands,
      round: 1,
      phase: "submit",
      promptId,
      prompts,
      answers,
      submitted: {},
      ballot: [],
      opened: 0,
      slot: null,
    };
  },
  validateMove(state, player, move, context) {
    if (move.round !== state.round) return false;
    if (move.type === "submit") {
      return state.phase === "submit" && waitingToSubmit(state).includes(player) && state.hands[player].includes(move.cardId);
    }
    if (player !== judge(state)) return false;
    switch (move.type) {
      case "next":
        return state.phase === "read" && move.step === state.opened;
      case "pick":
        return state.phase === "pick" && Number.isInteger(move.slot) && move.slot >= 1 && move.slot <= state.ballot.length;
      case "miss":
        return state.phase === "pick" && context?.source === "timeout";
      case "advance":
        return state.phase === "reveal";
    }
  },
  applyMove(state, player, move, rng) {
    switch (move.type) {
      case "submit": {
        const next: State = {
          ...state,
          hands: { ...state.hands, [player]: state.hands[player].filter(id => id !== move.cardId) },
          submitted: { ...state.submitted, [player]: move.cardId },
        };
        if (waitingToSubmit(next).length > 0) return next;
        const currentJudge = judge(state);
        const entries = state.players.filter(player => player !== currentJudge)
          .map(player => ({ player, cardId: next.submitted[player]! }));
        return { ...next, phase: "read", ballot: shuffle(entries, rng) };
      }
      case "next":
        return state.opened < state.ballot.length ? { ...state, opened: state.opened + 1 } : { ...state, phase: "pick" };
      case "pick": {
        const { player: winner } = state.ballot[move.slot - 1];
        return { ...state, phase: "reveal", slot: move.slot, scores: { ...state.scores, [winner]: state.scores[winner] + 1 } };
      }
      case "miss":
        return { ...state, phase: "reveal" };
      case "advance": {
        const answers = [...state.answers];
        const hands = { ...state.hands };
        for (const player of state.players) {
          if (Object.hasOwn(state.submitted, player)) hands[player] = [...hands[player], answers.shift()!];
        }
        if (state.round === state.players.length * ROTATIONS) return { ...state, phase: "over", hands, answers };
        const [promptId, ...prompts] = state.prompts;
        return {
          ...state,
          phase: "submit",
          round: state.round + 1,
          hands,
          answers,
          promptId,
          prompts,
          submitted: {},
          ballot: [],
          opened: 0,
          slot: null,
        };
      }
    }
  },
  waitingFor(state) {
    if (state.phase === "submit") return waitingToSubmit(state);
    return state.phase === "over" ? [] : [judge(state)];
  },
  // Każda czytana karta ma własny limit.
  turn: state => ({ key: `${state.round}:${state.phase}${state.phase === "read" ? `:${state.opened}` : ""}`, seconds: seconds[state.phase] }),
  timeoutMove(state, player, rng) {
    const { round } = state;
    if (state.phase === "submit") {
      const hand = state.hands[player];
      return { type: "submit", round, cardId: hand[Math.floor(rng() * hand.length)] };
    }
    if (state.phase === "read") return { type: "next", round, step: state.opened };
    return { type: state.phase === "pick" ? "miss" : "advance", round };
  },
  playerView(state, player): View {
    const winning = state.slot === null ? null : state.ballot[state.slot - 1];
    let answers: string[] = [];
    if (state.phase === "read" || state.phase === "pick") {
      if (player === judge(state)) answers = state.ballot.slice(0, state.opened).map(({ cardId }) => ANSWERS[cardId]);
    } else if (winning) answers = [ANSWERS[winning.cardId]];
    return {
      players: state.players,
      judge: judge(state),
      scores: state.scores,
      round: state.round,
      phase: state.phase,
      prompt: PROMPTS[state.promptId],
      count: Object.keys(state.submitted).length,
      opened: state.opened,
      answers,
      winner: winning?.player ?? null,
      slot: state.slot,
      hand: Object.hasOwn(state.hands, player) ? state.hands[player] : [],
      submitted: Object.hasOwn(state.submitted, player) ? state.submitted[player]! : null,
    };
  },
  isOver(state) {
    if (state.phase !== "over") return null;
    return { ...ranking.isOver(state), places: ranking.places(state) };
  },
  places: ranking.places,
};

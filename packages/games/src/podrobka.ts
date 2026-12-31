import { z } from "zod";
import { type GameDefinition, type PlayerId, type Rng, rankPlaces, rankResults, shuffle } from "./core.ts";
import { PAIRS } from "./podrobka-dane.ts";

export const ROUNDS = 6;
export const WRITE_SECONDS = 30;
export const VOTE_SECONDS = 60;
export const SUMMARY_SECONDS = 15;
export const ANSWER_MAX = 30;
/** Przy dwóch osobach każda zna Podróbkę, więc nie ma na co głosować. */
const MIN_PLAYERS = 3;
const DETECTION_MIN_VOTES = 2;
const CORRECT_VOTE_POINTS = 2;
const ESCAPE_POINTS = 3;

export type Move =
  | { type: "write"; nonce: number; round: number; answer: string; done: boolean }
  | { type: "vote"; nonce: number; round: number; target: PlayerId | null }
  | { type: "next"; nonce: number; round: number };
export type Phase = "write" | "vote" | "summary" | "over";
type Votes = Record<PlayerId, PlayerId | null>;
type Deal = { pairId: string; majority: string; other: string; hint: string; impostor: PlayerId };
export type RoundRecord = {
  round: number;
  majorityQuestion: string;
  otherQuestion: string;
  hint: string;
  impostor: PlayerId;
  answers: Record<PlayerId, string>;
  votes: Votes;
  tally: Record<PlayerId, number>;
  cancelled: boolean;
  missing: PlayerId[];
  detected: boolean;
  gain: Record<PlayerId, number>;
  /** Kto wyszedł w trakcie rundy albo przed nią i w niej nie grał. Brak pola: nikt. */
  left?: PlayerId[];
};
export type State = {
  players: PlayerId[];
  nonce: number;
  deals: Deal[];
  round: number;
  phase: Phase;
  drafts: Record<PlayerId, string>;
  done: PlayerId[];
  votes: Votes;
  ready: PlayerId[];
  totals: Record<PlayerId, number>;
  history: RoundRecord[];
  /** Osoby poza partią. */
  gone?: PlayerId[];
  /** Osoby poza bieżącą rundą: nieobecni, ci, którzy w jej trakcie wrócili, i ci bez odpowiedzi. Zagrają od następnej. */
  out?: PlayerId[];
};
/** Ukryte w danej fazie albo przed danym widzem pola to null. */
export type View = {
  players: PlayerId[];
  nonce: number;
  round: number;
  phase: Phase;
  done: PlayerId[];
  voted: PlayerId[];
  ready: PlayerId[];
  totals: Record<PlayerId, number>;
  history: RoundRecord[];
  hint: string | null;
  myQuestion: string | null;
  myDraft: string | null;
  majorityQuestion: string | null;
  answers: Record<PlayerId, string> | null;
  myVote: PlayerId | null;
  /** Osoby poza bieżącą rundą; brak pola, gdy grają wszyscy. */
  out?: PlayerId[];
};

const SECONDS: Record<Phase, number> = { write: WRITE_SECONDS, vote: VOTE_SECONDS, summary: SUMMARY_SECONDS, over: 0 };
const compare = (a: number, b: number) => b - a;
const zeroes = (players: PlayerId[]): Record<PlayerId, number> => Object.fromEntries(players.map((p) => [p, 0]));

/** Zewnętrzne białe znaki znikają, ciągi białych znaków stają się jedną spacją; litery zostają bez zmian. */
export const cleanAnswer = (text: string) => text.trim().replace(/\s+/g, " ");

/** Wykrycie: samodzielnie najwięcej głosów i co najmniej dwa. Trafny głos zwykłego gracza nie zależy od wykrycia. */
export function resolveVotes(players: PlayerId[], impostor: PlayerId, votes: Votes) {
  const tally = zeroes(players);
  for (const p of players) {
    const target = votes[p];
    if (target !== null) tally[target]++;
  }
  const top = Math.max(...players.map((p) => tally[p]));
  const detected = top >= DETECTION_MIN_VOTES && tally[impostor] === top && players.filter((p) => tally[p] === top).length === 1;
  const gain = Object.fromEntries(players.map((p) => {
    if (p === impostor) return [p, !detected && votes[p] !== null ? ESCAPE_POINTS : 0];
    return [p, votes[p] === impostor ? CORRECT_VOTE_POINTS : 0];
  }));
  return { tally, detected, gain };
}

function deal(players: PlayerId[], rng: Rng): Deal[] {
  return shuffle(PAIRS, rng).slice(0, ROUNDS).map((pair) => {
    const [majority, other] = rng() < 0.5 ? [pair.a, pair.b] : [pair.b, pair.a];
    return { pairId: pair.id, majority, other, hint: pair.hint, impostor: players[Math.floor(rng() * players.length)] };
  });
}

/** Osoby, na które czeka bieżąca runda. */
const active = (state: State) => state.players.filter((p) => !state.out?.includes(p));
/** Kto dotrwał do końca pisania bez odpowiedzi, np. z uśpionym telefonem. */
const silent = (state: State) => state.players.filter((p) => state.done.includes(p) && !state.drafts[p]);
const isPlayable = (state: State) => state.players.length - (state.gone?.length ?? 0) >= MIN_PLAYERS;

/**
 * Wejście w odsłonę: tu i tylko tu liczą się punkty. W anulowanej rundzie głosy przepadają, więc wszyscy mają 0.
 * Niezatwierdzone szkice zostają tajne.
 */
function reveal(state: State, cancelled = false): State {
  const current = state.deals[state.round];
  const answers = Object.fromEntries(state.players.map((p) => [p, state.done.includes(p) ? (state.drafts[p] ?? "") : ""]));
  const missing = silent(state);
  const left = state.players.filter((p) => state.out?.includes(p) && !missing.includes(p));
  const votes: Votes = Object.fromEntries(state.players.map((p) => [p, cancelled ? null : (state.votes[p] ?? null)]));
  const { tally, detected, gain } = resolveVotes(state.players, current.impostor, votes);
  const record: RoundRecord = {
    round: state.round,
    majorityQuestion: current.majority,
    otherQuestion: current.other,
    hint: current.hint,
    impostor: current.impostor,
    answers,
    votes,
    tally,
    cancelled,
    missing,
    detected,
    gain,
    ...(left.length && { left }),
  };
  return {
    ...state,
    phase: state.round === ROUNDS - 1 || !isPlayable(state) ? "over" : "summary",
    totals: Object.fromEntries(state.players.map((p) => [p, state.totals[p] + gain[p]])),
    history: [...state.history, record],
  };
}

/** Rolę wylosowaną na początku partii osobie, której nie ma, dostaje ktoś z obecnych. */
function nextRound(state: State, rng: Rng): State {
  const round = state.round + 1;
  const gone = state.gone ?? [];
  const present = state.players.filter((p) => !gone.includes(p));
  const deals = gone.includes(state.deals[round].impostor)
    ? state.deals.map((d, i) => (i === round ? { ...d, impostor: present[Math.floor(rng() * present.length)] } : d))
    : state.deals;
  return { ...state, deals, round, phase: "write", drafts: {}, done: [], votes: {}, ready: [], ...(state.out && { out: gone }) };
}

/** Kończy fazę, gdy nie ma już na kogo czekać albo wyjście odebrało rundzie sens. */
function settle(state: State, rng: Rng): State {
  const playing = active(state);
  if (state.phase === "summary") {
    if (!isPlayable(state)) return { ...state, phase: "over" };
    return playing.every((p) => state.ready.includes(p)) ? nextRound(state, rng) : state;
  }
  const { impostor } = state.deals[state.round];
  if (!playing.includes(impostor)) return reveal(state, true);
  if (state.phase === "vote" && playing.every((p) => Object.hasOwn(state.votes, p))) return reveal(state);
  if (playing.length < MIN_PLAYERS) return reveal(state, true);
  if (state.phase === "vote" || !playing.every((p) => state.done.includes(p))) return state;
  // Milczący odpadają z rundy, żeby reszta mogła zagrać. Bez Podróbki albo trzech odpowiedzi nie ma na co głosować.
  const missing = silent(state);
  if (missing.includes(impostor) || playing.filter((p) => !missing.includes(p)).length < MIN_PLAYERS) return reveal(state, true);
  return { ...state, phase: "vote", ...(missing.length && { out: [...(state.out ?? []), ...missing.filter((p) => !state.out?.includes(p))] }) };
}

// Limit długości przez refine: `.max` w zod 4 nie liczy jednostek UTF-16 (emoji), a zasada i maxLength na ekranie tak.
const stamp = { nonce: z.number().int().min(0).max(2 ** 32 - 1), round: z.number().int().min(0).max(ROUNDS - 1) };
const moveSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("write"), ...stamp, answer: z.string().refine((answer) => answer.length <= ANSWER_MAX), done: z.boolean() }),
  z.object({ type: z.literal("vote"), ...stamp, target: z.string().nullable() }),
  z.object({ type: z.literal("next"), ...stamp }),
]);

export const podrobka: GameDefinition<State, Move> = {
  id: "podrobka",
  name: "Podróbka",
  minPlayers: MIN_PLAYERS,
  maxPlayers: 6,
  moveSchema,

  setup: (players, rng) => ({
    players,
    nonce: Math.floor(rng() * 2 ** 32),
    deals: deal(players, rng),
    round: 0,
    phase: "write",
    drafts: {},
    done: [],
    votes: {},
    ready: [],
    totals: zeroes(players),
    history: [],
  }),

  validateMove: (state, player, move, context) => {
    if (!active(state).includes(player) || !moveSchema.safeParse(move).success) return false;
    if (move.nonce !== state.nonce || move.round !== state.round) return false;
    const fromClock = context?.source === "timeout";
    if (move.type === "write") {
      if (state.phase !== "write" || state.done.includes(player)) return false;
      return !move.done || fromClock || cleanAnswer(move.answer) !== "";
    }
    if (move.type === "vote") {
      if (state.phase !== "vote" || Object.hasOwn(state.votes, player)) return false;
      return move.target === null ? fromClock : move.target !== player && active(state).includes(move.target);
    }
    return state.phase === "summary" && !state.ready.includes(player);
  },

  applyMove: (state, player, move, rng) => {
    if (move.type === "write") {
      const next = { ...state, drafts: { ...state.drafts, [player]: cleanAnswer(move.answer) } };
      return move.done ? settle({ ...next, done: [...state.done, player] }, rng) : next;
    }
    if (move.type === "vote") return settle({ ...state, votes: { ...state.votes, [player]: move.target } }, rng);
    return settle({ ...state, ready: [...state.ready, player] }, rng);
  },

  // Ruch zegara nie wystarcza: pusta odpowiedź nieobecnego anulowałaby każdą następną rundę.
  leave: (state, player, rng) =>
    settle({ ...state, gone: [...(state.gone ?? []), player], out: [...(state.out ?? []).filter((p) => p !== player), player] }, rng),
  rejoin: (state, player) => ({ ...state, gone: (state.gone ?? []).filter((p) => p !== player) }),

  // Jawna lista pól: role, pary i cudze szkice zostają w stanie, a odsłonięte rundy są w publicznej historii.
  playerView: (state, player): View => {
    const current = state.deals[state.round];
    const playing = active(state).includes(player) && (state.phase === "write" || state.phase === "vote");
    const voting = state.phase === "vote";
    return {
      players: state.players,
      nonce: state.nonce,
      round: state.round,
      phase: state.phase,
      done: state.done,
      voted: state.players.filter((p) => Object.hasOwn(state.votes, p)),
      ready: state.ready,
      totals: state.totals,
      history: state.history,
      hint: playing ? current.hint : null,
      myQuestion: playing ? (player === current.impostor ? current.other : current.majority) : null,
      myDraft: playing ? (state.drafts[player] ?? "") : null,
      majorityQuestion: voting ? current.majority : null,
      answers: voting ? Object.fromEntries(state.done.filter((p) => state.drafts[p]).map((p) => [p, state.drafts[p]])) : null,
      myVote: playing ? (state.votes[player] ?? null) : null,
      ...(state.out?.length && { out: state.out }),
    };
  },

  isOver: (state) => (state.phase === "over" ? rankResults(state.players, state.totals, compare) : null),
  places: (state) => rankPlaces(state.players, state.totals, compare),

  waitingFor: (state) => {
    if (state.phase === "write") return active(state).filter((p) => !state.done.includes(p));
    if (state.phase === "vote") return active(state).filter((p) => !Object.hasOwn(state.votes, p));
    if (state.phase === "summary") return active(state).filter((p) => !state.ready.includes(p));
    return [];
  },

  turn: (state) => ({ key: `${state.nonce}:${state.round}:${state.phase}`, seconds: SECONDS[state.phase] }),

  timeoutMove: (state, player) => {
    const stamped = { nonce: state.nonce, round: state.round };
    if (state.phase === "write") return { type: "write", ...stamped, answer: state.drafts[player] ?? "", done: true };
    if (state.phase === "vote") return { type: "vote", ...stamped, target: null };
    return { type: "next", ...stamped };
  },
};

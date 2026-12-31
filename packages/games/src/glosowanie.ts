import { z } from "zod";
import { type GameDefinition, ranked, shuffle } from "./core.ts";

export const ROUNDS = 6;
export const VOTE_SECONDS = 30;
export const REVEAL_SECONDS = 8;
export const round = z.number().int().min(1).max(ROUNDS);
const pass = z.object({ type: z.literal("pass"), round });
const next = z.object({ type: z.literal("next"), round });
type Vote = { type: "vote"; round: number };
type Move<V> = V | z.infer<typeof pass> | z.infer<typeof next>;
type State<V, M, R> = {
  players: string[];
  round: number;
  prompts: string[];
  phase: "vote" | "reveal" | "over";
  scores: Record<string, number>;
  votes: Record<string, V>;
  predictions: Record<string, M>;
  pending: string[];
  result: R | null;
};
export type PollView<M, R> = Pick<State<never, M, R>, "players" | "round" | "phase" | "scores" | "result"> & {
  prompt: string;
  mine: M | null;
  earned: number;
};

export function poll<V extends Vote, M, R>(rules: {
  id: string;
  name: string;
  modes?: GameDefinition<unknown, unknown>["modes"];
  /** Pula pytań dla trybu; nieznany albo brak trybu daje domyślną. */
  prompts: (mode?: string) => string[];
  schema: z.ZodType<V>;
  valid: (vote: V, players: string[]) => boolean;
  prediction: (vote: V) => M;
  count: (votes: V[], players: string[]) => R | null;
  points: (mine: M, result: R) => number;
}): GameDefinition<State<V, M, R>, Move<V>> {
  type S = State<V, M, R>;
  const ranking = ranked(
    (s: S) => s.scores,
    (a, b) => b - a,
  );
  const earned = (s: S, id: string) =>
    s.result && Object.hasOwn(s.predictions, id) ? rules.points(s.predictions[id], s.result) : 0;
  return {
    id: rules.id,
    name: rules.name,
    minPlayers: 3,
    maxPlayers: 6,
    ...(rules.modes && { modes: rules.modes }),
    moveSchema: z.union([rules.schema, pass, next]),
    setup(players, rng, mode) {
      return {
        players,
        pending: players,
        prompts: shuffle(rules.prompts(mode), rng).slice(0, ROUNDS),
        round: 1,
        phase: "vote",
        scores: Object.fromEntries(players.map((id) => [id, 0])),
        votes: {},
        predictions: {},
        result: null,
      };
    },
    waitingFor: (s) => s.pending,
    turn: (s) => ({ key: `${s.round}:${s.phase}`, seconds: s.phase === "vote" ? VOTE_SECONDS : REVEAL_SECONDS }),
    timeoutMove: (s) => (s.phase === "vote" ? { type: "pass", round: s.round } : { type: "next", round: s.round }),
    validateMove(s, id, m) {
      if (!s.pending.includes(id) || m.round !== s.round) return false;
      if (s.phase === "reveal") return m.type === "next";
      return s.phase === "vote" && (m.type === "pass" || (m.type === "vote" && rules.valid(m, s.players)));
    },
    applyMove(s, id, m) {
      const updated = { ...s, pending: s.pending.filter((p) => p !== id) };
      if (m.type === "vote") {
        updated.votes = { ...s.votes, [id]: m };
        updated.predictions = { ...s.predictions, [id]: rules.prediction(m) };
      }
      if (updated.pending.length) return updated;
      if (s.phase === "reveal") {
        if (s.round === ROUNDS) return { ...updated, phase: "over" };
        return { ...updated, phase: "vote", round: s.round + 1, pending: s.players, predictions: {}, result: null };
      }
      updated.result = rules.count(Object.values(updated.votes), s.players);
      updated.scores = Object.fromEntries(s.players.map((p) => [p, s.scores[p] + earned(updated, p)]));
      return { ...updated, phase: "reveal", pending: s.players, votes: {} };
    },
    playerView(s, id): PollView<M, R> {
      const { players, round, phase, scores, result } = s;
      return {
        players,
        round,
        phase,
        scores,
        result,
        prompt: s.prompts[round - 1],
        mine: Object.hasOwn(s.predictions, id) ? s.predictions[id] : null,
        earned: earned(s, id),
      };
    },
    isOver: (s) => (s.phase === "over" ? { ...ranking.isOver(s), places: ranking.places(s) } : null),
    places: ranking.places,
  };
}

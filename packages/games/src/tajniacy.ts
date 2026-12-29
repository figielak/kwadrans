import { z } from "zod";
import { type GameDefinition, type GameResult, type Rng, normalize, shuffle } from "./core.ts";
import { WORDS } from "./tajniacy-dane.ts";

export const SIDE = 5;
export const AGENTS = 8;
export const TEAM_SECONDS = 120;
export const CLUE_SECONDS = 90;
export const GUESS_SECONDS = 60;
export const CLUE_MAX = 20;
export const IDLE_TURNS = 4;
const CELLS = SIDE * SIDE;
const sides = ["red", "blue"] as const;
export type Team = (typeof sides)[number];
export type Card = Team | "neutral" | "assassin";
const other = (team: Team) => team === "red" ? "blue" : "red";
const stamp = { nonce: z.number().int(), rev: z.number().int() };
const moveSchema = z.discriminatedUnion("type", [
  z.object({ ...stamp, type: z.literal("team"), team: z.enum(sides) }),
  z.object({ ...stamp, type: z.literal("captain") }),
  z.object({ ...stamp, type: z.literal("ready") }),
  z.object({ ...stamp, type: z.literal("clue"), word: z.string().trim().min(1).max(CLUE_MAX), count: z.number().int() }),
  z.object({ ...stamp, type: z.literal("guess"), index: z.number().int() }),
  z.object({ ...stamp, type: z.literal("pass") }),
  z.object({ ...stamp, type: z.literal("timeout") }),
]);
export type Move = z.infer<typeof moveSchema>;
type Hint = { team: Team; word: string; count: number; picks: number[] };
interface PublicState {
  nonce: number;
  rev: number;
  phase: "teams" | "clue" | "guess" | "over";
  players: string[];
  teams: Record<string, Team>;
  captains: Record<Team, string | null>;
  ready: string[];
  gone: string[];
  active: Team;
  first: Team;
  words: string[];
  revealed: (Card | null)[];
  remaining: Record<Team, number>;
  guessesLeft: number;
  history: Hint[];
  idle: number;
  won: Team | null;
}
export type State = PublicState & { key: Card[] };
export type View = PublicState & { key?: Card[] };

export function teamsReady(s: PublicState) {
  return sides.every(team => s.captains[team] && s.players.filter(p => s.teams[p] === team && !s.gone.includes(p)).length >= 2);
}

function deal(s: State, rng: Rng): State {
  const first: Team = rng() < 0.5 ? "red" : "blue";
  const remaining = { red: AGENTS, blue: AGENTS };
  remaining[first]++;
  const key: Card[] = ["assassin"];
  for (const team of sides) for (let i = 0; i < remaining[team]; i++) key.push(team);
  while (key.length < CELLS) key.push("neutral");
  return {
    ...s, phase: "clue", first, active: first, remaining, key: shuffle(key, rng),
    words: shuffle(WORDS, rng).slice(0, CELLS), revealed: Array(CELLS).fill(null),
  };
}

function waitingFor(s: State) {
  if (s.phase === "over") return [];
  const here = s.players.filter(id => !s.gone.includes(id));
  if (s.phase === "teams") return here.filter(id => !s.ready.includes(id));
  const captain = s.captains[s.active]!;
  if (s.phase === "clue") return [captain];
  const agents = s.players.filter(id => s.teams[id] === s.active && id !== captain);
  const available = agents.filter(id => !s.gone.includes(id));
  // Sam zegar może zakończyć turę nieobecnych. Nikt inny nie dostaje ich roli.
  return available.length ? available : agents.slice(0, 1);
}

function nextTurn(s: State, empty = false): State {
  const idle = empty ? s.idle + 1 : 0;
  return { ...s, idle, active: other(s.active), guessesLeft: 0, phase: idle >= IDLE_TURNS ? "over" : "clue" };
}

function reveal(s: State, i: number): State {
  const card = s.key[i];
  const revealed = [...s.revealed];
  revealed[i] = card;
  const last = s.history.at(-1)!;
  const history = [...s.history.slice(0, -1), { ...last, picks: [...last.picks, i] }];
  const remaining = { ...s.remaining };
  const t = { ...s, revealed, remaining, history, guessesLeft: s.guessesLeft - 1, idle: 0 };
  if (card === "assassin") return { ...t, phase: "over", won: other(s.active) };
  if (card === "neutral") return nextTurn(t);
  if (--remaining[card] === 0) return { ...t, phase: "over", won: card };
  return card === s.active && t.guessesLeft > 0 ? t : nextTurn(t);
}

function isOver(s: State): GameResult | null {
  if (s.phase !== "over") return null;
  if (!s.won) return { stopped: true };
  const here = s.players.filter(p => !s.gone.includes(p));
  const winners = here.filter(p => s.teams[p] === s.won);
  const rest = here.filter(p => s.teams[p] !== s.won);
  if (!winners.length || !rest.length) return { stopped: true };
  const places = Object.fromEntries(here.map(p => [p, s.teams[p] === s.won ? 1 : winners.length + 1]));
  return { winners, places, ranking: [...winners, ...rest] };
}

const duration = { teams: TEAM_SECONDS, clue: CLUE_SECONDS, guess: GUESS_SECONDS, over: 0 };
function turn(s: PublicState) {
  return { key: `${s.nonce}:${s.phase}:${s.phase === "teams" ? 0 : s.rev}`, seconds: duration[s.phase] };
}

export const tajniacy = {
  id: "tajniacy", name: "Tajniacy", minPlayers: 4, maxPlayers: 10,
  moveSchema, turn, isOver, waitingFor,
  setup(players, rng): State {
    return {
      nonce: Math.floor(rng() * 2 ** 31), rev: 0, phase: "teams", players: [...players],
      teams: Object.fromEntries(players.map((p, i) => [p, sides[i % 2]])),
      captains: { red: null, blue: null }, ready: [], gone: [], active: "red", first: "red",
      words: [], key: [], revealed: [], remaining: { red: 0, blue: 0 },
      history: [], guessesLeft: 0, idle: 0, won: null,
    };
  },
  validateMove(s, p, m, context = { source: "client" }) {
    if (s.phase === "over" || m.nonce !== s.nonce || m.rev !== s.rev || !s.players.includes(p)) return false;
    if (m.type === "timeout") return context?.source === "timeout" && waitingFor(s).includes(p);
    if (s.gone.includes(p)) return false;
    const team = s.teams[p];
    if (s.phase === "teams") {
      if (m.type === "team") return sides.includes(m.team) && team !== m.team;
      if (m.type === "captain") return !s.captains[team] || s.captains[team] === p;
      return m.type === "ready" && teamsReady(s) && !s.ready.includes(p);
    }
    if (!waitingFor(s).includes(p)) return false;
    if (s.phase === "clue") {
      if (m.type !== "clue" || !Number.isInteger(m.count) || m.count < 1 || m.count > s.remaining[team]) return false;
      const word = m.word.trim();
      return word.length <= CLUE_MAX && /^[a-ząćęłńóśźż]+$/iu.test(word)
        && !s.words.some((w, i) => !s.revealed[i] && normalize(w) === normalize(word));
    }
    if (m.type === "pass") return s.history.at(-1)!.picks.length > 0;
    return m.type === "guess" && Number.isInteger(m.index) && s.revealed[m.index] === null;
  },
  applyMove(s, p, m, rng): State {
    const t = { ...s, rev: s.rev + 1 };
    const team = s.teams[p];
    switch (m.type) {
      case "team":
      case "captain": {
        const captains = { ...s.captains };
        if (captains[team] === p) captains[team] = null;
        else if (m.type === "captain") captains[team] = p;
        const teams = m.type === "team" ? { ...s.teams, [p]: m.team } : s.teams;
        return { ...t, teams, captains, ready: [] };
      }
      case "ready": {
        // Potwierdzenia tego samego składu mogą nadejść równocześnie.
        const next = { ...s, ready: [...s.ready, p] };
        return waitingFor(next).length ? next : deal({ ...next, rev: t.rev }, rng);
      }
      case "clue":
        return { ...t, phase: "guess", guessesLeft: m.count + 1, history: [...s.history, { team, word: m.word.trim(), count: m.count, picks: [] }] };
      case "guess": return reveal(t, m.index);
      case "pass": return nextTurn(t);
      case "timeout":
        if (s.phase === "teams") return { ...t, phase: "over" };
        return nextTurn(t, s.phase === "clue" || !s.history.at(-1)!.picks.length);
    }
  },
  playerView(s, p): View {
    const { key, ...view } = s;
    return key.length && !s.gone.includes(p) && (p === s.captains.red || p === s.captains.blue) ? { ...view, key } : view;
  },
  leave(s, p, _rng): State {
    if (s.phase === "over" || s.gone.includes(p) || !s.players.includes(p)) return s;
    const gone = [...s.gone, p];
    if (s.phase !== "teams") return { ...s, gone };
    const captains = { ...s.captains };
    if (captains[s.teams[p]] === p) captains[s.teams[p]] = null;
    return { ...s, gone, captains, ready: [], rev: s.rev + 1 };
  },
  rejoin(s, p): State {
    const gone = s.gone.filter(id => id !== p);
    return s.phase === "teams" ? { ...s, gone, ready: [], rev: s.rev + 1 } : { ...s, gone };
  },
  timeoutMove: (s, _p, _rng): Move => ({ type: "timeout", nonce: s.nonce, rev: s.rev }),
} satisfies GameDefinition<State, Move>;

import { z } from "zod";
import { type GameDefinition, type GameResult, type Rng, shuffle } from "./core.ts";

export const DEAL_SECONDS = 30;
export const NIGHT_SECONDS = 30;
/** Rozmowa: stała część i dodatek za każdą żywą osobę, żeby przy 15 osobach każdy zdążył coś powiedzieć. */
export const TALK_SECONDS = 60;
export const TALK_PLAYER_SECONDS = 10;
export const VOTE_SECONDS = 30;
export const RUNOFF_SECONDS = 20;
export const VERDICT_SECONDS = 10;
/** Tyle kolejnych dób bez żadnego wyboru przerywa partię. */
export const IDLE_DAYS = 2;

export type Role = "mafia" | "detective" | "doctor" | "citizen";
export type Side = "town" | "mafia";
export type Phase = "deal" | "night" | "day" | "vote" | "runoff" | "verdict" | "over";
export const mafiaCount = (players: number) => (players < 10 ? 2 : players < 13 ? 3 : 4);

/** Karty akcji: każda najwyżej raz w partii, grana jawnie podczas rozmowy. */
export const ACTIONS = ["revive", "peek", "trace", "compare", "steal", "immunity", "double", "silence", "barricade", "amnesty"] as const;
export type Action = (typeof ACTIONS)[number];
export const cardCount = (players: number) => (players < 10 ? 4 : players < 13 ? 6 : 8);
export type Play = { day: number; by: string; card: Action; targets: string[] };
/** Wynik karty, znany tylko grającemu. */
export type Known = { day: number; card: Action; targets: string[]; role?: Role; same?: boolean; pointed?: string | null; got?: Action | null };

const stamp = { nonce: z.number().int(), rev: z.number().int() };
const moveSchema = z.discriminatedUnion("type", [
  z.object({ ...stamp, type: z.literal("ready") }),
  z.object({ ...stamp, type: z.literal("pick"), target: z.string().max(64) }),
  z.object({ ...stamp, type: z.literal("play"), card: z.enum(ACTIONS), targets: z.array(z.string().max(64)).max(2) }),
  z.object({ ...stamp, type: z.literal("timeout") }),
]);
export type Move = z.infer<typeof moveSchema>;

/** Jawna historia: kto odpadł w nocy i jak rozłożyły się głosy, nigdy czyje. */
export type Entry =
  | { type: "night"; day: number; out: string | null }
  | { type: "vote"; day: number; out: string | null; tally: Record<string, number>; runoff: boolean };
/** Nocne typy mieszkańca: ile razy wskazał kogoś z mafii. */
export type Guess = { hits: number; total: number };
export type Check = { day: number; target: string; mafia: boolean };

interface PublicState {
  nonce: number;
  /** Numer fazy: rośnie tylko przy jej zmianie, więc wybory w jednej fazie mogą nadejść naraz. */
  rev: number;
  phase: Phase;
  day: number;
  players: string[];
  alive: string[];
  gone: string[];
  /** Kto już potwierdził w tej fazie; w nocy obejmuje wszystkich żywych, więc nie zdradza ról. */
  done: string[];
  /** Remisujący w dogrywce. */
  tied: string[];
  log: Entry[];
  plays: Play[];
  won: Side | null;
}
export type State = PublicState & {
  roles: Record<string, Role>;
  picks: Record<string, string>;
  /** Kogo lekarz chronił ostatniej nocy. */
  guarded: string | null;
  checks: Check[];
  /** Tajne do końca partii: trafienie w trakcie zdradzałoby rolę. */
  guesses: Record<string, Guess>;
  /** Niezagrane karty akcji; brak wpisu to brak karty. */
  cards: Record<string, Action>;
  known: Record<string, Known[]>;
  /** Wskazania z ostatniej nocy, dla Śladu. */
  trail: Record<string, string>;
  /** Czy w tej dobie ktokolwiek coś wybrał. */
  acted: boolean;
  idle: number;
};
export type View = PublicState & { role?: Role; partners?: string[]; guarded?: string | null; checks?: Check[]; roles?: Record<string, Role>; guesses?: Record<string, Guess>; card?: Action | null; known?: Known[] };

/** Mieszkańcy z największą liczbą trafień, przy równych z mniejszą liczbą typów; bez trafień nikt. */
export function bestNose(guesses: Record<string, Guess>, gone: string[]) {
  const rows = Object.entries(guesses).filter(([id, g]) => g.hits > 0 && !gone.includes(id)).sort(([, a], [, b]) => b.hits - a.hits || a.total - b.total);
  if (!rows.length) return null;
  const [, { hits, total }] = rows[0];
  return { ids: rows.filter(([, g]) => g.hits === hits && g.total === total).map(([id]) => id), hits, total };
}

const isMafia = (s: State, id: string) => s.roles[id] === "mafia";
const living = (s: State, role: Role) => s.alive.filter((id) => s.roles[id] === role);

/** Zagranie danej karty z danego dnia: z niego biorą się skutki na dziś i na najbliższą noc. */
export const played = (s: Pick<PublicState, "plays">, card: Action, day: number) => s.plays.find((p) => p.card === card && p.day === day);
const silenced = (s: PublicState) => (s.phase === "vote" || s.phase === "runoff" ? played(s, "silence", s.day)?.targets[0] : undefined);

function pending(s: State) {
  const muted = silenced(s);
  return (s.phase === "deal" ? s.players : s.alive).filter((id) => id !== muted && !s.gone.includes(id) && !s.done.includes(id));
}

function waitingFor(s: State) {
  if (s.phase === "over") return [];
  const ids = pending(s);
  // Nikogo żywego nie ma przy stole: fazę kończy sam zegar.
  return ids.length ? ids : s.alive.slice(0, 1);
}

const enter = (s: State, phase: Phase, extra: Partial<State> = {}): State => ({ ...s, rev: s.rev + 1, done: [], picks: {}, tied: [], phase, ...extra });

/** Liczba wskazań i osoby z największą, w kolejności miejsc, a nie nadsyłania. */
function count(s: State, voters: string[], twice?: string) {
  const tally: Record<string, number> = {};
  for (const id of voters) if (s.picks[id]) tally[s.picks[id]] = (tally[s.picks[id]] ?? 0) + (id === twice ? 2 : 1);
  const most = Math.max(0, ...Object.values(tally));
  return { tally, top: most ? s.players.filter((id) => tally[id] === most) : [] };
}

function winner(s: State): Side | null {
  const mafia = living(s, "mafia").length;
  return mafia === 0 ? "town" : mafia * 2 >= s.alive.length ? "mafia" : null;
}

/** Skutek nocy albo głosowania: odpada `out`, potem sprawdzamy koniec, a dopiero potem jest następna faza. */
function resolve(s: State, entry: Entry, next: Phase, extra: Partial<State> = {}): State {
  const t = { ...s, ...extra, alive: s.alive.filter((id) => id !== entry.out), log: [...s.log, entry] };
  const won = winner(t);
  return won ? enter(t, "over", { won }) : enter(t, next);
}

function endNight(s: State, rng: Rng): State {
  const { top } = count(s, living(s, "mafia"));
  const target = top.length > 1 ? top[Math.floor(rng() * top.length)] : (top[0] ?? null);
  const guarded = s.picks[living(s, "doctor")[0]] ?? null;
  const out = target === guarded || target === played(s, "barricade", s.day - 1)?.targets[0] ? null : target;
  const cop = living(s, "detective")[0];
  const seen = cop !== out && s.picks[cop];
  const checks = seen ? [...s.checks, { day: s.day, target: seen, mafia: isMafia(s, seen) }] : s.checks;
  const guesses = { ...s.guesses };
  for (const id of living(s, "citizen")) {
    const guess = s.picks[id];
    if (!guess) continue;
    const { hits, total } = guesses[id] ?? { hits: 0, total: 0 };
    guesses[id] = { hits: hits + Number(isMafia(s, guess)), total: total + 1 };
  }
  return resolve(s, { type: "night", day: s.day, out }, "day", { guarded, checks, guesses, trail: s.picks });
}

function endVote(s: State): State {
  const { tally, top } = count(s, s.alive, played(s, "double", s.day)?.by);
  const runoff = s.phase === "runoff";
  if (top.length > 1 && !runoff) return enter(s, "runoff", { tied: top });
  const t = resolve(s, { type: "vote", day: s.day, out: top.length === 1 ? top[0] : null, tally, runoff }, "verdict", { idle: s.acted ? 0 : s.idle + 1, acted: false });
  return t.idle >= IDLE_DAYS && !t.won ? { ...t, phase: "over" } : t;
}

/** Koniec fazy: z kompletem potwierdzeń albo po czasie, wtedy z tym, co już wybrano. */
function advance(s: State, rng: Rng): State {
  switch (s.phase) {
    case "deal": return pending(s).length ? enter(s, "over") : enter(s, "night", { day: 1 });
    case "night": return endNight(s, rng);
    case "day": return enter(s, "vote");
    case "vote":
    case "runoff": return endVote(s);
    case "verdict": return enter(s, "night", { day: s.day + 1 });
    case "over": return s;
  }
}

function mayPlay(s: State, id: string, card: Action, targets: string[]) {
  if (s.phase !== "day" || !s.alive.includes(id) || s.gone.includes(id) || !Object.hasOwn(s.cards, id) || s.cards[id] !== card) return false;
  if (new Set(targets).size !== targets.length || !targets.every((t) => s.players.includes(t))) return false;
  const [target] = targets;
  if (card === "immunity" || card === "double" || card === "amnesty") return targets.length === 0;
  if (card === "compare") return targets.length === 2 && targets.every((t) => t !== id && s.alive.includes(t));
  if (targets.length !== 1) return false;
  if (card === "revive") return !s.alive.includes(target) && !s.gone.includes(target);
  if (card === "barricade") return s.alive.includes(target);
  return target !== id && (card === "trace" || s.alive.includes(target));
}

function play(s: State, id: string, card: Action, targets: string[]): State {
  const [target] = targets;
  const { [id]: _, ...cards } = s.cards;
  const t: State = { ...s, cards, acted: true, plays: [...s.plays, { day: s.day, by: id, card, targets }] };
  const learn = (result: Partial<Known>): State => ({ ...t, known: { ...t.known, [id]: [...(t.known[id] ?? []), { day: s.day, card, targets, ...result }] } });
  switch (card) {
    case "peek": return learn({ role: s.roles[target] });
    case "trace": return learn({ pointed: s.trail[target] ?? null });
    case "compare": return learn({ same: isMafia(s, target) === isMafia(s, targets[1]) });
    case "steal": {
      const got = cards[target] ?? null;
      delete cards[target];
      if (got) cards[id] = got;
      return learn({ got });
    }
    case "revive": {
      const back = { ...t, alive: s.players.filter((p) => p === target || s.alive.includes(p)) };
      const won = winner(back);
      return won ? enter(back, "over", { won }) : back;
    }
    case "amnesty": return enter(t, "night", { day: s.day + 1, idle: 0, acted: false });
    default: return t;
  }
}

function mayPick(s: State, id: string, target: string) {
  if (!s.alive.includes(target)) return false;
  if (s.phase === "vote") return target !== id && target !== played(s, "immunity", s.day)?.by;
  if (s.phase === "runoff") return target !== id && s.tied.includes(target);
  if (s.phase !== "night") return false;
  if (s.roles[id] === "doctor") return target !== s.guarded;
  return target !== id && !(isMafia(s, id) && isMafia(s, target));
}

function isOver(s: State): GameResult | null {
  if (s.phase !== "over") return null;
  if (!s.won) return { stopped: true };
  const here = s.players.filter((id) => !s.gone.includes(id));
  const winners = here.filter((id) => isMafia(s, id) === (s.won === "mafia"));
  const rest = here.filter((id) => !winners.includes(id));
  if (!winners.length || !rest.length) return { stopped: true };
  return { winners, ranking: [...winners, ...rest], places: Object.fromEntries(here.map((id) => [id, winners.includes(id) ? 1 : winners.length + 1])) };
}

function turn(s: PublicState) {
  const seconds = {
    deal: DEAL_SECONDS, night: NIGHT_SECONDS, day: TALK_SECONDS + TALK_PLAYER_SECONDS * s.alive.length,
    vote: VOTE_SECONDS, runoff: RUNOFF_SECONDS, verdict: VERDICT_SECONDS, over: 0,
  }[s.phase];
  return { key: `${s.nonce}:${s.rev}`, seconds };
}

export const mafia = {
  id: "mafia", name: "Mafia", minPlayers: 7, maxPlayers: 15, stateVersion: 2,
  moveSchema, turn, isOver, waitingFor,
  setup(players, rng): State {
    const deck: Role[] = players.map((_, i) => (i < mafiaCount(players.length) ? "mafia" : "citizen"));
    deck[deck.length - 1] = "detective";
    deck[deck.length - 2] = "doctor";
    const dealt = shuffle(deck, rng);
    const owners = shuffle(players, rng).slice(0, cardCount(players.length));
    const actions = shuffle(ACTIONS, rng);
    return {
      nonce: Math.floor(rng() * 2 ** 31), rev: 0, phase: "deal", day: 0,
      players: [...players], alive: [...players], gone: [], done: [], tied: [], log: [], plays: [], won: null,
      roles: Object.fromEntries(players.map((id, i) => [id, dealt[i]])),
      picks: {}, guarded: null, checks: [], guesses: {}, known: {}, trail: {}, cards: Object.fromEntries(owners.map((id, i) => [id, actions[i]])), acted: false, idle: 0,
    };
  },
  validateMove(s, p, m, context = { source: "client" }) {
    if (s.phase === "over" || m.nonce !== s.nonce || m.rev !== s.rev) return false;
    if (m.type === "timeout") return context.source === "timeout" && waitingFor(s).includes(p);
    if (m.type === "play") return mayPlay(s, p, m.card, m.targets);
    if (!pending(s).includes(p)) return false;
    if (m.type === "ready") return s.phase === "deal" || s.phase === "day" || s.phase === "verdict";
    return mayPick(s, p, m.target);
  },
  applyMove(s, p, m, rng): State {
    if (m.type === "timeout") return advance(s, rng);
    if (m.type === "play") return play(s, p, m.card, m.targets);
    const t = { ...s, done: [...s.done, p], ...(m.type === "pick" && { picks: { ...s.picks, [p]: m.target }, acted: true }) };
    return pending(t).length ? t : advance(t, rng);
  },
  playerView(s, p): View {
    const { roles, picks: _, guarded, checks, guesses, cards, known, trail: ____, acted: __, idle: ___, ...view } = s;
    if (!s.players.includes(p) || s.gone.includes(p)) return view;
    const role = roles[p];
    return {
      ...view, role, card: cards[p] ?? null, known: known[p] ?? [],
      ...(role === "mafia" && { partners: s.players.filter((id) => id !== p && isMafia(s, id)) }),
      ...(role === "doctor" && { guarded }),
      ...(role === "detective" && { checks }),
      ...(s.phase === "over" && s.won && { roles, guesses }),
    };
  },
  leave(s, p, rng): State {
    if (s.phase === "over" || s.gone.includes(p) || !s.players.includes(p)) return s;
    const t = { ...s, gone: [...s.gone, p] };
    if (s.phase === "deal") return enter(t, "over");
    // Reszta mogła czekać już tylko na tę osobę. Przy pustym stole fazę kończy zegar.
    const present = t.alive.some((id) => !t.gone.includes(id));
    return present && !pending(t).length ? advance(t, rng) : t;
  },
  rejoin: (s, p): State => ({ ...s, gone: s.gone.filter((id) => id !== p) }),
  timeoutMove: (s, _p, _rng): Move => ({ type: "timeout", nonce: s.nonce, rev: s.rev }),
} satisfies GameDefinition<State, Move>;

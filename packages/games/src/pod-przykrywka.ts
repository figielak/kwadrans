import { z } from "zod";
import { type GameDefinition, type GameResult, normalize, shuffle } from "./core.ts";
import { PAIRS } from "./pod-przykrywka-dane.ts";

export const DEAL_SECONDS = 30;
/** Na jedno skojarzenie; mówiący zwykle kończy wcześniej. */
export const CLUE_SECONDS = 30;
/** Rozmowa: stała część i dodatek za każdą żywą osobę. */
export const TALK_SECONDS = 60;
export const TALK_PLAYER_SECONDS = 5;
export const VOTE_SECONDS = 30;
export const RUNOFF_SECONDS = 20;
export const GUESS_SECONDS = 45;
export const VERDICT_SECONDS = 10;
/** Tyle rund musi przetrwać mniejszość. */
export const ROUNDS = 5;
/** Od tylu osób Pusty może zastąpić jednego agenta. */
export const BLANK_FROM = 7;
/** Tyle kolejnych rund bez żadnego głosu przerywa partię. */
export const IDLE_ROUNDS = 2;
export const GUESS_MAX = 40;

export type Role = "majority" | "agent" | "blank";
/** `guess`: ktoś z mniejszości po odpadnięciu trafił w słowo większości i wygrywa sam. */
export type Won = "majority" | "minority" | "guess";
export type Phase = "deal" | "clues" | "talk" | "vote" | "runoff" | "guess" | "verdict" | "over";
/** Agenci razem z ewentualnym Pustym, który zastępuje jednego z nich. */
export const agentCount = (players: number) => (players < 7 ? 1 : players < 11 ? 2 : 3);

const stamp = { nonce: z.number().int(), rev: z.number().int() };
const moveSchema = z.discriminatedUnion("type", [
  z.object({ ...stamp, type: z.literal("ready") }),
  z.object({ ...stamp, type: z.literal("pick"), target: z.string().max(64) }),
  z.object({ ...stamp, type: z.literal("guess"), word: z.string().max(GUESS_MAX).refine((word) => word.trim() !== "") }),
  z.object({ ...stamp, type: z.literal("timeout") }),
]);
export type Move = z.infer<typeof moveSchema>;

/** Jawny wynik głosowania: kto odpadł, po której był stronie i jak rozłożyły się głosy, nigdy czyje. */
export type Entry = { round: number; out: string | null; side: Role | null; tally: Record<string, number>; runoff: boolean };

interface PublicState {
  nonce: number;
  /** Numer kroku: rośnie przy zmianie fazy i mówiącego, więc głosy w jednej fazie mogą nadejść naraz. */
  rev: number;
  phase: Phase;
  round: number;
  players: string[];
  alive: string[];
  gone: string[];
  /** Kto już potwierdził w tej fazie. */
  done: string[];
  /** Kolejka skojarzeń tej rundy i numer mówiącego. */
  order: string[];
  at: number;
  /** Remisujący w dogrywce. */
  tied: string[];
  log: Entry[];
  /** Jawny skład z początku partii. */
  agents: number;
  blank: boolean;
  /** Tryb „Agent wie”: każdy zna swoją stronę, a agent po odpadnięciu zgaduje. */
  aware: boolean;
  won: Won | null;
}
export type State = PublicState & {
  roles: Record<string, Role>;
  words: { majority: string; agent: string };
  picks: Record<string, string>;
  /** Strzały osób, które odpadły. Tajne do końca: pudło podpowiadałoby pozostałym, a agent, który zobaczyłby swoje słowo, poznałby swoją stronę. */
  guesses: Record<string, string>;
  idle: number;
};
export type View = PublicState & { word?: string | null; role?: Role; roles?: State["roles"]; words?: State["words"]; guesses?: State["guesses"] };

const wordOf = (s: State, id: string) => (s.roles[id] === "blank" ? null : s.words[s.roles[id] as "majority" | "agent"]);
/** Kto odpadł w ostatnim głosowaniu: w fazie strzału strzela, a po trafieniu wygrywa. */
const lastOut = (s: State) => s.log.at(-1)!.out!;

/** Obecni, na których potwierdzenie albo wybór jeszcze czekamy. */
function pending(s: State) {
  const ids = s.phase === "deal" ? s.players : s.phase === "clues" ? s.order.slice(s.at, s.at + 1) : s.phase === "guess" ? [lastOut(s)] : s.alive;
  return ids.filter((id) => !s.gone.includes(id) && !s.done.includes(id));
}

function waitingFor(s: State) {
  if (s.phase === "over") return [];
  const ids = pending(s);
  // Nikogo żywego nie ma przy stole: fazę kończy sam zegar.
  return ids.length ? ids : s.alive.slice(0, 1);
}

const enter = (s: State, phase: Phase, extra: Partial<State> = {}): State => ({ ...s, rev: s.rev + 1, done: [], picks: {}, tied: [], phase, ...extra });

/** Mówi najbliższa obecna osoba z kolejki, a po ostatniej zaczyna się rozmowa. */
function speak(s: State, from: number): State {
  const at = s.order.findIndex((id, i) => i >= from && !s.gone.includes(id));
  return at < 0 ? enter(s, "talk", { at: s.order.length }) : enter(s, "clues", { at });
}

/** Następna runda: zaczyna kolejna żywa osoba po tej, która zaczynała ostatnio. */
function nextRound(s: State): State {
  const from = s.players.indexOf(s.order[0]) + 1;
  const order = [...s.players.slice(from), ...s.players.slice(0, from)].filter((id) => s.alive.includes(id));
  return speak({ ...s, round: s.round + 1, order }, 0);
}

/** Po głosowaniu, a gdy ktoś ma strzał, po nim: koniec albo werdykt. */
function settle(s: State): State {
  if (s.idle >= IDLE_ROUNDS) return enter(s, "over");
  const minority = s.alive.filter((id) => s.roles[id] !== "majority").length;
  const won: Won | null = minority === 0 ? "majority" : minority * 2 >= s.alive.length || s.round >= ROUNDS ? "minority" : null;
  return won ? enter(s, "over", { won }) : enter(s, "verdict");
}

function endVote(s: State): State {
  const tally: Record<string, number> = {};
  for (const id of s.alive) if (s.picks[id]) tally[s.picks[id]] = (tally[s.picks[id]] ?? 0) + 1;
  const most = Math.max(0, ...Object.values(tally));
  const top = most ? s.players.filter((id) => tally[id] === most) : [];
  const runoff = s.phase === "runoff";
  if (top.length > 1 && !runoff) return enter(s, "runoff", { tied: top });
  const out = top.length === 1 ? top[0] : null;
  const side = out === null ? null : s.roles[out];
  const t: State = {
    ...s, alive: s.alive.filter((id) => id !== out), log: [...s.log, { round: s.round, out, side, tally, runoff }],
    // Dogrywka bierze się z głosów, więc runda z nią nie jest bezczynna.
    idle: runoff || most > 0 ? 0 : s.idle + 1,
  };
  return out !== null && (side === "blank" || (s.aware && side === "agent")) && !s.gone.includes(out) ? enter(t, "guess") : settle(t);
}

/** Koniec fazy: z kompletem potwierdzeń albo po czasie, wtedy z tym, co już jest. */
function advance(s: State): State {
  switch (s.phase) {
    case "deal": return s.done.length ? speak({ ...s, round: 1 }, 0) : enter(s, "over");
    case "clues": return speak(s, s.at + 1);
    case "talk": return enter(s, "vote");
    case "vote":
    case "runoff": return endVote(s);
    case "guess": return settle(s);
    case "verdict": return nextRound(s);
    case "over": return s;
  }
}

function isOver(s: State): GameResult | null {
  if (s.phase !== "over") return null;
  if (!s.won) return { stopped: true };
  const here = s.players.filter((id) => !s.gone.includes(id));
  const winners = here.filter((id) => (s.won === "guess" ? id === lastOut(s) : (s.roles[id] === "majority") === (s.won === "majority")));
  const rest = here.filter((id) => !winners.includes(id));
  if (!winners.length || !rest.length) return { stopped: true };
  return { winners, ranking: [...winners, ...rest], places: Object.fromEntries(here.map((id) => [id, winners.includes(id) ? 1 : winners.length + 1])) };
}

function turn(s: PublicState) {
  const seconds = {
    deal: DEAL_SECONDS, clues: CLUE_SECONDS, talk: TALK_SECONDS + TALK_PLAYER_SECONDS * s.alive.length, vote: VOTE_SECONDS,
    runoff: RUNOFF_SECONDS, guess: GUESS_SECONDS, verdict: VERDICT_SECONDS, over: 0,
  }[s.phase];
  return { key: `${s.nonce}:${s.rev}`, seconds };
}

export const podPrzykrywka = {
  id: "pod-przykrywka", name: "Pod przykrywką", minPlayers: 4, maxPlayers: 15, stateVersion: 1,
  modes: [
    { id: "klasyczny", name: "Klasyczny", hint: "Większość kontra agenci", default: true },
    { id: "swiadomy", name: "Agent wie", hint: "Zna swoją rolę, a gdy odpadnie, zgaduje słowo" },
    { id: "pusty", name: "Z Pustym", hint: `Od ${BLANK_FROM} osób: jedna nie dostaje słowa` },
  ],
  moveSchema, turn, isOver, waitingFor,
  setup(players, rng, mode): State {
    const blank = mode === "pusty" && players.length >= BLANK_FROM;
    const few = agentCount(players.length);
    const deck = shuffle(players.map((_, i): Role => (i >= few ? "majority" : blank && i === 0 ? "blank" : "agent")), rng);
    const pair = PAIRS[Math.floor(rng() * PAIRS.length)];
    const [majority, agent] = rng() < 0.5 ? pair : [pair[1], pair[0]];
    const starters = players.filter((_, i) => deck[i] !== "blank");
    const from = players.indexOf(starters[Math.floor(rng() * starters.length)]);
    return {
      nonce: Math.floor(rng() * 2 ** 31), rev: 0, phase: "deal", round: 0,
      players: [...players], alive: [...players], gone: [], done: [], order: [...players.slice(from), ...players.slice(0, from)], at: 0, tied: [], log: [],
      agents: few - Number(blank), blank, aware: mode === "swiadomy", won: null,
      roles: Object.fromEntries(players.map((id, i) => [id, deck[i]])), words: { majority, agent }, picks: {}, guesses: {}, idle: 0,
    };
  },
  validateMove(s, p, m, context = { source: "client" }) {
    if (s.phase === "over" || m.nonce !== s.nonce || m.rev !== s.rev) return false;
    if (m.type === "timeout") return context.source === "timeout" && waitingFor(s).includes(p);
    if (!pending(s).includes(p)) return false;
    if (m.type === "guess") return s.phase === "guess";
    if (m.type === "ready") return s.phase === "deal" || s.phase === "clues" || s.phase === "talk" || s.phase === "verdict";
    return m.target !== p && (s.phase === "vote" ? s.alive.includes(m.target) : s.phase === "runoff" && s.tied.includes(m.target));
  },
  applyMove(s, p, m, _rng): State {
    if (m.type === "timeout") return advance(s);
    if (m.type === "guess") {
      const t = { ...s, guesses: { ...s.guesses, [p]: m.word.trim() } };
      return normalize(m.word) === normalize(s.words.majority) ? enter(t, "over", { won: "guess" }) : settle(t);
    }
    const t = { ...s, done: [...s.done, p], ...(m.type === "pick" && { picks: { ...s.picks, [p]: m.target } }) };
    return pending(t).length ? t : advance(t);
  },
  playerView(s, p): View {
    const { roles, words, picks: _, guesses, idle: __, ...view } = s;
    if (!s.players.includes(p) || s.gone.includes(p)) return view;
    return { ...view, word: wordOf(s, p), ...(s.aware && { role: roles[p] }), ...(s.phase === "over" && s.won && { roles, words, guesses }) };
  },
  leave(s, p, _rng): State {
    if (s.phase === "over" || s.gone.includes(p) || !s.players.includes(p)) return s;
    const t = { ...s, gone: [...s.gone, p] };
    if (s.phase === "deal") return enter(t, "over");
    // Reszta mogła czekać już tylko na tę osobę. Przy pustym stole fazę kończy zegar.
    const present = t.alive.some((id) => !t.gone.includes(id));
    return present && !pending(t).length ? advance(t) : t;
  },
  rejoin: (s, p): State => ({ ...s, gone: s.gone.filter((id) => id !== p) }),
  timeoutMove: (s, _p, _rng): Move => ({ type: "timeout", nonce: s.nonce, rev: s.rev }),
} satisfies GameDefinition<State, Move>;

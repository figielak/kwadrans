import { z } from "zod";
import { rankPlaces, type Rng, shuffle } from "./core.ts";
import type { MemberId, PartyMember } from "./impreza.ts";
import { QUESTIONS } from "./kto-z-nas-dane.ts";

/**
 * „Kto z nas?”: gra całej sali imprezy, bez stołu i bez pokoju, więc nie jest `GameDefinition` (jak „Na ryby”).
 * Zasady to czyste funkcje: czas przychodzi z zewnątrz jako `now`, losowość z `rng`. Stan trzyma serwer, a na zewnątrz wychodzą tylko `view` i `tvView`.
 */
export const KTO_Z_NAS_ID = "kto-z-nas";
export const MIN_PLAYERS = 4;
export const MAX_PLAYERS = 30;
export const ROUNDS = 8;
export const QUESTION_SECONDS = 30;
export const REVEAL_SECONDS = 10;
/** Przy większym remisie na czele nikt nie ma punktu. */
export const MAX_LEADERS = 3;
/** Przy dwóch głosach każda z dwóch osób znałaby głos drugiej, więc takiego wyniku nie pokazujemy. */
export const MIN_VOTES = 3;
/** Zbiórka bez ruchu, porzucona gra i wynik na telefonach. */
export const LOBBY_MS = 10 * 60_000;
export const ABANDON_MS = 10 * 60_000;
export const OVER_MS = 30 * 60_000;
/** Tyle końcowa tabela zajmuje telewizor. */
export const TV_FINAL_MS = 20_000;
/** Podbij przy zmianie kształtu `State`: gra sprzed wdrożenia znika zamiast toczyć się dalej. */
export const STATE_VERSION = 1;

const MIXED = "mieszane";
export const CATEGORIES = [
  { id: "rozgrzewka", name: "Na rozgrzewkę", hint: "Lekkie pytania na początek." },
  { id: "absurdalne", name: "Absurdalne", hint: "Bez sensu i bez związku z życiem." },
  { id: "imprezowe", name: "Imprezowe", hint: "O tym, co dzieje się na imprezach." },
  { id: "bez-cenzury", name: "Bez cenzury", hint: "Wulgarne i o seksie, dla dorosłych." },
  { id: "sylwestrowe", name: "Sylwestrowe", hint: "O północy, postanowieniach i nowym roku." },
  { id: MIXED, name: "Mieszane", hint: "Ze wszystkich kategorii, także „Bez cenzury”." },
];

type Ballot = { vote: MemberId; guess: MemberId };
/** Wynik pytania do pokazania. `leaders` puste przy za dużym remisie (`tied`) albo za małej liczbie głosów. */
export interface Reveal {
  question: string;
  leaders: PartyMember[];
  /** Ile głosów ma każda osoba na czele. */
  count: number;
  /** Ile było ważnych głosów. */
  votes: number;
  /** Ile osób jest na czele. */
  tied: number;
}
export interface Row extends PartyMember {
  score: number;
  place: number;
  /** Punkty imprezy; dopisuje je serwer po zapisaniu wyniku. */
  points: number | null;
}
/** Przerwana przez prowadzącego, bo zostało za mało osób albo nikt nie odpowiadał. */
export type Stopped = "host" | "few" | "idle";

export interface State {
  id: string;
  phase: "lobby" | "question" | "reveal" | "over";
  category: string;
  /** Prowadzi: wybiera kategorię, zaczyna i może przerwać. */
  host: MemberId;
  /** W kolejności dołączenia. */
  players: PartyMember[];
  questions: string[];
  round: number;
  /** Odpowiedzi na trwające pytanie; po jego końcu znikają. */
  ballots: Record<MemberId, Ballot>;
  /** Kto trafił w ostatnim pytaniu; bez wpisu: nie odpowiadał. Każdy widzi tylko swoje. */
  hits: Record<MemberId, boolean>;
  scores: Record<MemberId, number>;
  /** Kto odpowiedział choć raz; tylko ci wchodzą do wyniku. */
  active: MemberId[];
  reveal: Reveal | null;
  /** Koniec pytania albo odsłony. */
  deadline: number | null;
  startedAt: number | null;
  changedAt: number;
  stopped: Stopped | null;
  rows: Row[];
}

export type Refusal = "phase" | "forbidden" | "few" | "full" | "unknown" | "late";

const member = z.number().int().positive();
const category = z.enum(CATEGORIES.map((c) => c.id) as [string, ...string[]]);
/** Treść z telefonu; `id` mówi, której gry dotyczy ruch, żeby spóźniony nie trafił w następną. */
export const actionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("open"), category }),
  z.object({ type: z.literal("join"), id: z.string() }),
  z.object({ type: z.literal("leave"), id: z.string() }),
  z.object({ type: z.literal("category"), id: z.string(), category }),
  z.object({ type: z.literal("start"), id: z.string() }),
  z.object({ type: z.literal("vote"), id: z.string(), round: z.number().int().min(0).max(ROUNDS - 1), vote: member, guess: member }),
  z.object({ type: z.literal("stop"), id: z.string() }),
]);
export type Action = z.infer<typeof actionSchema>;

/** Osiem pytań: najpierw nowe dla tej imprezy, potem te, które padły najdawniej (`used` od najstarszego). „Mieszane” bierze z kategorii po kolei. */
export function draw(category: string, used: readonly string[], rng: Rng): string[] {
  const pools = category === MIXED ? shuffle(Object.values(QUESTIONS), rng) : [QUESTIONS[category]];
  const ordered = pools.map((pool) => [...shuffle(pool.filter((q) => !used.includes(q)), rng), ...used.filter((q) => pool.includes(q))]);
  return shuffle(Array.from({ length: ROUNDS }, (_, i) => ordered[i % ordered.length][Math.floor(i / ordered.length)]), rng);
}

export function open(id: string, host: PartyMember, category: string, now: number): State {
  return {
    id, phase: "lobby", category, host: host.id, players: [{ id: host.id, nick: host.nick }], questions: [], round: 0, ballots: {}, hits: {}, scores: {}, active: [],
    reveal: null, deadline: null, startedAt: null, changedAt: now, stopped: null, rows: [],
  };
}

const has = (state: State, id: MemberId) => state.players.some((p) => p.id === id);

export function join(state: State, { id, nick }: PartyMember, now: number): State | Refusal {
  if (state.phase !== "lobby") return "phase";
  if (has(state, id)) return state;
  if (state.players.length >= MAX_PLAYERS) return "full";
  return { ...state, players: [...state.players, { id, nick }], changedAt: now };
}

export function choose(state: State, by: MemberId, category: string, now: number): State | Refusal {
  if (state.phase !== "lobby") return "phase";
  return by === state.host ? { ...state, category, changedAt: now } : "forbidden";
}

export function start(state: State, by: MemberId, used: readonly string[], rng: Rng, now: number): State | Refusal {
  if (state.phase !== "lobby") return "phase";
  if (by !== state.host) return "forbidden";
  if (state.players.length < MIN_PLAYERS) return "few";
  return ask({ ...state, questions: draw(state.category, used, rng), scores: Object.fromEntries(state.players.map((p) => [p.id, 0])), startedAt: now }, 0, now);
}

/** Pytanie ma pełny czas od chwili, w której je pokazujemy, także po przestoju serwera. */
const ask = (state: State, round: number, now: number): State => ({ ...state, phase: "question", round, ballots: {}, hits: {}, reveal: null, deadline: now + QUESTION_SECONDS * 1000, changedAt: now });

/** Odpowiedź albo jej poprawka; komplet kończy pytanie od razu. */
export function vote(state: State, by: MemberId, { round, vote, guess }: Ballot & { round: number }, now: number): State | Refusal {
  if (state.phase !== "question" || round !== state.round || now >= state.deadline!) return "late";
  if (![by, vote, guess].every((id) => has(state, id))) return "unknown";
  return closeIfDone({ ...state, ballots: { ...state.ballots, [by]: { vote, guess } } }, now);
}

const closeIfDone = (state: State, now: number) => (state.players.every((p) => p.id in state.ballots) ? close(state, now) : state);

/** Koniec pytania: z głosów zostaje tylko wynik zbiorczy i to, kto trafił. */
function close(state: State, now: number): State {
  const { players, ballots } = state;
  const counts = new Map<MemberId, number>();
  for (const { vote } of Object.values(ballots)) if (has(state, vote)) counts.set(vote, (counts.get(vote) ?? 0) + 1);
  const votes = [...counts.values()].reduce((sum, n) => sum + n, 0);
  const count = votes < MIN_VOTES ? 0 : Math.max(...counts.values());
  const top = count ? players.filter((p) => counts.get(p.id) === count) : [];
  const leaders = top.length <= MAX_LEADERS ? top : [];
  const answered = players.filter((p) => p.id in ballots);
  const hits = Object.fromEntries(answered.map((p) => [p.id, leaders.some((leader) => leader.id === ballots[p.id].guess)]));
  return {
    ...state, phase: "reveal", ballots: {}, hits,
    scores: Object.fromEntries(players.map((p) => [p.id, (state.scores[p.id] ?? 0) + (hits[p.id] ? 1 : 0)])),
    active: [...new Set([...state.active, ...answered.map((p) => p.id)])],
    reveal: { question: state.questions[state.round], leaders, count, votes, tied: top.length },
    deadline: now + REVEAL_SECONDS * 1000, changedAt: now,
  };
}

const end = (state: State, now: number, stopped: Stopped | null, rows: Row[] = []): State => ({ ...state, phase: "over", ballots: {}, hits: {}, reveal: null, deadline: null, changedAt: now, stopped, rows });

function finish(state: State, now: number): State {
  const people = state.players.filter((p) => state.active.includes(p.id));
  if (people.length < 2) return end(state, now, "idle");
  const places = rankPlaces(people.map((p) => String(p.id)), state.scores, (a, b) => b - a);
  const rows = people.map(({ id, nick }) => ({ id, nick, score: state.scores[id], place: places[id], points: null }));
  return end(state, now, null, rows.sort((a, b) => a.place - b.place));
}

/** Upływ czasu, najwyżej jeden krok naraz; bez zmiany oddaje ten sam obiekt. Woła go każde pytanie o stan, więc gra nie potrzebuje zegara na serwerze. */
export function tick(state: State, now: number): State {
  if (state.deadline === null || now < state.deadline) return state;
  // Ostatnia odsłona ma już komplet punktów, więc jej wynik nie przepada nawet po długiej ciszy.
  if (state.phase === "reveal" && state.round === ROUNDS - 1) return finish(state, now);
  if (now > state.deadline + ABANDON_MS) return end(state, now, "idle");
  return state.phase === "question" ? close(state, now) : ask(state, state.round + 1, now);
}

/** Wyjście własne, usunięcie z imprezy albo zwolnienie nicku. Głosy oddane na tę osobę przepadają dopiero przy liczeniu, więc nie widać, ile ich było. */
export function leave(state: State, id: MemberId, now: number): State {
  if (!has(state, id)) return state;
  const players = state.players.filter((p) => p.id !== id);
  const ballots = { ...state.ballots };
  delete ballots[id];
  const next: State = { ...state, players, ballots, host: state.host === id ? (players[0]?.id ?? id) : state.host };
  if (state.phase === "over") return { ...next, rows: state.rows.filter((row) => row.id !== id) };
  if (state.phase === "lobby") return next;
  if (players.length < MIN_PLAYERS) return end(next, now, "few");
  return state.phase === "question" ? closeIfDone(next, now) : next;
}

export function stop(state: State, by: MemberId, admin: boolean, now: number): State | Refusal {
  if (state.phase === "over") return "phase";
  return admin || by === state.host ? end(state, now, "host") : "forbidden";
}

/** Czy stan można już wyrzucić: pusta albo porzucona zbiórka i stary wynik. */
export const isExpired = ({ phase, players, changedAt }: State, now: number) =>
  phase === "lobby" ? players.length === 0 || now - changedAt > LOBBY_MS : phase === "over" && now - changedAt > OVER_MS;

/** To, co widzi jeden telefon. Cudzych punktów w trakcie nie ma: przyrost po pytaniu zdradzałby typ. */
export interface View {
  id: string;
  me: MemberId;
  phase: State["phase"];
  category: string;
  host: MemberId;
  players: PartyMember[];
  joined: boolean;
  round: number;
  rounds: number;
  msLeft: number | null;
  question: string | null;
  mine: Ballot | null;
  /** Ile osób odpowiedziało, bez nicków. */
  answered: number;
  total: number;
  reveal: Reveal | null;
  /** Mój typ w ostatnim pytaniu; null, gdy nie odpowiadałem. */
  hit: boolean | null;
  score: number;
  stopped: Stopped | null;
  rows: Row[];
}

export function view(state: State, me: MemberId, now: number): View {
  const joined = has(state, me);
  return {
    id: state.id, me, phase: state.phase, category: state.category, host: state.host, players: state.players, joined, round: state.round, rounds: ROUNDS,
    msLeft: state.deadline === null ? null : Math.max(0, state.deadline - now),
    question: joined && state.phase === "question" ? state.questions[state.round] : null,
    mine: state.ballots[me] ?? null,
    answered: Object.keys(state.ballots).length, total: state.players.length,
    reveal: joined ? state.reveal : null,
    hit: joined ? (state.hits[me] ?? null) : null,
    score: joined ? (state.scores[me] ?? 0) : 0,
    stopped: state.stopped, rows: state.rows,
  };
}

/** Kafel gry na sali: bez pytania i bez wyniku. */
export interface Tile {
  id: string;
  phase: State["phase"];
  host: string;
  players: number;
  round: number;
  rounds: number;
  joined: boolean;
}
export const tile = (state: State, me: MemberId): Tile => ({
  id: state.id, phase: state.phase, host: state.players.find((p) => p.id === state.host)?.nick ?? "", players: state.players.length, round: state.round, rounds: ROUNDS, joined: has(state, me),
});

/** Telewizor: wyłącznie wyniki. Poza odsłoną i świeżym końcem gry null. */
export type TvView = { kind: "reveal"; id: string; round: number; rounds: number; reveal: Reveal } | { kind: "final"; id: string; rows: Row[] };
export function tvView(state: State, now: number): TvView | null {
  if (state.phase === "reveal" && state.reveal) return { kind: "reveal", id: state.id, round: state.round, rounds: ROUNDS, reveal: state.reveal };
  if (state.phase === "over" && !state.stopped && now - state.changedAt <= TV_FINAL_MS) return { kind: "final", id: state.id, rows: state.rows };
  return null;
}

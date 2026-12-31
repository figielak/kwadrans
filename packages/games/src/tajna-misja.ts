import { z } from "zod";
import { rankPlaces, type Rng, shuffle } from "./core.ts";
import type { MemberId, PartyMember } from "./impreza.ts";
import { MISSIONS } from "./tajna-misja-dane.ts";

/**
 * „Tajna misja”: gra w tle całej imprezy, bez stołu i bez pokoju, więc nie jest `GameDefinition` (jak „Kto z nas?”).
 * Zasady to czyste funkcje: czas przychodzi jako `now`, losowość z `rng`. Stan trzyma serwer, a na zewnątrz wychodzą tylko `view`, `tile` i `tvView`.
 * O kolejności zgłoszeń i demaskowania decyduje kolejność wywołań na serwerze.
 */
export const TAJNA_MISJA_ID = "tajna-misja";
export const MIN_PLAYERS = 5;
export const MAX_PLAYERS = 30;
/** Gdy zostaje mniej osób, nie ma już kogo szukać i od razu jest finał. */
export const MIN_LEFT = 3;
export const MISSIONS_EACH = 3;
/** Prawdziwe zadanie i dwa zmyślone. */
export const OPTIONS = 3;
/** Próby demaskowania na cały wieczór. */
export const TRIES = 3;
export const DONE_POINTS = 2;
export const HIT_POINTS = 1;
/** Tyle końcowa tabela zajmuje telewizor. */
export const TV_FINAL_MS = 20_000;
/** Podbij przy zmianie kształtu `State`: gra sprzed wdrożenia znika zamiast toczyć się dalej. */
export const STATE_VERSION = 1;

interface Mission {
  text: string;
  /** Stała lista dla wszystkich, którzy wskażą tę osobę: inne zmyślone zadania pozwoliłyby odsiać prawdziwe. */
  options: string[];
  /** Pierwsze `open` to bieżące zadanie, dalszych jego właściciel jeszcze nie widzi. */
  status: "open" | "reported" | "confirmed" | "refused" | "burned";
  witness: MemberId | null;
  /** Kto zdemaskował. */
  caught: MemberId | null;
}
interface Player extends PartyMember {
  /** Wyjście z gry; nick zostaje, bo stoi przy cudzych zadaniach. */
  gone: boolean;
  missions: Mission[];
  /** Zaczęta próba: osoba już wskazana, zadanie jeszcze nie. Ważna, dopóki to zadanie jest bieżące. */
  probe: { target: MemberId; mission: number } | null;
}
export interface Row extends PartyMember {
  score: number;
  place: number;
  /** Punkty imprezy; dopisuje je serwer po zapisaniu wyniku. */
  points: number | null;
}
/** Odwołana zbiórka albo finał, w którym grała najwyżej jedna osoba. */
export type Stopped = "host" | "idle";

export interface State {
  id: string;
  phase: "lobby" | "playing" | "over";
  /** Prowadzi: zaczyna i ogłasza finał. */
  host: MemberId;
  /** W kolejności dołączenia, razem z osobami, które wyszły. */
  players: Player[];
  /** Wszystkie rozdane zadania, żeby następne osoby dostawały nowe. */
  dealt: string[];
  accusations: { by: MemberId; target: MemberId; mission: number; pick: number; hit: boolean }[];
  startedAt: number | null;
  changedAt: number;
  stopped: Stopped | null;
  rows: Row[];
}

export type Refusal = "phase" | "forbidden" | "few" | "full" | "left" | "unknown" | "witness" | "done" | "tries" | "tried" | "protected";

const member = z.number().int().positive();
const id = z.string();
const index = (count: number) => z.number().int().min(0).max(count - 1);
/** Treść z telefonu; `id` mówi, której gry dotyczy ruch, a numery zadań i prób robią z powtórki ruch bez skutku. */
export const actionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("open") }),
  z.object({ type: z.literal("join"), id }),
  z.object({ type: z.literal("leave"), id }),
  z.object({ type: z.literal("start"), id }),
  z.object({ type: z.literal("end"), id }),
  z.object({ type: z.literal("report"), id, mission: index(MISSIONS_EACH), witness: member }),
  z.object({ type: z.literal("answer"), id, player: member, mission: index(MISSIONS_EACH), ok: z.boolean() }),
  z.object({ type: z.literal("probe"), id, target: member }),
  z.object({ type: z.literal("accuse"), id, attempt: index(TRIES), pick: index(OPTIONS) }),
]);
export type Action = z.infer<typeof actionSchema>;

const here = (state: State) => state.players.filter((p) => !p.gone);
const find = (state: State, who: MemberId) => state.players.find((p) => p.id === who && !p.gone);
const nickOf = (state: State, who: MemberId | null) => state.players.find((p) => p.id === who)?.nick ?? null;
const openAt = (player: Player) => player.missions.findIndex((m) => m.status === "open");
const leads = (state: State, who: MemberId, admin: boolean) => admin || state.host === who;
const attemptsOf = (state: State, who: MemberId) => state.accusations.filter((a) => a.by === who);
const change = (state: State, who: MemberId, patch: Partial<Player>, now = state.changedAt): State => ({ ...state, changedAt: now, players: state.players.map((p) => (p.id === who ? { ...p, ...patch } : p)) });
const setMission = (state: State, player: Player, at: number, patch: Partial<Mission>) => change(state, player.id, { missions: player.missions.map((m, i) => (i === at ? { ...m, ...patch } : m)) });
/** Zaczęta próba, którą da się jeszcze dokończyć: zgłoszone, spalone i porzucone zadania są już poza zasięgiem. */
function probed(state: State, player: Player) {
  const target = player.probe && find(state, player.probe.target);
  const mission = target?.missions[player.probe!.mission];
  return target && mission?.status === "open" ? { target, mission } : null;
}
const scoreOf = (state: State, player: Player) =>
  player.missions.filter((m) => m.status === "confirmed").length * DONE_POINTS + attemptsOf(state, player.id).filter((a) => a.hit).length * HIT_POINTS;

/** Zadania dla jednej osoby: najpierw te, które padły najrzadziej. */
function deal(state: State, who: MemberId, rng: Rng): State {
  const times = new Map<string, number>();
  for (const text of state.dealt) times.set(text, (times.get(text) ?? 0) + 1);
  const texts = shuffle(MISSIONS, rng).sort((a, b) => (times.get(a) ?? 0) - (times.get(b) ?? 0)).slice(0, MISSIONS_EACH);
  const fakes = shuffle(MISSIONS.filter((text) => !texts.includes(text)), rng);
  const missions = texts.map((text, i): Mission => ({
    text, options: shuffle([text, ...fakes.slice(i * (OPTIONS - 1), (i + 1) * (OPTIONS - 1))], rng), status: "open", witness: null, caught: null,
  }));
  return { ...change(state, who, { missions }), dealt: [...state.dealt, ...texts] };
}

const player = ({ id, nick }: PartyMember): Player => ({ id, nick, gone: false, missions: [], probe: null });

export const open = (id: string, host: PartyMember, now: number): State => ({
  id, phase: "lobby", host: host.id, players: [player(host)], dealt: [], accusations: [], startedAt: null, changedAt: now, stopped: null, rows: [],
});

export function join(state: State, who: PartyMember, rng: Rng, now: number): State | Refusal {
  if (state.phase === "over") return "phase";
  if (find(state, who.id)) return state;
  // Powrót dałby nowe zadania i nowe próby.
  if (state.players.some((p) => p.id === who.id)) return "left";
  if (here(state).length >= MAX_PLAYERS) return "full";
  const next = { ...state, players: [...state.players, player(who)], changedAt: now };
  return state.phase === "playing" ? deal(next, who.id, rng) : next;
}

export function start(state: State, by: MemberId, admin: boolean, rng: Rng, now: number): State | Refusal {
  if (state.phase !== "lobby") return "phase";
  if (!leads(state, by, admin)) return "forbidden";
  if (state.players.length < MIN_PLAYERS) return "few";
  return state.players.reduce<State>((next, p) => deal(next, p.id, rng), { ...state, phase: "playing" as const, startedAt: now, changedAt: now });
}

/** Zgłoszenie bieżącego zadania; to samo zadanie drugi raz tylko wtedy, gdy świadek wyszedł z gry. */
export function report(state: State, by: MemberId, { mission: at, witness }: { mission: number; witness: MemberId }): State | Refusal {
  if (state.phase !== "playing") return "phase";
  const me = find(state, by);
  if (!me) return "unknown";
  const mission = me.missions[at];
  if (mission.status === "reported" && mission.witness === witness) return state;
  const lost = mission.status === "reported" && !find(state, mission.witness!);
  if (at !== openAt(me) && !lost) return "done";
  if (witness === by || !find(state, witness)) return "witness";
  return setMission(state, me, at, { status: "reported", witness });
}

export function answer(state: State, by: MemberId, { player: who, mission: at, ok }: { player: MemberId; mission: number; ok: boolean }): State | Refusal {
  if (state.phase !== "playing") return "phase";
  const them = find(state, who);
  const mission = them?.missions[at];
  if (!find(state, by) || !them || !mission || mission.witness !== by) return "unknown";
  const status = ok ? "confirmed" : "refused";
  if (mission.status === status) return state;
  return mission.status === "reported" ? setMission(state, them, at, { status }) : "done";
}

/** Początek próby: wskazana osoba jest już przesądzona, a trzy zadania widać do chwili wyboru. */
export function probe(state: State, by: MemberId, target: MemberId): State | Refusal {
  if (state.phase !== "playing") return "phase";
  const me = find(state, by);
  const them = find(state, target);
  if (!me || !them || by === target) return "unknown";
  const running = probed(state, me);
  if (running) return running.target.id === target ? state : "phase";
  const made = attemptsOf(state, by);
  if (made.length >= TRIES) return "tries";
  const at = openAt(them);
  if (at < 0) return "protected";
  if (made.some((a) => a.target === target && a.mission === at)) return "tried";
  return change(state, by, { probe: { target, mission: at } });
}

/** Wybór zadania. `attempt` to numer mojej próby, więc powtórzone żądanie nie zużywa następnej. */
export function accuse(state: State, by: MemberId, { attempt, pick }: { attempt: number; pick: number }): State | Refusal {
  if (state.phase !== "playing") return "phase";
  const me = find(state, by);
  if (!me) return "unknown";
  const made = attemptsOf(state, by);
  if (attempt < made.length && made[attempt].pick === pick) return state;
  if (attempt !== made.length) return "phase";
  const running = probed(state, me);
  if (!running) return "protected";
  const { target, mission } = running;
  const at = me.probe!.mission;
  const hit = mission.options[pick] === mission.text;
  const next = { ...change(state, by, { probe: null }), accusations: [...state.accusations, { by, target: target.id, mission: at, pick, hit }] };
  return hit ? setMission(next, target, at, { status: "burned", caught: by }) : next;
}

/** Wyjście własne albo usunięcie z imprezy. Punkty innych zostają, prośby tej osoby znikają razem z jej zadaniami. */
export function leave(state: State, who: MemberId, now: number): State {
  if (!find(state, who)) return state;
  const left = state.phase === "lobby"
    ? { ...state, players: state.players.filter((p) => p.id !== who), changedAt: now }
    : { ...change(state, who, { gone: true, missions: [], probe: null }, now), rows: state.rows.filter((row) => row.id !== who) };
  const next = { ...left, host: state.host === who ? (here(left)[0]?.id ?? who) : state.host };
  return state.phase === "playing" && here(next).length < MIN_LEFT ? finish(next, now) : next;
}

/** Finał. Do wyniku wchodzi, kto cokolwiek zgłosił albo zgadywał; samo dołączenie nie daje punktu imprezy. */
export function finish(state: State, now: number): State {
  const active = here(state).filter((p) => p.missions.some((m) => m.witness !== null) || attemptsOf(state, p.id).length > 0);
  const over: State = { ...state, phase: "over", changedAt: now };
  if (active.length < 2) return { ...over, stopped: "idle" };
  const scores = Object.fromEntries(active.map((p) => [p.id, scoreOf(state, p)]));
  const places = rankPlaces(active.map((p) => String(p.id)), scores, (a, b) => b - a);
  const rows = active.map(({ id, nick }) => ({ id, nick, score: scores[id], place: places[id], points: null }));
  return { ...over, rows: rows.sort((a, b) => a.place - b.place) };
}

/** Finał na życzenie, a przed startem odwołanie zbiórki. */
export function end(state: State, by: MemberId, admin: boolean, now: number): State | Refusal {
  if (state.phase === "over") return "phase";
  if (!leads(state, by, admin)) return "forbidden";
  return state.phase === "playing" ? finish(state, now) : { ...state, phase: "over", stopped: "host", changedAt: now };
}

export interface PastMission {
  n: number;
  text: string;
  status: "reported" | "confirmed" | "refused" | "burned";
  /** Świadek albo osoba, która zdemaskowała. */
  who: string | null;
  /** Świadek wyszedł z gry: trzeba wskazać innego. */
  lost: boolean;
}
export interface Revealed extends PartyMember {
  /** `unconfirmed` nie mówi, czy świadek odmówił, czy nie zdążył. */
  missions: { text: string; result: "confirmed" | "unconfirmed" | "burned" | "open"; who: string | null }[];
}

/** To, co widzi jeden telefon. Cudzych punktów w trakcie nie ma: przyrost zdradzałby, komu się udało. */
export interface View {
  id: string;
  me: MemberId;
  phase: State["phase"];
  host: MemberId;
  /** Mogę zacząć i ogłosić finał. */
  leads: boolean;
  joined: boolean;
  /** Moje wyjście z tej gry; powrotu nie ma. */
  left: boolean;
  players: PartyMember[];
  mission: { n: number; text: string } | null;
  past: PastMission[];
  /** Kto prosi mnie o potwierdzenie. */
  asks: { player: PartyMember; mission: number; text: string }[];
  /** Ile prób mi zostało, razem z zaczętą. */
  tries: number;
  attempts: { nick: string; hit: boolean }[];
  probe: { target: MemberId; nick: string; options: string[] } | null;
  /** Kto uciekł mojej zaczętej próbie; próba wróciła. */
  slipped: string | null;
  score: number;
  /** Ile zgłoszeń czeka na odpowiedź; tylko dla osoby, która może ogłosić finał. */
  pending: number | null;
  stopped: Stopped | null;
  rows: Row[];
  /** Zadania grających, dopiero po finale. */
  reveal: Revealed[] | null;
}

const asksOf = (state: State, me: MemberId): View["asks"] =>
  state.phase !== "playing" ? [] : here(state).flatMap(({ id, nick, missions }) => missions.flatMap((m, mission) => (m.status === "reported" && m.witness === me ? [{ player: { id, nick }, mission, text: m.text }] : [])));

function revealed(state: State): Revealed[] {
  return here(state).map((p) => {
    const at = openAt(p);
    return {
      id: p.id, nick: p.nick,
      missions: p.missions.slice(0, at < 0 ? undefined : at + 1).map(({ text, status, witness, caught }) => ({
        text,
        result: status === "reported" || status === "refused" ? ("unconfirmed" as const) : status,
        who: nickOf(state, status === "confirmed" ? witness : caught),
      })),
    };
  });
}

export function view(state: State, me: MemberId, admin = false): View {
  const mine = find(state, me);
  const playing = state.phase === "playing";
  const at = mine && playing ? openAt(mine) : -1;
  const probing = mine && playing ? probed(state, mine) : null;
  const attempts = attemptsOf(state, me);
  const lead = leads(state, me, admin);
  return {
    id: state.id, me, phase: state.phase, host: state.host, leads: lead,
    joined: !!mine, left: !mine && state.players.some((p) => p.id === me),
    players: here(state).map(({ id, nick }) => ({ id, nick })),
    mission: at < 0 ? null : { n: at, text: mine!.missions[at].text },
    past: (mine?.missions ?? []).flatMap(({ text, status, witness, caught }, n) =>
      status === "open" ? [] : [{ n, text, status, who: nickOf(state, caught ?? witness), lost: status === "reported" && !find(state, witness!) }]),
    asks: mine ? asksOf(state, me) : [],
    tries: TRIES - attempts.length,
    attempts: mine ? attempts.map((a) => ({ nick: nickOf(state, a.target)!, hit: a.hit })) : [],
    probe: probing && { target: probing.target.id, nick: probing.target.nick, options: probing.mission.options },
    slipped: playing && mine?.probe && !probing ? nickOf(state, mine.probe.target) : null,
    score: mine ? scoreOf(state, mine) : 0,
    pending: playing && lead ? here(state).flatMap((p) => p.missions).filter((m) => m.status === "reported").length : null,
    stopped: state.stopped, rows: state.rows,
    reveal: state.phase === "over" && !state.stopped && mine ? revealed(state) : null,
  };
}

/** Kafel gry na sali: bez zadań i bez wyniku. */
export interface Tile {
  id: string;
  phase: State["phase"];
  host: string;
  players: number;
  joined: boolean;
  /** Ile osób czeka na moje potwierdzenie. */
  asks: number;
  stopped: boolean;
}
export const tile = (state: State, me: MemberId): Tile => ({
  id: state.id, phase: state.phase, host: nickOf(state, state.host) ?? "", players: here(state).length, joined: !!find(state, me), asks: asksOf(state, me).length, stopped: state.stopped !== null,
});

/** Telewizor: wyłącznie wynik, przez chwilę po finale. */
export type TvView = { id: string; rows: Row[] };
export const tvView = (state: State, now: number): TvView | null =>
  state.phase === "over" && !state.stopped && now - state.changedAt <= TV_FINAL_MS ? { id: state.id, rows: state.rows } : null;

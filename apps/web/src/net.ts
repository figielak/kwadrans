import { Client, type Room } from "@colyseus/sdk";
import type { LocalMatch } from "./games/czolkoLokalna.ts";
import type { tajnaMisja, Duel, HistoryRow, Insights, LocalRow, LocalTurn, PartyAdminAction, PartySummary, PartyTvView, PartyView, Profile, RecordRow, Report, RoomView, RybyTileView, SOLO_SOURCES } from "@kwadrans/games";
import { cleanLook } from "@kwadrans/games";
import { gameInLink, pageBefore } from "./link.ts";

type SoloSource = (typeof SOLO_SOURCES)[number];
import { type Answer, currentParty, dropParty, type HallAnswer, keepParty, leaveParty, linkWins, placeOf, recentParty, type SavedParty } from "./party.ts";
import { RESUME_WAIT_MS, resume } from "./resume.ts";

// W dev serwer gry stoi obok Vite na tym samym hoście (działa też z telefonu w LAN). Inny port niż 2567: `VITE_SERVER_PORT`.
const serverUrl = import.meta.env.DEV ? `http://${location.hostname}:${import.meta.env.VITE_SERVER_PORT ?? 2567}` : location.origin;
const client = new Client(serverUrl);

export interface RankingRow {
  nick: string;
  wins: number;
  played: number;
}

/** Ranking po nicku dla każdej gry; null, gdy serwer nie odpowie. */
export const fetchRanking = (): Promise<Record<string, RankingRow[]> | null> =>
  fetch(`${serverUrl}/api/stats`)
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);

/** Rekordy mini-gier: wszyscy gracze każdej gry, od najlepszego; null, gdy serwer nie odpowie (to nie to samo co brak wyników). */
export const fetchRecords = (): Promise<Record<string, RecordRow[]> | null> =>
  local
    ? Promise.resolve(null)
    : fetch(`${serverUrl}/api/records`)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);

/** Partia, w której padł rekord gry (stan z `soloState`), null bez zapisanej partii albo false, gdy serwer nie odpowie. */
export const fetchTopRecord = (gameId: string): Promise<unknown> =>
  fetch(`${serverUrl}/api/records/${gameId}/top`)
    .then((r) => (r.ok ? r.json() : false))
    .catch(() => false);

/** Wyzwanie dnia: gra na dziś i dzisiejsze wyniki, od najlepszego; przy błędzie null (kafel się nie pokaże). */
/** Wyzwanie dnia: gra, ranking pierwszych prób i (z nickiem) seria dni gracza. */
export type Daily = { gameId: string; rows: RecordRow[]; me: { streak: number; total: number } | null };

export const fetchDaily = (nick?: string | null): Promise<Daily | null> =>
  fetch(`${serverUrl}/api/daily${nick ? `?nick=${encodeURIComponent(nick)}` : ""}`)
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);

/** Co nowego w „Na ryby”; null dla gościa i przy błędzie. Adres względny, bo gracza rozpoznaje ciasteczko tej strony. */
export const fetchRybyTile = (): Promise<RybyTileView | null> =>
  fetch("/api/ryby/tile")
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);

/** Pojedynki osób z pokoju (nicki, do 6), opcjonalnie w jednej grze; null, gdy serwer nie odpowie. */
export const fetchDuels = (nicks: string[], game?: string | null): Promise<Duel[] | null> =>
  local ? Promise.resolve(null) : fetch(`${serverUrl}/api/duels?${new URLSearchParams([...nicks.map((n) => ["n", n]), ...(game ? [["game", game]] : [])])}`)
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);

/** Profil gracza po nicku; null, gdy nick nie ma partii, false, gdy serwer nie odpowie. */
export const fetchProfile = (nick: string): Promise<Profile | null | false> =>
  fetch(`${serverUrl}/api/profile/${encodeURIComponent(nick)}`)
    .then((r) => (r.ok ? r.json() : r.status === 404 ? null : false))
    .catch(() => false);

/** Strona historii partii (20, od najnowszej); `before` to id ostatniej pokazanej. Przy błędzie null. */
export const fetchHistory = (nick: string, before?: number): Promise<HistoryRow[] | null> =>
  fetch(`${serverUrl}/api/profile/${encodeURIComponent(nick)}/history${before ? `?przed=${before}` : ""}`)
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);

/** Raport gier z ostatnich `days` dni (0: całość); przy błędzie null. */
export const fetchReport = (days: number): Promise<(Report & { insights: Insights }) | null> =>
  fetch(`${serverUrl}/api/report?dni=${days}`)
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);

/** Do których z podanych pokoi da się teraz wejść: kod → liczba połączonych graczy. */
export const fetchRooms = (codes: string[]): Promise<Record<string, number>> =>
  fetch(`${serverUrl}/api/rooms?kody=${codes.join()}`)
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}));

// Tryb testowy (/dev): każda ramka ma swój slot z adresu (`?dev=2`), więc własny token i nick.
const slot = import.meta.env.DEV ? (new URLSearchParams(location.search).get("dev") ?? "") : "";
const TOKEN_KEY = `mg.token${slot}`;
const NICK_KEY = `mg.nick${slot}`;
const LOOK_KEY = `mg.look${slot}`;

// localStorage potrafi rzucić (tryb prywatny, zablokowane dane), a bez niego aplikacja dalej ma działać.
function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {}
}

export const savedNick = () => read(NICK_KEY) ?? "";

/** Zdanie z objaśnieniem pokazujemy raz na urządzenie: true przy pierwszym pytaniu, potem już zawsze false. */
export function hintOnce(key: string): boolean {
  const flag = `mg.hint.${key}`;
  if (read(flag)) return false;
  write(flag, "1");
  return true;
}

const FINALS_KEY = `mg.impreza.final${slot}`;
const finals = () => (read(FINALS_KEY) ?? "").split(" ").filter(Boolean);
/** Czy ten telefon pokazał już finał imprezy; `keepFinal` to zapisuje. Trzy ostatnie kody, tyle co zapamiętanych imprez. */
export const finalSeen = (code: string) => finals().includes(code);
export const keepFinal = (code: string) => write(FINALS_KEY, [code, ...finals().filter((c) => c !== code)].slice(0, 3).join(" "));

export const saveNick = (nick: string) => write(NICK_KEY, nick);

/** Własna postać z tego telefonu; undefined, gdy gracz jeszcze nie wybrał i serwer nada domyślną. */
export const savedLook = () => cleanLook(read(LOOK_KEY)) ?? undefined;
export const saveLook = (look: string) => write(LOOK_KEY, look);

/** Pokoje, w których gracz ostatnio był: szybki powrót z ekranu głównego. Pokój żyje najwyżej godzinę bez ruchu, więc starsze niż doba znikają. */
export interface RecentRoom {
  code: string;
  gameId: string | null;
  players: number;
  at: number;
}
const ROOMS_KEY = `mg.rooms${slot}`;
const RECENT_MAX = 3;
const RECENT_MS = 24 * 60 * 60 * 1000;

export function recentRooms(): RecentRoom[] {
  try {
    return (JSON.parse(read(ROOMS_KEY) ?? "[]") as RecentRoom[]).filter((r) => Date.now() - r.at < RECENT_MS);
  } catch {
    return [];
  }
}
const writeRecent = (rooms: RecentRoom[]) => write(ROOMS_KEY, JSON.stringify(rooms.slice(0, RECENT_MAX)));
export const forgetRecent = (code: string) => writeRecent(recentRooms().filter((r) => r.code !== code));

function noteRoom(v: RoomView) {
  // Gra solo to dla gracza nie pokój: nie ma do czego wracać.
  if (v.solo) return;
  // Do stołu imprezy wraca się przez salę.
  if (v.party) return;
  const rooms = recentRooms();
  // W lobby gra nie jest wybrana, więc zostaje ostatnia grana w tym pokoju.
  const gameId = v.gameId ?? rooms.find((r) => r.code === v.code)?.gameId ?? null;
  writeRecent([{ code: v.code, gameId, players: v.players.length, at: Date.now() }, ...rooms.filter((r) => r.code !== v.code)]);
}

const RECONNECT_TRIES = 40;

// Serwer wysyła stan pokoju od razu po dołączeniu, zanim React podepnie nasłuch,
// więc nasłuch wisi tu od początku, a ostatni stan czeka na komponent.
type LiveMessage = { id: string; value: number };
type ReactMessage = { id: string; index: number };
type RoomEntry = { view: RoomView | null; listener?: (v: RoomView) => void; live?: (m: LiveMessage) => void; react?: (m: ReactMessage) => void };
const rooms = new WeakMap<Room, RoomEntry>();

export function watchRoom(room: Room, listener: (v: RoomView) => void) {
  const entry = rooms.get(room)!;
  entry.listener = listener;
  if (entry.view) listener(entry.view);
  return () => (entry.listener = undefined);
}

/** Pokój bez połączenia (partia na samych zasadach, `gry/lokalna.ts`): podgląd i reakcje mają gdzie się podpiąć. */
export function keepLocal(room: Room) {
  local = true;
  rooms.set(room, { view: null });
}
/** Demo i kadry: prawdziwe rekordy i pojedynki nic o takiej partii nie wiedzą, więc nie pytamy o nie serwera. */
let local = false;

/** Lekkie wartości rywali na żywo (D-03). Stan startowy niesie `game.live` w widoku pokoju. */
export function watchLive(room: Room, listener: (m: LiveMessage) => void) {
  const entry = rooms.get(room)!;
  entry.live = listener;
  return () => (entry.live = undefined);
}

/** Reakcje z pokoju, także własne: serwer odsyła je nadawcy. */
export function watchReact(room: Room, listener: (m: ReactMessage) => void) {
  const entry = rooms.get(room)!;
  entry.react = listener;
  return () => (entry.react = undefined);
}

function remember(room: Room, nick?: string) {
  const entry: RoomEntry = { view: null };
  rooms.set(room, entry);
  room.onMessage("live", (m: LiveMessage) => entry.live?.(m));
  room.onMessage("react", (m: ReactMessage) => entry.react?.(m));
  room.onMessage("room", (v: RoomView) => {
    entry.view = v;
    noteRoom(v);
    entry.listener?.(v);
  });
  write(TOKEN_KEY, room.reconnectionToken);
  if (nick) write(NICK_KEY, nick);
  room.onReconnect(() => write(TOKEN_KEY, room.reconnectionToken));
  // Domyślne 15 prób to około 50 s; restart serwera na Pi z pobraniem obrazu potrafi trwać dłużej. 40 prób to około 3 minut.
  room.reconnection.maxRetries = RECONNECT_TRIES;
  return room;
}

/** `solo`: id mini-gry, którą pokój od razu startuje dla jednego gracza; `from`: skąd na ekranie głównym (tylko etykieta w historii). */
export async function createRoom(nick: string, solo?: string, from?: SoloSource) {
  const room = await client.create("lobby", { nick, look: savedLook(), solo, from, entry: cameFrom() });
  entryUsed = true;
  return remember(room, nick);
}

/** Strona gry, z której przyszedłem, tylko dla pierwszego pokoju po wejściu; odświeżenie i „wstecz” to już nie wejście. */
let entryUsed = false;
function cameFrom(): string | undefined {
  const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  if (entryUsed || (navigation && navigation.type !== "navigate")) return undefined;
  return pageBefore(document.referrer, location.origin) ?? undefined;
}

/** Pokój z grą wybraną z góry (link `/?gra=`): zwykły wybór gospodarza, tylko wysłany od razu. */
export async function createRoomWith(nick: string, gameId: string) {
  const room = await createRoom(nick);
  room.send("pickGame", { gameId });
  return room;
}

export const joinRoom = async (code: string, nick: string) =>
  remember(await client.joinById(code, { nick, look: savedLook() }), nick);

const PARTIES_KEY = `mg.impreza${slot}`;
const PARTY_API = "/api/impreza";
const PARTY_TIMEOUT_MS = 8000;

function parties(): SavedParty[] {
  try {
    return JSON.parse(read(PARTIES_KEY) ?? "[]") as SavedParty[];
  } catch {
    return [];
  }
}
const writeParties = (list: SavedParty[]) => write(PARTIES_KEY, JSON.stringify(list));

/** Impreza, na której jestem: zamiast ekranu głównego widzę jej salę. */
export const savedParty = () => currentParty(parties(), Date.now());
export const lastParty = () => recentParty(parties(), Date.now());
/** „Wyjdź z imprezy”: klucz zostaje, więc można wrócić jako ta sama osoba. */
export const exitParty = () => writeParties(leaveParty(parties()));
export const forgetParty = (code: string) => writeParties(dropParty(parties(), code));

/** Klucz próby dołączenia: powtórka po zerwanym połączeniu idzie z tym samym, więc nie trafia na własny zajęty nick. */
const pendingKeys = new Map<string, string>();
function partyKey(code: string) {
  const known = parties().find((p) => p.code === code)?.key ?? pendingKeys.get(code);
  if (known) return known;
  // `randomUUID` nie działa po http z telefonu w LAN.
  const key = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, "0")).join("");
  pendingKeys.set(code, key);
  return key;
}

/** Żądanie do imprezy; `status` 0 to brak odpowiedzi. Adres względny: w dev pośredniczy Vite. */
async function askParty(path: string, key: string | null, body?: unknown): Promise<{ status: number; json: any }> {
  try {
    const res = await fetch(PARTY_API + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { ...(key && { "x-impreza-key": key }), ...(body !== undefined && { "content-type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(PARTY_TIMEOUT_MS),
    });
    return { status: res.status, json: await res.json().catch(() => null) };
  } catch {
    return { status: 0, json: null };
  }
}

const REFUSALS: Record<string, string> = {
  nick: "Ten nick jest już na imprezie. Wpisz inny.",
  full: "Na tej imprezie nie ma już miejsc.",
  ended: "Ta impreza już się skończyła.",
  forbidden: "Nie masz już roli administratora.",
  unknown: "Tej osoby nie ma już na imprezie.",
  away: "Tej osoby nie ma teraz na sali.",
  playing: "Ta osoba siedzi już przy stole.",
  closed: "Tego stołu już nie ma.",
  fullTable: "Przy stole nie ma już miejsc.",
  lastAdmin: "Najpierw nadaj rolę administratora komuś innemu.",
};
/** Odmowa dołączenia; `refusal` mówi ekranowi, co poprawić. */
export class PartyRefusal extends Error {
  readonly refusal: string;
  constructor(refusal: string) {
    super(REFUSALS[refusal]);
    this.refusal = refusal;
  }
}
function partyError({ status, json }: { status: number; json: any }) {
  if (json?.refusal in REFUSALS) return new PartyRefusal(json.refusal);
  if (status === 404) return new Error("Nie ma imprezy o tym kodzie.");
  if (status === 429) return new Error("Za dużo prób. Spróbuj za chwilę.");
  return new Error("Brak połączenia z serwerem.");
}

function enterParty(code: string, key: string, name: string, nick: string): SavedParty {
  const party = { code, key, name, nick, at: Date.now(), inside: true };
  writeParties(keepParty(parties(), party));
  pendingKeys.delete(code);
  // Kod z linku spełnił swoje; zostawiony wygrywałby po odświeżeniu z następną imprezą albo pokojem.
  const url = new URL(location.href);
  url.searchParams.delete("kod");
  url.searchParams.delete("gra");
  history.replaceState(history.state, "", url);
  return party;
}

export async function createParty(nick: string, name: string): Promise<SavedParty> {
  // Kod nadaje dopiero serwer, więc klucz czeka pod pustym.
  const key = partyKey("");
  const answer = await askParty("", key, { nick, name, look: savedLook() });
  if (answer.status !== 200) throw partyError(answer);
  pendingKeys.delete("");
  write(NICK_KEY, nick);
  return enterParty(answer.json.code, key, name, nick);
}

export async function joinParty(code: string, nick: string): Promise<SavedParty> {
  const key = partyKey(code);
  const answer = await askParty(`/${code}/join`, key, { nick, look: savedLook() });
  if (answer.status !== 200) throw partyError(answer);
  write(NICK_KEY, nick);
  return enterParty(code, key, "", nick);
}

/** Akcja administratora; odmowa i brak połączenia to wyjątek z tekstem dla gracza. */
export async function partyAdmin(party: SavedParty, action: PartyAdminAction): Promise<void> {
  const answer = await askParty(`/${party.code}/admin`, party.key, action);
  if (answer.status !== 204) throw partyError(answer);
}

/** Zmiana własnej postaci na sali. */
export async function sendLook(party: SavedParty, look: string): Promise<void> {
  const answer = await askParty(`/${party.code}/look`, party.key, { look });
  if (answer.status !== 204) throw partyError(answer);
}

/** Zaproszenie osoby z sali do mojego stołu. */
export async function partyInvite(party: SavedParty, member: number, table: string): Promise<void> {
  const answer = await askParty(`/${party.code}/invite`, party.key, { member, table });
  if (answer.status !== 204) throw partyError(answer);
}

/** Czy kod prowadzi do imprezy, i jakiej. */
export async function findPlace(code: string) {
  const known = parties().some((p) => p.code === code);
  const { status, json } = await askParty(`/${code}`, null);
  return placeOf({ status, ended: json?.ended === true }, known);
}

/** Powrót na imprezę z listy telefonu: klucz już mam, więc serwera nie trzeba pytać o zgodę. */
export function reopenParty(code: string): SavedParty | null {
  const party = parties().find((p) => p.code === code);
  // Postać mogła się zmienić na ekranie głównym; bez odpowiedzi zostaje poprzednia.
  const look = savedLook();
  if (party && look) void sendLook(party, look).catch(() => {});
  return party ? enterParty(code, party.key, party.name, party.nick) : null;
}

/** Ekran TV: bez klucza, tylko kod z adresu. */
export async function askTv(code: string): Promise<Answer<PartyTvView>> {
  const { status, json } = await askParty(`/${code}/tv`, null);
  if (status === 410) return "ended";
  if (status === 404) return "lost";
  return status === 200 && json ? { view: json } : "silent";
}
export const fetchTvSummary = async (code: string): Promise<PartySummary | null> => {
  const { status, json } = await askParty(`/${code}/summary`, null);
  return status === 200 ? json : null;
};

/** Prywatny widok po odczycie lub po ruchu w Tajnej misji. */
export async function missionRequest(party: SavedParty, action?: tajnaMisja.Action): Promise<Answer<{ game: tajnaMisja.View | null; looks?: Record<number, string> }> | { refusal: tajnaMisja.Refusal }> {
  const { status, json } = await askParty(`/${party.code}/tajna-misja`, party.key, action);
  if (status === 410) return "ended";
  if (status === 401 || status === 404) return "lost";
  if (status === 409 && json?.refusal) return { refusal: json.refusal };
  return status === 200 && json ? { view: json } : "silent";
}

/** Jedno pytanie o salę; udane odnawia dobę, przez którą telefon pamięta imprezę. */
export async function askHall(party: SavedParty): Promise<HallAnswer> {
  const { status, json } = await askParty(`/${party.code}/hall`, party.key);
  if (status === 410) return "ended";
  if (status === 401 || status === 404) return "lost";
  if (status !== 200 || !json) return "silent";
  const view = json as PartyView;
  const saved = savedParty();
  if (saved?.code === party.code && (Date.now() - saved.at > 60_000 || saved.name !== view.name)) writeParties(keepParty(parties(), { ...saved, at: Date.now(), name: view.name }));
  return { view };
}

export const fetchPartySummary = async (party: SavedParty): Promise<PartySummary | null> => {
  const { status, json } = await askParty(`/${party.code}/summary`, party.key);
  return status === 200 ? json : null;
};

const LOCAL_KEY = `mg.czolko.telefon${slot}`;
const LOCAL_USED_KEY = `mg.czolko.uzyte${slot}`;
const LOCAL_OUT_KEY = `mg.czolko.wyniki${slot}`;
function stored<T>(key: string, empty: T): T {
  try {
    return (JSON.parse(read(key) ?? "null") as T | null) ?? empty;
  } catch {
    return empty;
  }
}

/** Partia na jednym telefonie, zapisywana po każdym ruchu: odświeżenie wraca do tego samego hasła i czasu. */
export function savedLocal(party: SavedParty): LocalMatch | null {
  const match = stored<LocalMatch | null>(LOCAL_KEY, null);
  return match?.party === party.key ? match : null;
}
export const saveLocal = (match: LocalMatch | null) => write(LOCAL_KEY, match && JSON.stringify(match));
/** Hasła, które ta impreza widziała już na tym telefonie. */
export const localUsed = (party: SavedParty): string[] => {
  const used = stored<{ party: string; words: string[] } | null>(LOCAL_USED_KEY, null);
  return used?.party === party.key ? used.words : [];
};
export const saveLocalUsed = (party: SavedParty, words: string[]) => write(LOCAL_USED_KEY, JSON.stringify({ party: party.key, words }));

/** Numer partii nadaje telefon, żeby mógł ją odwołać także wtedy, gdy odpowiedź na start nie dotrze. */
export const localId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => byte.toString(16).padStart(2, "0")).join("");
export async function startLocal(party: SavedParty, id: string, people: number[]): Promise<void> {
  const answer = await askParty(`/${party.code}/local`, party.key, { game: "czolko", id, people });
  if (answer.status === 409 && answer.json?.refusal === "playing") throw new Error("Ktoś z wybranych osób już gra.");
  if (answer.status === 410) throw new PartyRefusal("ended");
  if (answer.status !== 200) throw partyError(answer);
}
/** Wynik czekający na wysłanie; zostaje w telefonie, dopóki serwer nie odpowie. */
export interface LocalResult {
  party: string;
  id: string;
  turns: LocalTurn[];
  seconds: number;
}
/** Przerwana partia: znika z sali, a jej gracze mogą zacząć następną. */
export type LocalOut = LocalResult | { party: string; id: string; stop: true };
export const localResults = (party: SavedParty) => stored<LocalOut[]>(LOCAL_OUT_KEY, []).filter((r) => r.party === party.key);
export const queueLocal = (result: LocalOut) => write(LOCAL_OUT_KEY, JSON.stringify([...stored<LocalOut[]>(LOCAL_OUT_KEY, []).filter((r) => r.id !== result.id), result]));
/** Punkty z serwera, `refused` po odmowie, `stopped` po przerwaniu albo null, gdy trzeba spróbować jeszcze raz. */
export async function sendLocal(party: SavedParty, out: LocalOut): Promise<LocalRow[] | "refused" | "stopped" | null> {
  const { id } = out;
  const { status, json } = await askParty(`/${party.code}/local/${id}`, party.key, "stop" in out ? { stop: true } : { turns: out.turns, seconds: out.seconds });
  if (![200, 204].includes(status) && ![400, 401, 404, 409, 410].includes(status)) return null;
  write(LOCAL_OUT_KEY, JSON.stringify(stored<LocalOut[]>(LOCAL_OUT_KEY, []).filter((r) => r.id !== id)));
  if ("stop" in out) return "stopped";
  return status === 200 && json ? json.rows : "refused";
}

/** Nowy stół albo miejsce przy istniejącym; nick i tak nadaje serwer z listy imprezy. */
export async function sitAtTable(party: SavedParty, table?: string, large = false): Promise<Room> {
  const options = { nick: party.nick, party: party.code, partyKey: party.key, ...(large && { large }) };
  try {
    return remember(await (table ? client.joinById(table, options) : client.create("lobby", options)));
  } catch (error) {
    const text = errorText(error);
    throw new Error(text === NO_ROOM ? "Tego stołu już nie ma." : text === FULL_ROOM ? "Ten stół jest już pełny." : text);
  }
}

/** Wraca do pokoju sprzed odświeżenia strony. Jedna próba na załadowanie strony: token działa tylko raz. */
let resuming: Promise<Room | null> | undefined;
export const resumeRoom = () => (resuming ??= tryResume().then((room) => room ?? devRoom()));

/** Ramka trybu testowego wchodzi sama: z kodem dołącza, bez kodu zakłada pokój. */
async function devRoom(): Promise<Room | null> {
  if (!slot) return null;
  const nick = `Gracz ${slot}`;
  // `/dev?n=4&impreza`: ramki wchodzą na jedną imprezę, a do stołów siada się już ręcznie.
  if (new URLSearchParams(location.search).has("impreza")) {
    const linked = codeFromUrl();
    const mine = savedParty();
    if (!mine || (linked && linked !== mine.code)) await (linked ? joinParty(linked, nick) : createParty(nick, "Próba")).catch(() => {});
    return null;
  }
  try {
    return await (codeFromUrl() ? joinRoom(codeFromUrl(), nick) : createRoom(nick));
  } catch {
    return null;
  }
}

/** Kod z linku udostępnienia (`/?kod=ABCD`). */
export const codeFromUrl = () => new URLSearchParams(location.search).get("kod")?.toUpperCase() ?? "";
/** Gra z linku (`/?gra=statki`). */
export const gameFromUrl = () => gameInLink(location.search);

async function tryResume(): Promise<Room | null> {
  const token = read(TOKEN_KEY);
  if (!token) return null;
  // Token ma postać "KOD:sesja". Link do innego pokoju albo do gry wygrywa z powrotem do starego.
  if (gameFromUrl() || linkWins(codeFromUrl(), token.split(":")[0], savedParty())) return null;
  const { room, gone } = await resume({
    reconnect: () => client.reconnect(token),
    // Dowolna trasa z nagłówkiem CORS: w dev frontend stoi na innym porcie niż serwer.
    serverUp: () => fetch(`${serverUrl}/api/rooms?kody=`).then((r) => r.ok, () => false),
    wait: () => new Promise((done) => setTimeout(done, RESUME_WAIT_MS)),
  });
  if (gone) write(TOKEN_KEY, null);
  return room && remember(room);
}

/** Ponowna próba powrotu po tym, jak SDK wyczerpało własne: serwer trzyma miejsce dłużej, a token wciąż jest ważny. */
export const returnToRoom = () => tryResume();

export const forgetRoom = () => write(TOKEN_KEY, null);

/** Impreza, którą pokazać po starcie strony, gdy nie wracam do stołu; link do innego miejsca wygrywa. */
export const partyAtStart = () => (gameFromUrl() || linkWins(codeFromUrl(), null, savedParty()) ? null : savedParty());

export const NO_ROOM = "Nie ma pokoju o tym kodzie.";
const FULL_ROOM = "Ten pokój jest już pełny.";

export function errorText(e: unknown): string {
  const message = e instanceof Error ? e.message : String(e);
  if (/not found|invalid/i.test(message)) return NO_ROOM;
  if (/locked|full/i.test(message)) return FULL_ROOM;
  if (/failed to fetch|network/i.test(message)) return "Brak połączenia z serwerem.";
  return message;
}

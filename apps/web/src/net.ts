import { Client, type Room } from "@colyseus/sdk";
import type { Duel, HistoryRow, Insights, Profile, RecordRow, Report, RoomView, RybyTileView, SOLO_SOURCES } from "@kwadrans/games";

type SoloSource = (typeof SOLO_SOURCES)[number];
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
  fetch(`${serverUrl}/api/records`)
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
  fetch(`${serverUrl}/api/duels?${new URLSearchParams([...nicks.map((n) => ["n", n]), ...(game ? [["game", game]] : [])])}`)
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

/** Które z podanych pokoi jeszcze istnieją: kod → liczba połączonych graczy. */
export const fetchRooms = (codes: string[]): Promise<Record<string, number>> =>
  fetch(`${serverUrl}/api/rooms?kody=${codes.join()}`)
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}));

// Tryb testowy (/dev): każda ramka ma swój slot z adresu (`?dev=2`), więc własny token i nick.
const slot = import.meta.env.DEV ? (new URLSearchParams(location.search).get("dev") ?? "") : "";
const TOKEN_KEY = `mg.token${slot}`;
const NICK_KEY = `mg.nick${slot}`;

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
export const saveNick = (nick: string) => write(NICK_KEY, nick);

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
export const createRoom = async (nick: string, solo?: string, from?: SoloSource) => remember(await client.create("lobby", { nick, solo, from }), nick);

export const joinRoom = async (code: string, nick: string) =>
  remember(await client.joinById(code, { nick }), nick);

/** Wraca do pokoju sprzed odświeżenia strony. Jedna próba na załadowanie strony: token działa tylko raz. */
let resuming: Promise<Room | null> | undefined;
export const resumeRoom = () => (resuming ??= tryResume().then((room) => room ?? devRoom()));

/** Ramka trybu testowego wchodzi sama: z kodem dołącza, bez kodu zakłada pokój. */
async function devRoom(): Promise<Room | null> {
  if (!slot) return null;
  const nick = `Gracz ${slot}`;
  try {
    return await (codeFromUrl() ? joinRoom(codeFromUrl(), nick) : createRoom(nick));
  } catch {
    return null;
  }
}

/** Kod z linku udostępnienia (`/?kod=ABCD`). */
export const codeFromUrl = () => new URLSearchParams(location.search).get("kod")?.toUpperCase() ?? "";

async function tryResume(): Promise<Room | null> {
  const token = read(TOKEN_KEY);
  if (!token) return null;
  // Token ma postać "KOD:sesja". Link do innego pokoju wygrywa z powrotem do starego.
  const linked = codeFromUrl();
  if (linked && linked !== token.split(":")[0]) return null;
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

export const NO_ROOM = "Nie ma pokoju o tym kodzie.";

export function errorText(e: unknown): string {
  const message = e instanceof Error ? e.message : String(e);
  if (/not found|invalid/i.test(message)) return NO_ROOM;
  if (/locked|full/i.test(message)) return "Ten pokój jest już pełny.";
  if (/failed to fetch|network/i.test(message)) return "Brak połączenia z serwerem.";
  return message;
}

import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { type AuthContext, type Client, CloseCode, matchMaker, Room, ServerError } from "@colyseus/core";
import {
  advance,
  addGame,
  begin,
  bezFiltra,
  type BezFiltraView,
  cleanConfig,
  cleanLook,
  lookOr,
  cleanNick,
  rudeNick,
  COUNTDOWN_SECONDS,
  create,
  createCup,
  CUP_ID,
  createRng,
  dailyGame,
  dailySeed,
  type Evening,
  eveningTable,
  GAMES,
  INTRO_SECONDS,
  isDone,
  type GameDefinition,
  type GameResult,
  type LobbyPlayer,
  type MemberId,
  mark,
  MAX_PLAYERS,
  QUICK_SERIES_LENGTH,
  VOTE_SECONDS,
  voteOptions,
  voteWinner,
  isEntryPage,
  isMainGame,
  MINI_GAME_IDS,
  SOLO_GAME_IDS,
  type MoveContext,
  NEXT_SECONDS,
  nickKey,
  PARTY_ENDED_CLOSE_CODE,
  canPick,
  LARGE_SEATS,
  modesOf,
  PARTY_MAX_TABLES,
  type PartyMine,
  type PartyRoom,
  type Phase,
  roomColors,
  resultWinners,
  withoutLeft,
  placesFromResult,
  REMATCH_INTRO_SECONDS,
  renameId,
  type Rng,
  KICKED_CLOSE_CODE,
  ROOM_MESSAGES,
  roomCode,
  soloState,
  standings,
  tablePlaces,
  type RoomView,
  reset,
  TOURNAMENT_ID,
  ZAWODY_IDS,
  titles,
  type Tournament,
  winner,
} from "@kwadrans/games";
import { dailyDay, type MatchKind, type MatchOutcome, type MatchSource, type Signal, SOLO_SOURCES } from "./history.ts";
import { openStats } from "./stats.ts";

const RECONNECT_SECONDS = 10 * 60; // telefon śpi między turami
/** Tyle rozłączony gospodarz trzyma rolę, gdy w pokoju jest ktoś obecny; krótkie zerwanie jej nie zabiera. */
const HOST_WAIT_MS = 15_000;
/** Jak często sprawdzać, czy partia trzymająca miejsce rozłączonego już się skończyła. */
const HOLD_CHECK_MS = 60_000;
/** Emotki od jednej osoby: seria ma wejść, zalew nie. */
const REACTS_PER_SECOND = 3;
const IDLE_MS = 60 * 60 * 1000;
/** Wszystkie pokoje z graczami naraz, razem z solo i stołami imprezy. Tyle zmierzono na Pi (tools/load, 2026-12-28): 66 MB i 25% rdzenia. */
const MAX_ROOMS = 80;
/** Szkoła, akademik i sieć komórkowa dzielą jeden adres. */
const ROOMS_PER_IP = 6;
// Pokoje solo liczą się osobno: wszyscy na jednym Wi-Fi mają jedno IP.
const SOLO_ROOMS_PER_IP = 20;
const MESSAGES_PER_SECOND = 10;
const LIVE_PER_SECOND = 2;
/** Odmowa dla kogoś, kto zna kod stołu, ale nie jest na imprezie. */
const STRANGER = "To stół imprezy. Wpisz kod imprezy.";

// ponytail: licznik w pamięci jednego procesu, wystarczy przy jednym kontenerze na Pi
const roomsByIp = new Map<string, number>();

const dbPath = process.env.DB_PATH ?? "data/games.db";
mkdirSync(dirname(dbPath), { recursive: true });
export const stats = openStats(dbPath);

type Timer = { clear(): void };
/** Zegary z terminem: jeden naraz, opisany danymi, żeby dało się go zapisać i uzbroić od nowa. */
type Deadline = { kind: "turn" | "intro" | "countdown" | "vote" | "next"; endsAt: number; fired?: boolean };

const ROOM_NAME = "lobby";
/** Zmiana kształtu zapisu pokoju (nie stanu gry: ten ma `stateVersion`) podbija wersję; starsze zapisy przepadają. */
const SNAPSHOT_VERSION = 1;
/** Zmiany w pokoju trafiają do bazy najwyżej raz na tyle: przy awarii przepada co najwyżej ostatnie 5 s. */
const CHECKPOINT_MS = 5000;
/** Po odtworzeniu każdy zegar ma co najmniej tyle, żeby gracze zdążyli wrócić, zanim ruszy ruch zastępczy. */
const RESTORE_GRACE_MS = 10_000;

/** Pokój w bazie: wszystko, czego nie da się odbudować. Liczniki limitów, `rng` i zegar bezczynności ruszają od nowa. */
interface Snapshot {
  v: number;
  /** `token` to token powrotu Colyseusa: po restarcie gracz wraca nim pod to samo id. */
  players: (LobbyPlayer & { token?: string; member?: MemberId })[];
  hostId: string;
  creatorIp?: string;
  roomKey: string;
  solo: boolean;
  phase: Phase;
  gameId: string | null;
  mode: string | null;
  seats: string[];
  tournament: Tournament | null;
  markedBy: Record<string, string>;
  scores: Record<string, number>;
  evening: Evening;
  eveningView: RoomView["evening"];
  vote: { options: string[]; votes: Record<string, string> } | null;
  wishes: Record<string, string>;
  match: ({ stateVersion: number; state: unknown; result: GameResult | null } & Partial<MatchLog> & Pick<MatchLog, "players" | "nicks">) | null;
  /** Od fazy 17; starsze zapisy ich nie mają. */
  quick?: boolean;
  soloSource?: MatchSource;
  /** Od fazy 39. */
  entry?: string;
  /** Od fazy 35: stół imprezy i czas dotychczasowych gier serii. */
  /** `fixedGame`: stół sprzed wspólnego dużego stołu, przypięty do jednej gry. */
  party?: { id: number; code: string; name: string; large?: true; fixedGame?: string };
  seriesSeconds?: number;
  /** Od fazy 40. */
  away?: LeftSeat[];
  late?: string[];
  intro: boolean;
  countdown: boolean;
  skipIntro: boolean;
  began: string[];
  liveValues: Record<string, number>;
  /** Pozostały czas zamiast terminu: przestój serwera nie zjada tury. */
  timer: { kind: Deadline["kind"]; msLeft: number; fired: boolean } | null;
}

const liveRooms = new Set<LobbyRoom>();
/** Zapisy czekające na `onCreate`; poza `restoreRooms` puste, więc opcja `restore` od klienta nic nie znaczy. */
const pendingRestore = new Map<string, Snapshot>();
/** Serwer się zamyka: pokoje zostawiają swój zapis w bazie zamiast go kasować. */
let stopping = false;

/** Zapis wszystkich pokoi przed zamknięciem serwera (SIGTERM, nieobsłużony wyjątek); połączenia są jeszcze otwarte, więc tokeny są aktualne. */
export function saveRooms() {
  stopping = true;
  for (const room of liveRooms) room.save();
}

/** Odtwarza pokoje zapisane w ostatniej godzinie (starszy i tak zamknęłaby bezczynność). Woła się raz, przed przyjęciem połączeń. */
export async function restoreRooms() {
  stopping = false;
  let rows: { code: string; json: string }[] = [];
  try {
    rows = stats.takeRooms(Date.now() - IDLE_MS);
  } catch (error) {
    console.error("odczyt zapisanych pokoi:", error);
  }
  let restored = 0;
  for (const { code, json } of rows) {
    // Zepsuty zapis jednego pokoju nie blokuje pozostałych.
    try {
      const snapshot = JSON.parse(json) as Snapshot;
      if (snapshot.v !== SNAPSHOT_VERSION || !snapshot.players.length) throw new Error(`zapis w wersji ${snapshot.v}`);
      pendingRestore.set(code, snapshot);
      await matchMaker.createRoom(ROOM_NAME, { restore: code });
      restored++;
    } catch (error) {
      console.error(`[${code}] odtwarzanie pokoju:`, error);
    } finally {
      pendingRestore.delete(code);
    }
  }
  return restored;
}

/** Stół imprezy: to, co widzi sala, i id osób przy nim (tylko dla serwera). */
export type PartyTable = PartyRoom & { members: MemberId[] };

const tablesOf = (party: number) => [...liveRooms].filter((room) => room.partyId === party);

/** Czy kod należy do działającego pokoju; impreza nie może dostać takiego samego. */
export const isRoomCode = (code: string) => [...liveRooms].some((room) => room.roomId === code);
/** Działające stoły imprezy w kolejności założenia. */
export const partyTables = (party: number): PartyTable[] => tablesOf(party).map((room) => room.partyTable());
/** Imprezy, które mają działający stół: takie nie kończą się same. */
export const partiesWithTables = () => new Set([...liveRooms].flatMap((room) => room.partyId ?? []));
/** Koniec imprezy: jej stoły znikają, a trwające partie się nie liczą. */
export function closePartyTables(party: number) {
  for (const room of tablesOf(party)) room.disconnect(PARTY_ENDED_CLOSE_CODE).catch(() => {});
}
/** Zabiera osobie miejsce przy każdym stole imprezy: usunięta z imprezy albo jej nick zwolniono. */
export function unseatMember(party: number, member: MemberId) {
  for (const room of tablesOf(party)) room.unseat(member, true);
}

const newRng = () => createRng(crypto.getRandomValues(new Uint32Array(1))[0]);
const defaultMode = (gameId: string, party: { large?: true } | null) => {
  const modes = modesOf(gameId, party);
  return (modes?.find((m) => m.default) ?? modes?.[0])?.id ?? null;
};

/** Kto wyszedł z trwającej partii albo serii i może wrócić na swoje miejsce. */
interface LeftSeat {
  id: string;
  /** Miejsce w kolejności początkowej partii. */
  at?: number;
  key: string;
  member?: MemberId;
  nick?: string;
  color: string;
}

/** To, co o partii trafia do historii (`stats.recordMatch`); żyje razem z partią i jej zapisem. */
interface MatchLog {
  /** Kolejność początkowa. Starsze zapisy bez rejoin jej nie mają. */
  order?: string[];
  left?: LeftSeat[];
  /** Stan przy starcie: onLeave zmienia `seats` jeszcze przed `finish`, a pomiar liczy osoby od początku partii. */
  players: number;
  nicks: string[];
  startedAt: number;
  source: MatchSource;
  kind: MatchKind;
  observers: number;
  /** Mini-gra: czy minęła instrukcja. */
  started: boolean;
  /** Ruchy zegara po nickKey (id sesji zmienia się przy powrocie kodem). */
  timeouts: Record<string, number>;
  reactions: number;
  /** Próba z kafla wyzwania dnia ze wspólnym układem (pierwsza tego dnia u tego nicku); w starszym zapisie brak. */
  daily?: boolean;
}

interface Match extends MatchLog {
  def: GameDefinition<unknown, unknown>;
  state: unknown;
  rng: Rng;
  result: GameResult | null;
}

export class LobbyRoom extends Room {
  maxClients: number = MAX_PLAYERS;
  private players = new Map<string, LobbyPlayer>();
  private hostId = "";
  /** Impreza, do której należy stół, i osoby przy nim: id sesji → id uczestnika. */
  private party: { id: number; code: string; name: string; large?: true } | null = null;
  private members = new Map<string, MemberId>();
  /** Czas dotychczasowych gier serii: na imprezie seria to jedna partia. */
  private seriesSeconds = 0;
  /** Osoby poza trwającą serią; ich punkty czekają w `tournament.points`. Kto już wrócił, ale nie ma miejsca w bieżącej grze, zostaje tu do przerwy pod nowym id. */
  private away: LeftSeat[] = [];
  /** Oglądają tylko dlatego, że weszli poza lobby albo rewanż ruszył bez nich: w lobby dostaną wolne miejsce. */
  private late: string[] = [];
  /** Wynik trafił do imprezy: pokój zapisujemy od razu, żeby po awarii ta sama partia nie policzyła się drugi raz. */
  private saveNow = false;
  /** Punkty imprezy za skończoną partię; null w trakcie i gdy partia się nie liczyła. */
  private gained: Map<MemberId, { points: number; was: number }> | null = null;
  private creatorIp: string | undefined;
  private idle?: Timer;
  /** Pokój jest zamykany (disconnect): odpadający gracze niczego nie rozliczają. */
  private closing = false;

  /** Gra solo z ekranu głównego: pokój na jedną osobę, który od razu startuje wybraną mini-grę. */
  private solo = false;
  private phase: Phase = "lobby";
  private gameId: string | null = null;
  private mode: string | null = null;
  private seats: string[] = [];
  /** Wybrany albo trwający turniej. W trakcie `gameId` wskazuje bieżącą grę, w lobby jest puste. */
  private tournament: Tournament | null = null;
  private markedBy: Record<string, string> = {};
  private scores: Record<string, number> = {};
  private evening: Evening = { games: [], nicks: {} };
  private eveningView: RoomView["evening"] = { games: 0, played: [], table: [], titles: [] };
  /** Trwające głosowanie „Inna gra”, zawsze w fazie `over`; koniec liczy `turnTimer`. */
  private vote: { options: string[]; votes: Record<string, string> } | null = null;
  /** Życzenia gości w lobby: gracz → gra. */
  private wishes: Record<string, string> = {};
  /** Rozłączeni, na których powrót czekamy; wyrzucenie anuluje czekanie. `client` trzyma token powrotu do zapisu pokoju. */
  private awaitingReturn = new Map<string, { client: Pick<Client, "reconnectionToken">; reconnection: ReturnType<Room["allowReconnection"]> }>();
  private checkpoint?: Timer;
  private hostWait?: Timer;
  private match: Match | null = null;
  private turnTimer?: Timer;
  private deadline: Deadline | null = null;
  /** Instrukcja mini-gry i wspólne odliczanie; limit gry rusza dopiero po ich końcu. */
  private intro = false;
  private countdown = false;
  /** Rewanż w pokoju solo: klient pomija instrukcję i wysyła begin. */
  private skipIntro = false;
  private began = new Set<string>();
  /** Losowy klucz pokoju do pomiaru; kody pokoi wracają, więc nie nadają się na klucz. */
  private roomKey: string = randomUUID();
  private messageCounts = new Map<string, { second: number; count: number }>();
  private liveCounts = new Map<string, { second: number; count: number }>();
  private reactCounts = new Map<string, { second: number; count: number }>();
  /** Dane dekoracyjne od klientów, nigdy nie trafiają do stanu zasad ani wyników. */
  private liveValues: Record<string, number> = {};
  /** Szybka seria to turniej bez ustawień; historia odróżnia ją od pełnego turnieju. */
  private quick = false;
  /** Miejsce na ekranie głównym, z którego ruszyło solo; tylko etykieta w historii. */
  private soloSource: MatchSource = "list";
  /** Strona gry (`/gry…`), z której przyszedł zakładający pokój; tylko do anonimowego licznika w raporcie. */
  private entry: string | null = null;
  /** Gra wybrana w lobby i jeszcze nie rozpoczęta: zmiana wyboru albo powrót do listy ją porzuca. */
  private picked: string | null = null;
  /** Kto już otworzył „Jak grać” której gry (nickKey:gameId), żeby jedna osoba liczyła się raz. */
  private howToSeen = new Set<string>();

  async onCreate(options?: { solo?: unknown; from?: unknown; entry?: unknown; restore?: unknown; party?: unknown; partyKey?: unknown; large?: unknown }) {
    const saved = typeof options?.restore === "string" ? pendingRestore.get(options.restore) : undefined;
    if (saved) {
      const found = saved.party && stats.impreza.find(saved.party.code);
      if (saved.party && (found?.id !== saved.party.id || found.ended)) throw new Error("impreza już się skończyła");
      this.roomId = options!.restore as string;
    } else {
      if (options?.party === undefined && typeof options?.solo === "string" && SOLO_GAME_IDS.includes(options.solo)) {
        this.solo = true;
        this.gameId = options.solo;
        this.maxClients = 1;
        this.soloSource = SOLO_SOURCES.find((s) => s === options.from) ?? "list";
      }
      if (isEntryPage(options?.entry)) this.entry = options.entry;
      let code = roomCode(Math.random);
      while ((await matchMaker.query({ roomId: code })).length > 0 || stats.impreza.find(code)?.ended === false) code = roomCode(Math.random);
      this.roomId = code;
      // Po ostatnim await: dwa stoły zakładane naraz nie przejdą razem przez limit.
      if (options?.party !== undefined) this.party = this.openParty(options.party, options.partyKey);
      if (options?.large === true) {
        if (!this.party) throw new ServerError(400, "Nie można otworzyć tego stołu.");
        // Dwie osoby dotknęły naraz: grupa ma się zebrać przy jednym stole, nie rozejść na dwa.
        if (tablesOf(this.party.id).some((room) => room.gathering)) throw new ServerError(409, "Duży stół już stoi. Dosiądź się.");
        this.party.large = true;
        this.maxClients = LARGE_SEATS;
      }
    }
    liveRooms.add(this);
    this.touch();

    // gameId null: powrót z ekranu gry do listy gier.
    this.on("pickGame", (client, { gameId }) => {
      const def = gameId === null ? undefined : GAMES[gameId];
      if (!this.isHost(client) || this.phase !== "lobby" || (gameId !== null && (!def || !this.allows(gameId)))) return;
      if (gameId !== this.picked) {
        this.dropPicked();
        if (gameId) this.signal(gameId, "picked");
        this.picked = gameId;
      }
      this.gameId = gameId;
      this.tournament = null;
      this.markedBy = {};
      this.wishes = {};
      this.mode = gameId ? defaultMode(gameId, this.party) : null;
      this.seats = def ? [...this.players.keys()].slice(0, def.maxPlayers) : [];
      this.resetReady();
    });

    // Wybór turnieju albo zmiana liczby gier; jak zmiana trybu, kasuje gotowość gości. Zaznaczone gry zostają.
    this.on("pickTournament", (client, { length }) => {
      if (this.party?.large) return;
      // Igrzyska mają własne gry, więc przejście z nich zaczyna Turniej od czystych ustawień.
      const { must = [], skip = [] } = (this.tournament?.cup ? null : this.tournament?.config) ?? {};
      const config = cleanConfig({ length, must, skip }, MINI_GAME_IDS);
      if (!this.isHost(client) || this.phase !== "lobby" || !config) return;
      this.dropPicked();
      this.quick = false;
      // Miejsca dostają wszyscy tylko przy wyborze turnieju; zmiana ustawień nie rusza tych, których gospodarz przesadził.
      if (!this.tournament) this.seats = [...this.players.keys()];
      this.tournament = create(config);
      this.gameId = null;
      this.mode = null;
      this.resetReady();
    });

    // Igrzyska: wszystkie Zawody po kolei w skróconej wersji. Ustawień nie ma, zostają miejsca i gotowość.
    this.on("pickCup", (client) => {
      if (this.party?.large) return;
      if (!this.isHost(client) || this.phase !== "lobby") return;
      this.dropPicked();
      this.quick = false;
      this.markedBy = {};
      this.seats = [...this.players.keys()].slice(0, MAX_PLAYERS);
      this.tournament = createCup(ZAWODY_IDS);
      this.gameId = null;
      this.mode = null;
      this.resetReady();
    });

    // Szybka seria: zwykły turniej o stałej długości, bez ekranu ustawień i gotowości; grają wszyscy w pokoju.
    this.on("quickSeries", (client) => {
      if (this.party?.large) return;
      const config = cleanConfig({ length: QUICK_SERIES_LENGTH, must: [], skip: [] }, MINI_GAME_IDS);
      if (!this.isHost(client) || this.phase !== "lobby" || !config) return;
      this.seats = [...this.players.keys()].slice(0, MAX_PLAYERS);
      this.dropPicked();
      this.quick = true;
      this.tournament = begin(create(config), MINI_GAME_IDS, newRng());
      this.markedBy = {};
      this.wishes = {};
      this.startTournamentGame();
    });

    // Życzenie gościa: kropka przy grze, nic więcej; gospodarz wybiera sam. Gra spoza rejestru odpada.
    this.on("wish", (client, { id }) => {
      if (!this.players.has(client.sessionId) || this.isHost(client) || this.phase !== "lobby") return;
      if (id !== null && (!GAMES[id] || !this.allows(id))) return;
      const { [client.sessionId]: _, ...rest } = this.wishes;
      this.wishes = id === null ? rest : { ...rest, [client.sessionId]: id };
    });

    // Gry turnieju zaznacza każdy w pokoju; spory rozstrzygają gracze między sobą, nie aplikacja.
    this.on("markGame", (client, { id, mark: state }) => {
      if (!this.players.has(client.sessionId) || this.phase !== "lobby" || !this.tournament || this.tournament.cup) return;
      const config = mark(this.tournament.config, id, state, MINI_GAME_IDS);
      if (!config) return;
      this.tournament = create(config);
      if (state === "any") delete this.markedBy[id];
      else this.markedBy[id] = client.sessionId;
      this.resetReady();
    });

    // Zmiana trybu kasuje gotowość: goście zgodzili się na co innego.
    this.on("pickMode", (client, { mode }) => {
      const modes = this.gameId ? modesOf(this.gameId, this.party) : undefined;
      if (!this.isHost(client) || this.phase !== "lobby" || !modes?.some((m) => m.id === mode)) return;
      this.mode = mode;
      this.resetReady();
    });

    this.on("ready", (client, { ready }) => {
      const player = this.players.get(client.sessionId);
      if (player && this.phase === "lobby" && (this.gameId || this.tournament)) player.ready = ready;
    });

    this.on("toggleSeat", (client, { id }) => {
      const max = this.maxSeats();
      if (!this.isHost(client) || this.phase !== "lobby" || !max || !this.players.has(id)) return;
      if (this.seats.includes(id)) this.seats = this.seats.filter((s) => s !== id);
      else if (this.seats.length < max) this.seats = [...this.seats, id];
    });

    // Także rozłączonego, który inaczej trzymałby miejsce i blokował start przez czas powrotu. Wrócić można tym samym kodem.
    this.on("kick", (client, { id }) => {
      if (!this.isHost(client) || this.phase !== "lobby" || id === client.sessionId || !this.players.has(id)) return;
      this.expel(id);
    });

    // Kolor zmienia się poza partią; zajętego przez kogoś innego nie da się wziąć.
    this.on("pickColor", (client, { color }) => {
      const player = this.players.get(client.sessionId);
      if (!player || this.phase === "playing") return;
      if (!roomColors(this.party?.large).some(c => c === color) || [...this.players.values()].some(p => p.color === color)) return;
      player.color = color;
    });

    // Postać, jak kolor, zmienia się poza partią; przy stole imprezy także na sali i na TV.
    this.on("pickLook", (client, { look: raw }) => {
      const player = this.players.get(client.sessionId);
      const look = cleanLook(raw);
      if (!player || !look || this.phase === "playing") return;
      player.look = look;
      const member = this.members.get(client.sessionId);
      if (this.party && member !== undefined) stats.impreza.setLook(this.party.id, member, look);
    });

    this.on("start", (client) => {
      const def = this.gameId ? GAMES[this.gameId] : undefined;
      if (!this.isHost(client) || this.phase !== "lobby" || (!def && !this.tournament)) return;
      if (this.seats.length < (def?.minPlayers ?? this.tournamentMin()) || this.seats.length > this.maxSeats()) return;
      if (this.seats.some((id) => id !== this.hostId && !this.players.get(id)?.ready)) return;
      this.wishes = {};
      if (def) return this.startMatch(def);
      this.tournament = begin(this.tournament!, this.tournamentPool(), newRng());
      this.startTournamentGame();
    });

    this.on("begin", (client) => {
      if (this.phase !== "playing" || !this.intro || this.countdown || !this.seats.includes(client.sessionId)) return;
      this.began.add(client.sessionId);
      if (this.seats.every((id) => this.began.has(id))) this.startCountdown();
    });

    this.on("move", (client, raw) => {
      if (this.phase !== "playing" || !this.match || this.intro) return;
      const move = this.match.def.moveSchema.safeParse(raw);
      if (move.success) this.play(client.sessionId, move.data, { source: "client" });
    });

    // Własny kanał: bez this.on, pełnego update i zużywania limitu zwykłych wiadomości.
    this.onMessage("live", (client: Client, raw: unknown) => this.guarded("wiadomość live", () => {
      if (this.phase !== "playing" || this.intro || !this.match?.def.live || this.seats.length < 2 || !this.seats.includes(client.sessionId)) return;
      const second = Math.floor(Date.now() / 1000);
      const entry = this.liveCounts.get(client.sessionId);
      const count = entry?.second === second ? entry.count : 0;
      if (count >= LIVE_PER_SECOND) return;
      this.liveCounts.set(client.sessionId, { second, count: count + 1 });
      const parsed = ROOM_MESSAGES.live.safeParse(raw);
      if (!parsed.success) return;
      const { value } = parsed.data;
      this.liveValues = { ...this.liveValues, [client.sessionId]: value };
      for (const other of this.clients) {
        if (other.sessionId !== client.sessionId) other.send("live", { id: client.sessionId, value });
      }
    }));

    // Reakcje jak live: bez this.on i pełnego update, do REACTS_PER_SECOND na sekundę od osoby. Zły kształt nie zużywa limitu; nadawca też dostaje, bo tak widzi, że przeszło.
    this.onMessage("react", (client: Client, raw: unknown) => this.guarded("wiadomość react", () => {
      if (this.phase === "lobby" || this.clients.length < 2) return;
      const parsed = ROOM_MESSAGES.react.safeParse(raw);
      if (!parsed.success) return;
      const second = Math.floor(Date.now() / 1000);
      const last = this.reactCounts.get(client.sessionId);
      const count = last?.second === second ? last.count : 0;
      if (count >= REACTS_PER_SECOND) return;
      this.reactCounts.set(client.sessionId, { second, count: count + 1 });
      if (this.phase === "playing" && this.match) this.match.reactions++;
      for (const other of this.clients) other.send("react", { id: client.sessionId, index: parsed.data.index });
    }));

    // Po partii `ready` znaczy „chcę rewanż”; rewanż rusza, gdy chcą wszyscy grający.
    this.on("rematch", (client) => {
      const player = this.players.get(client.sessionId);
      if (!player || this.phase !== "over" || this.vote || !this.seats.includes(client.sessionId)) return;
      player.ready = true;
      this.maybeRematch();
    });

    // Inna gra: każdy grający może rozpocząć głosowanie, poza pokojem solo i trwającym turniejem. Dotychczasowa zgoda na rewanż przepada.
    this.on("otherGame", (client) => {
      // Duży stół ma trzy gry, a część osób mogła oglądać: zamiast głosowania gospodarz zabiera wszystkich do wyboru.
      if (this.party?.large) {
        if (!this.isHost(client) || this.phase !== "over") return;
        this.gameId = this.mode = null;
        this.toLobby();
        this.seats = [];
        return;
      }
      if (this.phase !== "over" || this.solo || this.vote || !this.seats.includes(client.sessionId)) return;
      if (this.tournament && !isDone(this.tournament)) return;
      const options = voteOptions(Object.values(GAMES).filter((game) => this.allows(game.id)), this.seats.length, this.gameId!, this.eveningView.played, newRng());
      if (options.length === 0) return;
      this.vote = { options, votes: {} };
      for (const id of options) this.signal(id, "voteShown");
      this.resetReady();
      this.arm("vote", VOTE_SECONDS * 1000);
    });

    this.on("vote", (client, { id }) => {
      if (!this.vote?.options.includes(id) || !this.seats.includes(client.sessionId)) return;
      this.vote = { ...this.vote, votes: { ...this.vote.votes, [client.sessionId]: id } };
      this.maybeFinishVote();
    });

    // Gospodarz zabiera wszystkich do lobby: kończy serię, przerywa turniej albo gasi głosowanie.
    this.on("toLobby", (client) => {
      if (!this.isHost(client) || this.phase !== "over" || this.solo) return;
      this.toLobby();
    });

    // Gospodarz przerywa trwającą partię. Bez finish: przerwana partia nie rozlicza się, a w ostatniej grze turnieju nie wyłania mistrza.
    this.on("stopGame", (client) => {
      if (!this.isHost(client) || this.phase !== "playing" || this.solo) return;
      this.measure("stopped");
      this.toLobby();
    });

    // Karta „Jak grać” gry głównej: raz na osobę i grę w tym pokoju, tylko do raportu gier.
    this.on("howTo", (client, { gameId }) => {
      const player = this.players.get(client.sessionId);
      if (!player || !isMainGame(gameId)) return;
      const seen = `${nickKey(player.nick)}:${gameId}`;
      if (this.howToSeen.has(seen)) return;
      this.howToSeen.add(seen);
      this.signal(gameId, "howTo");
    });

    if (saved) this.restore(saved);
  }

  /** Impreza nowego stołu; wyjątek odmawia założenia. */
  private openParty(code: unknown, key: unknown) {
    const party = typeof code === "string" ? stats.impreza.find(code) : null;
    if (!party || party.ended) throw new ServerError(404, "Ta impreza już się skończyła.");
    if (typeof key !== "string" || !stats.impreza.member(party.id, key)) throw new ServerError(403, STRANGER);
    if (tablesOf(party.id).length >= PARTY_MAX_TABLES) throw new ServerError(429, "Na imprezie jest już za dużo stołów.");
    return { id: party.id, code: party.code, name: party.name };
  }

  /** Przy stole imprezy gra się tylko w krótkie gry dla kilku osób. */
  private allows(gameId: string) {
    return canPick(gameId, this.party);
  }

  get partyId() {
    return this.party?.id;
  }

  partyTable(): PartyTable {
    const players = [...this.players.values()];
    return {
      code: this.roomId, gameId: this.gameId, phase: this.phase, free: this.maxClients - players.length,
      elapsedMs: this.phase === "playing" && this.match ? Date.now() - this.match.startedAt : null,
      players: players.map(({ nick, color, connected }) => ({ nick, color, connected })),
      members: players.flatMap(({ id }) => this.members.get(id) ?? []),
      ...(this.party?.large && { large: true as const }),
    };
  }

  /** Duży stół, przy którym ktoś jest i można jeszcze usiąść przed partią. */
  get gathering() {
    return !!this.party?.large && this.phase !== "playing" && this.players.size < this.maxClients && [...this.players.values()].some((p) => p.connected);
  }

  /** Czy osoba siedzi przy tym stole z żywym połączeniem. */
  holds(member: MemberId) {
    return [...this.players.values()].some((p) => p.connected && this.members.get(p.id) === member);
  }

  /** `forget`: administrator zwolnił nick albo usunął osobę. Następny telefon z tym nickiem nie może wrócić na miejsce z cudzą rolą. */
  unseat(member: MemberId, forget = false) {
    this.release(member);
    if (!forget) return;
    const nobody = (p: LeftSeat) => (p.member === member ? { ...p, member: undefined } : p);
    if (this.match?.left) this.match.left = this.match.left.map(nobody);
    this.away = this.away.map(nobody);
  }

  private release(member: MemberId) {
    const seats = [...this.members].filter(([, at]) => at === member);
    // Stół bez tej osoby zostaje nietknięty: `update` odnawia zegar bezczynności.
    if (!seats.length) return;
    for (const [id] of seats) this.expel(id);
    this.update();
  }

  /** Usuwa osobę z pokoju: zamyka jej połączenie i anuluje czekanie na powrót. */
  private expel(id: string) {
    this.awaitingReturn.get(id)?.reconnection.reject();
    this.clients.find((c) => c.sessionId === id)?.leave(KICKED_CLOSE_CODE);
    // Od razu, bo martwe połączenie zamyka się dopiero po chwili i nie może wtedy przejść w czekanie na powrót.
    this.removePlayer(id);
  }

  /** Publiczne tylko dla `saveRooms`. Błąd zapisu zostaje w pokoju: gra toczy się dalej, najwyżej nie przeżyje restartu. */
  save() {
    this.checkpoint?.clear();
    this.checkpoint = undefined;
    this.guarded("zapis pokoju", () => stats.saveRoom(this.roomId, JSON.stringify(this.snapshot())));
  }

  private snapshot(): Snapshot {
    const token = (id: string) => this.clients.find((c) => c.sessionId === id)?.reconnectionToken ?? this.awaitingReturn.get(id)?.client.reconnectionToken;
    const { match, deadline } = this;
    return {
      v: SNAPSHOT_VERSION,
      players: [...this.players.values()].map((p) => ({ ...p, token: token(p.id), member: this.members.get(p.id) })),
      hostId: this.hostId,
      creatorIp: this.creatorIp,
      roomKey: this.roomKey,
      solo: this.solo,
      phase: this.phase,
      gameId: this.gameId,
      mode: this.mode,
      seats: this.seats,
      tournament: this.tournament,
      markedBy: this.markedBy,
      scores: this.scores,
      evening: this.evening,
      eveningView: this.eveningView,
      vote: this.vote,
      wishes: this.wishes,
      match: match && (({ def, rng: _, ...rest }) => ({ stateVersion: def.stateVersion ?? 0, ...rest }))(match),
      quick: this.quick,
      soloSource: this.soloSource,
      entry: this.entry ?? undefined,
      party: this.party ?? undefined,
      seriesSeconds: this.seriesSeconds,
      away: this.away,
      late: this.late,
      intro: this.intro,
      countdown: this.countdown,
      skipIntro: this.skipIntro,
      began: [...this.began],
      liveValues: this.liveValues,
      timer: deadline && { kind: deadline.kind, msLeft: Math.max(0, deadline.endsAt - Date.now()), fired: deadline.fired === true },
    };
  }

  /** Pokój po restarcie: ten sam kod i te same id graczy; wszyscy są rozłączeni i mają zwykły czas na powrót. */
  private restore(saved: Snapshot) {
    this.solo = saved.solo;
    if (saved.solo) this.maxClients = 1;
    this.hostId = saved.hostId;
    this.roomKey = saved.roomKey;
    this.phase = saved.phase;
    this.gameId = saved.gameId;
    this.mode = saved.mode;
    this.seats = saved.seats;
    this.tournament = saved.tournament;
    this.markedBy = saved.markedBy;
    this.scores = saved.scores;
    this.evening = saved.evening;
    this.eveningView = saved.eveningView;
    this.vote = saved.vote;
    this.wishes = saved.wishes;
    this.intro = saved.intro;
    this.countdown = saved.countdown;
    this.skipIntro = saved.skipIntro;
    this.began = new Set(saved.began);
    this.liveValues = saved.liveValues;
    this.quick = saved.quick ?? false;
    this.soloSource = saved.soloSource ?? "list";
    this.entry = saved.entry ?? null;
    if (saved.party) {
      const { fixedGame, ...party } = saved.party;
      this.party = { ...party, ...(fixedGame && { large: true as const }) };
    }
    if (this.party?.large) this.maxClients = LARGE_SEATS;
    this.seriesSeconds = saved.seriesSeconds ?? 0;
    this.away = saved.away ?? [];
    this.late = saved.late ?? [];
    for (const { token: _, member, ...player } of saved.players) {
      this.players.set(player.id, { ...player, connected: false, look: lookOr(player.look, player.nick) });
      if (member !== undefined) this.members.set(player.id, member);
    }

    const def = saved.gameId ? GAMES[saved.gameId] : undefined;
    if (saved.match && def && (def.stateVersion ?? 0) === saved.match.stateVersion && this.readable(def, saved.match.state)) {
      const { stateVersion: _, ...match } = saved.match;
      // Zapis sprzed fazy 17 nie zna początku ani źródła partii: od chwili odtworzenia, jak od gospodarza.
      this.match = {
        startedAt: Date.now(), source: "host", kind: this.matchKind(), observers: 0, started: !saved.intro, timeouts: {}, reactions: 0,
        ...match, def, rng: newRng(),
      };
      const { timer } = saved;
      if (timer?.fired) this.deadline = { kind: timer.kind, endsAt: Date.now(), fired: true };
      else if (timer) this.arm(timer.kind, Math.max(timer.msLeft, RESTORE_GRACE_MS));
    } else if (saved.phase !== "lobby") {
      // Partia sprzed wdrożenia, której ta wersja gry nie poprowadzi: pokój, ludzie i punkty wieczoru zostają.
      this.toLobby();
      this.intro = this.countdown = this.skipIntro = false;
      this.began.clear();
      this.liveValues = {};
    }
    // Gra usunięta z rejestru: lobby bez wyboru.
    if (this.gameId && !GAMES[this.gameId]) {
      this.gameId = this.mode = null;
      this.seats = [];
    }

    if (saved.creatorIp !== undefined) {
      this.creatorIp = saved.creatorIp;
      roomsByIp.set(saved.creatorIp, (roomsByIp.get(saved.creatorIp) ?? 0) + 1);
    }
    // Colyseus liczy osoby przy wejściu; odtworzeni nie wchodzą, tylko wracają, więc licznik (ekran „Wróć do pokoju”) ustawiamy sami.
    const listing = (this as unknown as { _listing: { clients: number } })._listing;
    listing.clients = saved.players.length;
    for (const { id, nick, token } of saved.players) {
      // Zwykłe czekanie na powrót, tylko zamiast zerwanego połączenia jest sam token. Bez tokenu nikt nie wróci, więc losowy.
      const ghost = { sessionId: id, reconnectionToken: token ?? randomUUID(), auth: { nick } } as unknown as Client;
      void this.returned(ghost, this.players.get(id)!).then((back) => {
        if (back || this.closing) return;
        this.guarded("brak powrotu po restarcie", () => this.removePlayer(id));
        // Zwolnione miejsce też liczymy sami: bez tego powrót kodem do prawie pełnego pokoju zostawiałby go zamkniętego dla następnych.
        listing.clients--;
        if (this.players.size < this.maxClients) void this.unlock();
        this.update();
      });
    }
  }

  /** Czy ta wersja gry umie jeszcze czytać zapisany stan: błąd tutaj nie może wracać przy każdym rozsyłaniu widoku. */
  private readable(def: GameDefinition<unknown, unknown>, state: unknown) {
    try {
      def.waitingFor(state);
      def.isOver(state);
      for (const id of [...this.seats, ""]) def.playerView(state, id);
      return true;
    } catch (error) {
      this.logError("odczyt zapisanej partii", error);
      return false;
    }
  }

  onAuth(_client: Client, options: { nick?: unknown; partyKey?: unknown; look?: unknown }, context: AuthContext) {
    // Liczy się dopiero pokój, do którego ktoś wszedł: same rezerwacje nie zapełnią serwera, a dołączanie i powroty działają zawsze.
    if (this.players.size === 0 && [...liveRooms].filter((room) => room.players.size > 0).length >= MAX_ROOMS) throw new ServerError(503, "Serwer jest teraz pełny. Spróbuj za kilka minut.");
    if (this.party) return this.partyAuth(this.party.id, options?.partyKey);
    const nick = cleanNick(options?.nick);
    if (!nick) throw new ServerError(400, typeof options?.nick === "string" && rudeNick(options.nick) ? "Wybierz inny nick." : "Nick musi mieć od 1 do 16 znaków.");

    // Pierwszy wchodzący to twórca pokoju: tylko on liczy się do limitu pokoi na IP.
    if (this.players.size === 0 && this.creatorIp === undefined) {
      const ip = (this.solo ? "solo:" : "") + (context.headers.get("cf-connecting-ip") ?? context.ip ?? "?");
      const count = roomsByIp.get(ip) ?? 0;
      if (count >= (this.solo ? SOLO_ROOMS_PER_IP : ROOMS_PER_IP)) throw new ServerError(429, "Masz już otwarte za dużo pokoi.");
      roomsByIp.set(ip, count + 1);
      this.creatorIp = ip;
    }
    return { nick, look: cleanLook(options.look) };
  }

  /** Stół imprezy wpuszcza jej uczestnika pod nickiem z imprezy; jedna osoba siedzi w jednym miejscu. */
  private partyAuth(party: number, key: unknown) {
    const member = typeof key === "string" ? stats.impreza.member(party, key) : null;
    if (!member) throw new ServerError(403, STRANGER);
    if (tablesOf(party).some((room) => room.holds(member.id))) throw new ServerError(409, "Siedzisz już przy innym stole.");
    return { nick: member.nick, member: member.id, look: stats.impreza.looks(party)[member.id] };
  }

  onJoin(client: Client, _options: unknown, auth: { nick: string; member?: MemberId; look?: string | null }) {
    const key = nickKey(auth.nick);
    if (this.party && auth.member !== undefined) {
      // Miejsce zostawione przy innym stole zwalnia się od razu, nie po 10 minutach.
      for (const room of tablesOf(this.party.id)) if (room !== this) room.unseat(auth.member);
      this.members.set(client.sessionId, auth.member);
    }
    // Powrót kodem po utracie tokenu: rozłączony o tym samym nicku to ta sama osoba, więc nowa sesja bierze jego miejsce.
    // Obecnego gracza nikt tak nie zastąpi; pokój solo nie ma kodu.
    const ghost = this.solo ? undefined : [...this.players.values()].find((p) => !p.connected && nickKey(p.nick) === key);
    if (ghost) this.takeOver(ghost, client.sessionId, auth.nick, auth.look ?? ghost.look);
    else {
      const taken = new Set([...this.players.values()].map((p) => p.color));
      const mine = (p: LeftSeat) => !this.players.has(p.id) && (this.party ? p.member === auth.member : p.key === key);
      const left = this.phase === "playing" ? this.match?.left?.find(mine) : undefined;
      const away = this.away.find(mine);
      const old = left ?? away;
      const color = old && !taken.has(old.color) ? old.color : roomColors(this.party?.large).find(c => !taken.has(c))!;
      // Błąd w zasadach gry nie blokuje wejścia: osoba ogląda, a partia trwa bez niej.
      if (left) this.guarded("powrót do partii", () => this.reseat(this.match!, left.id, client.sessionId));
      this.players.set(client.sessionId, { id: client.sessionId, nick: auth.nick, color, connected: true, ready: false, look: lookOr(auth.look, auth.nick) });
      if (away) this.backToSeries(away.id, client.sessionId);
    }
    // Powrót pod nową sesją odświeża pisownię także bez rozegrania kolejnej partii.
    const previousNick = this.evening.nicks[key];
    if (Object.hasOwn(this.evening.nicks, key) && previousNick !== auth.nick) {
      this.evening = { ...this.evening, nicks: { ...this.evening.nicks, [key]: auth.nick } };
      this.eveningView = {
        ...this.eveningView,
        table: this.eveningView.table.map((row) => row.key === key ? { ...row, nick: auth.nick } : row),
        titles: this.eveningView.titles.map((title) => nickKey(title.nick) === key ? { ...title, nick: auth.nick } : title),
      };
    }
    if (!this.hostId) this.hostId = client.sessionId;
    // Gra już wybrana i jest wolne miejsce: nowy gracz od razu gra, gospodarz nie musi go zaznaczać.
    if (!ghost && this.phase === "lobby" && this.seats.length < this.maxSeats()) this.seats = [...this.seats, client.sessionId];
    else if (!ghost && this.phase !== "lobby" && !this.seats.includes(client.sessionId)) this.late = [...this.late, client.sessionId];
    if (this.solo) this.startMatch(GAMES[this.gameId!], INTRO_SECONDS, false, this.soloSource);
    this.update();
  }

  /** Powrót po świadomym wyjściu na to samo miejsce w kolejności. Zegar zostaje: kolejka nie zmienia się przez sam powrót. */
  private reseat(match: Match, from: string, id: string) {
    const { def, order } = match;
    // Gra z `leave`, ale bez `rejoin`, dalej pomijałaby tę osobę, także w wynikach. Najstarsze zapisy nie znają kolejności.
    if (!order || (def.leave && !def.rejoin)) return;
    // Najpierw stan: gdy `rejoin` rzuci wyjątek, nic się jeszcze nie zmieniło.
    if (def.rejoin) match.state = def.rejoin(renameId(match.state, from, id), id);
    match.left = match.left!.filter((p) => p.id !== from);
    this.rename(from, id);
    this.seats = match.order!.filter((p) => p === id || this.seats.includes(p));
  }

  /** Powrót do serii: punkty od razu, miejsce w bieżącej grze (po `reseat`), a bez niego w najbliższej przerwie. */
  private backToSeries(from: string, id: string) {
    if (this.seats.includes(id)) this.away = this.away.filter((p) => p.id !== id);
    else this.rename(from, id);
    if (this.phase === "over") this.seatReturned();
  }

  private returnedIds() {
    return this.away.filter((p) => this.players.has(p.id)).map((p) => p.id);
  }

  /** Przerwa w serii: miejsce dostają ci, którzy wrócili w trakcie gry. Zawsze się mieszczą, bo seria i pokój mają ten sam limit osób. */
  private seatReturned() {
    const back = this.returnedIds();
    if (!back.length) return;
    this.away = this.away.filter((p) => !back.includes(p.id));
    this.seats = [...this.seats, ...back];
  }

  /** Nowa sesja tej samej osoby: jej miejsce, punkty, głosy i stan partii pod nowym id. */
  private rename(from: string, id: string) {
    const swap = <T>(value: T) => renameId(value, from, id);
    this.seats = swap(this.seats);
    this.tournament = swap(this.tournament);
    this.markedBy = swap(this.markedBy);
    this.scores = swap(this.scores);
    this.vote = swap(this.vote);
    this.wishes = swap(this.wishes);
    this.liveValues = swap(this.liveValues);
    this.began = new Set(swap([...this.began]));
    this.away = swap(this.away);
    this.late = swap(this.late);
    if (!this.match) return;
    if (this.match.left) this.match.left = swap(this.match.left);
    if (this.match.order) this.match.order = swap(this.match.order);
    this.match.state = swap(this.match.state);
    this.match.result = swap(this.match.result);
  }

  /** Nowa sesja zamiast rozłączonej: to samo miejsce w pokoju i w partii, kolor, rola gospodarza, punkty i głosy pod nowym id. */
  private takeOver(ghost: LobbyPlayer, id: string, nick: string, look?: string) {
    const from = ghost.id;
    // Mapa od nowa, żeby kolejność graczy została.
    this.players = new Map([...this.players].map(([key, p]) => (key === from ? [id, { ...p, id, nick, look, connected: true }] : [key, p])));
    if (this.hostId === from) this.hostId = id;
    this.rename(from, id);
    this.members.delete(from);
    this.messageCounts.delete(from);
    this.liveCounts.delete(from);
    this.reactCounts.delete(from);
    // Stary token przestaje działać; czekające onLeave ducha kończy się na removePlayer, które nie ma już kogo usuwać.
    this.awaitingReturn.get(from)?.reconnection.reject();
  }

  async onLeave(client: Client, code?: number) {
    const player = this.players.get(client.sessionId);
    if (!player || this.closing) return;
    if (code !== CloseCode.CONSENTED) {
      if (await this.returned(client, player)) return;
      // Zamknięcie pokoju odrzuca też czekanie na powrót: to nie jest wyjście gracza.
      if (this.closing) return;
    }
    this.removePlayer(client.sessionId);
    this.update();
  }

  /** Czeka na powrót rozłączonego; false, gdy nie wrócił na czas albo został wyrzucony. */
  private async returned(client: Client, player: LobbyPlayer) {
    player.connected = false;
    // Reszta mogła już zgodzić się na rewanż i czekać tylko na niego.
    this.guarded("rewanż po zerwaniu połączenia", () => this.maybeRematch());
    this.update();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      // Partia, która gra dalej bez kogoś, trzyma jego miejsce do końca: uśpiony telefon to nie wyjście.
      // Sprawdzane dopiero po 10 minutach, bo partia mogła ruszyć już po zerwaniu połączenia.
      const reconnection = this.allowReconnection(client, "manual");
      const expire = () => {
        if (this.holdsSeat(client.sessionId)) timer = setTimeout(expire, HOLD_CHECK_MS);
        else reconnection.reject();
      };
      timer = setTimeout(expire, RECONNECT_SECONDS * 1000);
      this.awaitingReturn.set(client.sessionId, { client, reconnection });
      await reconnection;
      player.connected = true;
      this.update();
      return true;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
      this.awaitingReturn.delete(client.sessionId);
    }
  }

  private holdsSeat(id: string) {
    return !this.closing && this.phase === "playing" && (this.match?.players ?? 0) >= 3 &&
      this.seats.includes(id) && this.seats.some((seat) => this.players.get(seat)?.connected);
  }

  /** Zamknięcie serwera: kod, po którym SDK klienta samo próbuje wrócić, zamiast pokazać koniec połączenia. */
  override onBeforeShutdown() {
    this.disconnect(CloseCode.MAY_TRY_RECONNECT).catch(() => {});
  }

  /** Usuwa gracza z pokoju i rozlicza jego miejsce; drugie wywołanie dla tej samej osoby nic nie zmienia. */
  private removePlayer(id: string) {
    const player = this.players.get(id);
    if (player && this.phase !== "lobby" && this.match && this.seats.includes(id)) {
      const order = this.match.order ??= [...this.seats];
      const seat: LeftSeat = { id, at: order.indexOf(id), key: nickKey(player.nick), member: this.members.get(id), nick: player.nick, color: player.color };
      if (this.phase === "playing" && this.match.players >= 3) (this.match.left ??= []).push(seat);
      if (this.tournament && !isDone(this.tournament)) this.away = [...this.away, seat];
    }
    this.players.delete(id);
    this.members.delete(id);
    this.messageCounts.delete(id);
    this.liveCounts.delete(id);
    this.reactCounts.delete(id);
    delete this.wishes[id];
    this.late = this.late.filter((p) => p !== id);
    // Nowy gospodarz to pierwszy obecny; na powrót rozłączonego pokój czekałby do 10 minut bez nikogo, kto może dać start.
    if (this.hostId === id) {
      const present = [...this.players.values()].find((p) => p.connected);
      this.hostId = present?.id ?? this.players.keys().next().value ?? "";
    }
    if (this.seats.includes(id)) {
      this.seats = this.seats.filter((s) => s !== id);
      // Walkower: w grze 1v1 wygrywa ten, kto został. W turnieju gra przepada bez punktów, a turniej trwa.
      if (this.phase === "playing") {
        if (this.goOn(id)) return;
        const walkover = this.seats.length === 1 && !this.tournament;
        this.finish(walkover ? { winner: this.seats[0] } : {}, walkover ? "walkover" : "aborted");
      }
      else if (this.vote) this.voteAfterLeave(id);
      else this.maybeRematch();
    }
  }

  /** Wyjście zwalnia miejsce w pokoju, ale nie usuwa kart ani pionków z partii. */
  private goOn(id: string) {
    const { match } = this;
    if (!match || match.players < 3 || this.seats.length < 2) return false;
    this.guarded("wyjście z trwającej partii", () => {
      const { def } = match;
      const key = def.turn?.(match.state).key;
      const waiting = def.waitingFor(match.state).includes(id);
      if (def.leave) match.state = def.leave(match.state, id, match.rng);
      if (this.intro) {
        if (this.seats.every((seat) => this.began.has(seat))) this.startCountdown();
        return;
      }
      if (this.playForLeft(match)) return;
      if (def.turn ? def.turn(match.state).key !== key : waiting && def.minPlayers > 1) this.startTurnTimer();
    }, () => this.finish({}, "aborted"));
    return true;
  }

  /** Domyka kolejne decyzje nieobecnych. Zwraca true, gdy zakończyła się partia.
   * Gra z leave sama rozstrzyga, co zrobić z nieobecnym (np. Tajniacy zachowują czas szefa). */
  private playForLeft(match: Match): boolean {
    const { def, left } = match;
    const limit = match.players * 4;
    for (let moves = 0; ; moves++) {
      const result = def.isOver(match.state);
      if (result) {
        this.finish(result);
        return true;
      }
      if (!left?.length || def.leave) return false;
      const player = def.waitingFor(match.state).find((id) => left.some((p) => p.id === id));
      if (!player) return false;
      if (moves >= limit || !def.timeoutMove) throw new Error("Nie można zakończyć kolejki nieobecnych");
      const move = def.timeoutMove(match.state, player, match.rng);
      if (!def.validateMove(match.state, player, move, { source: "timeout" })) throw new Error("Niedozwolony ruch za nieobecnego");
      match.state = def.applyMove(match.state, player, move, match.rng);
    }
  }

  /** Wyłączenie serwera (onBeforeShutdown) i bezczynność (touch) zamykają pokój tędy. Kto wtedy odpada, nie wyszedł:
   *  bez walkowera, wpisu pomiaru, rewanżu ani kolejnej gry turnieju. */
  override disconnect(closeCode?: number) {
    this.closing = true;
    return super.disconnect(closeCode);
  }

  onDispose() {
    this.turnTimer?.clear();
    this.checkpoint?.clear();
    this.hostWait?.clear();
    liveRooms.delete(this);
    // Pokój, który skończył się sam, nie ma do czego wracać; przy zamykaniu serwera zapis czeka na odtworzenie.
    if (!stopping) this.guarded("kasowanie zapisu pokoju", () => stats.dropRoom(this.roomId));
    if (this.creatorIp === undefined) return;
    const left = (roomsByIp.get(this.creatorIp) ?? 1) - 1;
    if (left > 0) roomsByIp.set(this.creatorIp, left);
    else roomsByIp.delete(this.creatorIp);
  }

  /** onMessage z limitem wiadomości na sekundę i walidacją zod; po każdej obsłużonej wiadomości rozsyła stan. */
  private on<K extends keyof typeof ROOM_MESSAGES>(
    type: K,
    handler: (client: Client, payload: (typeof ROOM_MESSAGES)[K]["_output"]) => void,
  ) {
    this.onMessage(type, (client: Client, raw: unknown) => {
      if (!this.withinRateLimit(client.sessionId)) return;
      const parsed = ROOM_MESSAGES[type].safeParse(raw);
      if (!parsed.success) return;
      // Wyjątek w obsłudze (np. błąd w zasadach gry) nie może zabić procesu, czyli wszystkich pokoi: wiadomość przepada.
      try {
        handler(client, parsed.data);
      } catch (error) {
        this.logError(`wiadomość ${type}`, error);
      }
      this.update();
    });
  }

  private logError(where: string, error: unknown) {
    console.error(`[${this.roomId}] ${this.gameId ?? "lobby"}, ${where}:`, error);
  }

  /** Zegary i własne kanały: Colyseus nie łapie ich wyjątków, a uncaughtException zamyka cały serwer. Błąd zostaje w pokoju. */
  private guarded(where: string, fn: () => void, recover?: () => void) {
    try {
      fn();
    } catch (error) {
      this.logError(where, error);
      recover?.();
    }
  }

  private withinRateLimit(id: string) {
    const second = Math.floor(Date.now() / 1000);
    const entry = this.messageCounts.get(id);
    if (!entry || entry.second !== second) {
      this.messageCounts.set(id, { second, count: 1 });
      return true;
    }
    return ++entry.count <= MESSAGES_PER_SECOND;
  }

  private isHost(client: Client) {
    return client.sessionId === this.hostId;
  }

  /** Rozłączony gospodarz po HOST_WAIT_MS oddaje rolę pierwszemu obecnemu i po powrocie jej nie odzyskuje.
   *  Czas biegnie od chwili, gdy jest komu ją oddać, więc po restarcie serwera nie przegrywa z szybszym telefonem o sekundy. */
  private watchHost() {
    const stuck = () => {
      const host = this.players.get(this.hostId);
      return host && !host.connected ? [...this.players.values()].find((p) => p.connected) : undefined;
    };
    if (!stuck()) {
      this.hostWait?.clear();
      this.hostWait = undefined;
      return;
    }
    this.hostWait ??= this.clock.setTimeout(() => {
      this.hostWait = undefined;
      const next = stuck();
      if (!next) return;
      this.hostId = next.id;
      // Gospodarz nie ma życzeń, sam wybiera.
      delete this.wishes[next.id];
      this.update();
    }, HOST_WAIT_MS);
  }

  private resetReady() {
    for (const p of this.players.values()) p.ready = false;
  }

  /** Ile osób może grać w tym, co wybrane (gra albo turniej); 0, gdy nic nie wybrano. */
  private maxSeats() {
    return this.tournament ? MAX_PLAYERS : this.gameId ? Math.min(this.maxClients, GAMES[this.gameId].maxPlayers) : 0;
  }

  private toLobby() {
    this.phase = "lobby";
    this.seatReturned();
    this.away = [];
    // Spóźnieni dostają wolne miejsca jak nowi gracze; kogo gospodarz posadził wśród oglądających, ten ogląda dalej.
    const late = this.late.filter((id) => this.players.get(id)?.connected && !this.seats.includes(id));
    this.seats = [...this.seats, ...late.slice(0, Math.max(0, this.maxSeats() - this.seats.length))];
    this.late = [];
    this.vote = null;
    this.match = null;
    this.resetReady();
    this.disarm();
    if (!this.tournament) return;
    // Powrót na ekran turnieju: ustawienia zostają, tabela i lista gier nie.
    this.tournament = reset(this.tournament);
    this.gameId = null;
    this.mode = null;
  }

  /** Gry, z których składa się seria, i najmniej osób, które mogą ją grać. */
  private tournamentPool() {
    return this.tournament?.cup ? [...ZAWODY_IDS] : MINI_GAME_IDS;
  }
  private tournamentMin() {
    return this.tournament?.cup ? 2 : 1;
  }

  /** Następna gra turnieju: po „Dalej” od wszystkich albo po NEXT_SECONDS. Po końcu turnieju to rewanż z nowym losowaniem. */
  private startTournamentGame() {
    // Zostali sami oglądający (w Igrzyskach: jedna osoba): nie ma komu grać.
    if (this.seats.length < this.tournamentMin()) return this.toLobby();
    if (isDone(this.tournament!)) this.tournament = begin(this.tournament!, this.tournamentPool(), newRng());
    this.gameId = this.tournament!.games[this.tournament!.index];
    this.mode = this.tournament!.cup ? CUP_ID : null;
    this.resetReady();
    this.startMatch(GAMES[this.gameId], INTRO_SECONDS, false, "tournament");
  }

  private maybeFinishVote() {
    if (this.vote && this.seats.every((id) => id in this.vote!.votes)) this.finishVote();
  }

  /** Kto wyszedł, nie głosuje; odpadają też opcje, na które jest już za mało osób. Nie zostaje żadna: lobby. */
  private voteAfterLeave(id: string) {
    const options = this.vote!.options.filter((option) => GAMES[option].minPlayers <= this.seats.length);
    if (options.length === 0) return this.toLobby();
    const votes = Object.entries(this.vote!.votes).filter(([voter, vote]) => voter !== id && options.includes(vote));
    this.vote = { options, votes: Object.fromEntries(votes) };
    this.maybeFinishVote();
  }

  /** Wynik głosowania rusza jak nowa gra: tryb domyślny, pełna instrukcja, bez skończonego turnieju. */
  private finishVote() {
    const gameId = voteWinner(this.vote!.options, this.vote!.votes, newRng());
    this.signal(gameId, "voteWon");
    this.vote = null;
    this.disarm();
    this.tournament = null;
    this.quick = false;
    this.markedBy = {};
    this.gameId = gameId;
    this.mode = defaultMode(gameId, this.party);
    try {
      this.startMatch(GAMES[gameId], INTRO_SECONDS, false, "vote");
    } catch (error) {
      // Jak w turnieju: błąd w zasadach gry nie może zostawić pokoju bez wyjścia.
      this.logError("start gry po głosowaniu", error);
      this.toLobby();
    }
  }

  private maybeRematch() {
    const def = this.gameId ? GAMES[this.gameId] : undefined;
    // Rozłączony nie blokuje rewanżu: liczą się obecni, o ile starcza ich na grę.
    const present = this.seats.filter((id) => this.players.get(id)?.connected);
    if (this.phase !== "over" || this.vote || !def || present.length < def.minPlayers) return;
    if (!present.every((id) => this.players.get(id)?.ready)) return;
    // W turnieju miejsce zostaje (punkty serii); w zwykłej grze rozłączony zjadałby limity tur, więc ogląda.
    if (this.tournament) return this.startTournamentGame();
    this.late = [...this.late, ...this.seats.filter((id) => !present.includes(id))];
    this.seats = present;
    // Na zmianę: kto zaczynał, w rewanżu rusza się ostatni. W mini-grach (minPlayers 1) wszyscy grają naraz,
    // więc rotacja nic nie daje, a tylko przestawia graczy w nagłówku i tabeli.
    if (def.minPlayers > 1) this.seats = [...this.seats.slice(1), this.seats[0]];
    this.resetReady();
    this.startMatch(def, REMATCH_INTRO_SECONDS, this.solo, "rematch");
  }

  private startMatch(def: GameDefinition<unknown, unknown>, introSeconds = INTRO_SECONDS, skipIntro = false, source: MatchSource = "host") {
    const rng = newRng();
    const nicks = this.seats.map((id) => this.players.get(id)?.nick ?? "?");
    const daily = this.dailyAttempt(def.id, source, nicks);
    this.picked = null;
    this.match = {
      // Ziarno dnia tylko dla `setup`: układ jest wspólny, a ruchy losują dalej z rng partii.
      def, state: def.setup(this.seats, daily ? createRng(dailySeed(dailyDay().day, def.id)) : rng, this.mode ?? undefined), rng, result: null,
      order: [...this.seats],
      players: this.seats.length, nicks, startedAt: Date.now(), source, kind: this.matchKind(), observers: this.players.size - this.seats.length,
      started: def.minPlayers > 1, timeouts: {}, reactions: 0, daily,
    };
    this.phase = "playing";
    this.gained = null;
    this.began.clear();
    this.liveValues = {};
    this.liveCounts.clear();
    // Ekran instrukcji mają gry solo (te same, które lobby pokazuje jako „Szybkie”).
    this.intro = def.minPlayers === 1;
    this.countdown = false;
    this.skipIntro = this.intro && skipIntro;
    this.disarm();
    if (!this.intro) {
      this.countEntry();
      return this.startTurnTimer();
    }
    if (this.seats.length === 1) return;
    this.arm("intro", introSeconds * 1000);
  }

  /**
   * Pierwsza próba z kafla wyzwania dnia: solo, źródło `daily`, dzisiejsza gra i ten nick nie zaczął jej jeszcze dziś.
   * Błąd bazy daje zwykłą partię (trening), nigdy drugiej próby do rankingu.
   */
  private dailyAttempt(gameId: string, source: MatchSource, nicks: string[]) {
    if (!this.solo || source !== "daily" || nicks.length !== 1) return false;
    const { midnight, day } = dailyDay();
    if (dailyGame(day, MINI_GAME_IDS) !== gameId) return false;
    let taken = true;
    this.guarded("próba wyzwania dnia", () => {
      taken = stats.dailyTaken(nickKey(nicks[0]), gameId, midnight);
    });
    return !taken;
  }

  private disarm() {
    this.turnTimer?.clear();
    this.deadline = null;
  }

  /** Jedyny sposób na zegar z terminem. Po upływie `deadline` zostaje (klient widzi 0), dopóki nie ruszy następny. */
  private arm(kind: Deadline["kind"], ms: number) {
    this.turnTimer?.clear();
    const deadline: Deadline = (this.deadline = { kind, endsAt: Date.now() + ms });
    this.turnTimer = this.clock.setTimeout(() => {
      // Zegar zastąpiony albo zgaszony w tej samej chwili nie należy już do bieżącej partii.
      if (this.deadline !== deadline) return;
      deadline.fired = true;
      this.expire(kind);
      this.update();
    }, ms);
  }

  /** Zegary nie mają nad sobą try Colyseusa, więc każdy błąd kończy się tutaj wyjściem, które nie zostawia pokoju w połowie. */
  private expire(kind: Deadline["kind"]) {
    if (kind === "vote") return this.guarded("koniec głosowania", () => this.finishVote(), () => this.toLobby());
    if (kind === "intro") return this.guarded("koniec instrukcji", () => this.startCountdown(), () => this.finish({}, "aborted"));
    if (kind === "countdown") {
      if (this.phase !== "playing" || !this.countdown) return;
      return this.guarded("koniec odliczania", () => this.endIntro(), () => this.finish({}, "aborted"));
    }
    // Jak w limicie tury: błąd w zasadach gry nie może zabić procesu, turniej wraca do lobby.
    if (kind === "next") return this.guarded("następna gra turnieju", () => this.startTournamentGame(), () => this.toLobby());
    // Ruch zastępczy za każdego, na kogo wciąż czekamy (w rozstawianiu może to być dwóch graczy).
    // Bez niego nie ruszyłby kolejny limit i partia wisiałaby bez końca, więc po błędzie kończy się bez zwycięzcy.
    this.guarded("ruch po limicie czasu", () => {
      const { def, rng } = this.match!;
      const key = def.turn?.(this.match!.state).key;
      for (const player of def.waitingFor(this.match!.state)) {
        // Jeden strzał lub upływ czasu może zakończyć wspólną decyzję kilku graczy.
        if (this.phase !== "playing" || def.turn?.(this.match!.state).key !== key) break;
        this.play(player, def.timeoutMove!(this.match!.state, player, rng), { source: "timeout" });
      }
    }, () => this.finish({}, "aborted"));
  }

  private startCountdown() {
    if (this.phase !== "playing" || !this.intro || this.countdown) return;
    if (this.seats.length === 1) return this.endIntro();
    this.countdown = true;
    this.arm("countdown", COUNTDOWN_SECONDS * 1000);
  }

  private endIntro() {
    if (this.match) this.match.started = true;
    this.countEntry();
    this.intro = false;
    this.countdown = false;
    this.skipIntro = false;
    this.began = new Set(this.seats);
    if (this.match && !this.playForLeft(this.match)) this.startTurnTimer();
  }

  private play(player: string, move: unknown, context: MoveContext) {
    const match = this.match!;
    if (!match.def.validateMove(match.state, player, move, context)) return;
    if (context.source === "timeout") {
      const key = nickKey(this.players.get(player)?.nick ?? "?");
      match.timeouts[key] = (match.timeouts[key] ?? 0) + 1;
    }
    const before = match.def.waitingFor(match.state).join();
    const keyBefore = match.def.turn?.(match.state).key;
    match.state = match.def.applyMove(match.state, player, move, match.rng);
    try {
      if (this.playForLeft(match)) return;
    } catch (error) {
      this.logError("ruch za nieobecnego", error);
      return this.finish({}, "aborted");
    }
    // Mini-gra ma jeden termin od końca odliczania: wynik ani próba nikomu go nie przesuwa.
    if (match.def.minPlayers === 1) return;
    if (match.def.turn) {
      if (match.def.turn(match.state).key !== keyBefore) this.startTurnTimer();
      return;
    }
    // Nowy limit, gdy zmienia się, na kogo czekamy, albo jeden gracz ma kolejny ruch (np. strzał po trafieniu).
    // Przestawianie statków w fazie równoczesnej nie przedłuża czasu.
    const after = match.def.waitingFor(match.state);
    if (after.join() !== before || after.length === 1) this.startTurnTimer();
  }

  private finish(result: GameResult, outcome: MatchOutcome = "completed") {
    if (!this.match) return;
    if (result.stopped) {
      this.measure("stopped");
      this.toLobby();
      return;
    }
    if (this.match.left?.length && outcome === "completed") {
      const places = result.ranking && !result.places ? this.match.def.places?.(this.match.state) : null;
      result = withoutLeft(result, places ?? null, this.match.left.map((p) => p.id));
    }
    const winners = resultWinners(result).filter(id => this.seats.includes(id));
    this.match.result = result;
    {
      const { def, state } = this.match;
      const ranked = result.ranking ? (result.places ?? def.places?.(state) ?? null) : null;
      // Jedna osoba przy stole (solo, walkower) jest pierwsza, o ile partia ma wynik.
      const places = this.seats.length === 1 && (result.ranking || result.winner) ? { [this.seats[0]]: 1 } : placesFromResult(result, ranked, this.seats);
      this.measure(outcome, places, winners);
    }
    this.phase = "over";
    this.resetReady();
    this.disarm();
    this.intro = false;
    this.countdown = false;
    // Kto wyszedł w trakcie, nie siedzi już w seats, więc nie dostaje porażki.
    const nick = (id: string) => this.players.get(id)?.nick ?? "?";
    const { def, state, rng } = this.match;
    const gamePlaces = result.ranking ? (result.places ?? def.places?.(state) ?? null) : null;
    const eveningPlaces = !this.solo && placesFromResult(result, gamePlaces, this.seats);
    if (eveningPlaces) {
      this.evening = addGame(this.evening, this.gameId!, this.seats.map((id) => ({ key: nickKey(nick(id)), nick: nick(id), place: eveningPlaces[id] })));
      this.eveningView = {
        games: this.evening.games.length,
        played: [...new Set([...this.eveningView.played, this.gameId!])],
        table: eveningTable(this.evening),
        titles: titles(this.evening),
      };
    }
    // Błąd bazy nie zmienia końca partii: wynik, scores, wieczór i turniej rozliczają się jak przy udanym zapisie.
    const win = (gameId: string, winnerId: string) => this.guarded("zapis wygranej", () => stats.record(gameId, this.seats.map(nick), nick(winnerId)));
    if (result.winner) win(this.gameId!, result.winner);
    else if (winners.length) this.guarded("zapis wygranych drużyny", () => stats.record(this.gameId!, this.seats.map(nick), winners.map(nick)));
    // Rekordy mini-gier: wynik każdego gracza, także solo. Gra przerwana nie ma rankingu, więc się nie zapisuje.
    const { record } = this.match.def;
    if (record && result.ranking) {
      const { state } = this.match;
      const finite = (n: number | undefined) => (n !== undefined && Number.isFinite(n) ? n : null);
      const scores = this.seats.map((id) => ({ nick: nick(id), score: record.score(state, id), tie: finite(record.tie?.score(state, id)), detail: soloState(state as { players: string[] }, id) }));
      this.guarded("zapis rekordów", () => stats.recordScores(this.gameId!, scores.filter((s) => Number.isFinite(s.score)), record));
    }
    const seconds = (Date.now() - this.match.startedAt) / 1000;
    if (!this.tournament) {
      if (outcome === "completed" && eveningPlaces) this.score(this.gameId!, eveningPlaces, seconds);
      for (const id of winners) this.scores[id] = (this.scores[id] ?? 0) + 1;
      return;
    }
    this.seriesSeconds = (this.tournament.index === 0 ? 0 : this.seriesSeconds) + seconds;
    this.seatReturned();
    // Turniej: punkty z miejsc (gra przerwana nie ma rankingu, więc nie daje punktów); wygrana w pokoju liczy się za cały turniej.
    this.tournament = advance(this.tournament, this.seats, gamePlaces, this.tournamentPool(), rng);
    if (isDone(this.tournament)) {
      this.away = [];
      const rows = standings(this.tournament, this.seats);
      const seriesPlaces = tablePlaces(rows);
      this.score(this.tournament.cup ? CUP_ID : TOURNAMENT_ID, Object.fromEntries(rows.map((row, i) => [row.id, seriesPlaces[i]])), this.seriesSeconds);
      const champion = winner(this.tournament, this.seats);
      if (!champion) return;
      this.scores[champion] = (this.scores[champion] ?? 0) + 1;
      return win(this.tournament.cup ? CUP_ID : TOURNAMENT_ID, champion);
    }
    this.arm("next", NEXT_SECONDS * 1000);
  }

  /** Wynik stołu dla imprezy: pojedyncza partia albo cała seria. Błąd bazy nie zmienia końca partii. */
  private score(gameId: string, places: Record<string, number>, seconds: number) {
    const { party } = this;
    if (!party) return;
    const rows = this.seats.map((id) => ({ id: this.members.get(id) ?? 0, place: places[id] }));
    this.guarded("zapis punktów imprezy", () => {
      const standing = () => new Map(stats.impreza.standings(party.id).map((row) => [row.id, row]));
      const before = standing();
      if (!stats.impreza.record(party.id, { gameId, rows, seconds })) return;
      this.saveNow = true;
      const after = standing();
      this.gained = new Map(rows.flatMap(({ id }) => {
        const [old, now] = [before.get(id), after.get(id)];
        return old && now ? [[id, { points: now.points - old.points, was: old.place }] as const] : [];
      }));
    });
  }

  /** Mój wynik na imprezie. Bez niego stół działa dalej, więc błąd bazy to po prostu brak linii. */
  private partyMine(id: string): PartyMine | null {
    let mine: PartyMine | null = null;
    this.guarded("punkty imprezy", () => {
      const member = this.members.get(id);
      const row = member !== undefined && stats.impreza.standings(this.party!.id).find((r) => r.id === member);
      const last = row && this.gained?.get(row.id);
      if (row) mine = { points: row.points, place: row.place, gained: last ? last.points : null, was: last ? last.was : null };
    });
    return mine;
  }

  /**
   * Anonimowy wpis pomiaru i wpis historii z nickami; błąd zapisu nie może zepsuć końca partii.
   * `places` po id sesji obecnych przy stole; kto wyszedł, nie ma miejsca.
   */
  private measure(outcome: MatchOutcome, places: Record<string, number> | null = null, winners: string[] = []) {
    const match = this.match!;
    const { players, nicks } = match;
    try {
      stats.recordRoomGame({ roomKey: this.roomKey, gameId: this.gameId!, players, outcome: outcome === "stopped" ? "aborted" : outcome, nicks });
    } catch (error) {
      this.logError("pomiar partii", error);
    }
    const record = match.result?.ranking ? match.def.record : undefined;
    const seatOf = new Map(this.seats.map((id) => [nickKey(this.players.get(id)?.nick ?? "?"), id]));
    this.guarded("zapis historii", () => stats.recordMatch({
      roomKey: this.roomKey, gameId: this.gameId!, mode: this.mode, kind: match.kind, source: match.source,
      startedAt: match.startedAt, endedAt: Date.now(), started: match.started, observers: match.observers, outcome, reactions: match.reactions,
      daily: match.daily ?? false,
      players: nicks.map((nick, index) => {
        const key = nickKey(nick);
        const original = match.order?.[index];
        const id = original === undefined ? seatOf.get(key) : this.seats.includes(original) ? original : undefined;
        // W starszych zapisach bez kolejności jedno miejsce przypisujemy najwyżej raz.
        seatOf.delete(key);
        const score = id !== undefined && record ? record.score(match.state, id) : null;
        const tie = id !== undefined && record?.tie ? record.tie.score(match.state, id) : null;
        return {
          nick: id !== undefined ? (this.players.get(id)?.nick ?? nick) : nick,
          place: id !== undefined ? (places?.[id] ?? null) : null,
          won: id !== undefined && winners.includes(id) && players >= 2,
          score: score !== null && Number.isFinite(score) ? score : null,
          tie: tie !== null && Number.isFinite(tie) ? tie : null,
          left: id === undefined,
          timeouts: match.timeouts[key] ?? 0,
        };
      }),
    }));
  }

  private matchKind(): MatchKind {
    return this.solo ? "solo" : this.tournament ? (this.tournament.cup ? "cup" : this.quick ? "quick" : "tournament") : "room";
  }

  /** Licznik raportu gier; błąd bazy nic w pokoju nie zmienia. */
  private signal(gameId: string, kind: Signal) {
    this.guarded("sygnał gry", () => stats.signal(gameId, kind));
  }

  /** Partia naprawdę ruszyła (mini-gra: po instrukcji) w pokoju założonym po wejściu ze strony gry. */
  private countEntry() {
    if (this.entry) this.guarded("partia ze strony gry", () => stats.entry(this.entry!, "match"));
  }

  private dropPicked() {
    if (this.picked) this.signal(this.picked, "dropped");
    this.picked = null;
  }

  /** Po limicie czasu serwer wykonuje ruch za gracza, który nie zdążył. */
  private startTurnTimer() {
    // Instrukcja i odliczanie nie zużywają limitu gry.
    if (this.intro) return;
    this.disarm();
    const { def, state } = this.match!;
    const seconds = def.turn?.(state).seconds ?? def.turnSeconds;
    if (!seconds || !def.timeoutMove || def.waitingFor(state).length === 0) return;
    this.arm("turn", seconds * 1000);
  }

  /** Wołane także poza try (po obsłudze wiadomości, z zegarów), więc błąd widoku gry kończy się tu: stan nie dochodzi, pokój działa. */
  private update() {
    // Osobno dla każdego: błąd widoku jednej osoby nie odcina pozostałych.
    for (const client of this.clients) this.guarded("rozsyłanie stanu", () => client.send("room", this.viewFor(client.sessionId)));
    this.touch();
    this.watchHost();
    if (this.saveNow) {
      this.saveNow = false;
      return this.save();
    }
    // Punkt kontrolny: zapis niedługo po zmianie, jeden na serię zmian.
    this.checkpoint ??= this.clock.setTimeout(() => this.save(), CHECKPOINT_MS);
  }

  private viewFor(id: string): RoomView {
    const match = this.match;
    // Obserwator dostaje widok gracza "", czyli bez czyichkolwiek ukrytych informacji. W przerwie serii siedzi też ktoś, kto w tę grę nie grał.
    const gameView = match?.def.playerView(match.state, this.seats.includes(id) && (match.order?.includes(id) ?? true) ? id : "");
    const waitingFor = match?.def.waitingFor(match.state) ?? [];
    // Licznik zgłoszeń jest publiczny. Lista oczekujących zdradziłaby kolejność składania kart.
    const privateWaiting = match?.def === bezFiltra && (gameView as BezFiltraView).phase === "submit";
    return {
      code: this.roomId,
      hostId: this.hostId,
      players: [...this.players.values()],
      phase: this.phase,
      solo: this.solo,
      party: this.party && { code: this.party.code, name: this.party.name, ...(this.party.large && { large: true as const }), mine: this.partyMine(id) },
      gameId: this.gameId,
      mode: this.mode,
      seats: this.seats,
      tournament: this.tournament,
      ...(this.returnedIds().length && { returning: this.returnedIds() }),
      markedBy: this.markedBy,
      scores: this.scores,
      evening: this.eveningView,
      wishes: this.wishes,
      vote: this.vote && { ...this.vote, msLeft: Math.max(0, (this.deadline?.endsAt ?? 0) - Date.now()) },
      game: match && {
        view: gameView,
        waitingFor: privateWaiting ? waitingFor.filter(player => player === id) : waitingFor,
        msLeft: this.deadline && Math.max(0, this.deadline.endsAt - Date.now()),
        intro: this.intro,
        countdown: this.countdown,
        skipIntro: this.intro && this.skipIntro,
        began: [...this.began],
        live: this.liveValues,
        result: match.result,
        ...(match.left?.length && { left: match.left.map(({ id, nick, color }) => ({ id, nick: nick ?? "Gracz", color })) }),
        places: match.result?.ranking ? (match.result.places ?? match.def.places?.(match.state) ?? null) : null,
      },
    };
  }

  /** Pokój bez żadnej zmiany przez godzinę jest zamykany. */
  private touch() {
    this.idle?.clear();
    this.idle = this.clock.setTimeout(() => this.disconnect(), IDLE_MS);
  }
}

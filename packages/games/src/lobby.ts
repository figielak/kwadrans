import { z } from "zod";
import type { GameResult, PlayerId } from "./core.ts";
import type { PartyMine } from "./impreza.ts";
import { rudeNick } from "./nick.ts";
import type { Tournament } from "./turniej.ts";
import type { EveningRow, EveningTitle } from "./wieczor.ts";

/** Kolory graczy: dane, nie akcent. Żaden nie przypomina czerwieni akcentu (#ff2445). */
export const PLAYER_COLORS = ["#3b9eff", "#ffc53d", "#46a758", "#8e7cff", "#0ac5b3", "#f76fbe"] as const;

export const MAX_PLAYERS = PLAYER_COLORS.length;
/** Dodatkowe kolory są dostępne wyłącznie przy dużym stole. */
export const TABLE_COLORS = [...PLAYER_COLORS, "#e690ff", "#97d444", "#5ed7ff", "#e7d6a5"] as const;
/** Stół Mafii: piętnaście miejsc. */
export const MAFIA_COLORS = [...TABLE_COLORS, "#ff9650", "#b9bec9", "#a5f2cf", "#b3a52f", "#ffb5a8"] as const;
export const roomColors = (fixedGame?: string): readonly string[] => fixedGame === "mafia" ? MAFIA_COLORS : fixedGame ? TABLE_COLORS : PLAYER_COLORS;
export const NICK_MAX = 16;
/** Limit instrukcji mini-gry przy 2+ grających; jedna osoba czeka na Start bez odliczania. */
export const INTRO_SECONDS = 15;
/** Instrukcja po rewanżu; kolejna gra turnieju zachowuje INTRO_SECONDS. */
export const REMATCH_INTRO_SECONDS = 5;
/** Wspólne odliczanie po instrukcji przy 2+ grających. */
export const COUNTDOWN_SECONDS = 3;

export interface LobbyPlayer {
  id: PlayerId;
  nick: string;
  color: string;
  connected: boolean;
  /** Gość potwierdził, że jest gotów do wybranej gry. Gospodarza nie dotyczy: on daje start. */
  ready: boolean;
  /** Wygląd postaci (`look.ts`); serwer wypełnia go zawsze. */
  look?: string;
}

export type Phase = "lobby" | "playing" | "over";

export interface RoomView {
  code: string;
  hostId: PlayerId;
  players: LobbyPlayer[];
  phase: Phase;
  /** Pokój gry solo z ekranu głównego: jeden gracz, od razu mini-gra, bez lobby, kodu i wpisu w ostatnich pokojach. */
  solo: boolean;
  /** Impreza, do której należy stół; null w zwykłym pokoju. */
  party: { code: string; name: string; fixedGame?: string; mine: PartyMine | null } | null;
  gameId: string | null;
  /** Tryb wybranej gry (id z `modes`); null, gdy gra nie ma trybów. */
  mode: string | null;
  /** Kto gra w wybranej grze, w kolejności ruchów. Reszta ogląda. */
  seats: PlayerId[];
  /** Wybrany albo trwający turniej mini-gier; w trakcie `gameId` to bieżąca gra turnieju. */
  tournament: Tournament | null;
  /** Wrócili do serii w trakcie gry, w której nie mają miejsca: oglądają ją, a miejsce dostaną w przerwie. */
  returning?: PlayerId[];
  /** Kto ostatni zaznaczył grę turnieju („na pewno” albo „bez”): id gry → id gracza. */
  markedBy: Record<string, PlayerId>;
  /** Wygrane partie w tym pokoju. */
  scores: Record<PlayerId, number>;
  /** Gotowe podsumowanie wieczoru. Historia partii zostaje na serwerze. */
  evening: { games: number; played: string[]; table: EveningRow[]; titles: EveningTitle[] };
  /** Życzenia gości w lobby: id gracza → id gry, w którą chce zagrać. Czyszczone startem, wyborem gry i Szybką serią. */
  wishes: Record<PlayerId, string>;
  /** Trwające głosowanie „Inna gra”; faza zostaje `over`, a null znaczy brak głosowania. */
  vote: { options: string[]; votes: Record<PlayerId, string>; msLeft: number } | null;
  game: {
    view: unknown;
    /** Na kogo czekamy: gracz na turze albo kilku naraz (np. rozstawianie statków). */
    waitingFor: PlayerId[];
    /** Ile zostało do końca instrukcji, odliczania albo tury; liczone od odebrania wiadomości (zegary telefonu i serwera się różnią). */
    msLeft: number | null;
    /** Trwa instrukcja lub odliczanie: limit gry jeszcze nie ruszył; przy jednym grającym msLeft jest null. */
    intro: boolean;
    /** Trwa wspólne 3-2-1; intro pozostaje true, msLeft liczy czas do startu gry. */
    countdown: boolean;
    /** Tylko rewanż w pokoju solo: klient pomija instrukcję i wysyła begin; po begin false. */
    skipIntro: boolean;
    /** Kto zgłosił gotowość przyciskiem „Start” na ekranie instrukcji; po jej końcu wszyscy grający. */
    began: PlayerId[];
    /** Ostatnie dekoracyjne wartości z kanału live, do odtworzenia podglądu po reconnect. */
    live: Record<PlayerId, number>;
    result: GameResult | null;
    /** Kto wyszedł z partii, która toczy się dalej: gra wciąż o nim mówi, a na liście pokoju już go nie ma. */
    left?: { id: PlayerId; nick: string; color: string }[];
    /** Miejsca z remisami po partii: result.places, potem def.places; null bez rankingu lub bez definicji miejsc. */
    places: Record<PlayerId, number> | null;
  } | null;
}

/** Zwraca oczyszczony nick albo null, gdy się nie nadaje (długość albo wulgaryzm). */
export function cleanNick(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const nick = raw.trim().replace(/\s+/g, " ");
  return nick.length >= 1 && nick.length <= NICK_MAX && !rudeNick(nick) ? nick : null;
}

/** Schematy wiadomości od klienta do pokoju; serwer odrzuca wszystko, co do nich nie pasuje. */
/** Sześć reakcji pod kropkami: emotki systemowe, indeks idzie przez sieć. */
/** Tyle losowych mini-gier ma Szybka seria. */
export const QUICK_SERIES_LENGTH = 5;

/** Kod zamknięcia połączenia dla wyrzuconego z lobby; klient nie próbuje wtedy wracać i pokazuje komunikat. */
export const KICKED_CLOSE_CODE = 4100;
/** Impreza się skończyła i zamknęła swoje stoły; klient pokazuje jej podsumowanie. */
export const PARTY_ENDED_CLOSE_CODE = 4101;

export const REACTIONS = ["😂", "💀", "😭", "😡", "👏", "💩"] as const;

export const ROOM_MESSAGES = {
  // null: gospodarz wraca z ekranu gry do listy gier.
  pickGame: z.object({ gameId: z.string().nullable() }),
  // Wybór turnieju i zmiana liczby gier (gospodarz); zakres sprawdza cleanConfig.
  pickTournament: z.object({ length: z.number() }),
  // Igrzyska (gospodarz): wszystkie Zawody po kolei, bez ustawień.
  pickCup: z.unknown(),
  // Życzenie gościa w lobby: gra, w którą chce zagrać; null zdejmuje życzenie.
  wish: z.object({ id: z.string().nullable() }),
  // Szybka seria (gospodarz): od razu QUICK_SERIES_LENGTH losowych mini-gier dla wszystkich w pokoju.
  quickSeries: z.unknown(),
  // Zaznaczenie jednej gry turnieju: na pewno, bez albo z powrotem losowo. Może każdy w pokoju.
  markGame: z.object({ id: z.string(), mark: z.enum(["must", "skip", "any"]) }),
  pickMode: z.object({ mode: z.string() }),
  toggleSeat: z.object({ id: z.string() }),
  kick: z.object({ id: z.string() }),
  pickColor: z.object({ color: z.enum(MAFIA_COLORS) }),
  // Własna postać; zepsuty wygląd odrzuca cleanLook.
  pickLook: z.object({ look: z.string().max(32) }),
  ready: z.object({ ready: z.boolean() }),
  start: z.unknown(),
  // „Start” na ekranie instrukcji mini-gry.
  begin: z.unknown(),
  rematch: z.unknown(),
  // Głosowanie „Inna gra”: rozpoczęcie i głos; opcje i prawo głosu sprawdza pokój.
  otherGame: z.unknown(),
  vote: z.object({ id: z.string() }),
  toLobby: z.unknown(),
  // Gospodarz przerywa trwającą partię; wszyscy wracają do lobby bez wyników.
  stopGame: z.unknown(),
  // Kształt ruchu sprawdza moveSchema wybranej gry.
  move: z.unknown(),
  // Dekoracyjny podgląd rywali; osobny kanał i limit, poza validateMove oraz wynikami gry.
  live: z.object({ value: z.number().int().min(0).max(9999) }),
  // Emotka z REACTIONS; osobny kanał i limit, jak live.
  react: z.object({ index: z.number().int().min(0).max(5) }),
  // Otwarcie karty „Jak grać”: tylko licznik w statystykach gier, nic w pokoju się nie zmienia.
  howTo: z.object({ gameId: z.string() }),
};

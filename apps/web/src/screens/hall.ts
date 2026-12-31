import { GAMES, LARGE_SEATS, type ktoZNas, type MemberId, type PartyPerson, type PartyRoom, type PartyTableRow } from "@kwadrans/games";
import { plural } from "./format.ts";

const TOP = 3;
const freeNote = (n: number) => plural(n, "wolne miejsce", "wolne miejsca", "wolnych miejsc");

/** Co mówi kafel stołu i czy da się do niego wejść. */
export function tableState({ gameId, phase, free, elapsedMs, phone, large, players }: PartyRoom): { title: string; note: string; action: string; open: boolean } {
  const title = (gameId && GAMES[gameId]?.name) || (large ? "Duży stół" : "Wybierają grę");
  const minutes = Math.floor((elapsedMs ?? 0) / 60_000);
  const playing = phase === "playing";
  const note = playing ? `Grają od ${minutes ? `${minutes} min` : "chwili"}` : free === 0 ? "Komplet" : large ? `${players.length} z ${LARGE_SEATS} osób` : freeNote(free);
  return { title, note, action: phone ? "Jeden telefon" : free === 0 ? "Pełny" : playing ? "Oglądaj" : "Dosiądź się", open: free > 0 };
}

/** Najpierw stoły, przy których można usiąść; potem trwające partie, a na końcu te bez miejsca. W grupie zostaje kolejność założenia. */
export function hallGroups(all: PartyRoom[]): { sit: PartyRoom[]; busy: PartyRoom[] } {
  const tables = all.filter((t) => !t.large);
  const watch = tables.filter((t) => t.free > 0 && t.phase === "playing");
  const full = tables.filter((t) => t.free === 0);
  return { sit: tables.filter((t) => t.free > 0 && t.phase !== "playing"), busy: [...watch, ...full] };
}

/** Moje miejsce pod nazwą imprezy: ile brakuje do podium albo do lidera, a liderowi, ile ma przewagi. */
export function hallLine(standings: PartyTableRow[], me: MemberId): string | null {
  const mine = standings.find((row) => row.id === me);
  if (!mine) return null;
  const others = standings.filter((row) => row !== mine);
  const [goal, gap] =
    mine.place === 1 ? ["", mine.points - (others[0]?.points ?? mine.points)]
    : mine.place <= 3 ? ["do 1. miejsca ", standings[0].points - mine.points]
    : ["do podium ", standings[2].points - mine.points];
  const more = gap > 0 ? ` · ${goal}${gap} pkt${goal ? "" : " przewagi"}` : "";
  return `${mine.place}. miejsce · ${mine.points} pkt${more}`;
}

export function personStatus({ status, table }: PartyPerson, tables: PartyRoom[]): string {
  if (status === "away") return "poza salą";
  if (status === "hall") return "na sali";
  if (status === "game") return "Kto z nas?";
  const gameId = tables.find((t) => t.code === table)?.gameId;
  return (gameId && GAMES[gameId]?.name) || "przy stole";
}

/**
 * Co przybyło od poprzedniego widoku: kody nowych stołów i klucze `seatKey` osób, które usiadły. Bez poprzedniego widoku wszystko jest zastane.
 * Nowy stół wchodzi cały razem z krzesłami, więc jego osoby nie są liczone osobno.
 */
export function newAtTables(before: PartyRoom[] | null, now: PartyRoom[]): Set<string> {
  if (!before) return new Set();
  const tables = new Set(before.map((t) => t.code));
  const seated = new Set(before.flatMap((t) => t.players.map((p) => seatKey(t.code, p.nick))));
  return new Set(now.flatMap((t) => (tables.has(t.code) ? t.players.map((p) => seatKey(t.code, p.nick)).filter((key) => !seated.has(key)) : [t.code])));
}
export const seatKey = (table: string, nick: string) => `${table}/${nick}`;

/** Podium i mój wiersz, jeśli na nim nie stoję; kto nie ma punktów, tego tu nie ma. */
export function hallRows(standings: PartyTableRow[], me: MemberId): { top: PartyTableRow[]; mine?: PartyTableRow } {
  const scored = standings.filter((row) => row.points > 0);
  return { top: scored.slice(0, TOP), mine: scored.slice(TOP).find((row) => row.id === me) };
}

/** Zdanie w potwierdzeniu końca imprezy; `game` to „Kto z nas?”. */
export function endNote(tables: PartyRoom[], game: ktoZNas.Tile | null = null): string {
  const n = tables.filter((t) => t.phase === "playing").length + (game?.phase === "question" || game?.phase === "reveal" ? 1 : 0);
  const end = "Zobaczycie podsumowanie, a nowych partii już nie będzie.";
  if (!n) return end;
  const few = /trwające/.test(plural(n, "", "trwające", ""));
  return `${end} ${plural(n, "trwająca partia", "trwające partie", "trwających partii")} się nie ${few ? "policzą" : "policzy"}.`;
}

/** Duże stoły stoją osobno, na górze sali; `gathering` to ten, przy którym zbierają się ludzie, więc nowego nie trzeba otwierać. */
export function largeTables(tables: PartyRoom[]): { all: PartyRoom[]; gathering?: PartyRoom } {
  const all = tables.filter((t) => t.large);
  const gathering = all.find((t) => t.free > 0 && t.phase !== "playing");
  return { all: gathering ? [gathering, ...all.filter((t) => t !== gathering)] : all, gathering };
}

const CROWD = 10;
/** Goście na scenie: kto jest na sali, ja pierwszy. Dwa rzędy po pięć; gdy to za mało, ostatnie miejsce mówi, ilu jeszcze jest. */
export function hallCrowd(people: PartyPerson[], me: MemberId): { shown: PartyPerson[]; more: number } {
  const here = people.filter((p) => p.status === "hall");
  const sorted = [...here.filter((p) => p.id === me), ...here.filter((p) => p.id !== me)];
  const shown = sorted.length > CROWD ? sorted.slice(0, CROWD - 1) : sorted;
  return { shown, more: sorted.length - shown.length };
}

import { GAMES, type MemberId, type PartyPerson, type PartyRoom, type PartyTableRow } from "@kwadrans/games";
import { plural } from "./format.ts";

const TOP = 5;
const freeNote = (n: number) => plural(n, "wolne miejsce", "wolne miejsca", "wolnych miejsc");

/** Co mówi kafel stołu i czy da się do niego wejść. */
export function tableState({ gameId, phase, free, elapsedMs }: PartyRoom): { title: string; note: string; action: string; open: boolean } {
  const title = (gameId && GAMES[gameId]?.name) || "Wybierają grę";
  const minutes = Math.floor((elapsedMs ?? 0) / 60_000);
  const playing = phase === "playing";
  const note = playing ? `Grają od ${minutes ? `${minutes} min` : "chwili"}` : free === 0 ? "Komplet" : freeNote(free);
  return { title, note, action: free === 0 ? "Pełny" : playing ? "Oglądaj" : "Dosiądź się", open: free > 0 };
}

export function personStatus({ status, table }: PartyPerson, tables: PartyRoom[]): string {
  if (status === "away") return "poza salą";
  if (status === "hall") return "na sali";
  const gameId = tables.find((t) => t.code === table)?.gameId;
  return (gameId && GAMES[gameId]?.name) || "przy stole";
}

/** Pierwsza piątka i mój wiersz, jeśli w niej nie stoję. */
export function hallRows(standings: PartyTableRow[], me: MemberId): PartyTableRow[] {
  const top = standings.slice(0, TOP);
  const mine = standings.find((row) => row.id === me);
  return !mine || top.includes(mine) ? top : [...top, mine];
}

/** Zdanie w potwierdzeniu końca imprezy. */
export function endNote(tables: PartyRoom[]): string {
  const n = tables.filter((t) => t.phase === "playing").length;
  const end = "Zobaczycie podsumowanie, a nowych partii już nie będzie.";
  if (!n) return end;
  const few = /trwające/.test(plural(n, "", "trwające", ""));
  return `${end} ${plural(n, "trwająca partia", "trwające partie", "trwających partii")} się nie ${few ? "policzą" : "policzy"}.`;
}

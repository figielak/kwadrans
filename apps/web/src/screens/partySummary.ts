import { GAMES, type PartySummary, type PartyTableRow, type PartyTitle } from "@kwadrans/games";
import { plural } from "./format.ts";
import { hoursMinutes } from "./report.ts";

const NAMES_MAX = 3;
/** „Ala, Ola i Kuba”. */
export const joinNicks = (nicks: string[]) => (nicks.length > 1 ? `${nicks.slice(0, -1).join(", ")} i ${nicks.at(-1)}` : (nicks[0] ?? ""));

const leaders = (standings: PartyTableRow[]) => standings.filter((row) => row.place === 1);

/** Kto wygrał imprezę; przy tłumie na szczycie sama liczba, bo lista nicków nie jest nagłówkiem. */
export function championLine(standings: PartyTableRow[]): { label: string; names: string } {
  const top = leaders(standings);
  return {
    label: top.length === 1 ? "Mistrz imprezy" : "Remis na szczycie",
    names: top.length > NAMES_MAX ? plural(top.length, "osoba", "osoby", "osób") : joinNicks(top.map((row) => row.nick)),
  };
}

const HEIGHTS = [100, 72, 52];
/** Trzy pierwsze wiersze z pierwszym w środku; wysokość słupka (w %) idzie za miejscem, więc remis stoi równo. */
export function podium<T extends PartyTableRow>(standings: T[]): { row: T; height: number }[] {
  const [first, second, third] = standings.map((row) => ({ row, height: HEIGHTS[row.place - 1] ?? HEIGHTS[2] }));
  return [second, first, third].filter((step) => step !== undefined);
}

export function titleView({ kind, nicks, gameId, count }: PartyTitle): { title: string; who: string; detail: string } {
  const who = joinNicks(nicks);
  switch (kind) {
    case "wins":
      return { title: "Najwięcej wygranych", who, detail: plural(count, "wygrana", "wygrane", "wygranych") };
    case "matches":
      return { title: "Najwięcej partii", who, detail: plural(count, "partia", "partie", "partii") };
    case "rivals":
      return { title: "Najwięcej rywali", who, detail: `z ${count} ${count === 1 ? "osobą" : "osobami"}` };
    case "pair":
      return { title: "Nierozłączna para", who, detail: plural(count, "wspólna partia", "wspólne partie", "wspólnych partii") };
    case "game":
      return { title: "Gra imprezy", who: playedName(gameId ?? ""), detail: plural(count, "partia", "partie", "partii") };
  }
}
/** Serie i gra sali nie są grami z rejestru, a na imprezie liczą się jak jedna partia. */
const OTHERS: Record<string, string> = { turniej: "Turniej", igrzyska: "Igrzyska", "kto-z-nas": "Kto z nas?", "tajna-misja": "Tajna misja" };
export const playedName = (gameId: string) => GAMES[gameId]?.name ?? OTHERS[gameId] ?? "Gra";

export const totals = ({ matches, seconds, standings }: PartySummary) =>
  `${plural(matches, "partia", "partie", "partii")} · ${hoursMinutes(Math.max(60, seconds))} grania · ${plural(standings.length, "osoba", "osoby", "osób")}`;

/** Tekst bez kodu: impreza się skończyła, więc nie ma dokąd wejść. */
export function shareParty(summary: PartySummary): string {
  const { label, names } = championLine(summary.standings);
  const rest = summary.standings.filter((row) => row.place > 1 && row.place <= 3).slice(0, 2);
  return [
    `${summary.name || "Impreza"} w Kwadransie: ${totals(summary)}.`,
    `${label}: ${names} (${summary.standings[0]?.points ?? 0} pkt)`,
    ...rest.map((row) => `${row.place}. ${row.nick} (${row.points} pkt)`),
    ...summary.titles.map((title) => titleView(title)).map(({ title, who, detail }) => `${title}: ${who} (${detail})`),
    "games.figielak.dev",
  ].join("\n");
}

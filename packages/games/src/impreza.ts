import type { Tile as MissionTile, TvView as MissionTv } from "./tajna-misja.ts";
import { z } from "zod";
import { rankPlaces } from "./core.ts";
import { LOCAL_MAX, MAX_WORDS, scoreTurns, turnsFor } from "./czolko.ts";
import type { Tile } from "./kto-z-nas.ts";
import type { Phase } from "./lobby.ts";

/** Impreza: wspólna punktacja wielu stołów (`ZASADY-GIER.md` §20). Stół to zwykły pokój, tu są tylko punkty i kształty danych. */
export const PARTY_MAX_MEMBERS = 30;
export const PARTY_MAX_TABLES = 12;
export const PARTY_NAME_MAX = 30;
/** Punkt za samą grę i dodatek za pierwsze miejsce. */
export const PARTY_PLAY_POINTS = 1;
export const PARTY_WIN_BONUS = 3;
/** Tyle partii tej samej gry w tym samym składzie ma premię; następne dają tylko punkt za grę. */
export const PARTY_BONUS_MATCHES = 2;
/** Tyle żyje zaproszenie do stołu. */
export const PARTY_INVITE_SECONDS = 120;
/** Po tylu godzinach bez dołączenia i wyniku impreza kończy się sama, gdy żaden stół nie działa. */
export const PARTY_IDLE_HOURS = 12;

/** Najmniej osób w partii na jednym telefonie; najwięcej: `LOCAL_MAX` z `czolko.ts`. */
export const LOCAL_MIN = 3;

/** Id uczestnika nadane przez serwer; to nie jest id sesji ani klucz urządzenia. */
export type MemberId = number;

export interface PartyMember {
  id: MemberId;
  nick: string;
}

export interface PartyResult {
  gameId: string;
  /** Klucz licznika powtórek z `partyGameKey`. */
  gameKey: string;
  rows: { id: MemberId; place: number; points: number }[];
}

export interface PartyTableRow extends PartyMember {
  points: number;
  /** Pierwsze miejsca, także wspólne, byle nie wszystkich. */
  wins: number;
  matches: number;
  place: number;
}

export interface PartyTitle {
  kind: "wins" | "matches" | "rivals" | "pair" | "game";
  nicks: string[];
  gameId: string | null;
  count: number;
}

type Placed = { id: MemberId; place: number };

/** Skład bez względu na kolejność osób. */
export const lineupKey = (ids: MemberId[]) => [...ids].sort((a, b) => a - b).join(",");

/** Pierwsze miejsca partii; pusto, gdy zajęli je wszyscy, bo wtedy nikt nie wygrał. */
function winners(rows: Placed[]): MemberId[] {
  const first = rows.filter((row) => row.place === 1);
  return first.length === rows.length ? [] : first.map((row) => row.id);
}

/** Punkty za ukończoną partię; `earlierSame` to liczba wcześniejszych partii tej gry w tym składzie. Null, gdy partia się nie liczy. */
export function partyPoints(rows: Placed[], earlierSame: number): Record<MemberId, number> | null {
  if (rows.length < 2) return null;
  const bonus = earlierSame < PARTY_BONUS_MATCHES ? winners(rows) : [];
  return Object.fromEntries(rows.map(({ id }) => [id, PARTY_PLAY_POINTS + (bonus.includes(id) ? PARTY_WIN_BONUS : 0)]));
}

/** Tura Czółka na jednym telefonie: same liczby, bez haseł. */
export type LocalTurn = { guesser: MemberId; count: number; best: MemberId | null };
export type LocalRow = { id: MemberId; place: number; points: number };

/** Miejsca z tur partii na jednym telefonie; skład wynika z kolejności zgadujących. Null, gdy taka partia nie mogła się odbyć. */
export function localPlaces(turns: LocalTurn[]): Placed[] | null {
  const people = [...new Set(turns.map((t) => t.guesser))];
  if (people.length < LOCAL_MIN || people.length > LOCAL_MAX || turns.length !== turnsFor(people.length)) return null;
  const fair = turns.every(({ guesser, count, best }, i) => guesser === people[i % people.length] && (best === null || (count > 0 && best !== guesser && people.includes(best))));
  if (!fair) return null;
  const ids = people.map(String);
  const places = rankPlaces(ids, scoreTurns(ids, turns.map((t) => ({ guesser: String(t.guesser), count: t.count, best: t.best === null ? null : String(t.best) }))), (a, b) => b - a);
  return people.map((id) => ({ id, place: places[String(id)] }));
}

const byStanding = (a: PartyTableRow, b: PartyTableRow) => b.points - a.points || b.wins - a.wins;

/** Tabela wszystkich uczestników; `members` w kolejności dołączenia, która rozstrzyga pełny remis. */
export function partyTable(results: PartyResult[], members: PartyMember[]): PartyTableRow[] {
  const table = new Map(members.map(({ id, nick }) => [id, { id, nick, points: 0, wins: 0, matches: 0, place: 1 }]));
  for (const { rows } of results) {
    const won = winners(rows);
    for (const { id, points } of rows) {
      const row = table.get(id);
      if (!row) continue;
      row.points += points;
      row.matches += 1;
      if (won.includes(id)) row.wins += 1;
    }
  }
  const sorted = [...table.values()].sort((a, b) => byStanding(a, b) || a.matches - b.matches);
  return sorted.map((row) => ({ ...row, place: 1 + sorted.filter((other) => byStanding(other, row) < 0).length }));
}

/** Tytuły na podsumowanie, od drugiej partii; remis rozstrzyga kolejność tabeli, a gry kolejność rozegrania. */
export function partyTitles(results: PartyResult[], members: PartyMember[]): PartyTitle[] {
  if (results.length < 2) return [];
  const table = partyTable(results, members);
  const titles: PartyTitle[] = [];
  const award = (kind: PartyTitle["kind"], options: { nicks: string[]; gameId?: string; count: number }[], least = 1) => {
    // Sortowanie jest stabilne, więc przy remisie zostaje pierwsza opcja.
    const best = [...options].sort((a, b) => b.count - a.count)[0];
    if (best && best.count >= least) titles.push({ kind, nicks: best.nicks, gameId: best.gameId ?? null, count: best.count });
  };
  const together = (a: MemberId, b: MemberId) => results.filter(({ rows }) => rows.some((r) => r.id === a) && rows.some((r) => r.id === b)).length;
  award("wins", table.map((row) => ({ nicks: [row.nick], count: row.wins })));
  award("matches", table.map((row) => ({ nicks: [row.nick], count: row.matches })));
  award("rivals", table.map((row) => ({ nicks: [row.nick], count: table.filter((other) => other !== row && together(row.id, other.id) > 0).length })));
  award("pair", table.flatMap((a, i) => table.slice(i + 1).map((b) => ({ nicks: [a.nick, b.nick], count: together(a.id, b.id) }))), 2);
  const games = [...new Set(results.map((result) => result.gameId))];
  award("game", games.map((gameId) => ({ nicks: [], gameId, count: results.filter((result) => result.gameId === gameId).length })));
  return titles;
}

/** Bilans pary: w ilu wspólnych partiach która osoba była wyżej; pierwsza stoi ta z lepszym. */
export interface PartyDuel {
  nicks: [string, string];
  wins: [number, number];
  matches: number;
}

/** Pary, które grały ze sobą najczęściej; remis rozstrzyga kolejność tabeli. */
export function partyDuels(results: PartyResult[], members: PartyMember[], limit: number): PartyDuel[] {
  const table = partyTable(results, members);
  const order = new Map(table.map(({ id }, i) => [id, i]));
  const pairs = new Map<string, { ids: [MemberId, MemberId]; wins: [number, number]; matches: number }>();
  for (const { rows } of results) {
    const seated = rows.filter((row) => order.has(row.id)).sort((a, b) => order.get(a.id)! - order.get(b.id)!);
    for (const [i, a] of seated.entries()) {
      for (const b of seated.slice(i + 1)) {
        const key = `${a.id}:${b.id}`;
        const pair = pairs.get(key) ?? { ids: [a.id, b.id], wins: [0, 0], matches: 0 };
        pairs.set(key, pair);
        pair.matches += 1;
        if (a.place !== b.place) pair.wins[a.place < b.place ? 0 : 1] += 1;
      }
    }
  }
  const rank = ({ ids: [a, b] }: { ids: [MemberId, MemberId] }) => order.get(a)! * table.length + order.get(b)!;
  return [...pairs.values()]
    .sort((x, y) => y.matches - x.matches || rank(x) - rank(y))
    .slice(0, limit)
    .map(({ ids: [a, b], wins, matches }) => {
      const nicks: [string, string] = [table[order.get(a)!].nick, table[order.get(b)!].nick];
      return wins[1] > wins[0] ? { nicks: [nicks[1], nicks[0]], wins: [wins[1], wins[0]], matches } : { nicks, wins, matches };
    });
}

/** Mój stan na imprezie, widziany przy stole; `gained` to punkty za partię, która właśnie się skończyła. */
export interface PartyMine {
  points: number;
  place: number;
  gained: number | null;
  /** Miejsce przed tą partią, do pokazania awansu. */
  was: number | null;
}

/** Stół widziany z sali i z TV: nigdy nie niesie stanu gry. */
export interface PartyRoom {
  code: string;
  gameId: string | null;
  phase: Phase;
  /** Kolor jest z pokoju: przy jednym stole się nie powtarza, na całej imprezie już tak. */
  players: { nick: string; color: string; connected: boolean }[];
  free: number;
  /** Ile trwa partia; null poza partią. */
  elapsedMs: number | null;
  /** Partia na jednym telefonie: nie ma pokoju, więc nie da się do niej wejść, a osoby nie mają kolorów. */
  phone?: true;
  /** Duży stół: do 15 osób, gra wybierana przy stole. */
  large?: true;
}

export interface PartyPerson extends PartyMember {
  admin: boolean;
  /** Wygląd postaci (`look.ts`). */
  look?: string;
  /** Przy stole, w „Kto z nas?”, na sali albo bez kontaktu. */
  status: "table" | "game" | "hall" | "away";
  table: string | null;
}

/** Sala: odpowiedź dla uczestnika. */
export interface PartyView {
  code: string;
  name: string;
  me: MemberId;
  admin: boolean;
  people: PartyPerson[];
  tables: PartyRoom[];
  standings: PartyTableRow[];
  matches: number;
  invites: { id: number; from: string; table: string; gameId: string | null; msLeft: number }[];
  /** „Kto z nas?”, gra całej sali; null, gdy nikt jej nie założył. */
  ktoZNas: Tile | null;
  tajnaMisja: MissionTile | null;
}

export interface PartyLastResult {
  id: number;
  gameId: string;
  /** Od pierwszego miejsca. */
  players: { nick: string; place: number; points: number }[];
  /** Ile temu się skończyła. */
  agoMs: number;
}

/** Wiersz tabeli z miejscem sprzed ostatniej partii, do pokazania awansu. */
export interface PartyTvRow extends PartyTableRow {
  was: number;
  look?: string;
}

/** Ekran TV: tylko do odczytu, dla każdego, kto zna kod. */
export interface PartyTvView {
  tajnaMisja?: MissionTv;
  code: string;
  name: string;
  people: number;
  matches: number;
  tables: PartyRoom[];
  /** Wszyscy uczestnicy. */
  standings: PartyTvRow[];
  last: PartyLastResult[];
  duels: PartyDuel[];
}

export interface PartySummary {
  code: string;
  name: string;
  /** Null, gdy pyta TV, a nie uczestnik. */
  me: MemberId | null;
  standings: (PartyTableRow & { look?: string })[];
  titles: PartyTitle[];
  matches: number;
  /** Łączny czas partii. */
  seconds: number;
  /** Z kim grałem najczęściej. */
  buddy: { nick: string; matches: number } | null;
}

/** Czas partii podaje telefon; więcej niż doba to błąd, nie gra. */
const LOCAL_MAX_SECONDS = 86_400;
const member = z.number().int().positive();

/** Treść żądań `/api/impreza`; nick czyści dalej `cleanNick`, a prawa sprawdza serwer. */
export const PARTY_ACTIONS = {
  // Zepsuty wygląd nie zatrzymuje wejścia, więc sprawdza go dopiero cleanLook.
  create: z.object({ nick: z.string(), name: z.string().trim().max(PARTY_NAME_MAX).optional(), look: z.unknown().optional() }),
  join: z.object({ nick: z.string(), look: z.unknown().optional() }),
  admin: z.discriminatedUnion("type", [
    z.object({ type: z.literal("grant"), member }),
    z.object({ type: z.literal("remove"), member }),
    z.object({ type: z.literal("release"), member }),
    z.object({ type: z.literal("end") }),
  ]),
  invite: z.object({ member, table: z.string() }),
  local: z.object({
    game: z.literal("czolko"),
    /** Numer nadany przez telefon; starsza strona go nie wysyła. */
    id: z.string().regex(/^[0-9a-f]{24}$/).optional(),
    people: z.array(member).min(LOCAL_MIN).max(LOCAL_MAX).refine((ids) => new Set(ids).size === ids.length),
  }),
  localResult: z.union([
    z.object({ stop: z.literal(true) }),
    z.object({
      turns: z.array(z.object({ guesser: member, count: z.number().int().min(0).max(MAX_WORDS), best: member.nullable() })).max(LOCAL_MAX),
      seconds: z.number().int().min(0).max(LOCAL_MAX_SECONDS),
    }),
  ]),
};
export type PartyAdminAction = z.infer<typeof PARTY_ACTIONS.admin>;

import { GAMES, nickKey, type RecordRow, SOLO_GAME_IDS, standing } from "@kwadrans/games";
import type { RankingRow } from "../net.ts";
import type { Score } from "./format.ts";

/** Podział ekranu „Rekordy” (31-13): każda gra stoi w dokładnie jednym miejscu. */
export type Entry = { id: string; rows: RecordRow[]; mine: ReturnType<typeof standing> };

/** Tyle rekordów stoi na górze jako większe karty. */
export const REACH = 3;

/** Różnica między dwoma wynikami w jednostkach gry: w głównym wyniku albo, przy równym, w drugim kryterium. */
export const gapBetween = (a: Score, b: Score) => (a.best !== b.best ? { gap: Math.abs(a.best - b.best), onTie: false } : { gap: Math.abs((a.tie ?? 0) - (b.tie ?? 0)), onTie: true });
/** Lider ma 0 w grze, w której więcej znaczy lepiej: rekord pobije pierwszy poprawny wynik. */
export const easyLoot = ({ id, rows }: Entry) => rows.length > 0 && !GAMES[id].record!.lower && rows[0].best === 0;
/** Jak daleko do rekordu względem jego wielkości: pozwala porównać gry o różnych jednostkach. Remis w głównym wyniku to prawie zero. */
const distance = ({ rows, mine }: Entry) => {
  if (!mine) return Infinity;
  const { gap, onTie } = gapBetween(rows[0], mine);
  return onTie ? 0 : gap / Math.max(Math.abs(rows[0].best), 1);
};
/** Najbliższe rekordy, potem łatwe łupy, potem gry bez mojego wyniku z najmniejszą liczbą rywali. */
const byReach = (a: Entry, b: Entry) => distance(a) - distance(b) || Number(easyLoot(b)) - Number(easyLoot(a)) || a.rows.length - b.rows.length;

export interface RecordSections {
  /** Do trzech rekordów na teraz; gdy nie ma czego bić, pierwsza gra bez żadnego wyniku. */
  reach: Entry[];
  led: Entry[];
  toBeat: Entry[];
  /** Grali inni, ja nie. */
  without: Entry[];
  /** Nikt nie ma wyniku. */
  fresh: Entry[];
  /** W ilu grach mam wynik. */
  played: number;
}

export function recordSections(records: Record<string, RecordRow[]>, nick: string | null): RecordSections {
  const games: Entry[] = SOLO_GAME_IDS.map((id) => {
    const rows = records[id] ?? [];
    return { id, rows, mine: nick ? standing(rows, nick, GAMES[id].record!) : null };
  });
  const led = games.filter((g) => g.mine?.place === 1).sort((a, b) => b.mine!.of - a.mine!.of);
  const others = games.filter((g) => g.rows.length > 0 && g.mine?.place !== 1).sort(byReach);
  const fresh = games.filter((g) => g.rows.length === 0);
  const reach = !nick ? [] : others.length > 0 ? others.slice(0, REACH) : fresh.slice(0, 1);
  const rest = (list: Entry[]) => list.filter((g) => !reach.includes(g));
  return { reach, led, toBeat: rest(others).filter((g) => g.mine), without: rest(others).filter((g) => !g.mine), fresh: rest(fresh), played: games.filter((g) => g.mine).length };
}

/** Serwer oddaje najwyżej tylu graczy na grę (`TOP` w stats.ts), więc brak w pełnej tabeli nie znaczy, że gracz nie grał. */
const RANKING_TOP = 10;

/** Równe wygrane i partie to to samo miejsce. */
export const winPlace = (rows: RankingRow[], row: RankingRow) => rows.findIndex((x) => x.wins === row.wins && x.played === row.played) + 1;

/** Zwinięty ranking wygranych: lider (przy remisie wszyscy) i mój bilans albo powód, że go nie ma. */
export function winSummary(rows: RankingRow[], me: string | null) {
  const mine = me ? rows.find((r) => nickKey(r.nick) === nickKey(me)) : undefined;
  const place = mine && winPlace(rows, mine);
  return {
    leaders: rows.filter((r) => winPlace(rows, r) === 1).map((r) => (r === mine ? "Ty" : r.nick)).join(", "),
    best: rows[0],
    mine: mine && { place: place!, wins: mine.wins, played: mine.played },
    missing: !me || mine ? "" : rows.length >= RANKING_TOP ? `poza pierwszą ${RANKING_TOP}` : "bez twojej partii",
  };
}

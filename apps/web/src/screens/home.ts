import { GAMES, SOLO_GAME_IDS, nickKey, type RecordRow, RYBY_SPECIES, type RybyTileView, standing } from "@kwadrans/games";
import type { Daily } from "../net.ts";

export interface HomeGoal {
  id: string;
  /** `chase`: cudzy rekord, do którego mam najbliżej; `defend`: mój rekord, którego bronię przed największą liczbą rywali. */
  kind: "chase" | "defend";
  /** Mój najlepszy wynik. */
  own: number;
  /** Cel: rekord lidera (`chase`) albo wynik osoby tuż za mną (`defend`). */
  target: number;
  /** Kto to jest. */
  who: string;
}

/**
 * Do dwóch gier pod rekordy, bez gry dnia. Bliskość liczona miejscem, nie różnicą wyniku (gry mają różne jednostki).
 * Zero w grze, w której wyższy wynik jest lepszy, to brak rekordu: nie ma czego bić ani bronić.
 */
export function homeGoals({ records, me, skip }: { records: Record<string, RecordRow[]> | null | undefined; me: string; skip: string | null }): HomeGoal[] {
  if (!records || !me) return [];
  const mine = SOLO_GAME_IDS.filter((id) => id !== skip).flatMap((id) => {
    const rows = records[id] ?? [];
    const order = GAMES[id].record!;
    const at = standing(rows, me, order);
    return at && (order.lower || rows[0].best > 0) ? [{ id, at, rows }] : [];
  });
  const chase = mine.filter((g) => g.at.place > 1).sort((a, b) => a.at.place - b.at.place || b.at.of - a.at.of)[0];
  // Do obrony jest tylko wynik osoby tuż za mną; zero w grze, w której więcej znaczy lepiej, nikogo nie goni.
  const defend = mine
    .flatMap((g) => {
      const behind = g.at.place === 1 && g.at.behind ? g.rows.find((r) => nickKey(r.nick) === nickKey(g.at.behind!.nick)) : undefined;
      return behind && (GAMES[g.id].record!.lower || behind.best > 0) ? [{ ...g, behind }] : [];
    })
    .sort((a, b) => b.at.of - a.at.of)[0];
  const behind = defend?.behind;
  return [
    ...(chase ? [{ id: chase.id, kind: "chase" as const, own: chase.at.best, target: chase.rows[0].best, who: chase.rows[0].nick }] : []),
    ...(defend && behind ? [{ id: defend.id, kind: "defend" as const, own: defend.at.best, target: behind.best, who: behind.nick }] : []),
  ];
}

/** Zdanie o rywalu przy celu; wynik stoi obok, więc bez strzałki, która przy obronie wyglądała jak pogorszenie (L-52). */
export const goalText = (kind: HomeGoal["kind"], who: string) => (kind === "chase" ? `Prowadzi ${who}` : `Goni cię ${who}`);

/** Stan wyzwania: bez wyniku sama zasada (próba mogła być porzucona, więc jej nie obiecujemy), potem miejsce dziś i trening (L-53). */
export function dailyStatus(daily: Daily, me: string): string {
  const today = me ? standing(daily.rows, me, GAMES[daily.gameId].record!) : null;
  return today ? `Dziś ${today.place}. z ${today.of} · Zagraj trening` : "Liczy się pierwsza próba";
}

/** Mała linia kafla „Na ryby”, do około 14 znaków: pierwsza pasująca wiadomość. null: gość albo brak odpowiedzi. */
export function rybyTile(tile: RybyTileView | null): { text: string; dot: boolean } {
  if (tile?.beaten) return { text: "Pobity rekord", dot: true };
  if (tile?.fresh) return { text: "Nowy połów", dot: true };
  if (tile?.place) return { text: `${tile.place}. miejsce`, dot: false };
  return { text: tile ? `album ${tile.album}/${RYBY_SPECIES.length}` : `album ${RYBY_SPECIES.length} ryb`, dot: false };
}

/** To samo całym zdaniem, na ekran startowy gry; album pokazuje tam już karta. */
export function rybyNews(tile: RybyTileView | null): string | null {
  if (tile?.beaten) return "Ktoś pobił twój rekord. Szczegóły pod dzwonkiem w porcie.";
  if (tile?.fresh) return "Nowy połów tygodnia czeka w porcie.";
  return tile?.place ? `Połów tygodnia: ${tile.place}. miejsce` : null;
}

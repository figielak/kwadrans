import type { PartyTvView } from "@kwadrans/games";
import { joinNicks, playedName } from "./partySummary.ts";

/** Kod z adresu `/impreza/KOD` albo null, gdy to nie strona TV. */
export const tvCode = (path: string) => /^\/impreza\/([a-z0-9]{4})\/?$/i.exec(path)?.[1].toUpperCase() ?? null;

/** Ogłoszenie na cały ekran: kto wygrał, w co i czy objął prowadzenie. */
export interface TvShow {
  id: number;
  title: string;
  sub: string;
  leader?: string;
}

/** Samodzielny lider; przy zerze i remisie nikt nie prowadzi. */
function leaderOf({ top }: PartyTvView): string | null {
  const first = top.filter((row) => row.place === 1);
  return first.length === 1 && first[0].points > 0 ? first[0].nick : null;
}

/** Co ogłosić po nowym widoku, od najstarszego. Pierwszy widok niczego nie ogłasza: te wyniki padły, zanim ktoś włączył ekran. */
export function showsAfter(before: PartyTvView | null, now: PartyTvView): TvShow[] {
  if (!before) return [];
  const seen = Math.max(0, ...before.last.map((result) => result.id));
  const shows = now.last.filter((result) => result.id > seen).reverse().map(({ id, gameId, winners, players }): TvShow => {
    const game = playedName(gameId);
    if (winners.length === players.length) return { id, title: "Remis", sub: `${game} · ${joinNicks(players)}` };
    return { id, title: `${joinNicks(winners)} ${winners.length === 1 ? "wygrywa" : "wygrywają"}`, sub: game };
  });
  const leader = leaderOf(now);
  // Kilka wyników naraz: nie wiadomo, który zmienił prowadzenie, więc mówi o tym ostatni.
  if (leader && leader !== leaderOf(before) && shows.length) shows[shows.length - 1].leader = leader;
  return shows;
}

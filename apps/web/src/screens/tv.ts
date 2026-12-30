import type { PartyRoom, PartyTvView } from "@kwadrans/games";
import { END_MS } from "../games/mafiaShow.ts";
import { plural } from "./format.ts";
import { hoursMinutes } from "./report.ts";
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
function leaderOf({ standings }: PartyTvView): string | null {
  const first = standings.filter((row) => row.place === 1);
  return first.length === 1 && first[0].points > 0 ? first[0].nick : null;
}

/** Co ogłosić po nowym widoku, od najstarszego. Pierwszy widok niczego nie ogłasza: te wyniki padły, zanim ktoś włączył ekran. */
export function showsAfter(before: PartyTvView | null, now: PartyTvView): TvShow[] {
  if (!before) return [];
  const seen = Math.max(0, ...before.last.map((result) => result.id));
  const shows = now.last.filter((result) => result.id > seen).reverse().map(({ id, gameId, players }): TvShow => {
    const game = playedName(gameId);
    const winners = players.filter((row) => row.place === 1).map((row) => row.nick);
    if (winners.length === players.length) return { id, title: "Remis", sub: `${game} · ${joinNicks(winners)}` };
    if (winners.length > 3) return { id, title: game, sub: `Wygrywają ${joinNicks(winners)}` };
    return { id, title: `${joinNicks(winners)} ${winners.length === 1 ? "wygrywa" : "wygrywają"}`, sub: game };
  });
  const leader = leaderOf(now);
  // Kilka wyników naraz: nie wiadomo, który zmienił prowadzenie, więc mówi o tym ostatni.
  if (leader && leader !== leaderOf(before) && shows.length) shows[shows.length - 1].leader = leader;
  return shows;
}

/** Zapas na drogę wyniku do telefonów. */
const LAG_MS = 400;
/** Ile ms nowy widok ma jeszcze poczekać: telefony przy stole Mafii dopiero odsłaniają ostatnie imię, a wynik zdradzałyby też historia, punkty i stół. */
export function holdMs(shown: PartyTvView | null, next: PartyTvView): number {
  const seen = Math.max(0, ...(shown?.last ?? []).map((result) => result.id));
  return Math.max(0, ...next.last.filter((result) => result.id > seen && result.gameId === "mafia").map((result) => END_MS + LAG_MS - result.agoMs));
}

/** Ogłoszenia czekające w kolejce i tablica: widok, z którego idą punkty, historia i pary. */
export interface TvState {
  view: PartyTvView | null;
  board: PartyTvView | null;
  queue: TvShow[];
  /** Ostatnie ogłoszenie właśnie gaśnie. */
  leaving: boolean;
}
export const TV_START: TvState = { view: null, board: null, queue: [], leaving: false };

/**
 * Nowy widok. Tablica czeka, aż ogłoszenia zejdą z ekranu, bo pod nimi nikt nie widzi, kto awansował.
 * Pierwsza partia nie czeka: ogłoszenie zasłania wtedy zmianę całego układu.
 */
export function takeView(state: TvState, view: PartyTvView): TvState {
  const queue = [...state.queue, ...showsAfter(state.view, view)];
  return { ...state, view, queue, board: queue.length && state.board?.matches ? state.board : view };
}

/** Koniec czasu ogłoszenia: następne wchodzi od razu, ostatnie najpierw gaśnie, a dopiero potem rusza tablica. */
export function nextShow(state: TvState): TvState {
  if (state.queue.length === 1 && !state.leaving) return { ...state, leaving: true };
  const queue = state.queue.slice(1);
  return { ...state, queue, leaving: false, board: queue.length ? state.board : state.view };
}

/** `big` i `row`: obrazek obok opisu; `stack`: obrazek pod nazwą; `text`: bez obrazka; `dense` i `line`: tylko gra i nicki, w dwóch liniach albo w jednej. */
export interface TvLayout {
  cols: 1 | 2 | 3;
  tile: "big" | "row" | "stack" | "text" | "dense" | "line";
  /** Ile wierszy mają „Historia” i „Kto z kim”; przed pierwszą partią to samo miejsce zajmuje kod QR. */
  rows: number;
}
/** Im więcej stołów, tym mniejsze kafle i krótsza historia; wszystkie stoły zawsze są w kadrze. */
export function tvLayout(tables: number): TvLayout {
  if (tables === 0) return { cols: 1, tile: "big", rows: 2 };
  if (tables === 1) return { cols: 1, tile: "big", rows: 5 };
  if (tables === 2) return { cols: 2, tile: "row", rows: 5 };
  if (tables === 3) return { cols: 3, tile: "stack", rows: 4 };
  if (tables === 4) return { cols: 2, tile: "row", rows: 3 };
  if (tables <= 6) return { cols: 3, tile: "text", rows: 3 };
  return { cols: 3, tile: tables <= 9 ? "dense" : "line", rows: 2 };
}

const PAGE = 5;
/** Do dziesięciu osób cała tabela; przy większej piątka stoi, a pod nią idą strony po pięć osób. */
export function tvPages<T>(rows: T[]): { fixed: T[]; pages: T[][] } {
  if (rows.length <= 2 * PAGE) return { fixed: rows, pages: [] };
  const rest = rows.slice(PAGE);
  return { fixed: rows.slice(0, PAGE), pages: Array.from({ length: Math.ceil(rest.length / PAGE) }, (_, i) => rest.slice(i * PAGE, (i + 1) * PAGE)) };
}

/** Stan stołu tam, gdzie na zdanie nie ma miejsca. */
export const shortStatus = ({ phase, free, elapsedMs }: PartyRoom) =>
  phase === "playing" ? `${Math.floor((elapsedMs ?? 0) / 60_000)} min` : free ? plural(free, "wolne", "wolne", "wolnych") : "komplet";
export const ago = (ms: number) => (ms < 60_000 ? "przed chwilą" : `${hoursMinutes(Math.floor(ms / 60_000) * 60)} temu`);

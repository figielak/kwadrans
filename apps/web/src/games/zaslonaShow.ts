import { ZASLONA_ROUNDS, zaslonaDeviation as deviation, type ZaslonaView } from "@kwadrans/games";
import { axisAt, NEAR, PERFECT, tone } from "./stoperShow.ts";

// Za zasłoną: miejsce kulki na torze, werdykt i wskazówka po partii. Czyste funkcje, bez Reacta. Progi jak w Stoperze.

type Round = ZaslonaView["rounds"][number];

/** Numery rund, które toczą się razem: na końcu finał z dwiema kulkami. */
export const HEATS: number[][] = [...Array.from({ length: ZASLONA_ROUNDS - 2 }, (_, i) => [i]), [ZASLONA_ROUNDS - 2, ZASLONA_ROUNDS - 1]];

/** Dotknięcie wcześniej niż tyle ms po zniknięciu kulki to nerwowy palec: nic nie robi (meta jest najwcześniej po 1 s). */
const NERVOUS_MS = 300;
export const tapCounts = (tap: number) => tap >= NERVOUS_MS;

/** Meta leży na tym ułamku toru, za nią zostaje miejsce na przestrzelenie. */
export const GOAL = 0.85;
const END = 0.98;

/**
 * Miejsce kulki w ułamku toru po `t` ms od ruszenia. Do mety stała prędkość (zadanie gry), za metą skala jest ściśnięta,
 * żeby każde spóźnienie zmieściło się w polu i różniło od innych.
 */
export function laneAt(t: number, { visible, hidden }: Round): number {
  const late = (t - visible - hidden) / hidden;
  return late <= 0 ? (GOAL * t) / (visible + hidden) : GOAL + (END - GOAL) * Math.min(1, late) ** 0.6;
}

/** Bez dotknięcia ekran sam kończy rundę po dwukrotności czasu za zasłoną. */
const missed = (tap: number, hidden: number) => tap >= 2 * hidden;

export function verdict(tap: number, hidden: number): { title: string; tone: string } {
  const off = deviation(hidden, tap);
  return { title: missed(tap, hidden) ? "Bez dotknięcia" : off <= PERFECT ? "W punkt!" : off <= NEAR ? "O włos!" : tap < hidden ? "Za wcześnie" : "Za późno", tone: tone(off) };
}

/** Druga linia werdyktu: odchyłka i, gdy nie mówi go tytuł, kierunek. */
export function note(tap: number, hidden: number): string {
  const off = deviation(hidden, tap);
  if (missed(tap, hidden)) return `Liczy się ${off} ms`;
  if (off > NEAR) return `${off} ms`;
  return off === 0 ? "Co do milisekundy" : `${off} ms ${tap < hidden ? "za wcześnie" : "za późno"}`;
}

/** Miejsce kropki rundy w wykresie po partii (procent szerokości): meta w środku, małe odchyłki powiększone jak w Stoperze. */
export const chartAt = (tap: number, hidden: number) => axisAt(tap, hidden);

/** Jedna wskazówka na następną partię; null bez rund (limit czasu). */
export function habit(taps: number[], rounds: Round[]): string | null {
  if (!taps.length) return null;
  const off = taps.map((t, i) => deviation(rounds[i].hidden, t));
  if (off.every((d) => d <= PERFECT)) return "Każda kulka w punkt!";
  const most = taps.length - 2;
  if (taps.filter((t, i) => t < rounds[i].hidden).length >= most) return "Zwykle dotykasz za wcześnie";
  if (taps.filter((t, i) => t > rounds[i].hidden).length >= most) return "Zwykle dotykasz za późno";
  const worst = off.indexOf(Math.max(...off));
  return worst >= most ? "Najwięcej uciekło w finale" : `Najwięcej uciekło w rundzie ${worst + 1}`;
}

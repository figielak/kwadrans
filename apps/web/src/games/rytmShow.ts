import { RYTM_TAPS, rytmDeviation } from "@kwadrans/games";

// Rytm: ślad stuknięć, werdykt rundy, zdanie po partii i takt wahadła. Czyste funkcje, bez Reacta.

export interface Round {
  interval: number;
  taps: number[];
}

/** Nazwy temp kolejnych rund. */
export const TEMPOS = ["Wolno", "Szybko", "Średnio"];

/** Progi średniej odchyłki w ms: zielone do 25 (tyle myli się wprawna ręka), ostrzegawcze powyżej 75. */
export const PERFECT = 25;
export const CLOSE = 75;
export const tone = (off: number) => (off <= PERFECT ? "text-success" : off <= CLOSE ? "text-fg" : "text-warning-text");

/** Błąd każdego z sześciu stuknięć (minus: za wcześnie), ucięty jak w wyniku; null to zgubione uderzenie. */
export function marks({ interval, taps }: Round): (number | null)[] {
  return Array.from({ length: RYTM_TAPS }, (_, i) => {
    if (i >= taps.length) return null;
    const diff = taps[i] - (taps[i - 1] ?? 0) - interval;
    return diff >= interval / 2 ? null : Math.max(-interval / 2, diff);
  });
}

/** Kierunek, gdy większość odchyłki idzie w jedną stronę: -1 za szybko, 1 za wolno, 0 raz tak, raz tak. */
function lean(list: (number | null)[]): number {
  const hits = list.filter((d) => d !== null);
  const sum = hits.reduce((a, d) => a + d, 0);
  return Math.abs(sum) >= 0.6 * hits.reduce((a, d) => a + Math.abs(d), 0) ? Math.sign(sum) : 0;
}

export function verdict(round: Round): { title: string; tone: string; off: number } {
  const off = Math.round(rytmDeviation(round.interval, round.taps));
  const list = marks(round);
  const lost = list.filter((d) => d === null).length;
  const way = lean(list);
  const title =
    round.taps.length === 0 ? "Nie stukano"
    : lost ? (lost === 1 ? "Zgubione uderzenie" : "Zgubione uderzenia")
    : off <= PERFECT ? "Równo!"
    : way < 0 ? "Za szybko"
    : way > 0 ? "Za wolno"
    : "Nierówno";
  return { title, tone: tone(off), off };
}

/** Jedno zdanie po partii: co kosztowało najwięcej. */
export function habit(rounds: Round[]): string {
  if (rounds.every((r) => r.taps.length === 0)) return "Bez stukania liczy się najgorszy wynik";
  const lost = rounds.flatMap((r) => marks(r).filter((d) => d === null).map(() => r.interval / 2));
  const cost = Math.round(lost.reduce((a, d) => a + d, 0) / (rounds.length * RYTM_TAPS));
  if (lost.length === 1) return `Zgubione uderzenie kosztowało ${cost} ms`;
  if (lost.length) return `Zgubione uderzenia (${lost.length}) kosztowały ${cost} ms`;
  const off = rounds.map((r) => rytmDeviation(r.interval, r.taps));
  if (off.every((d) => d <= PERFECT)) return "Równo jak metronom!";
  const way = lean(rounds.flatMap(marks));
  if (way) return `Zwykle stukasz za ${way < 0 ? "szybko" : "wolno"}`;
  return `Najwięcej uciekło w ${["wolnym", "szybkim", "średnim"][off.indexOf(Math.max(...off))]} tempie`;
}

/** Miejsce kropki w śladzie (procent wysokości): równo w środku, za wcześnie wyżej; pierwiastek powiększa małe błędy. */
export function markAt(diff: number, interval: number): number {
  const d = Math.max(-1, Math.min(1, diff / (interval / 2)));
  return 50 + Math.sign(d) * Math.sqrt(Math.abs(d)) * 42;
}

/** Ujemne opóźnienie wahadła (cykl = odstęp od skraju do skraju): skrajne położenie wypada dokładnie w chwili uderzenia. */
export const swingDelay = (interval: number, lead: number) => (lead % interval) - interval;

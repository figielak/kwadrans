import { STOJ_DURATION_MS, STOJ_ERROR_COST, STOJ_FAST_MS, STOJ_MIN_REACTION_MS, STOJ_SCHEDULE } from "@kwadrans/games";

// Stój!: przebieg partii, zdanie po niej i siła fali. Czyste funkcje, bez Reacta.

type Taps = (number | null)[];
/** Los bodźca: trafienie za 2 i za 1, przegapione zielone, dotknięte i zostawione w spokoju czerwone. */
export type Outcome = "fast" | "slow" | "missed" | "error" | "held";

export const outcomes = (taps: Taps, reds: boolean[]): Outcome[] =>
  reds.map((red, i) => {
    const t = taps[i] ?? null;
    if (red) return t === null ? "held" : "error";
    return t === null ? "missed" : t <= STOJ_FAST_MS ? "fast" : "slow";
  });

/** Od tej chwili zaczyna się końcówka, w której pola zmieniają się najszybciej. */
const LAST_MS = 10_000;

/** Jedno zdanie po partii: co kosztowało najwięcej. */
export function habit(taps: Taps, reds: boolean[]): string {
  const list = outcomes(taps, reds);
  const count = (o: Outcome) => list.filter((x) => x === o).length;
  if (taps.every((t) => t === null)) return "Bez dotknięć nie ma punktów";
  const late = (o: Outcome) => list.every((x, i) => x !== o || STOJ_SCHEDULE[i].at >= STOJ_DURATION_MS - LAST_MS);
  const [errors, missed, slow] = [count("error"), count("missed"), count("slow")];
  // Punkty, których zabrakło: błąd zabiera 4, przegapione 2, wolne trafienie 1.
  const worst = Math.max(STOJ_ERROR_COST * errors, 2 * missed, slow);
  if (worst === 0) return "Bezbłędnie i szybko!";
  if (worst === STOJ_ERROR_COST * errors) {
    if (errors === 1) return "Najwięcej zabrało jedno czerwone";
    return late("error") ? "Wszystkie błędy w końcówce" : `Najwięcej zabrały czerwone: ${errors}`;
  }
  if (worst === 2 * missed) return missed > 1 && late("missed") ? "Przegapione tylko w końcówce" : `Najwięcej zabrały przegapione: ${missed}`;
  return `Szybciej! Trafienia tylko za 1 punkt: ${slow}`;
}

/** Średnica fali w px: najszybsza reakcja rozchodzi się na całe pole, od 0,7 s fala jest mała. */
export const waveSize = (ms: number) => Math.round(560 - 340 * Math.min(1, Math.max(0, (ms - STOJ_MIN_REACTION_MS) / 500)));

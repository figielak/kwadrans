/** Czyste obliczenia ekranu Tabeli Schultego: fala na koniec i najlepsza partia z tego telefonu. */
export interface Run {
  total: number;
  splits: number[];
}
/** `grid`: układ partii, z której pochodzi wynik; `prev`: najlepsza partia przed nią, żeby po odświeżeniu nie porównywać wyniku z nim samym. */
export interface Best extends Run {
  grid: string;
  prev: Run | null;
}

export const WAVE_SPREAD_MS = 240;

/** Najlepsza partia sprzed układu `grid`. */
export const bestBefore = (best: Best | null, grid: string): Run | null => (best && best.grid === grid ? best.prev : best && { total: best.total, splits: best.splits });

/** Zapis po partii: nowy tylko wtedy, gdy wynik jest lepszy. */
export function keepBest(best: Best | null, grid: string, run: Run): Best | null {
  const before = bestBefore(best, grid);
  return before && before.total <= run.total ? best : { ...run, grid, prev: before };
}

/** Opóźnienie pola w fali: rośnie z odległością od pola `from` (ostatnia liczba). */
export function waveDelay(i: number, from: number, size: number): number {
  const far = Math.hypot(size - 1, size - 1);
  return Math.round((Math.hypot((i % size) - (from % size), Math.floor(i / size) - Math.floor(from / size)) / far) * WAVE_SPREAD_MS);
}

/** Odczyt z localStorage: cokolwiek innego niż poprawny zapis to brak wyniku. */
export function parseBest(raw: string | null, count: number): Best | null {
  const run = (r: unknown): r is Run => {
    const v = r as Run | null;
    return !!v && Number.isFinite(v.total) && Array.isArray(v.splits) && v.splits.length === count && v.splits.every(Number.isFinite);
  };
  try {
    const best = JSON.parse(raw ?? "null") as Best | null;
    return run(best) && typeof best.grid === "string" && (best.prev === null || run(best.prev)) ? best : null;
  } catch {
    return null;
  }
}

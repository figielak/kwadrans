import { REFLEKS_COUNTED, REFLEKS_PENALTY_MS as PENALTY } from "@kwadrans/games";

// Refleks: rozstrzygnięcie dotknięcia, ślad 12 rund i zdania o karach. Czyste funkcje, bez Reacta.

/** Reakcja szybsza niż 100 ms to zgadywanie: liczy się jak falstart (serwer i tak by ją odrzucił). */
const MIN_REACTION = 100;
/** Spóźniony palec trafia już w następną rundę: przez tyle po „Za wolno!” dotknięcie nie jest falstartem. */
export const LATE_GRACE_MS = 300;

/** `took`: ms od bodźca; `sinceLate`: ms od ostatniego „Za wolno!” (null, gdy go nie było). */
export function tapVerdict({ phase, took, sinceLate }: { phase: string; took: number; sinceLate: number | null }): "hit" | "early" | "ignore" {
  if (phase === "go") return took >= MIN_REACTION ? "hit" : "early";
  if (phase !== "wait" || (sinceLate !== null && sinceLate < LATE_GRACE_MS)) return "ignore";
  return "early";
}

const hits = (times: number[]) => times.filter((t) => t < PENALTY);
const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;

/** Ile kosztuje ostatnia kara; `times` już z nią. Pierwsza odpada jako najgorsza runda, każda następna wchodzi do średniej. */
export function penaltyNote(times: number[]): string {
  const clean = hits(times);
  if (times.length - clean.length === 1) return "Pierwsza kara nic nie kosztuje";
  if (!clean.length) return `Liczy się jak ${PENALTY} ms`;
  return `+${Math.round((PENALTY - mean(clean)) / REFLEKS_COUNTED)} ms do średniej`;
}

/** Wysokość słupka w procentach: 180 ms i szybciej to pełny, 450 ms i wolniej to najniższy, bo zwykłe czasy mieszczą się w 200-350 ms. */
export const barHeight = (ms: number) => Math.round(Math.min(100, Math.max(15, 100 - ((ms - 180) / 270) * 85)));

/** Numer rundy, która odpada z wyniku (-1 bez rund). */
export const worstRound = (times: number[]) => times.indexOf(Math.max(...times));

/** Czy ostatnia runda pobiła wszystkie poprzednie; od trzeciego trafienia, żeby nie padało co chwilę na początku. */
export function fastest(times: number[]): boolean {
  const last = times[times.length - 1];
  const clean = hits(times);
  return last < PENALTY && clean.length >= 3 && clean.slice(0, -1).every((t) => t > last);
}

/** Jedno zdanie pod wynikiem: co odpadło albo ile byłoby bez kar. */
export function summary(times: number[]): string | null {
  const clean = hits(times);
  if (!clean.length) return null;
  const penalties = times.length - clean.length;
  if (penalties === 0) return `Odpadła najwolniejsza runda: ${Math.max(...times)} ms`;
  return penalties === 1 ? "Jedyna kara odpadła jako najgorsza runda" : `Bez kar: ${Math.round(mean(clean))} ms`;
}

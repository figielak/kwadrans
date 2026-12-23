import { expect, test } from "vitest";
import { bestBefore, keepBest, parseBest, WAVE_SPREAD_MS, waveDelay } from "./schulteShow.ts";

const run = (total: number) => ({ total, splits: Array(25).fill(total / 25) });

test("najlepsza partia: zapisuje tylko lepszy wynik i pamięta poprzednią", () => {
  const first = keepBest(null, "a", run(20_000));
  expect(bestBefore(first, "a")).toBeNull();
  expect(bestBefore(first, "b")).toEqual(run(20_000));
  expect(keepBest(first, "b", run(21_000))).toBe(first);
  const second = keepBest(first, "b", run(18_000));
  // Po odświeżeniu ekranu wyniku porównanie dalej dotyczy partii sprzed tej.
  expect(bestBefore(second, "b")).toEqual(run(20_000));
  expect(bestBefore(second, "c")).toEqual(run(18_000));
});

test("zepsuty zapis to brak wyniku", () => {
  for (const raw of [null, "", "{", "3", '{"total":1}', JSON.stringify({ ...run(1), splits: [1], grid: "a", prev: null })]) expect(parseBest(raw, 25), String(raw)).toBeNull();
  const best = keepBest(null, "a", run(20_000));
  expect(parseBest(JSON.stringify(best), 25)).toEqual(best);
});

test("fala rusza z ostatniej liczby i kończy w najdalszym rogu", () => {
  expect(waveDelay(7, 7, 5)).toBe(0);
  expect(waveDelay(24, 0, 5)).toBe(WAVE_SPREAD_MS);
  expect(waveDelay(1, 0, 5)).toBeLessThan(waveDelay(2, 0, 5));
});

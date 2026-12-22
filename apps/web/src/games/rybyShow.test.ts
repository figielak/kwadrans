import type { RybySize } from "@kwadrans/games";
import { expect, test } from "vitest";
import { type Catch, isTrophy, praise } from "./rybyShow.ts";

const haul = (points: number, over: Partial<Catch> = {}, size: RybySize = "small"): Catch => ({
  fish: { size, temperament: "calm", points, jerks: [] },
  landed: true, distance: 0, lost: null, ...over,
});

test("okaz to górna piąta część zakresu swojej wielkości", () => {
  expect([33, 34].map((p) => isTrophy(haul(p).fish))).toEqual([false, true]);
  expect([92, 93].map((p) => isTrophy(haul(p, {}, "big").fish))).toEqual([false, true]);
});

test("pochwała: okaz, najlepsza w wyprawie, potem seria", () => {
  expect(praise([haul(20)])).toBe(null);
  expect(praise([haul(20), haul(40)])).toBe("Okaz!");
  expect(praise([haul(20), haul(25)])).toBe("Najlepsza w tej wyprawie!");
  expect(praise([haul(25), haul(20)])).toBe(null);
  expect(praise([haul(25), haul(20), haul(15)])).toBe("3 z rzędu!");
  expect(praise([haul(25), haul(20, { landed: false, distance: 60 }), haul(15), haul(12)])).toBe(null);
});

test("przegrana chwali tylko rybę, która była tuż przy brzegu", () => {
  expect(praise([haul(20, { landed: false, distance: 10 })])).toBe("Była tuż przy brzegu!");
  expect(praise([haul(20, { landed: false, distance: 50 })])).toBe(null);
});

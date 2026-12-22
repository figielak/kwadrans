import type { RybyCatch } from "@kwadrans/games";
import { expect, test } from "vitest";
import { isTrophy, praise } from "./rybyShow.ts";

/** Płoć ma od 120 do 350 mm. */
const fish = (coins: number, mm = 150): RybyCatch => ({ species: "ploc", mm, coins });
const FAR = 60;

test("okaz to ryba od srebrnego medalu", () => {
  expect([303, 304].map((mm) => isTrophy(fish(10, mm)))).toEqual([false, true]);
});

test("pochwała: okaz, najcenniejsza w wyprawie, potem seria", () => {
  expect(praise([fish(20)], 0)).toBe(null);
  expect(praise([fish(20), fish(40, 340)], 0)).toBe("Okaz!");
  expect(praise([fish(20), fish(25)], 0)).toBe("Najcenniejsza w tej wyprawie!");
  expect(praise([fish(25), fish(20)], 0)).toBe(null);
  expect(praise([fish(25), fish(20), fish(15)], 0)).toBe("3 z rzędu!");
  expect(praise([fish(25), null, fish(15), fish(12)], 0)).toBe(null);
});

test("przegrana chwali tylko rybę, która była tuż przy brzegu", () => {
  expect(praise([null], 10)).toBe("Była tuż przy brzegu!");
  expect(praise([null], FAR)).toBe(null);
});

import type { RybyCatch } from "@kwadrans/games";
import { expect, test } from "vitest";
import { isTrophy, lookOf, praise } from "./rybyShow.ts";

/** Płoć ma od 120 do 350 mm. */
const fish = (coins: number, mm = 150): RybyCatch => ({ species: "ploc", mm, coins });
const before = (best: number | null, row = 0) => ({ best: best === null ? null : fish(best), row });

test("okaz to ryba od srebrnego medalu", () => {
  expect([303, 304].map((mm) => isTrophy(fish(10, mm)))).toEqual([false, true]);
});

test("pochwała: okaz, najcenniejsza w wyprawie, potem seria", () => {
  expect(praise(before(null), fish(20), 0)).toBe(null);
  expect(praise(before(20, 1), fish(40, 340), 0)).toBe("Okaz!");
  expect(praise(before(20, 1), fish(25), 0)).toBe("Najcenniejsza w tej wyprawie!");
  expect(praise(before(25, 1), fish(20), 0)).toBe(null);
  expect(praise(before(25, 2), fish(15), 0)).toBe("3 z rzędu!");
  expect(praise(before(25, 1), fish(12), 0)).toBe(null);
});

test("przegrana chwali tylko rybę, która była tuż przy brzegu", () => {
  expect(praise(before(20, 5), null, 10)).toBe("Była tuż przy brzegu!");
  expect(praise(before(20, 5), null, 60)).toBe(null);
});

test("podpis cienia liczy się z pospolitych, więc nie zdradza rzadkiej ani legendarnej ryby", () => {
  expect(lookOf("staw", "small", 1)).toEqual({ coins: [6, 18], heavy: false });
  expect(lookOf("staw", "medium", 1)).toEqual({ coins: [14, 36], heavy: false });
  expect(lookOf("staw", "big", 1)).toEqual({ coins: [26, 60], heavy: true });
  expect(lookOf("staw", "big", 2).heavy).toBe(false);
  expect(lookOf("jezioro", "big", 2)).toEqual({ coins: [52, 120], heavy: true });
});

import type { RybyCatch } from "@kwadrans/games";
import { expect, test } from "vitest";
import { albumNews, bonusText, isTrophy, lookOf, praise, rack } from "./rybyShow.ts";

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
  expect(lookOf("staw", "big", 1)).toEqual({ coins: [40, 90], heavy: true });
  expect(lookOf("staw", "big", 2).heavy).toBe(false);
  expect(lookOf("jezioro", "big", 2)).toEqual({ coins: [95, 215], heavy: true });
});

test("połów tygodnia: cień podaje punkty, a duży za połowę", () => {
  expect(lookOf("staw", "small", 2, true).coins).toEqual([6, 18]);
  expect(lookOf("staw", "big", 2, true)).toEqual({ coins: [20, 45], heavy: false });
  expect(praise(before(20, 1), fish(25), 0, true)).toBe("Najlepsza w tym podejściu!");
});

test("album: nowy gatunek, potem dłuższa ryba, z odmianą nazwy", () => {
  const entry = (species: RybyCatch["species"], count: number, mm: number) => ({ species, count, mm, firstAt: 0 });
  expect(albumNews(fish(10), [entry("karp", 2, 500), entry("ploc", 1, 150)])).toBe("Nowy gatunek! 2/24");
  expect(albumNews(fish(10, 200), [entry("ploc", 2, 200)])).toBe("Twoja największa płoć");
  expect(albumNews({ species: "szczupak", mm: 900, coins: 80 }, [entry("szczupak", 3, 900)])).toBe("Twój największy szczupak");
  expect(albumNews({ species: "szczupak-widmo", mm: 1200, coins: 80 }, [entry("szczupak-widmo", 2, 1200)])).toBe("Twój największy Szczupak Widmo");
  expect(albumNews(fish(10, 150), [entry("ploc", 2, 200)])).toBe(null);
});

test("na żerdzi najcenniejsza ryba wisi na środku, a obok coraz tańsze", () => {
  const coins = (list: RybyCatch[], best: RybyCatch | null, landed = list.length) => {
    const { hung, more } = rack(list, best, landed);
    return [hung.map((f) => f.coins), more];
  };
  expect(coins([], null)).toEqual([[], 0]);
  expect(coins([fish(9)], fish(9))).toEqual([[9], 0]);
  expect(coins([fish(1), fish(5), fish(3)], fish(5))).toEqual([[1, 5, 3], 0]);
  expect(coins([1, 2, 3, 4, 5, 6, 7].map((n) => fish(n)), fish(7))).toEqual([[3, 5, 7, 6, 4], 2]);
});

test("po odświeżeniu strony najcenniejsza ryba wraca z zapisu, a resztę widać w liczbie", () => {
  const { hung, more } = rack([fish(4)], fish(20, 300), 6);
  expect(hung.map((f) => f.coins)).toEqual([20, 4]);
  expect(more).toBe(4);
});

test("premia mówi, za co jest", () => {
  expect(bonusText([])).toBe(null);
  expect(bonusText([{ kind: "species", coins: 20 }])).toBe("w tym nowy gatunek +20");
  expect(bonusText([{ kind: "species", coins: 300 }, { kind: "gold", coins: 1200 }])).toBe("w tym nowy gatunek +300, złoty medal +1\u00a0200");
});

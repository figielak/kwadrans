import type { RybyAlbumEntry } from "@kwadrans/games";
import { expect, test } from "vitest";
import { freshIn, medalGoal, medalShares, nearestMedal, pride } from "./rybyAlbum.ts";

/** Płoć ma od 120 do 350 mm, lin od 200 do 600 mm. */
const entry = (species: RybyAlbumEntry["species"], mm: number): RybyAlbumEntry => ({ species, mm, count: 1, firstAt: 0 });

test("do następnego medalu brakuje tylu milimetrów, ile dzieli od jego progu", () => {
  expect(medalGoal("ploc", 120)).toEqual({ medal: "bronze", missing: 138 });
  expect(medalGoal("ploc", 303)).toEqual({ medal: "silver", missing: 1 });
  expect(medalGoal("ploc", 304)).toEqual({ medal: "gold", missing: 35 });
  expect(medalGoal("ploc", 350)).toBe(null);
});

test("progi medali leżą na skali gatunku rosnąco", () => {
  const { bronze, silver, gold } = medalShares("lin");
  expect([bronze, silver, gold]).toEqual([0.6, 0.8, 0.95]);
});

test("najbliższy medal liczy się względem zakresu gatunku, a złote ryby odpadają", () => {
  expect(nearestMedal([entry("ploc", 350)])).toBe(null);
  expect(nearestMedal([entry("ploc", 200), entry("lin", 430)])).toEqual({ species: "lin", medal: "bronze", missing: 10 });
});

test("nowe są gatunki, których nie było przy ostatniej wizycie", () => {
  const album = [entry("ploc", 200), entry("lin", 300)];
  expect(freshIn(album, ["ploc"])).toEqual(["lin"]);
  expect(freshIn(album, null)).toEqual(["ploc", "lin"]);
  expect(freshIn(album, ["ploc", "lin"])).toEqual([]);
});

test("na zdjęciu w karcie jest najrzadsza ryba, a wśród równych największa w swoim gatunku", () => {
  expect(pride([])).toBe(null);
  expect(pride([entry("ploc", 350), entry("lin", 300)])?.species).toBe("ploc");
  expect(pride([entry("ploc", 350), entry("wzdrega", 150)])?.species).toBe("wzdrega");
});

import { MINIGOLF_HOLES } from "@kwadrans/games";
import { expect, test } from "vitest";
import { beforeHole, firstWall, rollFrames } from "./minigolfShow.ts";

test("klatki trzymają czas próbek serwera, od 0 do 1", () => {
  const frames = rollFrames({ tick: 0, frames: [[0, 1, 2], [0.5, 3, 4], [2, 5, 6]], hits: [], seconds: 2, end: [5, 6], outcome: "rest" });
  expect(frames.map((f) => f.offset)).toEqual([0, 0.25, 1]);
  expect(frames[1].transform).toBe("translate(3px, 4px)");
});

test("linia celowania kończy się na pierwszej ścianie", () => {
  const { prosta, zakret } = MINIGOLF_HOLES;
  const up = firstWall(prosta, prosta.tee, 2700);
  expect(up[0]).toBeCloseTo(50);
  expect(up[1]).toBeCloseTo(5);
  expect(firstWall(prosta, prosta.tee, 0)[0]).toBeCloseTo(70);
  // Zakręt: prosto w górę jest ukośna banda x + y = 45.
  const bank = firstWall(zakret, zakret.tee, 2700);
  expect(bank[0] + bank[1]).toBeCloseTo(45);
});

test("sumy sprzed dołka odejmują tylko dołek w odsłonie", () => {
  const view = { scores: { a: [2, 3], b: [1, 7] }, total: { a: 5, b: 8 } };
  expect(beforeHole({ ...view, phase: "reveal" as const }).total).toEqual({ a: 2, b: 1 });
  expect(beforeHole({ ...view, phase: "play" as const }).total).toEqual(view.total);
});

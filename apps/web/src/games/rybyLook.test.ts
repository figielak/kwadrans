import { RYBY_SPECIES } from "@kwadrans/games";
import { describe, expect, test } from "vitest";
import { FISH_BOX, fishShapes, pathOf, STILL } from "./rybyLook.ts";

const wild = Array.from({ length: 12 }, (_, i) => ({ phase: (i * Math.PI) / 6, amp: 1, gape: 1, flap: i % 2 ? 1 : -1 }));

describe.each(RYBY_SPECIES.map((s) => [s.name, s.id] as const))("%s", (_, id) => {
  test("mieści się w polu rysunku, stojąc i płynąc", () => {
    const points = [STILL, ...wild].flatMap((pose) => fishShapes(id, pose).flatMap((shape) => shape.points));
    expect(points.flat().every(Number.isFinite)).toBe(true);
    expect(Math.min(...points.map(([x]) => x))).toBeGreaterThanOrEqual(FISH_BOX.x);
    expect(Math.max(...points.map(([x]) => x))).toBeLessThanOrEqual(FISH_BOX.x + FISH_BOX.width);
    expect(Math.min(...points.map(([, y]) => y))).toBeGreaterThanOrEqual(FISH_BOX.y);
    expect(Math.max(...points.map(([, y]) => y))).toBeLessThanOrEqual(FISH_BOX.y + FISH_BOX.height);
  });

  test("sylwetka ma jeden kolor i nie zdradza wzoru", () => {
    const shapes = fishShapes(id, STILL, "gray");
    expect(new Set(shapes.map((s) => s.color))).toEqual(new Set(["gray"]));
    expect(shapes.length).toBeLessThan(fishShapes(id).length);
  });
});

test("każdy gatunek ma inny obrys", () => {
  const outlines = RYBY_SPECIES.map((s) => fishShapes(s.id, STILL, "gray").map(pathOf).join());
  expect(new Set(outlines).size).toBe(RYBY_SPECIES.length);
});

import type { RybyTemperament } from "@kwadrans/games";
import { expect, test } from "vitest";
import { swim } from "./rybySwim.ts";

const ALL: RybyTemperament[] = ["calm", "jerky", "diver", "stubborn"];
const path = (temperament: RybyTemperament, phase = 1) => Array.from({ length: 1800 }, (_, i) => swim(temperament, i / 30, phase));
const range = (values: number[]) => Math.max(...values) - Math.min(...values);

test("ryba nie wypływa poza swoją wodę i nie przeskakuje", () => {
  for (const temperament of ALL) {
    for (const phase of [0, 1, 2.5, 4]) {
      const steps = path(temperament, phase);
      for (const { x, y } of steps) expect(x >= 0 && x <= 1 && y >= 0 && y <= 1).toBe(true);
      for (let i = 1; i < steps.length; i++) expect(Math.hypot(steps[i].x - steps[i - 1].x, steps[i].y - steps[i - 1].y)).toBeLessThan(0.1);
    }
  }
});

test("ryba patrzy tam, dokąd płynie", () => {
  for (const temperament of ALL) {
    const steps = path(temperament);
    for (let i = 1; i < steps.length; i++) {
      const dx = steps[i].x - steps[i - 1].x;
      if (Math.abs(dx) > 0.004) expect(Math.sign(steps[i].turn)).toBe(Math.sign(dx));
    }
  }
});

test("temperament widać: uparta prawie stoi, nerwowa ma postoje i zrywy, tylko nurkująca znika w głębi", () => {
  expect(range(path("stubborn").map((s) => s.x))).toBeLessThan(0.25);
  for (const t of ["calm", "jerky", "diver"] as const) expect(range(path(t).map((s) => s.x)), t).toBeGreaterThan(0.6);
  const speeds = (t: RybyTemperament) => path(t).map((s, i, all) => (i ? Math.hypot(s.x - all[i - 1].x, s.y - all[i - 1].y) : 0)).sort((a, b) => a - b);
  const [calm, jerky] = [speeds("calm"), speeds("jerky")];
  expect(jerky[Math.floor(jerky.length * 0.4)]).toBeLessThan(0.0005);
  expect(jerky[jerky.length - 1]).toBeGreaterThan(calm[calm.length - 1] * 2);
  for (const t of ALL) expect(Math.min(...path(t).map((s) => s.depth)) < 0.5, t).toBe(t === "diver");
});

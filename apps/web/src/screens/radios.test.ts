import { expect, test } from "vitest";
import { nextOption } from "./radios.ts";

// 31-06, L-07: strzałki omijają zajęte kolory i zawijają się na końcu.
test.each([
  [[false, false, false], 0, 1, 1],
  [[false, false, false], 2, 1, 0],
  [[false, false, false], 0, -1, 2],
  [[false, true, true, false], 0, 1, 3],
  [[false, true], 0, 1, 0],
  [[true, true], 0, 1, -1],
  [[true, false], -1, 1, 1],
])("%j od %i krok %i → %i", (disabled, at, step, want) => {
  expect(nextOption(disabled, at, step)).toBe(want);
});

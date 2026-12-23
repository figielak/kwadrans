import { STOJ_SCHEDULE } from "@kwadrans/games";
import { describe, expect, test } from "vitest";
import { habit, outcomes, waveSize } from "./stojShow.ts";

const N = STOJ_SCHEDULE.length;
const reds = Array.from({ length: N }, (_, i) => i % 3 === 2);
/** Wszystkie zielone po `ms`, z podmienionymi bodźcami. */
const taps = (ms: number, change: Record<number, number | null> = {}) => reds.map((red, i) => (i in change ? change[i] : red ? null : ms));
const lastRed = reds.lastIndexOf(true);

test("los każdego bodźca", () => {
  expect(outcomes([400, 401, null, null, 300, 250], [false, false, false, true, true, false])).toEqual(["fast", "slow", "missed", "held", "error", "fast"]);
  expect(outcomes([], [false, true])).toEqual(["missed", "held"]);
});

describe("zdanie po partii", () => {
  test("bez dotknięć i bez błędów", () => {
    expect(habit([], reds)).toBe("Bez dotknięć nie ma punktów");
    expect(habit(taps(300), reds)).toBe("Bezbłędnie i szybko!");
  });
  test("błędy: jeden, kilka i tylko w końcówce", () => {
    expect(habit(taps(300, { 2: 300 }), reds)).toBe("Najwięcej zabrało jedno czerwone");
    expect(habit(taps(300, { 2: 300, 5: 300 }), reds)).toBe("Najwięcej zabrały czerwone: 2");
    expect(habit(taps(300, { [lastRed]: 300, [lastRed - 3]: 300 }), reds)).toBe("Wszystkie błędy w końcówce");
  });
  test("przegapione i wolne trafienia", () => {
    expect(habit(taps(300, { 0: null, 3: null }), reds)).toBe("Najwięcej zabrały przegapione: 2");
    expect(habit(taps(300, { [lastRed - 1]: null, [lastRed - 2]: null }), reds)).toBe("Przegapione tylko w końcówce");
    expect(habit(taps(500), reds)).toBe(`Szybciej! Trafienia tylko za 1 punkt: ${reds.filter((r) => !r).length}`);
  });
});

test("szybsza reakcja daje większą falę", () => {
  expect(waveSize(200)).toBe(560);
  expect(waveSize(300)).toBeGreaterThan(waveSize(450));
  expect(waveSize(900)).toBe(220);
});

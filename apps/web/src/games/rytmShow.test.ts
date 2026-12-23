import { describe, expect, test } from "vitest";
import { habit, marks, swingDelay, verdict } from "./rytmShow.ts";

const steady = (interval: number, offset = 0, n = 6) => Array.from({ length: n }, (_, i) => (i + 1) * (interval + offset));
const rounds = (...offsets: number[]) => [750, 500, 600].map((interval, i) => ({ interval, taps: steady(interval, offsets[i] ?? 0) }));
const skip = (interval: number) => ({ interval, taps: steady(interval, 0, 7).filter((_, i) => i !== 2) });

describe("ślad rundy", () => {
  test("sześć znaków ze znakiem błędu: minus za wcześnie, plus za późno", () => {
    expect(marks({ interval: 600, taps: [580, 1200, 1800, 2400, 3000, 3600] })).toEqual([-20, 20, 0, 0, 0, 0]);
  });
  test("zgubione uderzenie i brakujące stuknięcia to dziury, nie kropki", () => {
    expect(marks(skip(600))).toEqual([0, 0, null, 0, 0, 0]);
    expect(marks({ interval: 600, taps: steady(600, 0, 4) })).toEqual([0, 0, 0, 0, null, null]);
  });
  test("podwójne stuknięcie to błąd za wcześnie, ucięty do połowy odstępu", () => {
    expect(marks({ interval: 600, taps: [600, 640] })[1]).toBe(-300);
  });
});

describe("werdykt rundy", () => {
  test.each([
    [0, "Równo!"],
    [-40, "Za szybko"],
    [40, "Za wolno"],
  ])("odstępy o %i ms inne: %s", (offset, title) => expect(verdict({ interval: 600, taps: steady(600, offset) }).title).toBe(title));
  test("raz za wcześnie, raz za późno", () => {
    expect(verdict({ interval: 600, taps: [660, 1200, 1860, 2400, 3060, 3600] }).title).toBe("Nierówno");
  });
  test("zgubione i brak stukania", () => {
    expect(verdict(skip(600)).title).toBe("Zgubione uderzenie");
    expect(verdict({ interval: 600, taps: [] }).title).toBe("Nie stukano");
  });
});

describe("zdanie po partii", () => {
  test("brak stukania jest wyjaśniony", () => {
    expect(habit([])).toBe("Bez stukania liczy się najgorszy wynik");
    expect(habit(rounds().map((r) => ({ ...r, taps: [] })))).toBe("Bez stukania liczy się najgorszy wynik");
  });
  test("zgubione uderzenie mówi, ile kosztowało", () => {
    const [a, b] = rounds();
    expect(habit([a, b, skip(600)])).toBe("Zgubione uderzenie kosztowało 17 ms");
    expect(habit([skip(750), b, skip(600)])).toBe("Zgubione uderzenia (2) kosztowały 38 ms");
  });
  test("równo, za szybko, za wolno albo najgorsza runda", () => {
    expect(habit(rounds())).toBe("Równo jak metronom!");
    expect(habit(rounds(-40, -30, -35))).toBe("Zwykle stukasz za szybko");
    expect(habit(rounds(40, 30, 35))).toBe("Zwykle stukasz za wolno");
    expect(habit(rounds(0, 60, -40))).toBe("Najwięcej uciekło w szybkim tempie");
  });
});

test("wahadło jest w skrajnym położeniu dokładnie w chwili uderzenia", () => {
  for (const interval of [750, 500, 600]) {
    const delay = swingDelay(interval, 1000);
    expect(delay).toBeLessThanOrEqual(0);
    expect(Math.abs((1000 - delay) % interval)).toBe(0);
  }
});

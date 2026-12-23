import { describe, expect, test } from "vitest";
import { barAt, grownAt, habit, MIN_HOLD_MS, note, verdict } from "./przytrzymajShow.ts";

test("muśnięcie: poniżej 0,3 s, czyli zawsze krócej niż najkrótszy cel", () => {
  expect(MIN_HOLD_MS).toBe(300);
});

describe("werdykt rundy", () => {
  test.each([
    [3000, "W punkt!", "Co do milisekundy"],
    [2900, "W punkt!", "100 ms za krótko"],
    [3101, "O włos!", "101 ms za długo"],
    [2749, "Za krótko", "251 ms"],
    [3700, "Za długo", "700 ms"],
    // Odchyłka jest ucięta do celu, tak jak w wyniku.
    [6000, "Za długo", "3000 ms"],
  ])("cel 3 s, trzymane %i ms: %s, %s", (hold, title, second) => {
    expect(verdict(hold, 3000).title).toBe(title);
    expect(note(hold, 3000)).toBe(second);
  });
});

describe("paski", () => {
  test("cel ma stałą długość, dłuższe trzymanie wystaje, ale mieści się w torze", () => {
    expect(barAt(3000, 3000)).toBe(barAt(1000, 1000));
    expect(barAt(3300, 3000)).toBeGreaterThan(barAt(3000, 3000));
    expect(barAt(6000, 3000)).toBe(100);
    expect(barAt(0, 3000)).toBe(0);
  });

  test("mój pasek rośnie od zera, zwalnia i staje dokładnie na czasie trzymania", () => {
    expect(grownAt(0, 2400)).toBe(0);
    expect(grownAt(0.5, 2400)).toBeGreaterThan(1200);
    expect(grownAt(1, 2400)).toBe(2400);
  });
});

describe("wskazówka po partii", () => {
  const targets = [2000, 3000, 2500, 3000, 4500];
  const by = (...diffs: number[]) => habit(diffs.map((d, i) => targets[i] + d), targets);

  test("ten sam kierunek w co najmniej czterech rundach", () => {
    expect(by(-200, -300, -150, 120, -400)).toBe("Zwykle trzymasz za krótko");
    expect(by(200, 300, 150, 120, 400)).toBe("Zwykle trzymasz za długo");
  });

  test("bez stałego kierunku: runda, w której uciekło najwięcej", () => {
    expect(by(200, -300, 600, -120, 100)).toBe("Najwięcej uciekło w rundzie 3");
    expect(by(200, -300, 150, -120, 900)).toBe("Najwięcej uciekło w finale");
  });

  test("wszystko w punkt, a po limicie czasu nic", () => {
    expect(by(50, -100, 20, 0, 90)).toBe("Każda runda w punkt!");
    expect(habit([], targets)).toBeNull();
  });
});

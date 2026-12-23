import { describe, expect, test } from "vitest";
import { chartAt, GOAL, habit, HEATS, laneAt, note, tapCounts, verdict } from "./zaslonaShow.ts";

test("sześć pojedynczych kulek i finał z dwiema", () => {
  expect(HEATS).toEqual([[0], [1], [2], [3], [4], [5], [6, 7]]);
});

test("nerwowe dotknięcie: liczy się dopiero od 0,3 s po zniknięciu", () => {
  expect(tapCounts(-200)).toBe(false);
  expect(tapCounts(0)).toBe(false);
  expect(tapCounts(299)).toBe(false);
  expect(tapCounts(300)).toBe(true);
});

describe("miejsce kulki na torze", () => {
  const round = { visible: 1000, hidden: 2000 };

  test("stała prędkość do mety", () => {
    expect(laneAt(0, round)).toBe(0);
    expect(laneAt(1500, round)).toBeCloseTo(GOAL / 2);
    expect(laneAt(3000, round)).toBeCloseTo(GOAL);
  });

  test("za metą każde większe spóźnienie widać dalej, a kulka zostaje w polu", () => {
    const late = [100, 670, 1360, 2000].map((d) => laneAt(3000 + d, round));
    expect(late[0]).toBeGreaterThan(GOAL);
    for (let i = 1; i < late.length; i++) expect(late[i]).toBeGreaterThan(late[i - 1] + 0.02);
    expect(late[3]).toBeLessThanOrEqual(1);
  });
});

describe("werdykt", () => {
  test.each([
    [2000, "W punkt!", "Co do milisekundy"],
    [1900, "W punkt!", "100 ms za wcześnie"],
    [2101, "O włos!", "101 ms za późno"],
    [1749, "Za wcześnie", "251 ms"],
    [2700, "Za późno", "700 ms"],
    [4000, "Bez dotknięcia", "Liczy się 2000 ms"],
  ])("meta 2 s, dotknięcie %i ms: %s, %s", (tap, title, second) => {
    expect(verdict(tap, 2000).title).toBe(title);
    expect(note(tap, 2000)).toBe(second);
  });
});

describe("po partii", () => {
  const rounds = Array.from({ length: 8 }, () => ({ visible: 1000, hidden: 2500 }));
  const by = (...diffs: number[]) => habit(diffs.map((d) => 2500 + d), rounds);

  test("stały kierunek od sześciu rund z ośmiu", () => {
    expect(by(-200, -300, -150, 120, -400, -200, 300, -150)).toBe("Zwykle dotykasz za wcześnie");
    expect(by(200, 300, 150, 120, 400, 200, -300, 150)).toBe("Zwykle dotykasz za późno");
  });

  test("bez stałego kierunku: gdzie uciekło najwięcej", () => {
    expect(by(200, -300, 600, -120, 100, -100, 200, -200)).toBe("Najwięcej uciekło w rundzie 3");
    expect(by(200, -300, 150, -120, 100, -100, 200, -900)).toBe("Najwięcej uciekło w finale");
  });

  test("same trafienia i brak rund", () => {
    expect(by(0, 50, -50, 100, -100, 20, 10, 5)).toBe("Każda kulka w punkt!");
    expect(habit([], rounds)).toBeNull();
  });

  test("kropka: przed metą na lewo, za metą na prawo, zawsze w polu", () => {
    expect(chartAt(2500, 2500)).toBe(50);
    expect(chartAt(2400, 2500)).toBeLessThan(47);
    expect(chartAt(2600, 2500)).toBeGreaterThan(53);
    expect(chartAt(0, 2500)).toBeGreaterThanOrEqual(2);
    expect(chartAt(8000, 2500)).toBeLessThanOrEqual(98);
  });
});

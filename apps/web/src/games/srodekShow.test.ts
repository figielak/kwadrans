import { createRng, GAMES, SRODEK_KINDS, type SrodekLine, srodekLines, srodekNearest, type SrodekView } from "@kwadrans/games";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { Srodek } from "./Srodek.tsx";
import { beside, habit, shot, slice, streak } from "./srodekShow.ts";

const long = (line: SrodekLine) => line.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - line[i].x, p.y - line[i].y), 0);
/** Ramiona 0,6 i 0,2 pod kątem prostym. */
const bent: SrodekLine = [{ x: 0.1, y: 0.2 }, { x: 0.7, y: 0.2 }, { x: 0.7, y: 0.4 }];
const near = (line: SrodekLine) => line.map((p) => ({ x: expect.closeTo(p.x), y: expect.closeTo(p.y) }));

describe("kawałek linii", () => {
  test("idzie po linii, z zagięciem po drodze", () => {
    expect(slice(bent, 0.5, 1)).toEqual(near([{ x: 0.5, y: 0.2 }, { x: 0.7, y: 0.2 }, { x: 0.7, y: 0.4 }]));
    expect(slice(bent, 0.5, 0)).toEqual(near([{ x: 0.5, y: 0.2 }, { x: 0.1, y: 0.2 }]));
  });
  test("obie części razem mają długość całej linii", () => {
    expect(long(slice(bent, 0.6, 0)) + long(slice(bent, 0.6, 1))).toBeCloseTo(long(bent));
  });
});

test("liczba stoi obok swojej części, w polu i nie na linii", () => {
  for (let seed = 1; seed <= 60; seed++) {
    for (const line of srodekLines(GAMES.srodek.setup(["a"], createRng(seed)) as SrodekView)) {
      for (const t of [0.2, 0.25, 0.3, 0.7, 0.75, 0.8]) {
        const { x, y } = beside(line, t);
        expect(x).toBeGreaterThanOrEqual(0.1);
        expect(x).toBeLessThanOrEqual(0.9);
        expect(y).toBeGreaterThanOrEqual(0.05);
        expect(y).toBeLessThanOrEqual(0.95);
        expect(srodekNearest(line, { x, y }).distance).toBeGreaterThan(0.07);
      }
    }
  }
});

test("seria trafień liczy się od ostatniej rundy", () => {
  expect(streak([], 2)).toBe(0);
  expect(streak([1, 5, 2, 0.4], 2)).toBe(2);
  expect(streak([1, 5], 2)).toBe(0);
});

describe("strona pomyłki", () => {
  const flat = [{ x: 0.1, y: 0.5 }, { x: 0.9, y: 0.6 }];
  test("w lewo minus, także gdy linia jest zapisana od prawej", () => {
    expect(shot(flat, 0.4)).toEqual({ off: expect.closeTo(-10), steep: false });
    expect(shot([...flat].reverse(), 0.6)).toEqual({ off: expect.closeTo(-10), steep: false });
  });
  test("stroma linia: w górę minus", () => expect(shot([{ x: 0.5, y: 0.9 }, { x: 0.4, y: 0.1 }], 0.6)).toEqual({ off: expect.closeTo(-10), steep: true }));
});

describe("zdanie o partii", () => {
  const say = (offs: number[], steep: number[] = []) => habit(offs.map((off, i) => ({ off, steep: steep.includes(i) })), SRODEK_KINDS);
  test("małe pomyłki", () => expect(say([1, -1, 2, 0, 1, -2, 1, 0, 3, -1])).toBe("Oko jak linijka"));
  test("stałe odchylenie", () => {
    expect(say([-4, -5, -3, -4, -6, -2, -4, -5, -3, -4])).toBe("Zwykle celujesz za bardzo w lewo");
    expect(say([5, -5, 4, -4, 5, -5, 6, 7, 6, 5], [6, 7, 8, 9])).toBe("Zwykle celujesz za nisko");
  });
  test("najsłabszy rodzaj linii", () => expect(say([2, -2, 2, -2, 9, -8, 9, 2, -2, 2])).toBe("Najwięcej tracisz na łukach"));
  test("bez wzoru nic nie zmyśla", () => expect(say([4, -4, 4, -4, 4, -4, 4, -4, 4, -4])).toBe("Mylisz się raz w jedną, raz w drugą stronę"));
});

test("rekordowa partia sprzed łuków dalej się rysuje, bez przekreślonej rundy", () => {
  const segments = Array.from({ length: 10 }, () => ({ a: { x: 0.1, y: 0.5 }, b: { x: 0.9, y: 0.5 } })) as unknown as SrodekLine[];
  const taps = Array.from({ length: 10 }, () => ({ x: 0.54, y: 0.5 }));
  const html = renderToStaticMarkup(
    createElement(Srodek, { view: { players: ["1"], segments, results: { "1": 500 }, taps: { "1": taps } }, me: "1", players: [], ranking: ["1"], onMove: () => {} }),
  );
  expect(html).toContain("Suma błędów z 10 rund");
  expect(html).toContain("5,0");
  expect(html).not.toContain("<s>");
});

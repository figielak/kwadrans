import { klockiPlace, type KlockiShapeId, klockiStart, type KlockiTrial } from "@kwadrans/games";
import { describe, expect, test } from "vitest";
import { celebrate, MAX_SPLINTERS } from "./klockiShow.ts";

// Nagroda za położenie rośnie ze skutkiem: samo położenie, linia, kilka linii naraz. Liczona z dwóch stanów próby, nic w nich nie zmienia.
const board = (...rows: string[]) => Array.from({ length: 7 }, (_, y) => [...(rows[y] ?? "")].reduce((mask, c, x) => (c === "#" ? mask | (1 << x) : mask), 0));
function place(id: KlockiShapeId, x: number, y: number, rows: string[], { streak = 0, score = 0 } = {}) {
  const before: KlockiTrial = { ...klockiStart([id, "dot", "dot", "dot"]), board: board(...rows), score };
  const after = klockiPlace(before, 0, x, y)!;
  expect(after).not.toBeNull();
  return celebrate(before, after, id, x, y, streak);
}
const ROW = "######";

describe("nagroda za położenie", () => {
  test("bez linii: tylko świeże pola, bez napisu, drgnięcia i odłamków", () => {
    const e = place("h2", 0, 0, []);
    expect(e).toMatchObject({ placed: ["0,0", "1,0"], cleared: [], splinters: [], word: null, jolt: 0, streak: 0, star: 0, points: 2 });
    expect(e.vibrate).toBe("place");
  });

  test("linia znika falą od klocka i sypie odłamkami", () => {
    const e = place("dot", 6, 0, [ROW, "#"]);
    expect(e).toMatchObject({ lines: 1, points: 11, word: null, streak: 1, vibrate: "line" });
    expect(e.cleared).toHaveLength(7);
    const delay = (x: number) => e.cleared.find((c) => c.x === x)!.delay;
    expect(delay(6)).toBe(0);
    expect(delay(0)).toBeGreaterThan(delay(3));
    expect(delay(0)).toBeLessThanOrEqual(200);
    expect(e.splinters.length).toBeGreaterThan(0);
  });

  test.each([["v2", 2, "Podwójna!"], ["v3", 3, "Potrójna!"], ["v4", 4, "Poczwórna!"]] as const)("%s: %i linie naraz to %s i mocniejsze drgnięcie", (id, n, word) => {
    const one = place("dot", 6, 0, [ROW, "#"]);
    const e = place(id, 6, 0, [...Array<string>(n).fill(ROW), "", "", "#"].slice(0, 7), { score: 600 });
    expect(e).toMatchObject({ lines: n, word, vibrate: "lines" });
    expect(e.jolt).toBeGreaterThan(one.jolt);
    expect(e.splinters.length).toBeLessThanOrEqual(MAX_SPLINTERS);
  });

  test("pusta plansza po linii to Czysta plansza!", () => {
    expect(place("dot", 6, 0, [ROW]).word).toBe("Czysta plansza!");
  });

  test("seria: trzeci klocek z rzędu, który zamyka linię; klocek bez linii ją zeruje", () => {
    expect(place("dot", 6, 0, [ROW, "#"], { streak: 1 })).toMatchObject({ streak: 2, word: null });
    expect(place("dot", 6, 0, [ROW, "#"], { streak: 2 })).toMatchObject({ streak: 3, word: "Seria 3!" });
    expect(place("dot", 0, 3, [], { streak: 5 }).streak).toBe(0);
  });

  test("przekroczony próg punktów daje gwiazdkę, raz", () => {
    expect(place("dot", 6, 0, [ROW, "#"], { score: 95 })).toMatchObject({ star: 1, vibrate: "star" });
    expect(place("dot", 6, 0, [ROW, "#"], { score: 100 }).star).toBe(0);
  });
});

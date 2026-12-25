import { expect, test } from "vitest";
import { celebrate, CLEAR, FAST_MS, heat, miscount, pace } from "./dziesiatkiShow.ts";

test("rachunek po pomyłce", () => {
  expect(miscount(7, 4, 10)).toBe("7 + 4 = 11, o 1 za dużo");
  expect(miscount(2, 2, 10)).toBe("2 + 2 = 4, o 6 za mało");
});

test("zdanie o tempie", () => {
  expect(pace([1000, 1000, 1000])).toBeNull();
  expect(pace([2000, 2000, 1000, 1000])).toBe("Druga połowa szybsza o 1,0 s na parę");
  expect(pace([1000, 1000, 9000, 1500, 1500])).toBe("Druga połowa wolniejsza o 0,5 s na parę");
  expect(pace([1000, 1100, 1000, 1100])).toBe("Równe tempo, najdłużej 1,1 s");
});

test("ramka rozgrzewa się z każdą parą i ma sufit", () => {
  expect(heat(0).width).toBe(0);
  for (let n = 1; n <= 15; n++) {
    expect(heat(n).width).toBeGreaterThan(heat(n - 1).width);
    expect(heat(n).share).toBeGreaterThan(heat(n - 1).share);
  }
  expect(heat(40)).toEqual(heat(15));
  expect(heat(15)).toEqual({ width: 4, share: 100, glow: 24 });
});

test("trafienie: odłamki z obu pól, więcej przy dłuższej serii, najwyżej 20", () => {
  const first = celebrate(0, 15, 1, 2000);
  expect(new Set(first.splinters.map((s) => `${s.left},${s.top}`))).toEqual(new Set(["12.5,12.5", "87.5,87.5"]));
  expect(celebrate(0, 15, 12, 2000).splinters.length).toBeGreaterThan(first.splinters.length);
  expect(celebrate(0, 15, 90, 2000).splinters).toHaveLength(20);
});

test("trafienie: odłamki startują obok nowej liczby, nie na niej", () => {
  for (const s of celebrate(0, 15, 15, 2000).splinters) expect(Math.hypot(s.x, s.y)).toBeGreaterThan(CLEAR - 1);
});

test("trafienie: fala rusza ze środka pary", () => {
  expect(celebrate(0, 15, 1, 2000).mid).toEqual({ left: 50, top: 50 });
});

test("napis: co pięć par z rzędu seria, a poza tym tylko bardzo szybka para", () => {
  expect(celebrate(0, 1, 4, 2000).word).toBeNull();
  expect(celebrate(0, 1, 4, FAST_MS - 1).word).toBe("Błyskawica!");
  expect(celebrate(0, 1, 10, FAST_MS - 1)).toMatchObject({ word: "Seria 10!", big: true });
  expect(celebrate(0, 1, 25, 2000).big).toBe(true);
  expect(celebrate(0, 1, 4, 2000).big).toBe(false);
});

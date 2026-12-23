import { expect, test } from "vitest";
import { byKind, kindSentence, slip } from "./liczenieShow.ts";

const problems = ["10 + 12", "30 − 11", "3 × 4", "20 : 5", "11 + 12"].map((text) => ({ text }));

test("pomyłka mówi, o ile i w którą stronę", () => {
  expect(slip(85, 65)).toBe("Wybrane 85, o 20 za dużo");
  expect(slip(3, 4)).toBe("Wybrane 3, o 1 za mało");
});

test("średnia dla każdego działania, z pominięciem nietrafionych", () => {
  // Działanie nr 1 (odejmowanie) było pomyłką, a numer 5 to znowu początek puli.
  const kinds = byKind(problems, [0, 2, 3, 4, 5], [1000, 500, 800, 2000, 3000]);
  expect(kinds.map((k) => k.avg)).toEqual([2000, null, 500, 800]);
  expect(kindSentence(kinds)).toBe("Najszybciej mnożenie, najwolniej dodawanie");
});

test("zdanie: równe tempo i za mało danych", () => {
  expect(kindSentence(byKind(problems, [0, 2], [1000, 1100]))).toBe("Wszystkie działania w równym tempie");
  expect(kindSentence(byKind(problems, [0], [1000]))).toBeNull();
  expect(kindSentence(byKind(problems, [], []))).toBeNull();
});

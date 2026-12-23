import { expect, test } from "vitest";
import { blockDelay, blockOf, cellAt, clashes, closedBy, peers } from "./sudokuShow.ts";

const sort = (list: number[]) => [...list].sort((a, b) => a - b);
//  1 2 | 3 4
//  3 4 | 1 .
//  2 . | . .
//  4 . | . .
const cells = [1, 2, 3, 4, 3, 4, 1, 0, 2, 0, 0, 0, 4, 0, 0, 0];

test("sąsiedzi: wiersz, kolumna i blok bez samego pola", () => {
  expect(sort(peers(0))).toEqual([1, 2, 3, 4, 5, 8, 12]);
  for (let i = 0; i < 16; i++) expect(peers(i)).toHaveLength(7);
});

test("zła cyfra wskazuje wszystkie widoczne sprzeczne pola, a bez sprzeczności żadnego", () => {
  expect(sort(clashes(cells, 7, 4))).toEqual([3, 5]);
  expect(clashes(cells, 10, 4)).toEqual([]);
});

test("domknięcie: tylko linie i bloki z wpisanym polem", () => {
  const next = [...cells];
  next[7] = 2;
  expect(sort(closedBy(next, 7))).toEqual([2, 3, 4, 5, 6, 7]);
  next[15] = 1;
  expect(closedBy(next, 15)).toEqual([]);
});

test("finał obchodzi bloki zgodnie z zegarem od ostatniego", () => {
  expect([0, 1, 3, 2].map((b) => blockDelay(b, 0))).toEqual([0, 80, 160, 240]);
  expect(blockDelay(3, 3)).toBe(0);
  for (let b = 0; b < 4; b++) for (let k = 0; k < 4; k++) expect(blockOf(cellAt(b, k))).toBe(b);
});

/** Czyste obliczenia ekranu Sudoku 4×4: sąsiedzi pola, sprzeczne cyfry, domknięte linie i bloki, kolejność finału. */
const N = [0, 1, 2, 3];
/** Pole numer `k` w bloku `b` (bloki i pola wiersz po wierszu). */
export const cellAt = (b: number, k: number) => (Math.floor(b / 2) * 2 + Math.floor(k / 2)) * 4 + (b % 2) * 2 + (k % 2);
const UNITS = [...N.map((r) => N.map((c) => r * 4 + c)), ...N.map((c) => N.map((r) => r * 4 + c)), ...N.map((b) => N.map((k) => cellAt(b, k)))];

const around = (i: number) => UNITS.filter((u) => u.includes(i));

/** Pola z tego samego wiersza, kolumny i bloku, bez samego pola. */
export const peers = (i: number): number[] => [...new Set(around(i).flat())].filter((k) => k !== i);

/** Widoczne pola, z którymi kłóci się `digit` w polu `i`. */
export const clashes = (cells: number[], i: number, digit: number): number[] => peers(i).filter((k) => cells[k] === digit);

/** Pola wierszy, kolumn i bloków domkniętych wpisem w pole `i` (`cells` już z tą cyfrą). */
export const closedBy = (cells: number[], i: number): number[] => [...new Set(around(i).filter((u) => u.every((k) => cells[k] !== 0)).flat())];

/** Opóźnienie rozbłysku: od wpisanego pola na zewnątrz. */
export const spread = (i: number, from: number) => (Math.abs((i % 4) - (from % 4)) + Math.abs(Math.floor(i / 4) - Math.floor(from / 4))) * 40;

/** Finał blok po bloku, zgodnie z ruchem wskazówek zegara od bloku `from`. */
const CLOCKWISE = [0, 1, 3, 2];
export const BLOCK_STEP_MS = 80;
export const blockDelay = (b: number, from: number) => ((CLOCKWISE.indexOf(b) - CLOCKWISE.indexOf(from) + 4) % 4) * BLOCK_STEP_MS;
export const blockOf = (i: number) => Math.floor(i / 8) * 2 + Math.floor((i % 4) / 2);

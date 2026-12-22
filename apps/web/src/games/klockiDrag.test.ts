import { KLOCKI_SHAPES, KLOCKI_SIZE, type KlockiBoard, type KlockiShapeId } from "@kwadrans/games";
import { describe, expect, test } from "vitest";
import { heldAt, LIFT, snap } from "./klockiDrag.ts";

// Przeciąganie klocka (30:D-11): trzymany klocek jest wyśrodkowany nad palcem, dolną krawędzią 48 px wyżej,
// a cień przyskakuje do najbliższego dozwolonego położenia w promieniu 0,6 pola (remis: mniejsze y, potem x).
const EMPTY: KlockiBoard = Array(KLOCKI_SIZE).fill(0);
const GRID = { left: 20, top: 100, pitch: 42 };
const shapes = Object.entries(KLOCKI_SHAPES) as [KlockiShapeId, (typeof KLOCKI_SHAPES)[KlockiShapeId]][];

test("klocek wisi wyśrodkowany nad palcem, dolną krawędzią 48 px wyżej", () => {
  // h3 na środku: palec pod środkowym polem.
  expect(LIFT).toBe(48);
  const at = heldAt("h3", { x: 20 + 3.5 * 42, y: 100 + 4 * 42 + 48 }, GRID);
  expect(at.x).toBeCloseTo(2);
  expect(at.y).toBeCloseTo(3);
});

test("każde położenie na planszy jest osiągalne palcem najwyżej 48 px pod planszą", () => {
  const { left, top, pitch } = GRID;
  for (const [id, { width, height }] of shapes) {
    for (let y = 0; y + height <= KLOCKI_SIZE; y++) {
      for (let x = 0; x + width <= KLOCKI_SIZE; x++) {
        const finger = { x: left + (x + width / 2) * pitch, y: top + (y + height) * pitch + LIFT };
        const at = heldAt(id, finger, GRID);
        expect(snap(EMPTY, id, at.x, at.y), `${id} ${x},${y}`).toEqual([x, y]);
        expect(finger.y).toBeLessThanOrEqual(top + KLOCKI_SIZE * pitch + LIFT);
      }
    }
  }
});

describe("cień", () => {
  test("przyskakuje do 0,6 pola i ani trochę dalej, także zza krawędzi", () => {
    expect(snap(EMPTY, "dot", -0.6, 0)).toEqual([0, 0]);
    expect(snap(EMPTY, "dot", -0.61, 0)).toBeNull();
    expect(snap(EMPTY, "dot", 6.59, 6)).toEqual([6, 6]);
    expect(snap(EMPTY, "dot", 6.5, 6.5), "0,71 po skosie").toBeNull();
    expect(snap(EMPTY, "dot", 3, -4)).toBeNull();
  });

  test("omija zajęte pole, gdy sąsiednie jest w zasięgu", () => {
    const board = [...EMPTY];
    board[2] = 1 << 2;
    expect(snap(board, "dot", 2.45, 2)).toEqual([3, 2]);
    expect(snap(board, "dot", 2, 2)).toBeNull();
  });

  test("remis: mniejsze y, potem mniejsze x", () => {
    expect(snap(EMPTY, "dot", 2.5, 3)).toEqual([2, 3]);
    expect(snap(EMPTY, "dot", 3, 2.5)).toEqual([3, 2]);
  });
});

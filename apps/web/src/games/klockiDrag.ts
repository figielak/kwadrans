import { KLOCKI_SHAPES, type KlockiBoard, klockiFits, type KlockiShapeId } from "@kwadrans/games";

/** Tyle px nad palcem kończy się trzymany klocek, żeby palec go nie zasłaniał. */
export const LIFT = 48;
/** Najdalsze przyskoczenie cienia, w polach. */
export const SNAP = 0.6;
const EPSILON = 1e-9;

/** Plansza na ekranie: lewy górny róg i odległość między początkami sąsiednich pól, w px. */
export interface Grid {
  left: number;
  top: number;
  pitch: number;
}

/** Lewy górny róg trzymanego klocka w polach planszy (ułamkowo). */
export function heldAt(id: KlockiShapeId, finger: { x: number; y: number }, { left, top, pitch }: Grid) {
  const { width, height } = KLOCKI_SHAPES[id];
  return { x: (finger.x - left) / pitch - width / 2, y: (finger.y - LIFT - top) / pitch - height };
}

/** Najbliższe dozwolone położenie w zasięgu przyskoczenia; remis wygrywa mniejsze y, potem x. */
export function snap(board: KlockiBoard, id: KlockiShapeId, x: number, y: number): [x: number, y: number] | null {
  let best: [number, number] | null = null;
  let distance = SNAP + EPSILON;
  for (const cy of [Math.floor(y), Math.floor(y) + 1]) {
    for (const cx of [Math.floor(x), Math.floor(x) + 1]) {
      const d = Math.hypot(cx - x, cy - y);
      if (d < distance - (best ? EPSILON : 0) && klockiFits(board, id, cx, cy)) {
        best = [cx, cy];
        distance = d;
      }
    }
  }
  return best;
}

import type { Course, Point } from "./minigolf.ts";

/** Trudność: partia to trzy dołki z każdej, od najłatwiejszych. */
export type Hole = Course & { level: 1 | 2 | 3 };

const box = (x1: number, y1: number, x2: number, y2: number): Point[] => [[x1, y1], [x2, y1], [x2, y2], [x1, y2]];

/** Dołki Minigolfa jako zwykłe dane. Opis i cel każdego: ZASADY-GIER.md §15. `id` trafia do zapisanych partii. */
export const HOLES: Record<string, Hole> = Object.fromEntries(([
  // ---------- Łatwe ----------
  {
    id: "prosta", name: "Prosta", level: 1,
    tee: [50, 110], cup: [50, 25],
    outline: box(30, 5, 70, 120),
  },
  {
    id: "zakret", name: "Zakręt", level: 1,
    tee: [25, 108], cup: [82, 22],
    outline: [[35, 10], [95, 10], [95, 40], [40, 40], [40, 120], [10, 120], [10, 35]],
  },
  {
    id: "plaza", name: "Plaża", level: 1,
    tee: [50, 110], cup: [50, 22],
    outline: box(20, 5, 80, 120),
    sand: [box(20, 50, 80, 72)],
  },
  {
    id: "brama", name: "Brama", level: 1,
    tee: [28, 110], cup: [70, 22],
    outline: box(10, 5, 90, 120),
    walls: [[10, 65, 40, 65], [58, 65, 90, 65]],
  },
  // ---------- Średnie ----------
  {
    id: "wiatrak", name: "Wiatrak", level: 2,
    tee: [50, 110], cup: [50, 22],
    outline: box(20, 5, 80, 120),
    walls: [[20, 60, 42, 60], [58, 60, 80, 60]],
    gates: [{ wall: [42, 60, 58, 60], closed: [24, 60] }],
  },
  {
    id: "skrot-nad-woda", name: "Skrót nad wodą", level: 2,
    tee: [40, 110], cup: [40, 22],
    outline: box(8, 5, 92, 120),
    water: [box(8, 45, 36, 80), box(44, 45, 70, 80)],
  },
  {
    id: "tunel", name: "Tunel", level: 2,
    tee: [28, 110], cup: [80, 100],
    outline: box(8, 5, 92, 120),
    walls: [[55, 5, 55, 120]],
    portals: [{ from: [28, 30], to: [74, 20], angle: 86 }],
  },
  {
    id: "rozped", name: "Rozpęd", level: 2,
    tee: [25, 110], cup: [78, 100],
    outline: [[10, 25], [25, 5], [75, 5], [92, 25], [92, 120], [62, 120], [62, 45], [40, 45], [40, 120], [10, 120]],
    boosters: [{ x: 14, y: 50, w: 22, h: 25, angle: 270 }],
  },
  // ---------- Trudne ----------
  {
    id: "mlyn-na-skroty", name: "Młyn na skróty", level: 3,
    tee: [30, 110], cup: [30, 22],
    outline: box(8, 5, 92, 120),
    walls: [[8, 62, 24, 62], [36, 62, 68, 62]],
    gates: [{ wall: [24, 62, 36, 62], closed: [14, 60] }],
  },
  {
    id: "wyspa", name: "Wyspa", level: 3,
    tee: [50, 112], cup: [50, 35],
    outline: box(8, 5, 92, 120),
    water: [box(28, 55, 46, 72), box(54, 55, 72, 72), box(28, 18, 36, 55), box(64, 18, 72, 55)],
  },
  {
    id: "serpentyna", name: "Serpentyna", level: 3,
    tee: [22, 110], cup: [78, 20],
    outline: box(8, 5, 92, 120),
    walls: [[8, 82, 34, 82], [44, 82, 66, 82], [34, 45, 54, 45], [64, 45, 92, 45]],
  },
  {
    id: "pod-prad", name: "Pod prąd", level: 3,
    tee: [30, 110], cup: [30, 20],
    outline: box(8, 5, 92, 120),
    walls: [[50, 35, 50, 90]],
    boosters: [{ x: 8, y: 48, w: 42, h: 32, angle: 90 }],
    sand: [box(50, 35, 92, 45)],
  },
] satisfies Hole[]).map((hole) => [hole.id, hole]));

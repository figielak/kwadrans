import type { Course } from "./minigolf.ts";

/** Dołki Minigolfa jako zwykłe dane. Opis i cel każdego: ZASADY-GIER.md §15. `id` trafia do zapisanych partii. */
export const HOLES: Record<string, Course> = {
  prosta: {
    id: "prosta",
    name: "Prosta",
    tee: [50, 110],
    cup: [50, 25],
    outline: [[30, 5], [70, 5], [70, 120], [30, 120]],
  },
  zakret: {
    id: "zakret",
    name: "Zakręt",
    tee: [25, 108],
    cup: [82, 22],
    outline: [[35, 10], [95, 10], [95, 40], [40, 40], [40, 120], [10, 120], [10, 35]],
  },
  "skrot-nad-woda": {
    id: "skrot-nad-woda",
    name: "Skrót nad wodą",
    tee: [40, 110],
    cup: [40, 22],
    outline: [[8, 5], [92, 5], [92, 120], [8, 120]],
    water: [
      [[8, 45], [36, 45], [36, 80], [8, 80]],
      [[44, 45], [70, 45], [70, 80], [44, 80]],
    ],
  },
};

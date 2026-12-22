import { createRybyTrip, type Rng, type RybyFish, type RybyTemperament } from "@kwadrans/games";
import { type Fight, isHot, phaseOf } from "./rybyFight.ts";

// Nauka w pierwszej wyprawie na urządzeniu: dwa rzuty z jedną łatwą rybą, od trzeciego zwykły wybór.

/** Zdania pod wodą, gdy gracz wybiera cień. */
export const LESSON_PICK = ["Dotknij cienia, żeby zarzucić", "Dotknij cienia, ten będzie szarpał", "Większy cień to więcej punktów i trudniejszy hol"];

/** Mała ryba o danym temperamencie, losowana tak jak w zwykłej wyprawie. */
function small(temperament: RybyTemperament, rng: Rng): RybyFish {
  for (;;) {
    const found = createRybyTrip(rng).flat().find((f) => f.size === "small" && f.temperament === temperament);
    if (found) return found;
  }
}

/** Pierwsza ryba nie szarpie, więc uczy samego trzymania i napięcia. */
export const withLessons = (casts: RybyFish[][], rng: Rng): RybyFish[][] => [[{ ...small("calm", rng), jerks: [] }], [small("jerky", rng)], ...casts.slice(2)];

/** Podpowiedź zamiast zwykłego napisu w holu; null, gdy wystarcza zwykły. */
export function lessonText(cast: number, fight: Fight): { text: string; alarm: true } | null {
  if (cast === 0 && isHot(fight)) return { text: "Puść na chwilę", alarm: true };
  const [first] = fight.haul.fish.jerks;
  if (cast === 1 && phaseOf(fight) !== "calm" && fight.haul.tick < first.at + first.ticks) return { text: "Puść, gdy ryba szarpie", alarm: true };
  return null;
}

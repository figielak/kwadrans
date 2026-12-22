import { type Fight, isHot, phaseOf } from "./rybyFight.ts";

// Nauka w pierwszej wyprawie profilu: serwer daje dwa rzuty z jedną łatwą rybą, od trzeciego zwykły wybór.

/** Zdania pod wodą, gdy gracz wybiera cień. */
export const LESSON_PICK = ["Dotknij cienia, żeby zarzucić", "Dotknij cienia, ten będzie szarpał", "Większy cień: więcej monet, trudniejszy hol"];

/** Podpowiedź zamiast zwykłego napisu w holu; null, gdy wystarcza zwykły. */
export function lessonText(cast: number, fight: Fight): { text: string; alarm: true } | null {
  if (cast === 0 && isHot(fight)) return { text: "Puść na chwilę", alarm: true };
  const [first] = fight.haul.fish.jerks;
  if (cast === 1 && phaseOf(fight) !== "calm" && fight.haul.tick < first.at + first.ticks) return { text: "Puść, gdy ryba szarpie", alarm: true };
  return null;
}

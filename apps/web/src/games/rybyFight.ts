import { createRybyHaul, RYBY_MAX_DISTANCE, type RybyHaul, type RybyHaulFish, rybyHaulPhase, stepRybyHaul } from "@kwadrans/games";
import { VIBRATE } from "../vibrate.ts";
import type { Fx } from "./rybyFx.ts";

// Hol widziany przez ekran: zasady z `packages/games` i liczone obok nich uniki, które niczego w zasadach nie zmieniają.

/** Od tego napięcia pasek ostrzega przed zerwaniem. */
export const DANGER = 80;
/** Tyle ticków trzymania w szarpnięciu jeszcze liczy się jako unik. */
const DODGE_SLIP = 6;
export const LOST: Record<"snapped" | "slack" | "timeout", [title: string, reason: string]> = {
  snapped: ["Żyłka pękła", "Puść, gdy ryba szarpie."],
  slack: ["Ryba się zerwała", "Żyłka była za luźna."],
  timeout: ["Ryba uciekła", "Hol trwał za długo."],
};

/** `ticks`: zapis dotknięć dla serwera, czyli ticki, w których palec na przemian trzyma i puszcza. */
export type Fight = { haul: RybyHaul; slips: number; dodges: number; held: boolean; ticks: number[] };

export const createFight = (fish: RybyHaulFish, rod: number): Fight => ({ haul: createRybyHaul(fish, rod), slips: 0, dodges: 0, held: false, ticks: [] });
export const phaseOf = ({ haul }: Fight) => rybyHaulPhase(haul.fish, haul.tick);
export const isHot = ({ haul }: Fight) => haul.tension >= DANGER;
/** Odległość od 0 do 1. */
export const distanceOf = ({ haul }: Fight) => haul.distance / RYBY_MAX_DISTANCE;

export function stepFight(s: Fight, down: boolean): Fight {
  const before = phaseOf(s);
  const haul = stepRybyHaul(s.haul, down);
  const slips = before === "jerk" ? s.slips + (down ? 1 : 0) : 0;
  const ended = before === "jerk" && rybyHaulPhase(haul.fish, haul.tick) !== "jerk";
  const ticks = down === s.held ? s.ticks : [...s.ticks, s.haul.tick];
  return { haul, held: down, ticks, slips, dodges: ended ? (slips <= DODGE_SLIP ? s.dodges + 1 : 0) : s.dodges };
}

export const outcomeOf = ({ haul }: Fight) => (haul.status === "fighting" ? null : { landed: haul.status === "landed", snapped: haul.status === "snapped" });

export function textOf(s: Fight): { text: string; alarm?: boolean } {
  const phase = phaseOf(s);
  return phase === "warning" ? { text: "Puść!", alarm: true } : phase === "jerk" ? { text: "Szarpie!", alarm: true } : { text: "Trzymaj, żeby zwijać" };
}

/** Po każdym ticku: nagroda albo zapowiedź za to, co się właśnie stało. */
export function react(before: Fight, after: Fight, fx: Fx, { x, y, width, height }: { x: number; y: number; width: number; height: number }) {
  const [a, b] = [phaseOf(before), phaseOf(after)];
  if (a === b) return;
  if (b === "warning") navigator.vibrate?.(VIBRATE.jerk);
  if (b === "jerk") fx.burst("medium", x, y);
  if (a === "jerk" && after.dodges > before.dodges) {
    fx.say(after.dodges > 1 ? `Unik ×${after.dodges}` : "Unik!", width / 2, height * 0.8, true);
    fx.ripples.push({ x, y, r: 30, life: 1 });
  }
}

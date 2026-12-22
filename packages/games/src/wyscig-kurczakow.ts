import { type Rng, shuffle } from "./core.ts";
import { type Course, cycleOf, HARD_SECTIONS, isClosed, SECTIONS, type Track } from "./wyscigTrack.ts";

export const TICKS_PER_SECOND = 60;
/** Gonitwa: 45 s. */
export const RUN_TICKS = 45 * TICKS_PER_SECOND;
export const MAX_SPEED = 750;
export const ACCEL = 21;
export const BRAKE = 50;
const PUDDLE_BRAKE = 8;
const BELT_SPEED = 250;
export const HALF_BODY = 3000;
/** Tyle tyknięć trafiony nie słucha palca. */
export const STUN = 55;
/** Tyle tyknięć przed zamknięciem strefy ekran ostrzega; na bieg nie wpływa. */
export const WARN = 24;
export const MAX_CHANGES = 800;
const SECTIONS_PER_TRACK = 5;

/** Tor gonitwy `heat` (od 1): pięć różnych odcinków i podany finał. */
export function createTrack(rng: Rng, heat: number, final: string): Track {
  const pool = Object.keys(SECTIONS).filter((id) => heat > 2 || !HARD_SECTIONS.includes(id));
  const ids = [...shuffle(pool, rng).slice(0, SECTIONS_PER_TRACK), final];
  return { sections: ids.map((id) => ({ id, offset: Math.floor(rng() * cycleOf(id)) })) };
}

/**
 * Bieg jednego kurczaka, zmieniany w miejscu; nie trafia do stanu gry. Telefon i serwer liczą go tym samym `stepRun`:
 * same liczby całkowite (tysięczne jednostki, tyknięcia) i tylko `+ - * /`.
 */
export interface Run {
  course: Course;
  /** Następne tyknięcie do policzenia. */
  tick: number;
  x: number;
  v: number;
  /** Ile tyknięć ogłuszenia zostało. */
  stun: number;
  hits: number;
  finish: number | null;
}

export const createRun = (course: Course): Run => ({ course, tick: 0, x: 0, v: 0, stun: 0, hits: 0, finish: null });

/** Jedno tyknięcie. Po mecie i po czasie nic nie robi. */
export function stepRun(run: Run, hold: boolean): Run {
  if (run.finish !== null || run.tick >= RUN_TICKS) return run;
  const { zones, grounds, length } = run.course;
  const t = run.tick++;
  const ground = grounds.find((g) => run.x >= g.from && run.x < g.to)?.kind;
  if (run.stun) run.stun--;
  else run.v = hold ? Math.min(MAX_SPEED, run.v + ACCEL) : Math.max(0, run.v - (ground === "puddle" ? PUDDLE_BRAKE : BRAKE));
  run.x += run.v - (ground === "belt" ? BELT_SPEED : 0);
  const hit = zones.find((z) => run.x + HALF_BODY > z.at && run.x - HALF_BODY < z.at + z.depth && isClosed(z, t));
  if (hit) {
    run.x = hit.at - hit.knock;
    run.v = 0;
    run.stun = STUN;
    run.hits++;
  } else if (run.x >= length) {
    run.x = length;
    run.finish = t + 1;
  }
  return run;
}

/** Cały bieg z listy tyknięć, w których palec zmienił stan. */
export function replayRun(course: Course, input: readonly number[]): Run {
  const run = createRun(course);
  let hold = false;
  let i = 0;
  while (run.finish === null && run.tick < RUN_TICKS) {
    if (input[i] === run.tick) {
      hold = !hold;
      i++;
    }
    stepRun(run, hold);
  }
  return run;
}

/** Rosnące liczby całkowite 0-2699, najwyżej 800. */
export const isRunInput = (input: unknown): input is number[] =>
  Array.isArray(input) &&
  input.length <= MAX_CHANGES &&
  input.every((t, i) => Number.isInteger(t) && t < RUN_TICKS && t > (i ? input[i - 1] : -1));

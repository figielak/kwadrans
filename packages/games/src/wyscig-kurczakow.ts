import { type Rng, shuffle } from "./core.ts";
import { type Course, cycleOf, FINAL, isClosed, logAt, SECTIONS, type Track } from "./wyscigTrack.ts";

export const TICKS_PER_SECOND = 60;
/** Gonitwa: 45 s. */
export const RUN_TICKS = 45 * TICKS_PER_SECOND;
export const PACE = 650;
export const PACE_STEP = 40;
export const MAX_STREAK = 5;
const ACCEL = 40;
const CROUCH = 30;
export const MAX_CHARGE = 40;
const HOP = 12_000;
const CHARGE_STEP = 550;
const BOUNCE = 72_000;
const BOUNCE_SPEED = 1000;
export const HALF_BODY = 3000;
/** Zapas płotka przed kurczakiem i za nim; mniejszy niż tułów, żeby podskok miał okno. */
const FENCE_REACH = 2000;
/** Tyle za przeszkodą lądowanie jest jeszcze czyste; na kłodzie i trampolinie tyle od środka co `CENTRE`. */
export const CLEAN = 5000;
export const CENTRE = 2500;
const GRAIN_REACH = 1500;
const COLLAPSE = 450;
const COLLAPSE_START = 12_000;
/** Tyle tyknięć po wpadce kurczak nie słucha palca. */
export const STUN = 45;
export const MAX_CHANGES = 800;

export const jumpLength = (charge: number) => HOP + CHARGE_STEP * charge;

/** Tor gonitwy `heat` (od 1): wszystkie odcinki w losowej kolejności i most. */
export function createTrack(rng: Rng, heat: number): Track {
  const levels = [[0], [0, 1], [1], [1, 2], [2]][Math.min(heat, 5) - 1];
  const ids = [...shuffle(Object.keys(SECTIONS).filter((id) => id !== FINAL), rng), FINAL];
  return { sections: ids.map((id) => ({ id, level: levels[Math.floor(rng() * levels.length)], offset: Math.floor(rng() * cycleOf(id)) })) };
}

export type HitKind = "water" | "fence" | "hammer" | "bridge";
/** Co się stało w ostatnim tyknięciu; tylko dla ekranu, bieg tego nie czyta. */
export type RunEvent = { type: "jump" } | { type: "land" } | { type: "clean" } | { type: "bounce"; clean: boolean } | { type: "grain" } | { type: "hit"; kind: HitKind };

/**
 * Bieg jednego kurczaka, zmieniany w miejscu; nie trafia do stanu gry. Telefon i serwer liczą go tym samym `stepRun`:
 * same liczby całkowite i tylko `+ - * /` z zaokrągleniem w dół.
 */
export interface Run {
  course: Course;
  /** Następne tyknięcie do policzenia. */
  tick: number;
  x: number;
  v: number;
  charge: number;
  air: { from: number; left: number; total: number; speed: number } | null;
  /** Numer kłody, na której siedzi. */
  log: number | null;
  streak: number;
  /** Numery zjedzonych ziaren. */
  eaten: number[];
  /** Jak daleko zawalił się most; null, zanim kurczak na niego wejdzie. */
  front: number | null;
  stun: number;
  hits: number;
  finish: number | null;
  event: RunEvent | null;
}

export const createRun = (course: Course): Run => ({
  course, tick: 0, x: 0, v: 0, charge: 0, air: null, log: null, streak: 0, eaten: [], front: null, stun: 0, hits: 0, finish: null, event: null,
});

function hit(run: Run, back: number, kind: HitKind): Run {
  Object.assign(run, { x: back, v: 0, charge: 0, air: null, log: null, streak: 0, front: null, stun: STUN, hits: run.hits + 1, event: { type: "hit", kind } });
  return run;
}

const reward = (run: Run) => (run.streak = Math.min(MAX_STREAK, run.streak + 1));

/** Czy skok z `from` do `to` minął koniec przeszkody i skończył się tuż za nim. */
function isClean({ waters, fences, hammers }: Course, from: number, to: number): boolean {
  const over = (end: number) => from < end && to >= end && to <= end + CLEAN;
  return waters.some((w) => over(w.to)) || fences.some((f) => over(f.at + f.depth + FENCE_REACH)) || hammers.some((h) => over(h.at + h.depth + HALF_BODY));
}

/** Jedno tyknięcie. Po mecie i po czasie nic nie robi. */
export function stepRun(run: Run, hold: boolean): Run {
  const { course } = run;
  if (run.finish !== null || run.tick >= RUN_TICKS) return run;
  const t = run.tick++;
  const pace = PACE + PACE_STEP * run.streak;
  let landed: number | null = null;
  run.event = null;

  if (run.stun) run.stun--;
  else {
    if (!run.air) {
      if (run.log !== null) run.x += logAt(course.logs[run.log], t) - logAt(course.logs[run.log], t - 1);
      if (hold) {
        run.charge = Math.min(MAX_CHARGE, run.charge + 1);
        run.v = Math.max(0, run.v - CROUCH);
      } else if (run.charge) {
        const total = jumpLength(run.charge);
        run.air = { from: run.x, left: total, total, speed: pace };
        run.charge = 0;
        run.log = null;
        run.event = { type: "jump" };
      } else run.v = Math.min(pace, run.v + ACCEL);
      if (run.log !== null) run.v = 0;
      else if (!run.air) run.x += run.v;
    }
    if (run.air) {
      const move = Math.min(run.air.left, run.air.speed);
      run.x += move;
      run.air.left -= move;
      if (!run.air.left) {
        landed = run.air.from;
        run.air = null;
        run.v = pace;
      }
    }
  }

  const hammer = course.hammers.find((h) => run.x + HALF_BODY > h.at && run.x - HALF_BODY < h.at + h.depth && isClosed(h, t));
  if (hammer) return hit(run, hammer.back, "hammer");

  if (!run.air) {
    const water = course.waters.find((w) => run.x >= w.from && run.x < w.to);
    if (water && run.log === null) {
      const log = course.logs.findIndex((l) => Math.abs(run.x - logAt(l, t)) <= l.half);
      if (log < 0) return hit(run, water.back, water.gap ? "bridge" : "water");
      run.log = log;
      run.v = 0;
    }
    const fence = course.fences.find((f) => run.x > f.at - FENCE_REACH && run.x < f.at + f.depth + FENCE_REACH);
    if (fence) return hit(run, fence.back, "fence");
    const pad = course.pads.find((p) => Math.abs(run.x - p.at) <= p.half);
    if (landed !== null || pad) {
      const centre = pad ? pad.at : run.log !== null ? logAt(course.logs[run.log], t) : null;
      const clean = landed !== null && (centre !== null ? Math.abs(run.x - centre) <= CENTRE : isClean(course, landed, run.x));
      if (clean) reward(run);
      if (pad) {
        run.air = { from: run.x, left: BOUNCE, total: BOUNCE, speed: BOUNCE_SPEED };
        run.charge = 0;
      }
      run.event = pad ? { type: "bounce", clean } : { type: clean ? "clean" : "land" };
    }
    const grain = course.grains.findIndex((g, i) => Math.abs(run.x - g) <= GRAIN_REACH && !run.eaten.includes(i));
    if (grain >= 0 && !run.air) {
      run.eaten = [...run.eaten, grain];
      reward(run);
      run.event ??= { type: "grain" };
    }
  }

  const { bridge } = course;
  if (bridge) {
    if (run.front === null && !run.air && run.x >= bridge.from && run.x < bridge.to) run.front = bridge.from - COLLAPSE_START;
    if (run.front !== null) {
      run.front = Math.min(bridge.to, run.front + COLLAPSE);
      if (!run.air && run.x < bridge.to && run.x <= run.front) return hit(run, bridge.back, "bridge");
    }
  }

  if (run.x >= course.length) {
    run.x = course.length;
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

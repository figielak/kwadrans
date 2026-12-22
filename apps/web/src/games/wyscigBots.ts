import { createWyscigRun, isWyscigClosed, stepWyscigRun, WYSCIG_HALF_BODY, WYSCIG_RUN_TICKS, type WyscigCourse, type WyscigZone } from "@kwadrans/games";
import { newTrace, record, type Trace } from "./wyscigShow.ts";

// Rywale na próbę pod /dev/kurczaki (faza 29, usunąć w 29-12). Ten sam bot, którym strojono okna w 29-04.

/** Błąd wyczucia chwili i spóźnienie startu po postoju, w tyknięciach. */
export const LEVELS = { weak: { error: 11, late: 12 }, average: { error: 7, late: 7 }, good: { error: 3, late: 3 } };

/** Strefy, między którymi nie da się stanąć, bot przechodzi jednym biegiem. */
function groupsOf(zones: WyscigZone[]): WyscigZone[][] {
  const groups: WyscigZone[][] = [];
  for (const z of zones) {
    const last = groups.at(-1)?.at(-1);
    if (last && z.at - last.at - last.depth < 12_000) groups.at(-1)!.push(z);
    else groups.push([z]);
  }
  return groups;
}

export function botTrace(course: WyscigCourse, { error, late }: { error: number; late: number }, rng: () => number): Trace {
  const run = createWyscigRun(course);
  const trace = newTrace();
  const groups = groupsOf(course.zones);
  const bare = { ...course, zones: [] };
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
  let sense = 0;
  let room = 0;
  let going: WyscigZone[] | null = null;
  let now: WyscigZone[] | null = null;
  let waiting = false;
  let pause = 0;
  const judge = () => {
    sense = gauss() * error;
    room = 300 + Math.abs(gauss()) * error * 140;
  };

  const clear = (group: WyscigZone[]) => {
    const ahead = { ...run, course: bare };
    const end = group.at(-1)!.at + group.at(-1)!.depth;
    for (let i = 0; i < 220 && ahead.x - WYSCIG_HALF_BODY < end; i++) {
      const tick = Math.max(0, Math.round(ahead.tick + sense));
      stepWyscigRun(ahead, true);
      if (group.some((z) => ahead.x + WYSCIG_HALF_BODY > z.at && ahead.x - WYSCIG_HALF_BODY < z.at + z.depth && (isWyscigClosed(z, tick) || isWyscigClosed(z, tick + 3)))) return false;
    }
    return true;
  };
  const canWait = (group: WyscigZone[]) => {
    const ahead = { ...run, course: bare };
    stepWyscigRun(ahead, true);
    while (ahead.v > 0 && ahead.tick < WYSCIG_RUN_TICKS) stepWyscigRun(ahead, false);
    return ahead.x + WYSCIG_HALF_BODY + room <= group[0].at;
  };

  while (run.finish === null && run.tick < WYSCIG_RUN_TICKS) {
    const group = groups.find((g) => run.x - WYSCIG_HALF_BODY < g.at(-1)!.at + g.at(-1)!.depth) ?? null;
    let hold = true;
    if (group !== now) {
      now = group;
      waiting = false;
      judge();
    }
    if (group && going !== group && group[0].at - run.x < 45_000 && !run.stun && !canWait(group)) {
      if (clear(group)) {
        going = group;
        if (waiting && run.v === 0) pause = Math.round(late * 0.5 * (1 + Math.abs(gauss())));
      } else {
        hold = false;
        if (!waiting) judge();
        waiting = true;
      }
    }
    if (pause > 0) {
      pause--;
      hold = false;
    }
    const before = run.x;
    const hits = run.hits;
    stepWyscigRun(run, hold);
    record(trace, run, before);
    if (run.hits > hits) {
      going = null;
      waiting = false;
      pause = 0;
      judge();
    }
  }
  return trace;
}

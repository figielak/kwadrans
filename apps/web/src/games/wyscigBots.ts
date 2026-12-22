import { createWyscigRun, stepWyscigRun, WYSCIG_RUN_TICKS, type WyscigCourse, type WyscigRun } from "@kwadrans/games";
import { newTrace, record, type Trace } from "./wyscigShow.ts";

// Rywale na próbę pod /dev/kurczaki (faza 29, usunąć w 29-12). Tym samym botem strojone są przeszkody.

/** `error`: błąd wyczucia chwili w tyknięciach. `margin`: zapas, który bot chce mieć. `greed`: ile warte jest dla niego czyste lądowanie. */
export const LEVELS = {
  weak: { error: 5, margin: 4, greed: 0 },
  average: { error: 3, margin: 3, greed: 2000 },
  good: { error: 1.5, margin: 1, greed: 8000 },
};
type Level = (typeof LEVELS)[keyof typeof LEVELS];

const copy = (run: WyscigRun): WyscigRun => ({ ...run, air: run.air && { ...run.air } });
const HORIZON = 200;
/** Tyle tyknięć naprzód bot widzi kłopot: tyle, żeby zdążyć wycelować w trampolinę. */
const LOOK = 60;

/** Najlepszy skok w ciągu `look` tyknięć: ile jeszcze biec i ile trzymać. Zapas liczy się w obie strony i dla startu, i dla puszczenia. */
function plan(run: WyscigRun, { margin, greed }: Level, look: number): { wait: number; hold: number } | null {
  const table: number[][] = [];
  const running = copy(run);
  for (let wait = 0; wait <= (run.charge ? 0 : look); wait += 2) {
    if (running.hits > run.hits) break;
    const holding = copy(running);
    const scores: number[] = [];
    for (let hold = 1; hold <= 90; hold++) {
      stepWyscigRun(holding, true);
      if (holding.hits > run.hits) break;
      if (hold % 2) continue;
      const flying = copy(holding);
      do stepWyscigRun(flying, false);
      while (flying.air && flying.finish === null && flying.tick < WYSCIG_RUN_TICKS);
      // Po lądowaniu musi zostać chwila na następny ruch.
      for (let i = 0; i < 6; i++) stepWyscigRun(flying, false);
      scores.push(flying.hits > run.hits ? -Infinity : flying.x + (HORIZON - (flying.tick - run.tick)) * 650 + greed * (flying.streak - run.streak));
    }
    table.push(scores);
    stepWyscigRun(stepWyscigRun(running, false), false);
  }
  const near = Math.ceil(margin / 2);
  const dead = (w: number, h: number) => h >= 0 && w >= 0 && w < table.length && (table[w][h] ?? -Infinity) === -Infinity;
  let best: { wait: number; hold: number } | null = null;
  let top = -Infinity;
  table.forEach((scores, w) =>
    scores.forEach((value, h) => {
      let risk = 0;
      for (let d = 1; d <= near; d++) risk += +dead(w, h - d) + +dead(w, h + d) + +dead(w + d, h) * 0.5;
      const score = value - risk * 15_000;
      if (score > top) {
        top = score;
        best = { wait: 2 * w, hold: 2 * (h + 1) };
      }
    }),
  );
  return best;
}

export function botTrace(course: WyscigCourse, level: Level, rng: () => number): Trace {
  const run = createWyscigRun(course);
  const trace = newTrace();
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
  /** Ile jeszcze biec do przykucnięcia i ile trzymać (null: oceni to dopiero, gdy przykucnie). */
  let next: { wait: number; hold: number | null } | null = null;
  while (run.finish === null && run.tick < WYSCIG_RUN_TICKS) {
    if (!next && !run.air && !run.stun) {
      const ahead = copy(run);
      for (let i = 0; i < LOOK && ahead.hits === run.hits; i++) stepWyscigRun(ahead, false);
      if (ahead.hits > run.hits || run.log !== null) {
        const found = plan(run, level, LOOK);
        // Nie ma dobrego skoku: przykucnij i poczekaj.
        next = found ? { wait: Math.max(0, Math.round(found.wait + gauss() * level.error)), hold: null } : { wait: 0, hold: 20 };
      }
    }
    let hold = false;
    if (next) {
      if (next.wait > 0) next.wait--;
      else {
        next.hold ??= Math.max(1, Math.round((plan(run, level, 0)?.hold ?? 20) + gauss() * level.error));
        if (next.hold > 0) {
          next.hold--;
          hold = true;
        } else next = null;
      }
    }
    const before = run.x;
    const hits = run.hits;
    stepWyscigRun(run, hold);
    record(trace, run, before);
    if (run.hits > hits) next = null;
  }
  return trace;
}

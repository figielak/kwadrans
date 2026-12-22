import { WYSCIG_RUN_TICKS, type WyscigHammer, type WyscigHitKind, type WyscigRun } from "@kwadrans/games";

// Wyścig kurczaków: z zapisu biegu na to, co widać w danej chwili. Czas w tyknięciach (ułamkowy), odległości w tysięcznych jednostki.

/** Zapis biegu do rysowania; indeks `t` to stan po t tyknięciach. */
export interface Trace {
  xs: number[];
  /** Wysokość lotu w tysięcznych jednostki. */
  heights: number[];
  /** Ładunek skoku 0-40. */
  charges: number[];
  streaks: number[];
  hits: { tick: number; from: number; to: number; kind: WyscigHitKind }[];
  finish: number | null;
}
export const newTrace = (): Trace => ({ xs: [0], heights: [0], charges: [0], streaks: [0], hits: [], finish: null });

/** Najwyższy punkt lotu: część długości skoku. */
const ARC = 0.42;

/** Dopisuje stan po kroku. `before` to położenie sprzed niego. */
export function record(trace: Trace, run: WyscigRun, before: number) {
  if (run.event?.type === "hit") trace.hits.push({ tick: run.tick, from: before, to: run.x, kind: run.event.kind });
  const p = run.air ? 1 - run.air.left / run.air.total : 0;
  trace.xs.push(run.x);
  trace.heights.push(run.air ? 4 * p * (1 - p) * run.air.total * ARC : 0);
  trace.charges.push(run.charge);
  trace.streaks.push(run.streak);
  trace.finish = run.finish;
}

/** Lot po wpadce; reszta ogłuszenia to otrzepywanie się. */
export const FLY_TICKS = 26;
/** Za metą kurczak dobiega jeszcze kawałek. */
const COAST = 14_000;
const COAST_TICKS = 25;

export interface Pose {
  x: number;
  /** Prędkość w tysięcznych na tyknięcie, do machania nogami. */
  v: number;
  height: number;
  charge: number;
  streak: number;
  /** 0-1 w locie po wpadce, inaczej null. */
  fly: number | null;
}

export function poseAt(trace: Trace, time: number): Pose {
  const { xs, heights, charges, streaks, hits, finish } = trace;
  const end = xs.length - 1;
  const t = Math.min(end, Math.max(0, time));
  const i = Math.floor(t);
  const j = Math.min(end, i + 1);
  const between = (list: number[]) => list[i] + (list[j] - list[i]) * (t - i);
  const hit = hits.findLast((h) => h.tick - 1 <= t);
  if (hit && t < hit.tick + FLY_TICKS) {
    const p = Math.max(0, t - hit.tick) / FLY_TICKS;
    return { x: hit.from + (hit.to - hit.from) * (1 - (1 - p) ** 2), v: 0, height: 0, charge: 0, streak: 0, fly: p };
  }
  if (finish !== null && time > finish) {
    const slow = Math.exp((finish - time) / COAST_TICKS);
    return { x: xs[end] + COAST * (1 - slow), v: 700 * slow, height: heights[end] * slow, charge: 0, streak: streaks[end], fly: null };
  }
  return { x: between(xs), v: xs[j] - xs[i], height: between(heights), charge: charges[i], streak: streaks[i], fly: null };
}

/** Miejsce w stawce w chwili `time`: kto na mecie, przed tymi w biegu; dalej liczy się położenie. */
export function placesAt(traces: readonly Trace[], time: number): number[] {
  const t = Math.min(WYSCIG_RUN_TICKS, Math.max(0, time));
  const score = traces.map((trace) => (trace.finish !== null && t >= trace.finish ? 1e9 - trace.finish : poseAt(trace, t).x));
  return score.map((s) => 1 + score.filter((o) => o > s).length);
}

const OPENING = 8;
const CLOSING = 5;
/** Tyle tyknięć przed zamknięciem młot ostrzega. */
const WARN = 24;

/** `shut`: 1 zamknięty, 0 otwarty, między nimi ruch. `warn` rośnie od 0 do 1 tuż przed zamknięciem. */
export function hammerAt(hammer: WyscigHammer, time: number): { shut: number; warn: number } {
  // Przed startem czas jest ujemny, a młoty już chodzą.
  const phase = (((time + hammer.offset) % hammer.cycle) + hammer.cycle) % hammer.cycle;
  if (phase < hammer.closed) return { shut: 1, warn: 0 };
  const until = hammer.cycle - phase;
  return { shut: Math.max(0, 1 - (phase - hammer.closed) / OPENING, 1 - until / CLOSING), warn: Math.max(0, 1 - until / WARN) };
}

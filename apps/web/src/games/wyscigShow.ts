import { WYSCIG_HALF_BODY, WYSCIG_WARN, type WyscigRun, type WyscigZone } from "@kwadrans/games";

// Wyścig kurczaków: z zapisu biegu na to, co widać w danej chwili. Czas w tyknięciach (ułamkowy), odległości w tysięcznych jednostki.

/** Zapis biegu do rysowania: `xs[t]` to położenie po t tyknięciach. */
export interface Trace {
  xs: number[];
  hits: { tick: number; from: number; to: number }[];
  finish: number | null;
}
export const newTrace = (): Trace => ({ xs: [0], hits: [], finish: null });

/** Dopisuje stan po kroku. `before` to położenie sprzed niego. */
export function record(trace: Trace, run: WyscigRun, before: number) {
  if (run.hits > trace.hits.length) trace.hits.push({ tick: run.tick, from: before, to: run.x });
  trace.xs.push(run.x);
  trace.finish = run.finish;
}

/** Lot po trafieniu; reszta ogłuszenia to otrzepywanie się. */
export const FLY_TICKS = 30;
/** Za metą kurczak dobiega jeszcze kawałek. */
const COAST = 14_000;
const COAST_TICKS = 25;

export interface Pose {
  x: number;
  /** Prędkość w tysięcznych na tyknięcie, do machania nogami. */
  v: number;
  /** 0-1 w locie po trafieniu, inaczej null. */
  fly: number | null;
}

export function poseAt(trace: Trace, time: number): Pose {
  const { xs, hits, finish } = trace;
  const t = Math.min(xs.length - 1, Math.max(0, time));
  const hit = hits.findLast((h) => h.tick - 1 <= t);
  if (hit && t < hit.tick + FLY_TICKS) {
    const p = Math.max(0, t - hit.tick) / FLY_TICKS;
    return { x: hit.from + (hit.to - hit.from) * (1 - (1 - p) ** 2), v: 0, fly: p };
  }
  const i = Math.floor(t);
  const next = xs[Math.min(xs.length - 1, i + 1)];
  if (finish !== null && time > finish) {
    const slow = Math.exp((finish - time) / COAST_TICKS);
    return { x: xs[xs.length - 1] + COAST * (1 - slow), v: 700 * slow, fly: null };
  }
  return { x: xs[i] + (next - xs[i]) * (t - i), v: next - xs[i], fly: null };
}

const OPENING = 8;
const CLOSING = 5;

/** `shut`: 1 zamknięta, 0 otwarta, między nimi ruch. `warn` rośnie od 0 do 1 przez ostatnie `WARN` tyknięć przed zamknięciem. */
export function barrierAt(zone: WyscigZone, time: number): { shut: number; warn: number; phase: number } {
  // Przed startem czas jest ujemny, a przeszkody już chodzą.
  const phase = (((time + zone.offset) % zone.cycle) + zone.cycle) % zone.cycle;
  if (phase < zone.closed) return { shut: 1, warn: 0, phase };
  const since = phase - zone.closed;
  const until = zone.cycle - phase;
  return { shut: Math.max(0, 1 - since / OPENING, 1 - until / CLOSING), warn: Math.max(0, 1 - until / WYSCIG_WARN), phase };
}

const CLOSE_CALL = 6;

/** „Na styk!”: tył kurczaka opuścił strefę w tyknięciu `tick`, a do zamknięcia zostało mniej niż 6 tyknięć. */
export function closeCall(zones: readonly WyscigZone[], before: number, after: number, tick: number): boolean {
  return zones.some((z) => {
    const end = z.at + z.depth + WYSCIG_HALF_BODY;
    return before < end && after >= end && z.cycle - ((tick + z.offset) % z.cycle) < CLOSE_CALL;
  });
}

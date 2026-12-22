import { type WyscigCourse, type WyscigHammer, type WyscigHitKind, type WyscigResult, type WyscigRun, wyscigLivePosition, wyscigLogAt } from "@kwadrans/games";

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

/** Obraz rywali jest o tyle spóźniony: wartości przychodzą co pół sekundy, a między nimi ma być płynnie. */
export const DELAY_MS = 700;
/** Krok w tył większy od tego to wpadka, nie ruch kłody. */
const FALL = 4000;

/** Wysokość nad torem zgadnięta z samego położenia: nad wodą i płotkiem kurczak musiał lecieć. Kanał niesie tylko położenie. */
export function hopHeight(course: WyscigCourse, x: number, time: number): number {
  for (const f of course.fences) {
    const d = 6000 - Math.abs(x - f.at - f.depth / 2);
    if (d > 0) return Math.min(5000, d);
  }
  const water = course.waters.find((w) => x > w.from && x < w.to);
  if (!water) return 0;
  const edges = course.logs.filter((l) => l.at > water.from && l.at < water.to).map((l) => Math.abs(x - wyscigLogAt(l, time)) - l.half);
  const away = Math.min(x - water.from, water.to - x, ...edges);
  return Math.max(0, Math.min(water.to - water.from > 40_000 && !edges.length ? 14_000 : 8000, away * 1.1 + 1500));
}

/** Rywale jednej gonitwy, złożeni z rzadkich wartości na żywo. Czas w ms, dowolny zegar. */
export function createRivals(course: WyscigCourse, heat: number, start: number) {
  const seen: Record<string, { at: number; x: number }[]> = {};
  const listOf = (id: string) => (seen[id] ??= [{ at: start, x: 0 }]);
  return {
    push(id: string, value: number, now: number) {
      const live = wyscigLivePosition(value);
      const list = listOf(id);
      const last = list[list.length - 1];
      // Wartość z poprzedniej gonitwy (0 po starcie pokoju też) nic nie mówi o tej.
      if (live.heat !== heat || last.x === live.x || now <= last.at) return;
      list.push({ at: now, x: live.x });
      if (list.length > 12) list.shift();
    },
    /** Wynik z serwera: meta albo miejsce, w którym stanął. */
    end(id: string, result: WyscigResult, now: number) {
      const list = listOf(id);
      const last = list[list.length - 1];
      if (last.x < course.length && result.finish !== null) list.push({ at: Math.max(now, last.at + 1), x: course.length + COAST / 2 });
    },
    poseAt(id: string, now: number, time: number): Pose {
      const at = now - DELAY_MS;
      const list = listOf(id);
      const next = list.findIndex((p) => p.at > at);
      const still = (x: number): Pose => ({ x, v: 0, height: 0, charge: 0, streak: 0, fly: null });
      if (next <= 0) return still(next < 0 ? list[list.length - 1].x : list[0].x);
      const [a, b] = [list[next - 1], list[next]];
      const p = (at - a.at) / (b.at - a.at);
      const x = a.x + (b.x - a.x) * p;
      if (b.x < a.x - FALL) return { ...still(x), fly: p };
      return { ...still(x), v: ((b.x - a.x) / (b.at - a.at)) * (1000 / 60), height: hopHeight(course, x, time) };
    },
  };
}
export type Rivals = ReturnType<typeof createRivals>;

/** Miejsce w gonitwie na podgląd: najpierw kto jest na mecie, potem kto dalej. Ostateczne miejsca daje serwer. */
export const livePlace = (mine: { x: number; finish: number | null }, others: { x: number; finish: number | null }[]) => {
  const rank = (r: { x: number; finish: number | null }) => (r.finish !== null ? 1e9 - r.finish : r.x);
  return 1 + others.filter((o) => rank(o) > rank(mine)).length;
};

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

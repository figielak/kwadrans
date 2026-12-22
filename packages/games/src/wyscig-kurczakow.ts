import { z } from "zod";
import { type GameDefinition, type PlayerId, rankPlaces, rankResults, type Rng, shuffle } from "./core.ts";
import { CUP_ID } from "./turniej.ts";
import { type Course, courseOf, cycleOf, FINAL, isClosed, logAt, SECTIONS, type Track } from "./wyscigTrack.ts";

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

// ---------- Partia ----------

export const HEATS = 5;
/** Gonitwy w Igrzyskach, na torach z gonitwy 1, 3 i 5. */
export const SHORT_HEATS = 3;
/** 3 s odliczania, 45 s biegu i zapas na dojście wyniku. */
export const RUN_SECONDS = 55;
export const REVEAL_SECONDS = 12;

const stamp = { nonce: z.number().int().min(0).max(2 ** 32 - 1), heat: z.number().int().min(1).max(HEATS) };
const moveSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("result"), input: z.array(z.number().int()).max(MAX_CHANGES), ...stamp }),
  z.object({ type: z.literal("pass"), ...stamp }),
  z.object({ type: z.literal("next"), ...stamp }),
]);
export type Move = z.infer<typeof moveSchema>;

/** Wynik jednej gonitwy: czas mety w tyknięciach albo null i miejsce, w którym stoi. */
export type Result = Pick<Run, "finish" | "x" | "hits">;

export interface State {
  players: PlayerId[];
  nonce: number;
  phase: "run" | "reveal" | "over";
  /** Liczba gonitw w partii i numer bieżącej, od 1. */
  heats: number;
  heat: number;
  track: Track;
  /** Wyniki bieżącej gonitwy; w odsłonie komplet. */
  results: Record<PlayerId, Result>;
  /** Wyniki poprzednich gonitw. */
  log: Record<PlayerId, Result>[];
  ready: PlayerId[];
}

export type View = Omit<State, "heats"> & {
  count: number;
  /** Punkty za kolejne skończone gonitwy i ich suma. */
  points: Record<PlayerId, number>[];
  total: Record<PlayerId, number>;
};

/** Kto dobiegł, według czasu; za nimi reszta według odległości. */
const compareRuns = (a: Result, b: Result) => (a.finish ?? RUN_TICKS + 1) - (b.finish ?? RUN_TICKS + 1) || b.x - a.x;

/** Skończone gonitwy: poprzednie i bieżąca, gdy trwa jej odsłona. */
const finished = (state: State) => (state.phase === "reveal" ? [...state.log, state.results] : state.log);

const pointsOf = (state: State) =>
  finished(state).map((results, i) => {
    const places = rankPlaces(state.players, results, compareRuns);
    const worth = i + 1 === state.heats ? 2 : 1;
    return Object.fromEntries(state.players.map((p) => [p, worth * state.players.filter((q) => places[q] > places[p]).length]));
  });

const sumOf = (players: PlayerId[], points: Record<PlayerId, number>[]) => Object.fromEntries(players.map((p) => [p, points.reduce((sum, heat) => sum + heat[p], 0)]));

function standing(state: State): Record<PlayerId, { points: number; ticks: number }> {
  const total = sumOf(state.players, pointsOf(state));
  const ticks = (p: PlayerId) => finished(state).reduce((sum, heat) => sum + (heat[p].finish ?? RUN_TICKS), 0);
  return Object.fromEntries(state.players.map((p) => [p, { points: total[p], ticks: ticks(p) }]));
}
type Total = { points: number; ticks: number };
const compareTotals = (a: Total, b: Total) => b.points - a.points || a.ticks - b.ticks;

/** Skrócona partia przeskakuje co drugi tor, żeby też skończyć na najtrudniejszym. */
const levelOf = (heat: number, heats: number) => (heats === SHORT_HEATS ? 2 * heat - 1 : heat);

/** Położenie na żywo jako jedna liczba kanału `live`: gonitwa i połówki jednostki. */
const LIVE_SPAN = 2000;
export const liveValue = (heat: number, x: number) => (heat - 1) * LIVE_SPAN + Math.min(LIVE_SPAN - 1, Math.max(0, Math.round(x / 500)));
export const livePosition = (value: number) => ({ heat: Math.floor(value / LIVE_SPAN) + 1, x: (value % LIVE_SPAN) * 500 });

// ponytail: bieg liczy telefon, a tor jest jawny, więc bot mógłby policzyć idealny zapis palca; serwer pilnuje tylko, żeby wynik z niego wynikał.
export const wyscigKurczakow: GameDefinition<State, Move> = {
  id: "wyscig-kurczakow",
  name: "Wyścig kurczaków",
  minPlayers: 2,
  maxPlayers: 6,
  live: { kind: "position" },
  moveSchema,

  setup: (players, rng, mode) => {
    const heats = mode === CUP_ID ? SHORT_HEATS : HEATS;
    return { players, nonce: Math.floor(rng() * 2 ** 32), phase: "run", heats, heat: 1, track: createTrack(rng, levelOf(1, heats)), results: {}, log: [], ready: [] };
  },

  validateMove: (state, player, move, context) => {
    if (!state.players.includes(player) || !moveSchema.safeParse(move).success) return false;
    if (move.nonce !== state.nonce || move.heat !== state.heat) return false;
    if (move.type === "next") return state.phase === "reveal" && !state.ready.includes(player);
    if (state.phase !== "run" || Object.hasOwn(state.results, player)) return false;
    return move.type === "pass" ? context?.source === "timeout" : isRunInput(move.input);
  },

  applyMove: (state, player, move, rng) => {
    if (move.type === "next") {
      const ready = state.players.filter((p) => p === player || state.ready.includes(p));
      if (ready.length < state.players.length) return { ...state, ready };
      const log = [...state.log, state.results];
      if (state.heat === state.heats) return { ...state, phase: "over", log, ready: [] };
      const heat = state.heat + 1;
      return { ...state, phase: "run", heat, track: createTrack(rng, levelOf(heat, state.heats)), results: {}, log, ready: [] };
    }
    const { finish, x, hits } = move.type === "result" ? replayRun(courseOf(state.track), move.input) : { finish: null, x: 0, hits: 0 };
    const results = { ...state.results, [player]: { finish, x, hits } };
    return { ...state, results, phase: Object.keys(results).length === state.players.length ? "reveal" : "run" };
  },

  playerView: (state): View => {
    const { heats, ...rest } = state;
    const points = pointsOf(state);
    return { ...rest, count: heats, points, total: sumOf(state.players, points) };
  },

  isOver: (state) => (state.phase === "over" ? rankResults(state.players, standing(state), compareTotals) : null),
  places: (state) => rankPlaces(state.players, standing(state), compareTotals),
  waitingFor: (state) => {
    if (state.phase === "run") return state.players.filter((p) => !Object.hasOwn(state.results, p));
    return state.phase === "reveal" ? state.players.filter((p) => !state.ready.includes(p)) : [];
  },
  turn: (state) => ({
    key: `${state.nonce}:${state.heat}:${state.phase}`,
    seconds: state.phase === "run" ? RUN_SECONDS : state.phase === "reveal" ? REVEAL_SECONDS : 0,
  }),
  timeoutMove: (state) => ({ type: state.phase === "run" ? "pass" : "next", nonce: state.nonce, heat: state.heat }),
};

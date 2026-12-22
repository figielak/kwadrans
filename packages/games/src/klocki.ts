import { z } from "zod";
import { type GameDefinition, type PlayerId, ranked, shuffle } from "./core.ts";

/** Bok planszy. */
export const SIZE = 7;
/** Widoczne miejsca tacy. */
export const SLOTS = 3;
/** Twardy limit próby; mierzy go telefon. */
export const TRIAL_MS = 240_000;
const TURN_SECONDS = 300;
const FULL_ROW = (1 << SIZE) - 1;

const DRAWINGS = {
  dot: "#",
  h2: "##", h3: "###", h4: "####", h5: "#####",
  v2: "#/#", v3: "#/#/#", v4: "#/#/#/#", v5: "#/#/#/#/#",
  c1: "##/#.", c2: "##/.#", c3: "#./##", c4: ".#/##",
  q: "##/##", Q: "###/###/###", r1: "###/###", r2: "##/##/##",
  l1: "#./#./##", l2: "###/#..", l3: "##/.#/.#", l4: "..#/###",
  j1: ".#/.#/##", j2: "#../###", j3: "##/#./#.", j4: "###/..#",
  t1: "###/.#.", t2: ".#./###", t3: "#./##/#.", t4: ".#/##/.#",
  s1: ".##/##.", z2: ".#/##/#.",
  k1: "###/#../#..", k4: "..#/..#/###",
} as const;

export type ShapeId = keyof typeof DRAWINGS;
export interface Shape {
  /** Zajęte pola [kolumna, rząd] od lewego górnego rogu prostokąta. */
  cells: [x: number, y: number][];
  width: number;
  height: number;
  /** Rzędy klocka jako maski, bit x to kolumna x. */
  rows: number[];
}

function parse(drawing: string): Shape {
  const lines = drawing.split("/");
  const cells = lines.flatMap((line, y) => [...line].flatMap((c, x): [number, number][] => (c === "#" ? [[x, y]] : [])));
  const rows = lines.map((_, y) => cells.reduce((mask, [cx, cy]) => (cy === y ? mask | (1 << cx) : mask), 0));
  return { cells, width: lines[0].length, height: lines.length, rows };
}

export const SHAPES = Object.fromEntries(Object.entries(DRAWINGS).map(([id, drawing]) => [id, parse(drawing)])) as Record<ShapeId, Shape>;

/** Zestaw jest zawsze ten sam, więc każda partia ma ten sam sufit punktów. Etapy idą po kolei, tasuje się tylko w środku etapu. */
export const STAGES: readonly (readonly ShapeId[])[] = [
  ["dot", "h2", "v2", "h3", "v3", "c1", "c2", "c3", "c4", "q", "q", "h4", "v4", "l1", "j1", "t1"],
  ["h2", "v2", "h3", "v3", "c1", "c4", "q", "h4", "v4", "t2", "t3", "l2", "j2", "s1", "z2", "r1"],
  ["h3", "v3", "c2", "c3", "q", "t4", "l3", "j3", "l4", "j4", "h5", "v5", "k1", "k4", "r2", "Q"],
];
export const COUNT = STAGES.flat().length;

/** 7 rzędów planszy jako maski, bit x to kolumna x. */
export type Board = number[];

/** Próba w toku. Funkcje niżej zwracają nową, więc ekran i serwer liczą to samo tym samym kodem. */
export interface Trial {
  queue: readonly ShapeId[];
  /** Ile klocków zeszło już z kolejki na tacę. */
  next: number;
  tray: (ShapeId | null)[];
  board: Board;
  discarded: boolean;
  score: number;
  lines: number;
  /** Najwięcej linii zamkniętych jednym klockiem. */
  best: number;
  /** Zużyte klocki, razem z odrzuconym. */
  used: number;
}

export function start(queue: readonly ShapeId[]): Trial {
  return {
    queue,
    next: Math.min(SLOTS, queue.length),
    tray: Array.from({ length: SLOTS }, (_, i) => queue[i] ?? null),
    board: Array<number>(SIZE).fill(0),
    discarded: false,
    score: 0,
    lines: 0,
    best: 0,
    used: 0,
  };
}

/** Czy klocek z lewym górnym rogiem prostokąta w (x, y) leży cały na wolnych polach. */
export function fits(board: Board, id: ShapeId, x: number, y: number): boolean {
  const { width, height, rows } = SHAPES[id];
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x + width > SIZE || y + height > SIZE) return false;
  return rows.every((row, i) => (board[y + i] & (row << x)) === 0);
}

export function fitsAnywhere(board: Board, id: ShapeId): boolean {
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (fits(board, id, x, y)) return true;
  return false;
}

export const isEnded = ({ tray, board, discarded }: Trial): boolean =>
  tray.every((id) => id === null) || (discarded && !tray.some((id) => id !== null && fitsAnywhere(board, id)));

/** Pełne rzędy i kolumny po położeniu klocka, zanim znikną (ekran podświetla je pod cieniem klocka). */
export function closing(board: Board, id: ShapeId, x: number, y: number): { board: Board; rows: number[]; columns: number[] } {
  const filled = [...board];
  SHAPES[id].rows.forEach((row, i) => (filled[y + i] |= row << x));
  const common = filled.reduce((all, row) => all & row, FULL_ROW);
  const indexes = Array.from({ length: SIZE }, (_, i) => i);
  return { board: filled, rows: indexes.filter((i) => filled[i] === FULL_ROW), columns: indexes.filter((i) => common & (1 << i)) };
}

/** Zużywa klocek z miejsca `slot` i od razu wkłada tam następny z kolejki. */
function refill(trial: Trial, slot: number): Pick<Trial, "tray" | "next" | "used"> {
  const tray = [...trial.tray];
  tray[slot] = trial.queue[trial.next] ?? null;
  return { tray, next: Math.min(trial.next + 1, trial.queue.length), used: trial.used + 1 };
}

/** null: krok niedozwolony. */
export function place(trial: Trial, slot: number, x: number, y: number): Trial | null {
  const id = trial.tray[slot];
  if (!id || !fits(trial.board, id, x, y)) return null;
  const { board, rows, columns } = closing(trial.board, id, x, y);
  const n = rows.length + columns.length;
  const keep = columns.reduce((mask, column) => mask & ~(1 << column), FULL_ROW);
  return {
    ...trial,
    ...refill(trial, slot),
    board: board.map((row) => (row === FULL_ROW ? 0 : row & keep)),
    score: trial.score + SHAPES[id].cells.length + 10 * n * n,
    lines: trial.lines + n,
    best: Math.max(trial.best, n),
  };
}

/** Jedno odrzucenie na partię, bez punktów. null: niedozwolone. */
export function discard(trial: Trial, slot: number): Trial | null {
  return trial.discarded || !trial.tray[slot] ? null : { ...trial, ...refill(trial, slot), discarded: true };
}

/** Klocek z miejsca `slot` na (x, y); odrzucenie to [slot, -1, -1]. */
export type Step = [slot: number, x: number, y: number];

/** Cała próba z listy kroków. null, gdy którykolwiek jest niedozwolony albo przychodzi po końcu. */
export function replay(queue: readonly ShapeId[], steps: readonly Step[]): Trial | null {
  let trial: Trial | null = start(queue);
  for (const [slot, x, y] of steps) {
    if (isEnded(trial)) return null;
    trial = x === -1 && y === -1 ? discard(trial, slot) : place(trial, slot, x, y);
    if (!trial) return null;
  }
  return trial;
}

export const cellsLeft = (board: Board): number => board.reduce((sum, row) => {
  for (let x = 0; x < SIZE; x++) sum += (row >> x) & 1;
  return sum;
}, 0);

/** Progi punktów na kolejne gwiazdki: nagroda w trakcie partii, bez wpływu na ranking. Piąta wymaga czekania na kilka linii naraz. */
export const STARS = [100, 200, 300, 420, 550];
export const stars = (score: number): number => STARS.filter((at) => score >= at).length;

export type Result = { score: number; left: number; lines: number; best: number; used: number; board: Board };
export type Move = { type: "result"; moves: Step[] };

export interface State {
  players: PlayerId[];
  /** Kolejne klocki, te same dla wszystkich. */
  queue: ShapeId[];
  results: Record<PlayerId, Result>;
}
export type View = State;

// ponytail: gra toczy się na kliencie, a kolejka jest jawna, więc bot może policzyć dobre kroki; serwer pilnuje tylko, żeby wynik z nich wynikał.
export const klocki: GameDefinition<State, Move> = {
  id: "klocki",
  name: "Klocki",
  minPlayers: 1,
  maxPlayers: 6,
  long: true,
  live: { kind: "score" },
  turnSeconds: TURN_SECONDS,
  turn: () => ({ key: "run", seconds: TURN_SECONDS }),
  moveSchema: z.object({ type: z.literal("result"), moves: z.array(z.tuple([z.number().int(), z.number().int(), z.number().int()])).max(COUNT) }),

  setup: (players, rng) => ({ players, queue: STAGES.flatMap((stage) => shuffle([...stage], rng)), results: {} }),

  validateMove: (state, player, { moves }) => state.players.includes(player) && !(player in state.results) && replay(state.queue, moves) !== null,

  applyMove: (state, player, { moves }) => {
    const trial = replay(state.queue, moves);
    if (!trial) return state;
    const { score, lines, best, used, board } = trial;
    return { ...state, results: { ...state.results, [player]: { score, left: cellsLeft(board), lines, best, used, board } } };
  },

  playerView: (state): View => state,

  ...ranked((state: State) => state.results, (a, b) => b.score - a.score || a.left - b.left, { lower: false, score: (r) => r.score, tie: { lower: true, score: (r) => r.left } }),

  waitingFor: (state) => state.players.filter((p) => !(p in state.results)),

  timeoutMove: () => ({ type: "result", moves: [] }),
};

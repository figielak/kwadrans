import { z } from "zod";
import { type GameDefinition, type PlayerId, rankPlaces, rankResults, shuffle } from "./core.ts";
import { HOLES } from "./minigolfHoles.ts";

export const PLAY_SECONDS = 60;
export const REVEAL_SECONDS = 20;
export const MAX_STROKES = 6;
/** Wynik dołka bez trafienia: po szóstym uderzeniu albo po czasie. */
export const FAILED = 7;
export const HOLES_PER_LEVEL = 3;

export const COURSE_WIDTH = 100;
export const COURSE_HEIGHT = 125;
export const BALL_RADIUS = 2.5;
export const CUP_RADIUS = 4;

export const FULL_DRAG = 0.8;
export const MIN_DRAG = 0.08;
/** Powyżej 1: słabe uderzenia mają dłuższą drogę palca, więc i dokładniejszy kierunek. */
export const DRAG_CURVE = 1.5;
export const MAX_POWER = 100;
export const RANGE_PER_POWER = 2;
export const DECELERATION = 80;
export const SAND_DECELERATION = 320;
export const BOOST = 240;
export const MAX_SPEED = 180;
export const BOUNCE = 0.8;
export const CAPTURE_SPEED = 70;
/** Najszybsza piłka przejeżdża w kroku 0,375 j., dużo mniej niż jej promień i promień dołka. */
export const STEP = 1 / 480;
export const MAX_SECONDS = 8;
export const SAMPLE_SECONDS = 0.1;
export const HIT_SPEED = 5;
export const CONTACTS = 4;
export const PORTAL_RADIUS = 4;
/** Zegar wiatraka: jeden cykl to 3 s. */
export const TICKS_PER_SECOND = 20;
export const CYCLE_TICKS = 60;
/** Bliżej piłka jest już w przejściu. Trochę mniej niż promień, bo oparta o ścianę bywa zaokrąglona do 2,49 j. */
const INSIDE = BALL_RADIUS - 0.05;
const MAX_STEPS = Math.round(MAX_SECONDS / STEP);
const SAMPLE_STEPS = Math.round(SAMPLE_SECONDS / STEP);

export type Point = [number, number];
export type Wall = [x1: number, y1: number, x2: number, y2: number];
export type Booster = { x: number; y: number; w: number; h: number; angle: number };
/** Przejście wiatraka: ściana tylko dla chwil cyklu od `closed[0]` do `closed[1]` (bez końca). */
export type Gate = { wall: Wall; closed: [from: number, to: number] };
/** Jednokierunkowy: piłka wyjeżdża z `to` pod kątem `angle` w stopniach. */
export type Portal = { from: Point; to: Point; angle: number };
export type Course = {
  id: string;
  name: string;
  tee: Point;
  cup: Point;
  /** Zamknięty wielokąt toru: każdy bok to ściana. */
  outline: Point[];
  walls?: Wall[];
  sand?: Point[][];
  water?: Point[][];
  boosters?: Booster[];
  gates?: Gate[];
  portals?: Portal[];
};
/** Kąt w dziesiątych stopnia, 0 w prawo, zgodnie z ruchem wskazówek zegara. */
export type Shot = { angle: number; power: number };
export type Roll = {
  /** Chwila cyklu wiatraka przy uderzeniu. */
  tick: number;
  /** Chwila, x, y. Pierwsza to miejsce uderzenia, ostatnia to `end`. */
  frames: [t: number, x: number, y: number][];
  hits: { t: number; at: Point; speed: number }[];
  seconds: number;
  end: Point;
  outcome: "rest" | "holed" | "water";
};

const RADIANS = Math.PI / 180;
const round = (value: number, digits: number) => Math.round(value * digits) / digits || 0;
const rounded = (x: number, y: number): Point => [round(x, 100), round(y, 100)];

/** Proca: piłka leci przeciwnie do odciągnięcia palca. */
export function shotFromDrag(dx: number, dy: number, side: number): Shot | null {
  const drag = Math.hypot(dx, dy) / side;
  if (side <= 0 || !Number.isFinite(drag) || drag < MIN_DRAG) return null;
  const angle = (Math.round((Math.atan2(-dy, -dx) / RADIANS) * 10) + 3600) % 3600;
  return { angle, power: Math.min(MAX_POWER, Math.max(1, Math.round((drag / FULL_DRAG) ** DRAG_CURVE * MAX_POWER))) };
}

/** Wszystkie ściany dołka: boki obrysu i ściany dodatkowe. */
export const wallsOf = ({ outline, walls = [] }: Course): Wall[] =>
  [...outline.map(([x, y], i): Wall => [x, y, ...outline[(i + 1) % outline.length]]), ...walls];

/** Czy wiatrak zamyka przejście w tej chwili (w tyknięciach, także ułamkowych i spoza jednego cyklu). */
export function gateClosed({ closed: [from, to] }: Gate, ticks: number) {
  const now = ticks % CYCLE_TICKS;
  return now >= from && now < to;
}

/** Od najbliższego punktu odcinka do (x, y). */
function offset([x1, y1, x2, y2]: Wall, x: number, y: number): Point {
  const [wx, wy] = [x2 - x1, y2 - y1];
  const along = Math.min(1, Math.max(0, ((x - x1) * wx + (y - y1) * wy) / (wx * wx + wy * wy)));
  return [x - x1 - wx * along, y - y1 - wy * along];
}

export function inside(polygon: readonly Point[], x: number, y: number) {
  let odd = false;
  polygon.forEach(([ax, ay], i) => {
    const [bx, by] = polygon[(i + 1) % polygon.length];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
  });
  return odd;
}

/** Cały ruch po jednym uderzeniu. Zależy tylko od argumentów, więc serwer liczy go raz, a telefon tylko odtwarza próbki. */
export function roll(course: Course, from: Point, shot: Shot & { tick?: number }): Roll {
  const fixed = wallsOf(course);
  const { cup, sand = [], water = [], boosters = [], gates = [], portals = [] } = course;
  const tick = shot.tick ?? 0;
  /** Przejścia, które w tym kroku są ścianą. */
  let shut: Gate[] = [];
  let [x, y] = from;
  const speed = Math.sqrt(2 * DECELERATION * shot.power * RANGE_PER_POWER);
  let vx = Math.cos((shot.angle / 10) * RADIANS) * speed;
  let vy = Math.sin((shot.angle / 10) * RADIANS) * speed;
  const frames: Roll["frames"] = [[0, ...rounded(x, y)]];
  const hits: Roll["hits"] = [];
  let outcome: Roll["outcome"] = "rest";
  let step = 0;

  const boostersHere = () => boosters.filter((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);

  /** Przesunięcie z tarciem i przyspieszaczem miejsca, w którym piłka właśnie jest. */
  function advance() {
    for (const b of boostersHere()) {
      const bx = vx + Math.cos(b.angle * RADIANS) * BOOST * STEP;
      const by = vy + Math.sin(b.angle * RADIANS) * BOOST * STEP;
      const limit = Math.min(1, Math.max(MAX_SPEED, Math.hypot(vx, vy)) / Math.hypot(bx, by));
      vx = bx * limit;
      vy = by * limit;
    }
    const now = Math.hypot(vx, vy);
    if (now === 0) return;
    const drag = sand.some((p) => inside(p, x, y)) ? SAND_DECELERATION : DECELERATION;
    const next = Math.max(0, now - drag * STEP);
    // W ostatnim kroku tarcie działa tylko do zatrzymania, dzięki temu zasięg jest dokładny.
    const distance = ((now + next) / 2) * Math.min(STEP, now / drag);
    x += vx * (distance / now);
    y += vy * (distance / now);
    vx *= next / now;
    vy *= next / now;
  }

  /** Zamykające się przejście czeka, aż piłka z niego wyjedzie. */
  const turnMill = () => {
    shut = gates.filter((g) => gateClosed(g, tick + step * STEP * TICKS_PER_SECOND) && (shut.includes(g) || Math.hypot(...offset(g.wall, x, y)) >= INSIDE));
  };

  /** Ściany po kolei od najgłębszego styku. Koniec odcinka to najbliższy punkt, więc działa jak słupek. */
  function bounce() {
    const walls = shut.length ? [...fixed, ...shut.map((g) => g.wall)] : fixed;
    let hit = 0;
    for (let i = 0; i < CONTACTS; i++) {
      let depth = 1e-9;
      let nx = 0;
      let ny = 0;
      for (const wall of walls) {
        const [dx, dy] = offset(wall, x, y);
        const distance = Math.hypot(dx, dy);
        if (BALL_RADIUS - distance <= depth || distance === 0) continue;
        depth = BALL_RADIUS - distance;
        nx = dx / distance;
        ny = dy / distance;
      }
      if (nx === 0 && ny === 0) break;
      x += nx * depth;
      y += ny * depth;
      const closing = -(vx * nx + vy * ny);
      if (closing <= 0) continue;
      vx += (1 + BOUNCE) * closing * nx;
      vy += (1 + BOUNCE) * closing * ny;
      hit = Math.max(hit, closing);
    }
    return hit;
  }

  turnMill();
  // Na przyspieszaczu piłka nie staje: zawracając, ma przez chwilę prędkość zero.
  while (step < MAX_STEPS && (vx !== 0 || vy !== 0 || boostersHere().length)) {
    step++;
    advance();
    turnMill();
    const hit = bounce();
    const t = round(step * STEP, 1000);
    const portal = portals.find((p) => Math.hypot(x - p.from[0], y - p.from[1]) <= PORTAL_RADIUS);
    if (portal) {
      // Dwie próbki w tej samej chwili: na ekranie piłka przeskakuje, a nie przejeżdża przez tor.
      frames.push([t, ...rounded(x, y)], [t, ...portal.to]);
      const now = Math.hypot(vx, vy);
      [x, y] = portal.to;
      vx = Math.cos(portal.angle * RADIANS) * now;
      vy = Math.sin(portal.angle * RADIANS) * now;
    }
    if (Math.hypot(x - cup[0], y - cup[1]) <= CUP_RADIUS && Math.hypot(vx, vy) <= CAPTURE_SPEED) {
      outcome = "holed";
      [x, y] = cup;
    } else if (water.some((p) => inside(p, x, y))) outcome = "water";
    if (outcome !== "rest") break;
    if (hit >= HIT_SPEED) hits.push({ t, at: rounded(x, y), speed: round(hit, 100) });
    if (hit >= HIT_SPEED || step % SAMPLE_STEPS === 0) frames.push([t, ...rounded(x, y)]);
  }

  const seconds = round(step * STEP, 1000);
  const end = rounded(x, y);
  if (frames.at(-1)![0] === seconds) frames.pop();
  frames.push([seconds, ...end]);
  return { tick, frames, hits, seconds, end, outcome };
}

const stamp = { nonce: z.number().int().min(0).max(2 ** 32 - 1), hole: z.number().int().min(1) };
const moveSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("stroke"),
    angle: z.number().int().min(0).max(3599),
    power: z.number().int().min(1).max(MAX_POWER),
    /** Chwila cyklu wiatraka, którą widział gracz. Bez wiatraka zawsze 0. */
    tick: z.number().int().min(0).max(CYCLE_TICKS - 1),
    stroke: z.number().int().min(1).max(MAX_STROKES),
    ...stamp,
  }),
  z.object({ type: z.literal("pass"), ...stamp }),
  z.object({ type: z.literal("next"), ...stamp }),
]);
export type Move = z.infer<typeof moveSchema>;

/** Uderzenia już z karami za wodę. `score` to wynik dołka, null dopóki gracz gra. */
export type Ball = { at: Point; strokes: number; score: number | null; rolls: Roll[] };

export type State = {
  players: PlayerId[];
  nonce: number;
  phase: "play" | "reveal" | "over";
  /** Id dołków całej partii; ich liczba to długość partii. */
  holes: string[];
  /** Bieżący dołek, od 1. */
  hole: number;
  balls: Record<PlayerId, Ball>;
  /** Wyniki zakończonych dołków, także tego w odsłonie. */
  scores: Record<PlayerId, number[]>;
  /** Potwierdzenia po odsłonie. */
  ready: PlayerId[];
};

export type View = Pick<State, "players" | "nonce" | "phase" | "hole" | "scores" | "ready"> & {
  /** Id bieżącego dołka i liczba dołków w partii. */
  course: string;
  count: number;
  /** null: cudza piłka, dopóki sam nie skończę dołka. */
  balls: Record<PlayerId, Omit<Ball, "at" | "rolls"> & { at: Point | null; rolls: Roll[] | null }>;
  total: Record<PlayerId, number>;
};

const placeBalls = (players: PlayerId[], course: string): State["balls"] =>
  Object.fromEntries(players.map((p) => [p, { at: HOLES[course].tee, strokes: 0, score: null, rolls: [] }]));

/** Testy: ustal dołki przed pierwszym uderzeniem. */
export const arrange = (state: State, holes: string[]): State => ({ ...state, holes, balls: placeBalls(state.players, holes[0]) });

const playing = (state: State) => state.players.filter((p) => state.balls[p].score === null);
const totals = ({ players, scores }: State) => Object.fromEntries(players.map((p) => [p, scores[p].reduce((sum, n) => sum + n, 0)]));
const compare = (a: number, b: number) => a - b;

/** Podmienia piłkę gracza; gdy skończył ostatni, zaczyna odsłonę. */
function withBall(state: State, player: PlayerId, ball: Ball): State {
  const next = { ...state, balls: { ...state.balls, [player]: ball } };
  if (playing(next).length) return next;
  return { ...next, phase: "reveal", scores: Object.fromEntries(state.players.map((p) => [p, [...state.scores[p], next.balls[p].score!]])) };
}

export const minigolf: GameDefinition<State, Move> = {
  id: "minigolf",
  name: "Minigolf",
  minPlayers: 2,
  maxPlayers: 6,
  moveSchema,

  setup: (players, rng) => {
    const holes = [1, 2, 3].flatMap((level) =>
      shuffle(Object.values(HOLES).filter((h) => h.level === level).map((h) => h.id), rng).slice(0, HOLES_PER_LEVEL));
    return {
      players,
      nonce: Math.floor(rng() * 2 ** 32),
      phase: "play",
      holes,
      hole: 1,
      balls: placeBalls(players, holes[0]),
      scores: Object.fromEntries(players.map((p) => [p, []])),
      ready: [],
    };
  },

  validateMove: (state, player, move, context) => {
    if (!state.players.includes(player) || !moveSchema.safeParse(move).success) return false;
    if (move.nonce !== state.nonce || move.hole !== state.hole) return false;
    if (move.type === "next") return state.phase === "reveal" && !state.ready.includes(player);
    if (state.phase !== "play" || state.balls[player].score !== null) return false;
    if (move.type === "pass") return context?.source === "timeout";
    return move.stroke === state.balls[player].strokes + 1 && (move.tick === 0 || !!HOLES[state.holes[state.hole - 1]].gates);
  },

  applyMove: (state, player, move) => {
    if (move.type === "next") {
      const ready = state.players.filter((p) => p === player || state.ready.includes(p));
      if (ready.length < state.players.length) return { ...state, ready };
      if (state.hole === state.holes.length) return { ...state, phase: "over", ready: [] };
      return { ...state, phase: "play", hole: state.hole + 1, balls: placeBalls(state.players, state.holes[state.hole]), ready: [] };
    }
    const ball = state.balls[player];
    if (move.type === "pass") return withBall(state, player, { ...ball, score: FAILED });
    const course = HOLES[state.holes[state.hole - 1]];
    const motion = roll(course, ball.at, { angle: move.angle, power: move.power, tick: move.tick });
    const wet = motion.outcome === "water";
    const strokes = Math.min(MAX_STROKES, ball.strokes + (wet ? 2 : 1));
    return withBall(state, player, {
      at: wet ? ball.at : motion.end,
      strokes,
      score: motion.outcome === "holed" ? strokes : strokes === MAX_STROKES ? FAILED : null,
      rolls: [...ball.rolls, motion],
    });
  },

  playerView: (state, player): View => {
    const { players, nonce, phase, hole, holes, balls, scores, ready } = state;
    // `Object.hasOwn`: id obserwatora i obce nie mają piłki, więc czekają do odsłony.
    const all = phase !== "play" || (Object.hasOwn(balls, player) && balls[player].score !== null);
    return {
      players, nonce, phase, hole, scores, ready,
      course: holes[hole - 1],
      count: holes.length,
      balls: Object.fromEntries(players.map((p) => [p, all || p === player ? balls[p] : { ...balls[p], at: null, rolls: null }])),
      total: totals(state),
    };
  },

  isOver: (state) => (state.phase === "over" ? rankResults(state.players, totals(state), compare) : null),
  places: (state) => rankPlaces(state.players, totals(state), compare),
  waitingFor: (state) => {
    if (state.phase === "play") return playing(state);
    return state.phase === "reveal" ? state.players.filter((p) => !state.ready.includes(p)) : [];
  },
  turn: (state) => ({
    key: `${state.nonce}:${state.hole}:${state.phase}`,
    seconds: state.phase === "play" ? PLAY_SECONDS : state.phase === "reveal" ? REVEAL_SECONDS : 0,
  }),
  timeoutMove: (state) => ({ type: state.phase === "play" ? "pass" : "next", nonce: state.nonce, hole: state.hole }),
};

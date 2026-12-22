import { z } from "zod";
import { type GameDefinition, type PlayerId, rankPlaces, rankResults, shuffle } from "./core.ts";
import { CUP_ID } from "./turniej.ts";

export const ROUNDS = 8;
/** Rundy w Igrzyskach. */
export const SHORT_ROUNDS = 4;
export const AIM_SECONDS = 25;
export const REVEAL_SECONDS = 10;

export const TABLE_RADIUS = 100;
export const CAP_RADIUS = 6;
export const RIM = TABLE_RADIUS - CAP_RADIUS;
export const START_RADII = [72, 82] as const;
export const GAP_DEGREES = 36;
/** Wracający na start staje co najmniej tyle od środków innych kapsli, w razie potrzeby przesunięty co START_SHIFT stopni. */
export const START_CLEARANCE = 12.5;
export const START_SHIFT = 3;
export const RINGS = [
  { radius: 13, points: 5 },
  { radius: 25, points: 3 },
  { radius: 45, points: 2 },
  { radius: 60, points: 1 },
] as const;

export type Point = [number, number];
export type LayoutId = "tarcza" | "pierscien" | "wyspy";
/** Pole punktowane: koło albo pas od `inner` do `radius`, liczone od środka układu. Od najlepszego. */
export type Band = { inner?: number; radius: number; points: number };
export const GOALS: Record<LayoutId, readonly Band[]> = {
  tarcza: RINGS,
  pierscien: [
    { inner: 24, radius: 34, points: 5 },
    { inner: 18, radius: 40, points: 3 },
    { inner: 18, radius: 52, points: 2 },
    { radius: 60, points: 1 },
  ],
  wyspy: [
    { radius: 13, points: 5 },
    { radius: 22, points: 3 },
  ],
};
/** Układ pól jednej rundy. Tarcza i pierścień mają jeden środek, wyspy po jednym na wyspę. */
export type Layout = { id: LayoutId; centers: Point[] };
export const TARGET: Layout = { id: "tarcza", centers: [[0, 0]] };
export const RING: Layout = { id: "pierscien", centers: [[0, 0]] };
export const ISLAND_DISTANCE = 38;

export const FULL_DRAG = 0.5;
export const MIN_DRAG = 0.04;
export const MAX_POWER = 100;
export const RANGE_PER_POWER = 2.4;
export const DECELERATION = 80;
export const BOUNCE = 0.85;
/** W duecie starty są naprzeciw siebie: mocne odbicie odrzucałoby obu graczy od środka. */
export const DUEL_BOUNCE = 0.5;
export const EPSILON = 1e-6;
export const CONTACT_ITERATIONS = 64;
export const OVERLAP_ITERATIONS = 8;
export const OVERLAP_TOLERANCE = 0.001;
const DIAMETER = 2 * CAP_RADIUS;
// Nawet cała energia sześciu pełnych strzałów w jednym kapslu daje 480 j./s,
// czyli najwyżej 0,5 j. na krok przy promieniu 6 j.
export const STEP = 1 / 960;
export const MAX_SECONDS = 8;
export const SAMPLE_SECONDS = 0.05;
export const MAX_FRAMES = 240;
export const HIT_SPEED = 5;
const MAX_STEPS = Math.round(MAX_SECONDS / STEP);
const SAMPLE_STEPS = Math.round(SAMPLE_SECONDS / STEP);

export type Shot = { angle: number; power: number };
type Cap = { x: number; y: number; vx: number; vy: number; contacts: number };
type Caps = (Cap | null)[];
// Normalna od a do b. Brak b oznacza nieruchomą krawędź.
type Contact = { a: Cap; b: Cap | null; nx: number; ny: number; closing: number; impulse: number; delta: number };
type Exit = { t: number; at: Point };
type Hit = { t: number; a: number; b: number };
type Frame = { t: number; at: (Point | null)[] };

const radians = Math.PI / 180;
const degrees = (x: number, y: number) => (Math.atan2(y, x) / radians + 360) % 360;

function polar(angle: number, length: number): Point {
  return [length * Math.cos(angle * radians), length * Math.sin(angle * radians)];
}

export function startPositions(n: number, radius: number): Point[] {
  return Array.from({ length: n }, (_, i) => polar(90 + (i * 360) / n, radius));
}

/** Pierwsze wolne miejsce na okręgu startu: dokładnie start, potem +3, -3, +6, -6, ... stopni. */
function freeStart(angle: number, radius: number, taken: readonly Point[]): Point {
  for (let k = 0; ; k++) {
    const at = polar(angle + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * START_SHIFT, radius);
    // Pięć innych kapsli zasłania najwyżej część okręgu, więc wolne miejsce zawsze jest.
    if (taken.every(([x, y]) => Math.hypot(at[0] - x, at[1] - y) >= START_CLEARANCE)) return at;
  }
}

export function gapAngles(n: number): number[] {
  return Array.from({ length: n }, (_, i) => (90 + ((i + 0.5) * 360) / n) % 360);
}

/** Wyspy na wprost równo wybranych luk, zaczynając od luki `first`. Jest ich mniej niż graczy, w duecie jedna. */
export function islands(n: number, first: number): Layout {
  const gaps = gapAngles(n);
  const count = Math.ceil(n / 2);
  return {
    id: "wyspy",
    centers: Array.from({ length: count }, (_, i) => rounded(...polar(gaps[(first + Math.floor((i * n) / count)) % n], ISLAND_DISTANCE))),
  };
}

/** Wszystkie dozwolone kolejności: tarcza na początku i końcu, bez powtórki pod rząd, każdy układ co najmniej dwa razy. */
export const LAYOUT_ORDERS: LayoutId[][] = (() => {
  const ids = Object.keys(GOALS) as LayoutId[];
  let orders: LayoutId[][] = [["tarcza"]];
  for (let round = 2; round <= ROUNDS; round++) {
    orders = orders.flatMap((order) => ids.filter((id) => id !== order.at(-1)).map((id) => [...order, id]));
  }
  return orders.filter((order) => order.at(-1) === "tarcza" && ids.every((id) => order.filter((o) => o === id).length >= 2));
})();

export function shotFromDrag(dx: number, dy: number, side: number): Shot | null {
  const drag = Math.hypot(dx, dy) / side;
  if (side <= 0 || !Number.isFinite(drag) || drag < MIN_DRAG) return null;
  const power = Math.round((drag / FULL_DRAG) * MAX_POWER);
  return { angle: Math.round(degrees(dx, dy)) % 360, power: Math.min(MAX_POWER, Math.max(1, power)) };
}

/** Odbicie kapsla od kapsla przy `n` graczach. Krawędź zawsze odbija z BOUNCE. */
export const capBounce = (n: number) => (n === 2 ? DUEL_BOUNCE : BOUNCE);

/** Na najlepszym polu musi leżeć 3/4 szerokości kapsla, pozostałych wystarczy dotknąć brzegiem, z obu stron pasa. */
function bandPoints(bands: readonly Band[], distance: number): number {
  return bands.find(({ inner, radius }, i) => {
    const reach = (i ? CAP_RADIUS : -CAP_RADIUS / 2) + EPSILON;
    return distance <= radius + reach && (inner === undefined || distance >= inner - reach);
  })?.points ?? 0;
}

/** Punkty za środek kapsla w tym miejscu stołu. */
export function pointsIn({ id, centers }: Layout, [x, y]: Point): number {
  return Math.max(...centers.map(([cx, cy]) => bandPoints(GOALS[id], Math.hypot(x - cx, y - cy))));
}

/** Tarcza: punkty za odległość od środka stołu. */
export const pointsAt = (distance: number) => bandPoints(RINGS, distance);

function launch([x, y]: Point, shot: Shot | null): Cap {
  const speed = Math.sqrt(2 * DECELERATION * (shot?.power ?? 0) * RANGE_PER_POWER);
  const [vx, vy] = polar(shot?.angle ?? 0, speed);
  return { x, y, vx, vy, contacts: 0 };
}

function inGap(x: number, y: number, gaps: readonly number[]) {
  const angle = degrees(x, y);
  return gaps.some((gap) => Math.abs(((angle - gap + 540) % 360) - 180) <= GAP_DEGREES / 2 + EPSILON);
}

/** Przesuwa lokalną kopię kapsla. W ostatnim kroku tarcie działa tylko do zatrzymania. */
function advance(cap: Cap) {
  const speed = Math.sqrt(cap.vx ** 2 + cap.vy ** 2);
  if (speed === 0) return;
  const dt = Math.min(STEP, speed / DECELERATION);
  const next = Math.max(0, speed - DECELERATION * STEP);
  const distance = ((speed + next) / 2) * dt;
  cap.x += cap.vx * (distance / speed);
  cap.y += cap.vy * (distance / speed);
  cap.vx *= next / speed;
  cap.vy *= next / speed;
}

/** Tylko ruch na zewnątrz może wyrzucić kapsel. Stojący przy bandzie nadal uczestniczy w zderzeniach. */
function checkRim(cap: Cap, vx: number, vy: number, gaps: readonly number[], contacts: Contact[]): Point | null {
  if (cap.x ** 2 + cap.y ** 2 < (RIM - EPSILON) ** 2) return null;
  const radius = Math.hypot(cap.x, cap.y);
  const nx = cap.x / radius;
  const ny = cap.y / radius;
  if (cap.x * vx + cap.y * vy > 0) {
    // Przy skośnym strzale koniec kroku może już leżeć za końcem luki.
    // Przecinamy tor z okręgiem w układzie o osi X wzdłuż ruchu.
    const speed = Math.hypot(vx, vy);
    const ux = vx / speed;
    const uy = vy / speed;
    const across = cap.y * ux - cap.x * uy;
    const along = Math.sqrt(Math.max(0, RIM ** 2 - across ** 2));
    const x = along * ux - across * uy;
    const y = along * uy + across * ux;
    if (inGap(x, y, gaps)) return [x, y];
    // Usuń tylko przekroczenie promienia, zachowując przesunięcie styczne.
    cap.x = nx * RIM;
    cap.y = ny * RIM;
  } else if (inGap(cap.x, cap.y, gaps)) {
    return null;
  }
  contacts.push(contact(cap, null, nx, ny));
  return null;
}

function approach(a: Cap, b: Cap | null, nx: number, ny: number) {
  return (a.vx - (b?.vx ?? 0)) * nx + (a.vy - (b?.vy ?? 0)) * ny;
}

function contact(a: Cap, b: Cap | null, nx: number, ny: number): Contact {
  a.contacts++;
  if (b) b.contacts++;
  const closing = Math.max(0, approach(a, b, nx, ny));
  return { a, b, nx, ny, closing, impulse: 0, delta: 0 };
}

/** Metoda Jacobiego. Każdy styk ma własny impuls nieujemny i cel sprzed zderzenia.
 * Dzielnik uwzględnia wszystkie styki obu kapsli, żeby suma poprawek nie była za duża. */
function resolve(contacts: Contact[], between: number) {
  for (let iteration = 0; iteration < CONTACT_ITERATIONS; iteration++) {
    let largest = 0;
    for (const c of contacts) {
      const { a, b, nx, ny } = c;
      const error = (b ? between : BOUNCE) * c.closing + approach(a, b, nx, ny);
      c.delta = Math.max(-c.impulse, error / (a.contacts + (b?.contacts ?? 0)));
      c.impulse += c.delta;
      largest = Math.max(largest, Math.abs(c.delta));
    }
    // Dopiero teraz zmieniamy prędkości, po policzeniu całej serii.
    for (const { a, b, nx, ny, delta } of contacts) {
      a.vx -= nx * delta;
      a.vy -= ny * delta;
      if (b) {
        b.vx += nx * delta;
        b.vy += ny * delta;
      }
    }
    if (largest < EPSILON) break;
  }
}

/** Korekta położeń nie zmienia prędkości ani nie wyrzuca przez lukę. */
function separate(caps: Caps) {
  const offsets = caps.map(() => [0, 0]);
  for (let iteration = 0; iteration < OVERLAP_ITERATIONS; iteration++) {
    let largest = 0;
    for (let i = 0; i < caps.length; i++) {
      const a = caps[i];
      if (!a) continue;
      for (let j = i + 1; j < caps.length; j++) {
        const b = caps[j];
        if (!b) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const overlap = DIAMETER - distance;
        if (overlap <= 0) continue;
        largest = Math.max(largest, overlap);
        const scale = overlap / (2 * distance);
        offsets[i][0] -= dx * scale;
        offsets[i][1] -= dy * scale;
        offsets[j][0] += dx * scale;
        offsets[j][1] += dy * scale;
      }
    }
    if (largest < OVERLAP_TOLERANCE) break;
    for (let i = 0; i < caps.length; i++) {
      const cap = caps[i];
      if (!cap) continue;
      cap.x += offsets[i][0];
      cap.y += offsets[i][1];
      offsets[i].fill(0);
      const radius = Math.hypot(cap.x, cap.y);
      if (radius > RIM) {
        cap.x *= RIM / radius;
        cap.y *= RIM / radius;
      }
    }
  }
}

function collide(caps: Caps, contacts: Contact[], hits: Hit[], t: number, between: number) {
  let overlap = false;
  for (let i = 0; i < caps.length; i++) {
    const a = caps[i];
    if (!a) continue;
    for (let j = i + 1; j < caps.length; j++) {
      const b = caps[j];
      if (!b) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const squared = dx * dx + dy * dy;
      if (squared > (DIAMETER + EPSILON) ** 2) continue;
      const distance = Math.sqrt(squared);
      const c = contact(a, b, dx / distance, dy / distance);
      contacts.push(c);
      if (c.closing >= HIT_SPEED) hits.push({ t, a: i, b: j });
      if (distance <= DIAMETER - OVERLAP_TOLERANCE) overlap = true;
    }
  }
  if (!contacts.length) return false;
  resolve(contacts, between);
  if (overlap) separate(caps);
  return contacts.some((c) => c.impulse > EPSILON);
}

const moving = (cap: Cap | null) => cap !== null && (cap.vx !== 0 || cap.vy !== 0);
const rounded = (x: number, y: number): Point => [Math.round(x * 100) / 100 || 0, Math.round(y * 100) / 100 || 0];
const frame = (caps: Caps, t: number): Frame => ({ t, at: caps.map((cap) => cap && rounded(cap.x, cap.y)) });

/** Indeksy odpowiadają miejscom przy stole. Wypadnięcie usuwa kapsel, ale zachowuje jego indeks. */
export function simulate(from: readonly Point[], shots: readonly (Shot | null)[], gaps: readonly number[], between: number = BOUNCE, layout: Layout = TARGET) {
  const caps: Caps = from.map((at, i) => launch(at, shots[i]));
  const exits: (Exit | null)[] = caps.map(() => null);
  const hits: Hit[] = [];
  const frames = [frame(caps, 0)];
  const extra: number[] = [];
  const contacts: Contact[] = [];
  let step = 0;
  while (step < MAX_STEPS && caps.some(moving)) {
    step++;
    const t = step * STEP;
    let exited = false;
    contacts.length = 0;
    for (let i = 0; i < caps.length; i++) {
      const cap = caps[i];
      if (!cap) continue;
      cap.contacts = 0;
      const { vx, vy } = cap;
      advance(cap);
      const exit = checkRim(cap, vx, vy, gaps, contacts);
      if (exit) {
        exits[i] = { t, at: rounded(...exit) };
        caps[i] = null;
        exited = true;
      }
    }

    const bounce = collide(caps, contacts, hits, t, between);
    if (step % SAMPLE_STEPS === 0 || !caps.some(moving) || step === MAX_STEPS) {
      // Gdy brak miejsca, regularna lub końcowa klatka zastępuje ostatnią dodatkową.
      if (frames.length === MAX_FRAMES) frames.splice(extra.pop()!, 1);
      frames.push(frame(caps, t));
    } else if ((exited || bounce) && frames.length < MAX_FRAMES) {
      extra.push(frames.length);
      frames.push(frame(caps, t));
    }
  }

  const seconds = step * STEP;
  const rest = caps.map((cap): Point | null => cap && [cap.x, cap.y]);
  const points = rest.map((at) => (at ? pointsIn(layout, at) : 0));
  return { seconds, rest, points, exits, hits, frames };
}

const stamp = { nonce: z.number().int().min(0).max(2 ** 32 - 1), round: z.number().int().min(1).max(ROUNDS) };
const moveSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("shoot"), angle: z.number().int().min(0).max(359), power: z.number().int().min(1).max(MAX_POWER), ...stamp }),
  z.object({ type: z.literal("stay"), ...stamp }),
  z.object({ type: z.literal("pass"), ...stamp }),
  z.object({ type: z.literal("next"), ...stamp }),
]);
export type Move = z.infer<typeof moveSchema>;
type Shots = Record<PlayerId, Shot | null>;
type Scores = Record<PlayerId, number>;

/** Pozycje końcowe, zaokrąglone do pokazania, są w ostatniej klatce, a punkty w ostatnim wpisie rounds. */
export type Replay = { shots: Shots; seconds: number; frames: Frame[]; hits: Hit[]; exits: (Exit | null)[] };

export type State = {
  players: PlayerId[];
  nonce: number;
  phase: "aim" | "reveal" | "over";
  round: number;
  /** Odległość startu w kolejnych rundach: w pierwszej dla wszystkich, potem dla tych, którzy wypadli. */
  schedule: number[];
  /** Układ pól w kolejnych rundach. */
  layouts: Layout[];
  /** Układ przed strzałami bieżącej rundy, według miejsc przy stole. */
  positions: Point[];
  /** Położenia po rundzie, null dla kapsla, który wypadł i wraca na start. Tylko w odsłonie. */
  rest: (Point | null)[];
  /** W celowaniu brak klucza oznacza oczekiwanie, a null brak strzału („Zostań” albo upływ czasu). */
  shots: Shots;
  /** Potwierdzenia po odsłonie. */
  ready: PlayerId[];
  score: Scores;
  rounds: Scores[];
  replay: Replay | null;
};

export type View = Omit<State, "schedule" | "layouts" | "rest" | "shots"> & {
  myShot: Shot | null;
  layout: Layout;
  /** Liczba rund w partii. */
  count: number;
  /** Układ następnej rundy, w ostatniej null. */
  next: Layout | null;
};

/** Testy: ustal kolejność odległości i układy pól przed pierwszym strzałem. Bez układów wszędzie tarcza. */
export function arrange(state: State, order: readonly number[], layouts: readonly Layout[] = order.map(() => TARGET)): State {
  return { ...state, schedule: [...order], layouts: [...layouts], positions: startPositions(state.players.length, order[0]) };
}

const compare = (a: number, b: number) => b - a;

/** Kapsle, które zostały, trzymają miejsca; wracający ustawiają się po nich, po kolei według miejsc. */
function nextPositions({ rest, round, schedule }: State): Point[] {
  const taken = rest.filter((at) => at !== null);
  return rest.map((at, i) => {
    if (at) return at;
    const start = freeStart(90 + (i * 360) / rest.length, schedule[round], taken);
    taken.push(start);
    return start;
  });
}

function reveal(state: State, choices: Shots): State {
  const { players } = state;
  // Indeksy symulacji i klatek zawsze idą po miejscach, niezależnie od kolejności wiadomości.
  const shots = Object.fromEntries(players.map((p) => [p, choices[p]]));
  const motion = simulate(state.positions, players.map((p) => shots[p]), gapAngles(players.length), capBounce(players.length), state.layouts[state.round - 1]);
  const points = Object.fromEntries(players.map((p, i) => [p, motion.points[i]]));
  const { seconds, frames, hits, exits } = motion;
  return {
    ...state,
    phase: "reveal",
    shots: {},
    rest: motion.rest,
    replay: { shots, seconds, frames, hits, exits },
    rounds: [...state.rounds, points],
    score: Object.fromEntries(players.map((p) => [p, state.score[p] + points[p]])),
  };
}

export const kapsle: GameDefinition<State, Move> = {
  id: "kapsle",
  name: "Kapsle",
  minPlayers: 2,
  maxPlayers: 6,
  stateVersion: 2,
  moveSchema,

  setup: (players, rng, mode) => {
    const count = mode === CUP_ID ? SHORT_ROUNDS : ROUNDS;
    const schedule = shuffle(Array.from({ length: ROUNDS }, (_, i) => START_RADII[i % START_RADII.length]), rng).slice(0, count);
    const order = LAYOUT_ORDERS[Math.floor(rng() * LAYOUT_ORDERS.length)].slice(0, count);
    const layouts = order.map((id) => (id === "tarcza" ? TARGET : id === "pierscien" ? RING : islands(players.length, Math.floor(rng() * players.length))));
    return {
      players,
      schedule,
      layouts,
      positions: startPositions(players.length, schedule[0]),
      rest: [],
      nonce: Math.floor(rng() * 2 ** 32),
      phase: "aim",
      round: 1,
      shots: {},
      ready: [],
      score: Object.fromEntries(players.map((p) => [p, 0])),
      rounds: [],
      replay: null,
    };
  },

  validateMove: (state, player, move, context) => {
    if (!state.players.includes(player) || !moveSchema.safeParse(move).success) return false;
    if (move.nonce !== state.nonce || move.round !== state.round) return false;
    if (move.type === "next") return state.phase === "reveal" && !state.ready.includes(player);
    if (move.type === "pass" && context?.source !== "timeout") return false;
    return state.phase === "aim" && !Object.hasOwn(state.shots, player);
  },

  applyMove: (state, player, move) => {
    if (move.type !== "next") {
      const shot = move.type === "shoot" ? { angle: move.angle || 0, power: move.power } : null;
      const shots = { ...state.shots, [player]: shot };
      return state.players.every((p) => Object.hasOwn(shots, p)) ? reveal(state, shots) : { ...state, shots };
    }
    const ready = state.players.filter((p) => p === player || state.ready.includes(p));
    if (ready.length < state.players.length) return { ...state, ready };
    if (state.round === state.layouts.length) return { ...state, phase: "over", ready: [] };
    return { ...state, phase: "aim", round: state.round + 1, positions: nextPositions(state), rest: [], ready: [], replay: null };
  },

  playerView: (state, player): View => ({
    players: state.players,
    nonce: state.nonce,
    phase: state.phase,
    round: state.round,
    count: state.layouts.length,
    layout: state.layouts[state.round - 1],
    next: state.layouts[state.round] ?? null,
    positions: state.positions,
    ready: state.phase === "aim" ? state.players.filter((p) => Object.hasOwn(state.shots, p)) : state.ready,
    myShot: state.phase === "aim" && Object.hasOwn(state.shots, player) ? state.shots[player] : null,
    score: state.score,
    rounds: state.rounds,
    replay: state.replay,
  }),

  isOver: (state) => (state.phase === "over" ? rankResults(state.players, state.score, compare) : null),
  places: (state) => rankPlaces(state.players, state.score, compare),
  waitingFor: (state) => {
    if (state.phase === "aim") return state.players.filter((p) => !Object.hasOwn(state.shots, p));
    if (state.phase === "reveal") return state.players.filter((p) => !state.ready.includes(p));
    return [];
  },
  turn: (state) => ({
    key: `${state.nonce}:${state.round}:${state.phase}`,
    seconds: state.phase === "aim" ? AIM_SECONDS : state.phase === "reveal" ? REVEAL_SECONDS : 0,
  }),
  timeoutMove: (state) => ({
    type: state.phase === "aim" ? "pass" : "next",
    nonce: state.nonce,
    round: state.round,
  }),
};

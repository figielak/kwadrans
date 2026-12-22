import { z } from "zod";
import { type GameDefinition, type PlayerId, ranked, shuffle } from "./core.ts";

/** Promienie od wiśni do arbuza. `kind` w kodzie liczy od 0, w zasadach od 1. */
export const RADII = [4, 5.5, 7, 8.5, 10.5, 12.5, 15.5, 19.5, 24, 28] as const;
export const JAR_WIDTH = 100;
export const JAR_HEIGHT = 125;
/** Środek wiszącego owocu; gdy coś tam stoi, zrzut zaczyna się tuż nad tym. */
export const DROP_Y = JAR_HEIGHT + 14;
/** Zrzuty lądują na przemian o tyle w lewo i w prawo od celu, inaczej to samo miejsce daje idealnie wyważoną wieżę. */
const NUDGE = 0.2;
const DROP_KINDS = 5;
export const QUEUE_LENGTH = 120;

export const TICKS_PER_SECOND = 60;
export const MAX_TICKS = 300 * TICKS_PER_SECOND;
/** Najmniejszy odstęp między zrzutami. */
export const MIN_GAP = 30;
/** Ekran oddaje wynik najpóźniej po tylu ms od startu, zanim zrobi to limit platformy z zerem. */
export const WALL_MS = 345_000;
/** Owoc starszy niż YOUNG ticków, który wystaje ponad brzeg przez OVERFLOW ticków z rzędu, kończy próbę. */
const YOUNG = 60;
export const OVERFLOW = 90;
const CHAIN_WINDOW = 60;

// Stałe fizyki dobrane pomiarami w 24-01. Zmiana którejkolwiek zmienia wyniki tych samych zrzutów.
const DT = 1 / TICKS_PER_SECOND;
const SUBSTEPS = 4;
const H = DT / SUBSTEPS;
const GRAVITY = 600;
const FRICTION = 0.35;
const ROLLING = 0.3;
const DAMPING = 1;
const BOUNCE = 0.1;
const BOUNCE_SPEED = 40;
const PUSH = 0.2;
const MAX_PUSH = 80;
const SLACK = 0.03;
const MARGIN = 1;
const MAX_SPEED = 600;
/** Rosnący owoc wyciska sąsiadów jak pestki. Grawitacja działa tylko w dół, więc szybki ruch w górę to zawsze taki wystrzał. */
const MAX_UP = 40;
const MAX_SIDE = 80;
const MERGE_DISTANCE = 0.15;
const GROWTH = 60;
const SQUEEZE = 0.05;
const MIN_RADIUS = 2;
const REST_SPEED = 1.5;
const REST_TICKS = 20;
/** Słabsze uderzenia nie są zdarzeniem `hit`. */
const HIT_SPEED = 60;

// Połączenie zdejmuje dwa owoce i dokłada jeden, więc naraz jest ich najwyżej QUEUE_LENGTH, w trakcie ticku chwilowo połowa więcej.
const BODIES = QUEUE_LENGTH * 2;
const CONTACTS = BODIES * 8;
const floats = (n: number = BODIES) => new Float64Array(n);
const ints = (n: number = BODIES) => new Int32Array(n);

/** Co się stało w ostatnim ticku; tylko dla ekranu, symulacja ich nie czyta. */
export type JarEvent =
  | { type: "hit"; id: number; speed: number }
  | { type: "merge"; id: number; x: number; y: number; kind: number; points: number; chain: number };

/**
 * Roboczy słoik symulacji: zmieniany w miejscu, nigdy nie trafia do stanu gry. Owoce to indeksy 0..n-1, od najstarszego.
 * Dozwolone działania to `+ - * /`, `Math.sqrt`, `min` i `max`: reszta `Math` może się różnić między przeglądarką a Node.
 */
export function createJar() {
  return {
    n: 0, tick: 0, nextId: 1, still: 0, asleep: false, over: false,
    score: 0, top: 0, used: 0,
    events: [] as JarEvent[],
    x: floats(), y: floats(), vx: floats(), vy: floats(), angle: floats(), w: floats(), r: floats(), im: floats(),
    /** Położenie przed ostatnim tickiem, do płynnego rysowania. */
    px: floats(), py: floats(),
    kind: ints(), id: ints(), born: ints(), made: ints(), growing: ints(), chain: ints(), above: ints(), squeezed: ints(), touching: ints(),
    // Styki ze ścianami: lewa, prawa, dno po trzy na owoc.
    wn: floats(3 * BODIES), wt: floats(3 * BODIES), wv: floats(3 * BODIES), walls: ints(3 * BODIES), wallCount: 0,
    contacts: 0,
    a: ints(CONTACTS), b: ints(CONTACTS), ia: ints(CONTACTS), ib: ints(CONTACTS),
    jn: floats(CONTACTS), jt: floats(CONTACTS), nx: floats(CONTACTS), ny: floats(CONTACTS), gap: floats(CONTACTS), closing: floats(CONTACTS),
    oldA: ints(CONTACTS), oldB: ints(CONTACTS), oldN: floats(CONTACTS), oldT: floats(CONTACTS),
  };
}
export type Jar = ReturnType<typeof createJar>;

function add(jar: Jar, kind: number, x: number, y: number, r: number): number {
  const i = jar.n++;
  jar.x[i] = jar.px[i] = x;
  jar.y[i] = jar.py[i] = y;
  jar.vx[i] = jar.vy[i] = jar.w[i] = jar.angle[i] = 0;
  jar.r[i] = r;
  jar.im[i] = 1 / (RADII[kind] / 10);
  jar.kind[i] = kind;
  jar.id[i] = jar.nextId++;
  jar.born[i] = jar.tick;
  jar.made[i] = -MAX_TICKS;
  jar.growing[i] = jar.chain[i] = jar.above[i] = 0;
  for (let q = 0; q < 3; q++) jar.wn[3 * i + q] = jar.wt[3 * i + q] = 0;
  return i;
}

function remove(jar: Jar, i: number) {
  jar.n--;
  const { x, y, vx, vy, angle, w, r, im, px, py, kind, id, born, made, growing, chain, above, squeezed } = jar;
  for (const list of [x, y, vx, vy, angle, w, r, im, px, py, kind, id, born, made, growing, chain, above, squeezed]) list.copyWithin(i, i + 1, jar.n + 1);
  for (const list of [jar.wn, jar.wt]) list.copyWithin(3 * i, 3 * i + 3, 3 * jar.n + 3);
}

/** Najniższa wysokość środka owocu o promieniu `r` w miejscu `x`, na której niczego nie dotyka od góry; nie niżej niż `from`. */
export function clearHeight(jar: Jar, x: number, r: number, from: number): number {
  let y = from;
  for (let i = 0; i < jar.n; i++) {
    const dx = x - jar.x[i];
    const reach = r + jar.r[i];
    const square = reach * reach - dx * dx;
    if (square > 0) y = Math.max(y, jar.y[i] + Math.sqrt(square));
  }
  return y;
}

/** `x` w dziesiątych częściach jednostki, jak w ruchu. */
export function dropFruit(jar: Jar, kind: number, x: number) {
  if (jar.over) return;
  const r = RADII[kind];
  const at = Math.min(JAR_WIDTH - r, Math.max(r, x / 10 + (jar.used % 2 ? NUDGE : -NUDGE)));
  add(jar, kind, at, clearHeight(jar, at, r, DROP_Y), r);
  jar.used++;
  jar.asleep = false;
  jar.still = 0;
}

const isAbove = (jar: Jar, i: number) => jar.y[i] + jar.r[i] > JAR_HEIGHT;

function overflow(jar: Jar) {
  for (let i = 0; i < jar.n; i++) {
    if (isAbove(jar, i) && jar.tick - jar.born[i] > YOUNG) {
      if (++jar.above[i] >= OVERFLOW) jar.over = true;
    } else jar.above[i] = 0;
  }
}

/** Słoik śpi i żaden owoc nie czeka ponad brzegiem na przepełnienie: bez zrzutu nic się już nie zmieni. */
export function isSettled(jar: Jar): boolean {
  if (!jar.asleep) return false;
  for (let i = 0; i < jar.n; i++) if (isAbove(jar, i)) return false;
  return true;
}

function grow(jar: Jar) {
  for (let i = 0; i < jar.n; i++) {
    if (!jar.growing[i]) continue;
    const full = RADII[jar.kind[i]];
    if (!jar.squeezed[i]) jar.r[i] += GROWTH * DT;
    if (jar.r[i] >= full) {
      jar.r[i] = full;
      jar.growing[i] = 0;
    }
  }
}

/** Pary blisko siebie, z impulsami z poprzedniego ticku: obie listy są posortowane po (idA, idB), więc wystarczy jedno przejście. */
function findContacts(jar: Jar) {
  const { n, x, y, vx, vy, r, id, a, b, ia, ib, jn, jt, closing, oldA, oldB, oldN, oldT, wn, wt, wv, walls } = jar;
  const olds = jar.contacts;
  for (let c = 0; c < olds; c++) {
    oldA[c] = ia[c];
    oldB[c] = ib[c];
    oldN[c] = jn[c];
    oldT[c] = jt[c];
  }
  let count = 0;
  let o = 0;
  for (let i = 0; i < n; i++) {
    const travel = Math.sqrt(vx[i] * vx[i] + vy[i] * vy[i]) * DT;
    for (let j = i + 1; j < n && count < CONTACTS; j++) {
      const dx = x[j] - x[i];
      const dy = y[j] - y[i];
      const near = r[i] + r[j] + MARGIN + travel;
      const d2 = dx * dx + dy * dy;
      // Szybkie odrzucenie: przy MAX_SPEED owoc przebywa w ticku 10 jednostek.
      if (d2 > (near + 12) * (near + 12)) continue;
      const reach = near + Math.sqrt(vx[j] * vx[j] + vy[j] * vy[j]) * DT;
      if (d2 > reach * reach) continue;
      const A = id[i];
      const B = id[j];
      while (o < olds && (oldA[o] < A || (oldA[o] === A && oldB[o] < B))) o++;
      const known = o < olds && oldA[o] === A && oldB[o] === B;
      a[count] = i;
      b[count] = j;
      ia[count] = A;
      ib[count] = B;
      jn[count] = known ? oldN[o] : 0;
      jt[count] = known ? oldT[o] : 0;
      closing[count] = ((vx[j] - vx[i]) * dx + (vy[j] - vy[i]) * dy) / Math.sqrt(d2);
      count++;
    }
  }
  jar.contacts = count;

  let wallCount = 0;
  for (let i = 0; i < n; i++) {
    const near = r[i] + MARGIN + Math.sqrt(vx[i] * vx[i] + vy[i] * vy[i]) * DT;
    for (let q = 0; q < 3; q++) {
      const u = 3 * i + q;
      wv[u] = q === 0 ? vx[i] : q === 1 ? -vx[i] : vy[i];
      if ((q === 0 ? x[i] : q === 1 ? JAR_WIDTH - x[i] : y[i]) < near) walls[wallCount++] = u;
      else wn[u] = wt[u] = 0;
    }
  }
  jar.wallCount = wallCount;
}

/** Docelowa prędkość styku: przed zetknięciem wolno dojść do styku, po nim nachodzące owoce się rozpychają. */
const bias = (gap: number, push: boolean) => (gap > 0 ? gap / H : push && gap < -SLACK ? Math.max((PUSH * (gap + SLACK)) / H, -MAX_PUSH) : 0);

/** Jedno przejście po stykach: impuls nacisku nigdy nie przyciąga, tarcie jest ograniczone naciskiem. */
function solve(jar: Jar, push: boolean) {
  const { x, y, vx, vy, w, r, im, a, b, jn, jt, nx, ny, gap, wn, wt, walls } = jar;
  for (let c = 0; c < jar.contacts; c++) {
    const i = a[c];
    const j = b[c];
    const X = nx[c];
    const Y = ny[c];
    const mi = im[i];
    const mj = im[j];
    const m = mi + mj;
    let old = jn[c];
    let next = Math.max(0, old - ((vx[j] - vx[i]) * X + (vy[j] - vy[i]) * Y + bias(gap[c], push)) / m);
    let q = next - old;
    jn[c] = next;
    vx[i] -= q * X * mi;
    vy[i] -= q * Y * mi;
    vx[j] += q * X * mj;
    vy[j] += q * Y * mj;
    const slide = -(vx[j] - vx[i]) * Y + (vy[j] - vy[i]) * X - w[i] * r[i] - w[j] * r[j];
    const limit = FRICTION * next;
    old = jt[c];
    next = Math.max(-limit, Math.min(limit, old - slide / (3 * m)));
    q = next - old;
    jt[c] = next;
    vx[i] += q * Y * mi;
    vy[i] -= q * X * mi;
    vx[j] -= q * Y * mj;
    vy[j] += q * X * mj;
    w[i] -= (2 * q * mi) / r[i];
    w[j] -= (2 * q * mj) / r[j];
  }
  for (let k = 0; k < jar.wallCount; k++) {
    const u = walls[k];
    const i = (u / 3) | 0;
    const side = u - 3 * i;
    const X = side === 0 ? 1 : side === 1 ? -1 : 0;
    const Y = side === 2 ? 1 : 0;
    const distance = (side === 0 ? x[i] : side === 1 ? JAR_WIDTH - x[i] : y[i]) - r[i];
    const m = im[i];
    let old = wn[u];
    let next = Math.max(0, old - (vx[i] * X + vy[i] * Y + bias(distance, push)) / m);
    let q = next - old;
    wn[u] = next;
    vx[i] += q * X * m;
    vy[i] += q * Y * m;
    const slide = -vx[i] * Y + vy[i] * X - w[i] * r[i];
    const limit = FRICTION * next;
    old = wt[u];
    next = Math.max(-limit, Math.min(limit, old - slide / (3 * m)));
    q = next - old;
    wt[u] = next;
    vx[i] -= q * Y * m;
    vy[i] += q * X * m;
    w[i] -= (2 * q * m) / r[i];
  }
}

function substep(jar: Jar) {
  const { n, x, y, vx, vy, w, r, im, a, b, jn, jt, nx, ny, gap, wn, wt } = jar;
  for (let i = 0; i < n; i++) vy[i] -= GRAVITY * H;
  // Impulsy z poprzedniego podkroku na start: bez nich wysoki stos się ugina.
  for (let c = 0; c < jar.contacts; c++) {
    const i = a[c];
    const j = b[c];
    const dx = x[j] - x[i];
    const dy = y[j] - y[i];
    const d = Math.sqrt(dx * dx + dy * dy);
    const X = dx / d;
    const Y = dy / d;
    nx[c] = X;
    ny[c] = Y;
    gap[c] = d - r[i] - r[j];
    const P = jn[c] * X - jt[c] * Y;
    const Q = jn[c] * Y + jt[c] * X;
    vx[i] -= P * im[i];
    vy[i] -= Q * im[i];
    vx[j] += P * im[j];
    vy[j] += Q * im[j];
    w[i] -= (2 * jt[c] * im[i]) / r[i];
    w[j] -= (2 * jt[c] * im[j]) / r[j];
  }
  for (let i = 0; i < n; i++) {
    const u = 3 * i;
    vx[i] += (wn[u] - wn[u + 1] - wt[u + 2]) * im[i];
    vy[i] += (wt[u] - wt[u + 1] + wn[u + 2]) * im[i];
    w[i] -= (2 * (wt[u] + wt[u + 1] + wt[u + 2]) * im[i]) / r[i];
  }
  solve(jar, true);
  for (let i = 0; i < n; i++) {
    x[i] += vx[i] * H;
    y[i] += vy[i] * H;
  }
  // Drugie przejście bez rozpychania zabiera prędkość, którą dodało samo rozpychanie.
  solve(jar, false);
}

/** Odbicie, tłumienie, limit prędkości i ściśnięcie rosnących. Zwraca, czy wszystko prawie stoi. */
function finish(jar: Jar): boolean {
  const { n, x, y, vx, vy, w, r, im, a, b, jn, nx, ny, closing, wn, wv, growing, squeezed, touching, id, events } = jar;
  squeezed.fill(0, 0, n);
  touching.fill(0, 0, n);
  for (let c = 0; c < jar.contacts; c++) {
    const i = a[c];
    const j = b[c];
    if (closing[c] < -BOUNCE_SPEED && jn[c] > 0) {
      const X = nx[c];
      const Y = ny[c];
      const q = (-BOUNCE * closing[c] - ((vx[j] - vx[i]) * X + (vy[j] - vy[i]) * Y)) / (im[i] + im[j]);
      if (q > 0) {
        vx[i] -= q * X * im[i];
        vy[i] -= q * Y * im[i];
        vx[j] += q * X * im[j];
        vy[j] += q * Y * im[j];
      }
      if (closing[c] < -HIT_SPEED) events.push({ type: "hit", id: id[i], speed: -closing[c] }, { type: "hit", id: id[j], speed: -closing[c] });
    }
    if (jn[c] > 0) touching[i] = touching[j] = 1;
    if (growing[i] || growing[j]) {
      const dx = x[j] - x[i];
      const dy = y[j] - y[i];
      if (r[i] + r[j] - Math.sqrt(dx * dx + dy * dy) > SQUEEZE * Math.min(r[i], r[j])) squeezed[i] = squeezed[j] = 1;
    }
  }
  let calm = true;
  for (let i = 0; i < n; i++) {
    const u = 3 * i;
    for (let q = 0; q < 3; q++) {
      if (!(wv[u + q] < -BOUNCE_SPEED && wn[u + q] > 0)) continue;
      const v = -BOUNCE * wv[u + q];
      if (q === 0) vx[i] = Math.max(vx[i], v);
      else if (q === 1) vx[i] = Math.min(vx[i], -v);
      else vy[i] = Math.max(vy[i], v);
      if (wv[u + q] < -HIT_SPEED) events.push({ type: "hit", id: id[i], speed: -wv[u + q] });
    }
    if (touching[i] || wn[u] > 0 || wn[u + 1] > 0 || wn[u + 2] > 0) {
      const slow = (ROLLING * GRAVITY * DT) / r[i];
      const keep = 1 - DAMPING * DT;
      w[i] = (w[i] > slow ? w[i] - slow : w[i] < -slow ? w[i] + slow : 0) * keep;
      vx[i] *= keep;
      vy[i] *= keep;
    }
    vy[i] = Math.min(MAX_UP, vy[i]);
    vx[i] = Math.max(-MAX_SIDE, Math.min(MAX_SIDE, vx[i]));
    const v2 = vx[i] * vx[i] + vy[i] * vy[i];
    if (v2 > MAX_SPEED * MAX_SPEED) {
      const f = MAX_SPEED / Math.sqrt(v2);
      vx[i] *= f;
      vy[i] *= f;
    }
    if (v2 >= REST_SPEED * REST_SPEED || growing[i]) calm = false;
    jar.angle[i] += w[i] * DT;
  }
  return calm;
}

/** Największy promień, z jakim nowy owoc mieści się w tym miejscu: drobne owoce leżą często w szczelinie między łączonymi. */
function freeRadius(jar: Jar, x: number, y: number, a: number, b: number): number {
  let free = Math.min(jar.r[a], x, JAR_WIDTH - x, y);
  for (let i = 0; i < jar.n; i++) {
    if (i === a || i === b || jar.kind[i] < 0) continue;
    const dx = jar.x[i] - x;
    const dy = jar.y[i] - y;
    free = Math.min(free, Math.sqrt(dx * dx + dy * dy) - jar.r[i]);
  }
  return Math.max(MIN_RADIUS, free);
}

function merge(jar: Jar): boolean {
  const { x, y, vx, vy, r, kind, made, chain, growing, events } = jar;
  let any = false;
  for (let c = 0; c < jar.contacts; c++) {
    const a = jar.a[c];
    const b = jar.b[c];
    // Połączone w tym ticku mają rodzaj -1 aż do sprzątania.
    if (kind[a] < 0 || kind[a] !== kind[b] || growing[a] || growing[b]) continue;
    const dx = x[b] - x[a];
    const dy = y[b] - y[a];
    const reach = r[a] + r[b] + MERGE_DISTANCE;
    if (dx * dx + dy * dy > reach * reach) continue;
    const old = kind[a];
    const link = (i: number) => (jar.tick - made[i] <= CHAIN_WINDOW ? chain[i] : 0);
    const number = 1 + Math.max(link(a), link(b));
    const points = ((old + 1) * (old + 2)) / 2;
    const mx = (x[a] + x[b]) / 2;
    const my = (y[a] + y[b]) / 2;
    let id = 0;
    jar.score += points;
    if (old < RADII.length - 1) {
      const i = add(jar, old + 1, mx, my, freeRadius(jar, mx, my, a, b));
      vx[i] = (vx[a] + vx[b]) / 2;
      vy[i] = (vy[a] + vy[b]) / 2;
      growing[i] = 1;
      made[i] = jar.tick;
      chain[i] = number;
      id = jar.id[i];
      jar.top = Math.max(jar.top, old + 1);
    }
    events.push({ type: "merge", id, x: mx, y: my, kind: old + 1, points, chain: number });
    kind[a] = kind[b] = -1;
    any = true;
  }
  if (any) for (let i = jar.n - 1; i >= 0; i--) if (kind[i] < 0) remove(jar, i);
  return any;
}

/** Jeden krok 1/60 s. Po końcu próby nic nie robi. */
export function step(jar: Jar) {
  if (jar.over) return;
  jar.tick++;
  jar.events.length = 0;
  if (jar.asleep) return overflow(jar);
  jar.px.set(jar.x);
  jar.py.set(jar.y);
  grow(jar);
  findContacts(jar);
  for (let s = 0; s < SUBSTEPS; s++) substep(jar);
  const calm = finish(jar);
  const merged = merge(jar);
  overflow(jar);
  jar.still = calm && !merged ? jar.still + 1 : 0;
  if (jar.still < REST_TICKS) return;
  jar.asleep = true;
  for (let i = 0; i < jar.n; i++) {
    jar.vx[i] = jar.vy[i] = jar.w[i] = 0;
    jar.px[i] = jar.x[i];
    jar.py[i] = jar.y[i];
  }
}

export type Drop = [x: number, tick: number];

/** Cała próba z listy zrzutów. `skip: false` liczy też ticki, w których słoik śpi; wynik jest ten sam (test). */
export function replay(queue: readonly number[], drops: readonly Drop[], skip = true): Jar {
  const jar = createJar();
  let i = 0;
  while (!jar.over && jar.tick < MAX_TICKS) {
    if (i < drops.length && drops[i][1] === jar.tick) dropFruit(jar, queue[i], drops[i++][0]);
    if (isSettled(jar) || jar.n === 0) {
      if (i === drops.length) break;
      if (skip) {
        jar.tick = drops[i][1];
        continue;
      }
    }
    step(jar);
  }
  return jar;
}

/** Owoc do narysowania po partii: rodzaj, położenie, obrót. */
export type Body = [kind: number, x: number, y: number, angle: number];
export type Result = { score: number; top: number; used: number; bodies: Body[] };
export type Move = { type: "result"; drops: Drop[] };

export interface State {
  players: PlayerId[];
  /** Rodzaje kolejnych owoców, te same dla wszystkich. */
  queue: number[];
  results: Record<PlayerId, Result>;
}
export type View = State;

const hundredths = (n: number) => Math.round(n * 100) / 100 || 0;

export const bodies = (jar: Jar): Body[] => Array.from({ length: jar.n }, (_, i) => [jar.kind[i], hundredths(jar.x[i]), hundredths(jar.y[i]), hundredths(jar.angle[i])]);

const TURN_SECONDS = 360;

// ponytail: gra toczy się na kliencie, a kolejka jest jawna, więc bot może policzyć dobre zrzuty; serwer pilnuje tylko, żeby wynik z nich wynikał.
export const sloik: GameDefinition<State, Move> = {
  id: "sloik",
  name: "Owocowy słoik",
  minPlayers: 1,
  maxPlayers: 6,
  long: true,
  /** 1: bez mandarynki, numery rodzajów od 3 w górę znaczą inny owoc. */
  stateVersion: 1,
  live: { kind: "score" },
  turnSeconds: TURN_SECONDS,
  turn: () => ({ key: "run", seconds: TURN_SECONDS }),
  moveSchema: z.object({ type: z.literal("result"), drops: z.array(z.tuple([z.number().int(), z.number().int()])).max(QUEUE_LENGTH) }),

  setup: (players, rng) => ({
    players,
    queue: shuffle(Array.from({ length: QUEUE_LENGTH }, (_, i) => i % DROP_KINDS), rng),
    results: {},
  }),

  validateMove: (state, player, { drops }) =>
    state.players.includes(player) &&
    !(player in state.results) &&
    drops.length <= state.queue.length &&
    drops.every(([x, tick], i) => {
      const r = RADII[state.queue[i]] * 10;
      return x >= r && x <= JAR_WIDTH * 10 - r && tick >= (i ? drops[i - 1][1] + MIN_GAP : 0) && tick < MAX_TICKS;
    }),

  applyMove: (state, player, { drops }) => {
    const jar = replay(state.queue, drops);
    const result: Result = { score: jar.score, top: jar.top, used: jar.used, bodies: bodies(jar) };
    return { ...state, results: { ...state.results, [player]: result } };
  },

  playerView: (state): View => state,

  ...ranked((state: State) => state.results, (a, b) => b.score - a.score || b.top - a.top, { lower: false, score: (r) => r.score, tie: { lower: false, score: (r) => r.top } }),

  waitingFor: (state) => state.players.filter((p) => !(p in state.results)),

  timeoutMove: () => ({ type: "result", drops: [] }),
};

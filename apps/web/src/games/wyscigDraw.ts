import { WYSCIG_CENTRE, WYSCIG_CLEAN, type WyscigCourse, type WyscigHammer, wyscigLogAt } from "@kwadrans/games";
import { WYSCIG as K } from "./colors.ts";
import { hammerAt } from "./wyscigShow.ts";

// Rysowanie Wyścigu kurczaków na Canvas 2D. Tor biegnie w górę ekranu. Same funkcje od danych do pikseli, stanu nie zmieniają.

/** Kadr w jednostkach: tyle widać toru, z tego tyle za kurczakiem. */
export const VIEW = 130;
export const BEHIND = 35;
/** Pobocze po obu stronach, w części szerokości. */
const VERGE = 0.08;

type C = CanvasRenderingContext2D;

export interface Theme {
  bg: string;
  raised: string;
  line: string;
  line2: string;
  fg: string;
  grass: string;
  water: string;
  sand: string;
  success: string;
  font: string;
}

export function themeOf(canvas: HTMLCanvasElement): Theme {
  const css = getComputedStyle(canvas);
  const token = (name: string) => css.getPropertyValue(`--color-${name}`).trim();
  return { bg: token("bg"), raised: token("raised"), line: token("line"), line2: token("line-2"), fg: token("fg"), grass: token("grass"), water: token("water"), sand: token("sand"), success: token("success"), font: css.fontFamily };
}

export interface Chicken {
  nick: string;
  /** Położenie w jednostkach i tor: 0 środek, ujemne w lewo. */
  x: number;
  lane: number;
  color: string;
  me: boolean;
  v: number;
  /** Wysokość lotu w jednostkach i ładunek 0-40. */
  height: number;
  charge: number;
  streak: number;
  fly: number | null;
  /** 0-1: otrzepywanie się po lądowaniu. */
  shake: number;
  time: number;
}

/** Pióro, kropla, pył albo iskra; położenie w jednostkach, `x` od środka toru. */
export interface Particle {
  x: number;
  y: number;
  angle: number;
  life: number;
  color: string;
  size: number;
}

export interface Scene {
  course: WyscigCourse;
  /** Czas przeszkód w tyknięciach. */
  time: number;
  camera: number;
  chickens: Chicken[];
  particles: Particle[];
  labels: { text: string; x: number; life: number; size: number }[];
  /** Gdzie wyląduję, jeśli teraz puszczę; w jednostkach. */
  target: number | null;
  eaten: readonly number[];
  /** Jak daleko zawalił się mój most, w tysięcznych. */
  front: number | null;
  jolt: { x: number; y: number };
  /** Chwilowe przybliżenie po czystym lądowaniu, 1 to brak. */
  zoom: number;
  /** 0-1: finał przyciemnia pobocza. */
  dim: number;
  finalAt: number;
}

interface Frame {
  c: C;
  w: number;
  s: number;
  left: number;
  width: number;
  /** Jednostki toru na piksele od góry. */
  y: (units: number) => number;
  theme: Theme;
}

const box = (c: C, x: number, y: number, w: number, h: number, r: number, fill: string) => {
  c.fillStyle = fill;
  c.beginPath();
  c.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  c.fill();
};
const disc = (c: C, x: number, y: number, rx: number, ry: number, fill: string, angle = 0) => {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  c.fill();
};

/** Pasy skoszonej trawy: po nich widać prędkość. */
function drawField({ c, w, left, width, y, s, theme }: Frame, from: number, to: number, height: number) {
  c.fillStyle = theme.raised;
  c.fillRect(0, 0, w, height);
  c.fillStyle = theme.grass;
  c.fillRect(left, 0, width, height);
  c.fillStyle = K.white;
  for (let i = Math.floor(from / 20); i * 20 < to; i++) {
    c.globalAlpha = 0.05;
    c.fillRect(left, y(i * 20 + 10), width, 10 * s);
    c.globalAlpha = 0.16;
    // Paliki na poboczu.
    c.fillRect(left - 0.8 * s, y(i * 20 + 2), 0.8 * s, 2 * s);
    c.fillRect(left + width, y(i * 20 + 2), 0.8 * s, 2 * s);
  }
  c.globalAlpha = 1;
}

/** Pas, w którym lądowanie jest czyste. */
function drawClean({ c, left, width, y, s, theme }: Frame, end: number) {
  const top = y((end + WYSCIG_CLEAN) / 1000);
  const h = (WYSCIG_CLEAN / 1000) * s;
  c.fillStyle = theme.success;
  c.globalAlpha = 0.2;
  c.fillRect(left, top, width, h);
  c.globalAlpha = 0.6;
  for (let x = left + 1.5 * s; x < left + width - 2 * s; x += 6 * s) c.fillRect(x, top, 3 * s, 0.6 * s);
  c.globalAlpha = 1;
}

function drawWater({ c, left, width, w, y, s, theme }: Frame, from: number, to: number, time: number) {
  const top = y(to / 1000);
  const h = y(from / 1000) - top;
  c.fillStyle = theme.water;
  c.fillRect(0, top, w, h);
  c.strokeStyle = K.foam;
  c.lineWidth = 0.5 * s;
  c.globalAlpha = 0.3;
  c.beginPath();
  for (let row = 4 * s, i = 0; row < h - 2 * s; row += 6 * s, i++) {
    const shift = Math.sin(time / 26 + i * 2) * 3 * s;
    for (let x = left + ((i % 2) * 9 + 4) * s; x < left + width - 6 * s; x += 19 * s) {
      c.moveTo(x + shift, top + row);
      c.quadraticCurveTo(x + shift + 3 * s, top + row - 1.6 * s, x + shift + 6 * s, top + row);
    }
  }
  c.stroke();
  // Piana na brzegach pokazuje dokładnie, gdzie zaczyna się woda.
  c.globalAlpha = 0.75;
  c.fillStyle = K.foam;
  c.fillRect(0, top, w, 0.6 * s);
  c.fillRect(0, top + h - 0.6 * s, w, 0.6 * s);
  c.globalAlpha = 1;
}

function drawLog({ c, left, width, y, s }: Frame, at: number, half: number) {
  const top = y((at + half) / 1000);
  const h = ((2 * half) / 1000) * s;
  box(c, left + s, top + 1.2 * s, width - 2 * s, h, 3 * s, K.shade);
  box(c, left + s, top, width - 2 * s, h, 3 * s, K.wood);
  c.fillStyle = K.woodDark;
  for (const p of [0.12, 0.86]) c.fillRect(left + 3 * s, top + h * p, width - 6 * s, 0.6 * s);
  // Jaśniejszy środek: tu lądowanie jest czyste.
  const mid = ((2 * WYSCIG_CENTRE) / 1000) * s;
  c.globalAlpha = 0.7;
  box(c, left + 3 * s, top + (h - mid) / 2, width - 6 * s, mid, s, K.woodLight);
  c.globalAlpha = 1;
  for (const x of [left + 1.6 * s, left + width - 4.6 * s]) box(c, x, top + 0.5 * s, 3 * s, h - s, 1.5 * s, K.woodLight);
}

function drawFence({ c, left, width, y, s }: Frame, at: number, depth: number) {
  const mid = y((at + depth / 2) / 1000);
  c.globalAlpha = 0.45;
  c.fillStyle = K.shade;
  c.fillRect(left, mid + 0.6 * s, width, 1.8 * s);
  c.globalAlpha = 1;
  box(c, left, mid - 1.9 * s, width, 1.2 * s, 0.5 * s, K.woodLight);
  box(c, left, mid - 0.2 * s, width, 1.2 * s, 0.5 * s, K.wood);
  for (let i = 0; i <= 6; i++) box(c, left + (width * i) / 6 - 0.9 * s, mid - 2.8 * s, 1.8 * s, 4.6 * s, 0.7 * s, K.woodDark);
}

function drawPad({ c, left, width, y, s }: Frame, at: number, half: number) {
  const top = y((at + half) / 1000);
  const h = ((2 * half) / 1000) * s;
  box(c, left + s, top + 1.4 * s, width - 2 * s, h, 3 * s, K.shade);
  box(c, left + s, top, width - 2 * s, h, 3 * s, K.pad);
  box(c, left + 2.2 * s, top + 1.2 * s, width - 4.4 * s, h - 2.4 * s, 2 * s, K.ironDark);
  const mid = ((2 * WYSCIG_CENTRE) / 1000) * s;
  box(c, left + 3 * s, top + (h - mid) / 2, width - 6 * s, mid, 1.5 * s, K.padLight);
  c.strokeStyle = K.pad;
  c.lineWidth = 0.9 * s;
  c.beginPath();
  for (let i = 0; i < 7; i++) {
    const x = left + (width * (i + 0.5)) / 7;
    c.moveTo(x - 1.6 * s, top + h / 2 + 0.9 * s);
    c.lineTo(x, top + h / 2 - 0.9 * s);
    c.lineTo(x + 1.6 * s, top + h / 2 + 0.9 * s);
  }
  c.stroke();
}

function drawGrain({ c, left, width, y, s }: Frame, at: number, time: number) {
  const mid = y(at / 1000);
  for (let i = 0; i < 12; i++) {
    const x = left + (width * (i + 0.5)) / 12;
    const hop = Math.abs(Math.sin(time / 14 + i)) * 0.6 * s;
    disc(c, x, mid + 0.5 * s, 1 * s, 0.6 * s, K.shade);
    disc(c, x, mid - hop, 0.8 * s, 1.15 * s, K.grain, i);
  }
}

/** Most nad przepaścią: deski za zawałem lecą w dół, a tuż przed nim drżą. */
function drawBridge({ c, left, width, w, y, s, theme }: Frame, course: WyscigCourse, front: number | null, time: number) {
  const { bridge } = course;
  if (!bridge) return;
  const top = y(bridge.to / 1000);
  c.fillStyle = K.shade;
  c.fillRect(0, top, w, y(bridge.from / 1000) - top);
  const PLANK = 3000;
  for (let at = bridge.from; at < bridge.to; at += PLANK) {
    const gap = course.waters.find((g) => g.gap && at < g.to && at + PLANK > g.from);
    // Deska przy przerwie jest przycięta do jej brzegu, żeby widać było dokładnie, dokąd wolno.
    const from = gap && at >= gap.from ? Math.min(at + PLANK, gap.to) : at;
    const to = gap && at < gap.from ? gap.from : at + PLANK;
    if (to <= from) continue;
    const behind = front === null ? -Infinity : front - to;
    const drop = Math.min(1, Math.max(0, behind / 9000));
    if (drop === 1) continue;
    const near = behind > -9000 && behind < 0 ? 1 + behind / 9000 : 0;
    const i = Math.round(at / PLANK);
    c.save();
    c.globalAlpha = 1 - drop;
    c.translate(left + width / 2 + Math.sin(time * 1.7 + i * 2) * near * 0.8 * s, y((from + to) / 2000) + drop * 5 * s);
    c.rotate(drop * (i % 2 ? 0.35 : -0.35));
    c.scale(1 - 0.45 * drop, 1 - 0.45 * drop);
    const h = ((to - from) / 1000) * s;
    box(c, -width / 2, -h / 2, width, h - 0.4 * s, 0.6 * s, i % 2 ? K.wood : K.woodLight);
    c.restore();
  }
  // Liny.
  c.fillStyle = theme.line2;
  for (const x of [left - 0.8 * s, left + width]) c.fillRect(x, top, 0.8 * s, y(bridge.from / 1000) - top);
}

/** Belka na zawiasie z lewej: uniesiona widać tylko od czoła, opuszczona leży w poprzek całego toru. */
function drawHammer({ c, left, width, s }: Frame, top: number, h: number, shut: number) {
  const reach = Math.sin((shut * Math.PI) / 2);
  const lift = 1 + 0.3 * (1 - reach);
  const headW = width * 0.34 * (0.35 + 0.65 * reach);
  const end = left + width * (0.1 + 0.9 * reach);
  const mid = top + h / 2;
  const beam = h * 0.55;
  box(c, left - 3 * s, mid - beam / 2, end - left + 3 * s - headW / 2, beam, 1 * s, K.wood);
  c.fillStyle = K.woodDark;
  c.fillRect(left - 3 * s, mid + beam * 0.22, Math.max(0, end - left + 3 * s - headW), beam * 0.28);
  box(c, end - headW, mid - (h * lift) / 2, headW, h * lift, 1.4 * s, K.iron);
  c.fillStyle = K.ironDark;
  c.fillRect(end - headW, mid + h * lift * 0.18, headW, h * lift * 0.2);
  // Zawias.
  disc(c, left - 2.4 * s, mid, 2.2 * s, 2.2 * s, K.ironDark);
}

/** Podłoga młota, pod kurczakami, z rosnącym cieniem przed uderzeniem. */
function drawFloor({ c, left, width, y, s, theme }: Frame, hammer: WyscigHammer, time: number) {
  const { warn } = hammerAt(hammer, time);
  const top = y((hammer.at + hammer.depth) / 1000);
  const h = (hammer.depth / 1000) * s;
  c.fillStyle = theme.sand;
  c.fillRect(left, top, width, h);
  c.fillStyle = theme.fg;
  c.globalAlpha = 0.55;
  for (let x = left; x < left + width - 1; x += 6 * s) for (const edge of [top, top + h - 0.5 * s]) c.fillRect(x, edge, 3 * s, 0.5 * s);
  if (warn > 0) {
    c.globalAlpha = 0.6 * warn;
    c.fillStyle = K.shade;
    const grown = width * (0.25 + 0.75 * warn);
    c.fillRect(left + (width - grown) / 2, top, grown, h);
  }
  c.globalAlpha = 1;
}

function drawFalling(f: Frame, hammer: WyscigHammer, time: number) {
  const { shut, warn } = hammerAt(hammer, time);
  const twitch = warn > 0 && shut === 0 ? Math.sin(time * 2.2) * 0.7 * f.s * warn : 0;
  f.c.save();
  f.c.translate(twitch, 0);
  drawHammer(f, f.y((hammer.at + hammer.depth) / 1000), (hammer.depth / 1000) * f.s, shut);
  f.c.restore();
}

/** Tu wyląduję: kropki łuku i pierścień na ziemi. */
function drawTarget({ c, left, width, y, s, theme }: Frame, from: number, to: number, color: string) {
  const x = left + width / 2;
  c.fillStyle = theme.fg;
  c.globalAlpha = 0.6;
  for (let i = 1; i < 6; i++) disc(c, x, y(from + ((to - from) * i) / 6), 0.55 * s, 0.55 * s, theme.fg);
  c.globalAlpha = 1;
  for (const [stroke, line] of [[theme.bg, 1.9], [color, 1.1]] as const) {
    c.strokeStyle = stroke;
    c.lineWidth = line * s;
    c.beginPath();
    c.ellipse(x, y(to), 3.4 * s, 3.4 * s, 0, 0, Math.PI * 2);
    c.moveTo(x - 6 * s, y(to));
    c.lineTo(x - 3.4 * s, y(to));
    c.moveTo(x + 3.4 * s, y(to));
    c.lineTo(x + 6 * s, y(to));
    c.stroke();
  }
}

function drawFinish({ c, left, width, y, s, theme }: Frame, at: number) {
  const cell = width / 14;
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 14; i++) {
      c.fillStyle = (i + row) % 2 ? theme.bg : theme.fg;
      c.fillRect(left + i * cell, y(at) - (row + 1) * 2.5 * s, cell + 0.5, 2.5 * s);
    }
  }
}

/** Kurczak z góry, dziobem do mety. Tułów ma dokładnie tyle długości, ile liczy młot: 3 j. w przód i w tył. */
function drawChicken({ c, left, width, y, s, theme }: Frame, bird: Chicken) {
  const size = s * (bird.me ? 1 : 0.8);
  const x = left + width * (0.5 + bird.lane * 0.155);
  // Wpadka to wysoki obrót w powietrzu, zwykły skok unosi tyle, ile ma łuk.
  const height = bird.fly === null ? bird.height / 14 : Math.sin(Math.PI * bird.fly);
  const alpha = bird.me ? 1 : 0.6;
  // Smugi zrywu: tyle, ile stopni serii.
  if (bird.streak > 0 && bird.v > 500) {
    for (let i = 0; i < bird.streak; i++) {
      const side = (i - (bird.streak - 1) / 2) * 1.5 * size;
      const length = (5 + ((i * 5 + Math.floor(bird.x)) % 4) * 2.2) * size;
      c.globalAlpha = alpha * 0.55;
      box(c, x + side - 0.3 * size, y(bird.x) + (3.5 - height * 7) * size, 0.6 * size, length, size, bird.color);
    }
  }
  c.save();
  c.globalAlpha = alpha;
  c.translate(x, y(bird.x));
  // Cień zostaje na ziemi, więc lot widać po odległości.
  c.save();
  c.globalAlpha *= 0.4;
  disc(c, 0.6 * size, 0.6 * size, (3.2 - Math.min(1, height) * 0.8) * size, (3.3 - Math.min(1, height) * 0.8) * size, K.shade);
  c.restore();
  const step = Math.sin(bird.x * 1.15);
  const pace = Math.min(1, Math.abs(bird.v) / 750);
  c.translate(0, -height * 7 * size);
  c.scale(1 + height * 0.45, 1 + height * 0.45);
  // Przykuc rozpłaszcza i przy pełnym ładunku drży, lot wyciąga.
  const crouch = bird.charge / 40;
  if (crouch > 0) c.scale(1 + 0.3 * crouch, 1 - 0.32 * crouch);
  else if (bird.fly === null && height > 0) c.scale(0.93, 1.14);
  if (crouch === 1) c.translate(Math.sin(bird.time * 1.9) * 0.3 * size, 0);
  if (bird.fly !== null) c.rotate(bird.fly * Math.PI * 4);
  else if (bird.shake > 0) c.rotate(Math.sin(bird.shake * 34) * 0.4 * bird.shake);
  else c.rotate(step * 0.09 * pace);
  // Nogi.
  for (const side of [-1, 1]) disc(c, side * 1.4 * size, (1.6 - side * step * 2 * pace) * size, 0.6 * size, 1.2 * size, K.beak);
  // Ogon.
  for (const a of [-0.5, 0, 0.5]) disc(c, Math.sin(a) * 2.4 * size, 2.7 * size, 0.8 * size, 1.6 * size, bird.color, -a);
  // Skrzydła: przy biegu pracują, w locie rozłożone.
  const flap = bird.fly !== null || bird.shake > 0 || height > 0 ? 0.9 + 0.3 * Math.sin(bird.x * 3 + bird.shake * 40) : 0.25 + 0.2 * pace * step;
  const outline = (fill: string) => {
    c.strokeStyle = theme.bg;
    c.lineWidth = 0.45 * size;
    c.stroke();
    c.fillStyle = fill;
  };
  for (const side of [-1, 1]) {
    disc(c, side * (2.3 + flap) * size, 0.6 * size, 1.1 * size, 2.1 * size, bird.color, side * -(0.2 + flap * 0.7));
    outline(bird.color);
  }
  disc(c, 0, 0.5 * size, 2.6 * size, 2.7 * size, bird.color);
  outline(bird.color);
  c.fillStyle = K.white;
  c.globalAlpha = alpha * 0.22;
  disc(c, -0.7 * size, 0, 1.2 * size, 1.4 * size, K.white);
  c.globalAlpha = alpha;
  // Głowa, dziób, grzebień i oczy.
  c.fillStyle = K.beak;
  c.beginPath();
  c.moveTo(-0.7 * size, -2.7 * size);
  c.lineTo(0, -3.9 * size);
  c.lineTo(0.7 * size, -2.7 * size);
  c.fill();
  disc(c, 0, -1.8 * size, 1.5 * size, 1.4 * size, bird.color);
  outline(bird.color);
  disc(c, 0, -1.5 * size, 0.45 * size, 1.1 * size, K.comb);
  for (const side of [-1, 1]) {
    disc(c, side * 0.95 * size, -2.2 * size, 0.42 * size, 0.42 * size, K.white);
    disc(c, side * 0.98 * size, -2.35 * size, 0.22 * size, 0.22 * size, K.eye);
  }
  c.restore();
  if (!bird.me) {
    c.globalAlpha = 0.85;
    c.font = `700 ${Math.round(2.6 * s)}px ${theme.font}`;
    c.textAlign = "center";
    c.fillStyle = theme.fg;
    c.fillText(bird.nick, x, y(bird.x) + 6.6 * s);
  }
  c.globalAlpha = 1;
}

/** Cały tor na prawym poboczu: kto gdzie jest. */
function drawMap({ c, w, s, theme }: Frame, height: number, scene: Scene) {
  const x = w - 1.9 * s;
  const at = (units: number) => height - 5 * s - (Math.min(units, scene.course.length / 1000) / (scene.course.length / 1000)) * (height - 10 * s);
  box(c, x - 0.4 * s, at(scene.course.length / 1000), 0.8 * s, height - 10 * s, 0.4 * s, theme.line2);
  c.fillStyle = theme.fg;
  c.fillRect(x - 1.3 * s, at(scene.course.length / 1000) - 0.4 * s, 2.6 * s, 0.8 * s);
  c.globalAlpha = 0.6;
  c.fillRect(x - 0.9 * s, at(scene.finalAt), 1.8 * s, 0.5 * s);
  c.globalAlpha = 1;
  for (const bird of scene.chickens) {
    const r = (bird.me ? 1.5 : 1) * s;
    disc(c, x, at(bird.x), r + 0.4 * s, r + 0.4 * s, theme.bg);
    disc(c, x, at(bird.x), r, r, bird.color);
  }
}

export function drawScene(canvas: HTMLCanvasElement, c: C, scene: Scene, theme: Theme) {
  const { width: w, height } = canvas;
  const s = height / VIEW;
  const { course, camera, time } = scene;
  const y = (units: number) => height - (units - camera + BEHIND) * s;
  const f: Frame = { c, w, s, left: w * VERGE, width: w * (1 - 2 * VERGE), y, theme };
  const from = camera - BEHIND - 10;
  const to = from + VIEW + 20;
  const seen = (a: number, b: number) => b / 1000 > from && a / 1000 < to;
  const me = scene.chickens.find((b) => b.me);

  c.save();
  c.translate(scene.jolt.x * s + w / 2, scene.jolt.y * s + y(camera));
  c.scale(scene.zoom, scene.zoom);
  c.translate(-w / 2, -y(camera));

  drawField(f, from, to, height);
  if (course.bridge && seen(course.bridge.from, course.bridge.to)) drawBridge(f, course, scene.front, time);
  for (const g of course.waters) {
    if (!seen(g.from, g.to + WYSCIG_CLEAN)) continue;
    if (!g.gap) drawWater(f, g.from, g.to, time);
    drawClean(f, g.to);
  }
  for (const l of course.logs) if (seen(l.at - 20_000, l.at + 20_000)) drawLog(f, wyscigLogAt(l, time + l.cycle), l.half);
  for (const p of course.pads) if (seen(p.at - p.half, p.at + p.half)) drawPad(f, p.at, p.half);
  for (const h of course.hammers) {
    if (!seen(h.at, h.at + 20_000)) continue;
    drawFloor(f, h, time);
    drawClean(f, h.at + h.depth + 3000);
  }
  for (const b of course.fences) {
    if (!seen(b.at, b.at + 10_000)) continue;
    drawClean(f, b.at + b.depth + 2000);
    drawFence(f, b.at, b.depth);
  }
  course.grains.forEach((g, i) => !scene.eaten.includes(i) && seen(g, g) && drawGrain(f, g, time));
  drawFinish(f, course.length / 1000);
  if (me && scene.target !== null) drawTarget(f, me.x, scene.target, me.color);

  // Młoty spadają na biegnących i na lecących nisko, dlatego są nad kurczakami; wyrzucony po wpadce leci nad nimi.
  const birds = [...scene.chickens].sort((a, b) => Number(a.me) - Number(b.me));
  for (const bird of birds) if (bird.fly === null) drawChicken(f, bird);
  for (const h of course.hammers) if (seen(h.at, h.at + h.depth)) drawFalling(f, h, time);
  for (const bird of birds) if (bird.fly !== null) drawChicken(f, bird);

  for (const p of scene.particles) {
    c.globalAlpha = Math.max(0, Math.min(1, p.life * 1.5));
    disc(c, f.left + f.width * 0.5 + p.x * s, y(p.y), 0.45 * p.size * s, p.size * s, p.color, p.angle);
  }
  c.globalAlpha = 1;
  c.restore();

  if (scene.dim > 0) {
    // Finał: pobocza gasną, a środek zostaje jasny.
    const shade = c.createLinearGradient(0, 0, w, 0);
    for (const [at, alpha] of [[0, "e6"], [VERGE * 2.2, "00"], [1 - VERGE * 2.2, "00"], [1, "e6"]] as const) shade.addColorStop(at, `${K.shade}${alpha}`);
    c.globalAlpha = scene.dim;
    c.fillStyle = shade;
    c.fillRect(0, 0, w, height);
    c.globalAlpha = 1;
  }
  drawMap(f, height, scene);

  c.textAlign = "center";
  c.lineJoin = "round";
  for (const l of scene.labels) {
    // Napis wyskakuje i opada do swojej wielkości.
    const age = 1 - l.life;
    const pop = age < 0.18 ? 0.6 + (age / 0.18) * 0.6 : Math.max(1, 1.2 - (age - 0.18) * 2);
    c.globalAlpha = Math.min(1, l.life * 3);
    c.font = `800 ${Math.round(l.size * pop * s)}px ${theme.font}`;
    c.lineWidth = 2 * s;
    c.strokeStyle = theme.bg;
    c.fillStyle = theme.fg;
    const row = y(l.x) - age * 6 * s;
    c.strokeText(l.text, w / 2, row);
    c.fillText(l.text, w / 2, row);
  }
  c.globalAlpha = 1;
}

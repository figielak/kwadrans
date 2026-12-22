import type { WyscigCourse, WyscigGround, WyscigZone } from "@kwadrans/games";
import { WYSCIG as K } from "./colors.ts";
import { barrierAt } from "./wyscigShow.ts";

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
  font: string;
}

export function themeOf(canvas: HTMLCanvasElement): Theme {
  const css = getComputedStyle(canvas);
  const token = (name: string) => css.getPropertyValue(`--color-${name}`).trim();
  return { bg: token("bg"), raised: token("raised"), line: token("line"), line2: token("line-2"), fg: token("fg"), grass: token("grass"), water: token("water"), sand: token("sand"), font: css.fontFamily };
}

export interface Chicken {
  /** Położenie w jednostkach i tor: 0 środek, ujemne w lewo. */
  x: number;
  lane: number;
  color: string;
  me: boolean;
  v: number;
  fly: number | null;
  /** 0-1: otrzepywanie się po lądowaniu. */
  shake: number;
}

export interface Feather {
  x: number;
  y: number;
  angle: number;
  life: number;
  color: string;
}

export interface Scene {
  course: WyscigCourse;
  /** Czas przeszkód w tyknięciach. */
  time: number;
  camera: number;
  chickens: Chicken[];
  feathers: Feather[];
  labels: { text: string; x: number; life: number }[];
  /** Przesunięcie obrazu przy trafieniu, w jednostkach. */
  jolt: number;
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

function drawGround({ c, left, width, y, s, theme }: Frame, ground: WyscigGround, time: number) {
  const top = y(ground.to / 1000);
  const h = y(ground.from / 1000) - top;
  if (ground.kind === "puddle") {
    c.save();
    box(c, left + width * 0.02, top, width * 0.96, h, 9 * s, theme.water);
    c.globalAlpha = 0.25;
    for (const [px, py, r] of [[0.25, 0.3, 0.12], [0.66, 0.55, 0.16], [0.35, 0.78, 0.08]]) disc(c, left + width * px, top + h * py, width * r, 0.6 * s, K.white);
    c.restore();
    return;
  }
  // Taśma: strzałki jadą w dół z prawdziwą prędkością 0,25 j. na tyknięcie.
  c.save();
  c.beginPath();
  c.rect(left, top, width, h);
  c.clip();
  c.fillStyle = theme.line;
  c.fillRect(left, top, width, h);
  c.strokeStyle = theme.fg;
  c.globalAlpha = 0.35;
  c.lineWidth = 0.9 * s;
  c.beginPath();
  const step = 8 * s;
  const shift = (((time * 0.25 * s) % step) + step) % step;
  for (let row = top - step + shift; row < top + h + step; row += step) {
    for (let i = 0; i < 5; i++) {
      const x = left + (width * (i + 0.5)) / 5;
      c.moveTo(x - 2.5 * s, row - 2 * s);
      c.lineTo(x, row);
      c.lineTo(x + 2.5 * s, row - 2 * s);
    }
  }
  c.stroke();
  c.globalAlpha = 1;
  c.fillStyle = theme.line2;
  c.fillRect(left, top, width, 0.8 * s);
  c.fillRect(left, top + h - 0.8 * s, width, 0.8 * s);
  c.restore();
}

/** Belka na zawiasie z lewej: uniesiona widać tylko od czoła, opuszczona leży w poprzek całego toru. */
function drawHammer({ c, left, width, s }: Frame, top: number, h: number, shut: number, big: boolean) {
  const reach = Math.sin((shut * Math.PI) / 2);
  const lift = 1 + 0.3 * (1 - reach);
  const headW = width * (big ? 0.42 : 0.3) * (0.35 + 0.65 * reach);
  const end = left + width * (0.1 + 0.9 * reach);
  const mid = top + h / 2;
  const beam = h * (big ? 0.62 : 0.5);
  box(c, left - 3 * s, mid - beam / 2, end - left + 3 * s - headW / 2, beam, 1 * s, K.wood);
  c.fillStyle = K.woodDark;
  c.fillRect(left - 3 * s, mid + beam * 0.22, Math.max(0, end - left + 3 * s - headW), beam * 0.28);
  box(c, end - headW, mid - (h * lift) / 2, headW, h * lift, 1.4 * s, K.iron);
  c.fillStyle = K.ironDark;
  c.fillRect(end - headW, mid + h * lift * 0.18, headW, h * lift * 0.2);
  if (big) for (const p of [0.12, 0.8]) c.fillRect(end - headW + headW * p, mid - (h * lift) / 2, headW * 0.08, h * lift);
  // Zawias.
  disc(c, left - 2.4 * s, mid, 2.2 * s, 2.2 * s, K.ironDark);
}

/** Dwa skrzydła schodzą się pośrodku. */
function drawGate({ c, left, width, s }: Frame, top: number, h: number, shut: number, big: boolean) {
  const wing = (width / 2) * (0.07 + 0.93 * shut);
  for (const side of [0, 1]) {
    const x = side ? left + width - wing : left;
    box(c, x, top, wing, h, 0.8 * s, big ? K.iron : K.plank);
    c.save();
    c.beginPath();
    c.rect(x, top, wing, h);
    c.clip();
    c.fillStyle = big ? K.ironDark : K.plankDark;
    // Deski jadą razem ze skrzydłem.
    const edge = side ? x : x + wing;
    for (let i = 0; i < 9; i++) c.fillRect(edge + (side ? 1 : -1) * (i * 6 + 3) * s, top, 0.7 * s, h);
    c.fillRect(x, top + h * 0.42, wing, h * 0.16);
    c.restore();
    box(c, side ? left + width - 0.5 * s : left - 2.5 * s, top - 1.2 * s, 3 * s, h + 2.4 * s, 0.8 * s, big ? K.ironDark : K.woodDark);
  }
}

/** Sznur aut zajmuje cały pas przez cały czas zamknięcia; wjeżdża tuż przed nim i zjeżdża zaraz po. */
function drawCars({ c, left, width, w, s }: Frame, top: number, h: number, zone: WyscigZone, state: ReturnType<typeof barrierAt>, flip: boolean) {
  if (state.warn > 0 && state.shut === 0) {
    // Światła nadjeżdżającego auta.
    c.globalAlpha = 0.5 * state.warn;
    const x = flip ? w : 0;
    c.fillStyle = K.lamp;
    c.beginPath();
    c.moveTo(x, top + h * 0.3);
    c.lineTo(flip ? left + width * (1 - 0.45 * state.warn) : left + width * 0.45 * state.warn, top);
    c.lineTo(flip ? left + width * (1 - 0.45 * state.warn) : left + width * 0.45 * state.warn, top + h);
    c.lineTo(x, top + h * 0.7);
    c.fill();
    c.globalAlpha = 1;
  }
  if (state.shut === 0) return;
  const leaving = state.phase >= zone.closed && state.phase - zone.closed < 20;
  const front = state.shut === 1 ? 1 : leaving ? 1 : state.shut;
  const back = leaving ? 1 - state.shut : 0;
  const truck = zone.kind === "highway";
  const length = w * (truck ? 0.62 : 0.36);
  c.save();
  c.beginPath();
  // Przód i tył sznura jako granice przycięcia, liczone w kierunku jazdy.
  c.rect(flip ? w * (1 - front) : w * back, top - s, w * (front - back), h + 2 * s);
  c.clip();
  const drive = (((state.phase + 40) * 3.2 * s) % length + length) % length;
  for (let i = -1; i * length < w + length; i++) {
    const along = i * length + drive;
    const x = flip ? w - along - length : along;
    const nose = flip ? x + 0.6 * s : x + length - 0.6 * s;
    const toward = flip ? 1 : -1;
    const body = truck ? K.truck : K.cars[(((i - Math.floor(((state.phase + 40) * 3.2 * s) / length)) % 3) + 3) % 3];
    for (const p of [0.18, 0.72]) for (const q of [0, 1]) box(c, x + length * p, top + (q ? h - 0.6 * s : -0.6 * s), length * 0.13, 1.2 * s, 0.4 * s, K.tyre);
    box(c, x + 0.6 * s, top + 0.3 * s, length - 1.2 * s, h - 0.6 * s, (truck ? 1 : 2.4) * s, body);
    c.fillStyle = K.glass;
    if (truck) {
      c.fillRect(nose + toward * 3 * s - (flip ? 0 : 1.8 * s), top + 1.4 * s, 1.8 * s, h - 2.8 * s);
      c.fillRect(nose + toward * 7 * s, top + 0.3 * s, 0.6 * s, h - 0.6 * s);
    } else {
      box(c, x + length * 0.28, top + 1.6 * s, length * 0.44, h - 3.2 * s, 1.4 * s, K.glass);
      box(c, x + length * 0.36, top + 1.6 * s, length * 0.28, h - 3.2 * s, 0.6 * s, body);
    }
    for (const q of [0.2, 0.8]) disc(c, nose, top + h * q, 0.7 * s, 0.9 * s, K.lamp);
  }
  c.restore();
}

const isRoad = (zone: WyscigZone) => zone.kind === "road" || zone.kind === "highway";

/** Podłoga strefy, pod kurczakami: tu nie wolno stać. Widać ją zawsze, także gdy przeszkoda jest otwarta. */
function drawFloor({ c, left, width, w, y, s, theme }: Frame, zone: WyscigZone, time: number) {
  const state = barrierAt(zone, time);
  const top = y((zone.at + zone.depth) / 1000);
  const h = y(zone.at / 1000) - top;
  const road = isRoad(zone);
  c.fillStyle = road ? K.asphalt : theme.sand;
  c.fillRect(road ? 0 : left, top, road ? w : width, h);
  c.fillStyle = theme.fg;
  c.globalAlpha = 0.55;
  for (let x = left; x < left + width - 1; x += 6 * s) for (const edge of [top, top + h - 0.5 * s]) c.fillRect(x, edge, 3 * s, 0.5 * s);
  c.globalAlpha = 1;
  // Ostrzeżenie: cień rośnie na całą strefę, a mechanizm drży.
  if (state.warn > 0) {
    c.globalAlpha = 0.6 * state.warn;
    c.fillStyle = K.shade;
    const grown = width * (0.25 + 0.75 * state.warn);
    c.fillRect(left + (width - grown) / 2, top, grown, h);
    c.globalAlpha = 1;
  }
}

/** Sama przeszkoda, nad kurczakami. */
function drawBarrier(f: Frame, zone: WyscigZone, time: number, flip: boolean) {
  const { c, y, s } = f;
  const state = barrierAt(zone, time);
  const top = y((zone.at + zone.depth) / 1000);
  const h = y(zone.at / 1000) - top;
  const twitch = state.warn > 0 && state.shut === 0 ? Math.sin(time * 2.2) * 0.7 * s * state.warn : 0;
  c.save();
  c.translate(twitch, 0);
  if (isRoad(zone)) drawCars(f, top, h, zone, state, flip);
  else if (zone.kind === "gate" || zone.kind === "bigGate") drawGate(f, top, h, state.shut + 0.1 * state.warn * (1 - state.shut), zone.kind === "bigGate");
  else drawHammer(f, top, h, state.shut, zone.kind === "bigHammer");
  c.restore();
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

/** Kurczak z góry, dziobem do mety. Tułów ma dokładnie tyle długości, ile liczy trafienie: 3 j. w przód i w tył. */
function drawChicken({ c, left, width, y, s, theme }: Frame, bird: Chicken) {
  const size = s * (bird.me ? 1 : 0.8);
  const x = left + width * (0.5 + bird.lane * 0.155);
  const height = bird.fly === null ? 0 : Math.sin(Math.PI * bird.fly);
  c.save();
  c.globalAlpha = bird.me ? 1 : 0.5;
  c.translate(x, y(bird.x));
  // Cień zostaje na ziemi, więc lot widać po odległości.
  c.save();
  c.globalAlpha *= 0.4;
  disc(c, 0.8 * size, (1 + height * 7) * size, 3 * size, 3.2 * size, K.shade);
  c.restore();
  const step = Math.sin(bird.x * 1.15);
  const pace = Math.min(1, Math.abs(bird.v) / 750);
  c.scale(1 + height * 0.7, 1 + height * 0.7);
  if (bird.fly !== null) c.rotate(bird.fly * Math.PI * 4);
  else if (bird.shake > 0) c.rotate(Math.sin(bird.shake * 34) * 0.4 * bird.shake);
  else c.rotate(step * 0.09 * pace);
  // Nogi.
  for (const side of [-1, 1]) disc(c, side * 1.4 * size, (1.6 - side * step * 2 * pace) * size, 0.6 * size, 1.2 * size, K.beak);
  // Ogon.
  for (const a of [-0.5, 0, 0.5]) disc(c, Math.sin(a) * 2.4 * size, 2.7 * size, 0.8 * size, 1.6 * size, bird.color, -a);
  // Skrzydła: przy biegu pracują, w locie rozłożone.
  const flap = bird.fly !== null || bird.shake > 0 ? 0.9 + 0.3 * Math.sin(bird.x * 3 + bird.shake * 40) : 0.25 + 0.2 * pace * step;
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
  const alpha = c.globalAlpha;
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
  const camera = scene.camera + scene.jolt;
  const y = (units: number) => height - (units - camera + BEHIND) * s;
  const f: Frame = { c, w, s, left: w * VERGE, width: w * (1 - 2 * VERGE), y, theme };
  const from = camera - BEHIND - 5;
  const to = from + VIEW + 10;
  const seen = (a: number, b: number) => b / 1000 > from && a / 1000 < to;

  drawField(f, from, to, height);
  for (const g of scene.course.grounds) if (seen(g.from, g.to)) drawGround(f, g, scene.time);
  for (const z of scene.course.zones) if (seen(z.at, z.at + z.depth)) drawFloor(f, z, scene.time);
  drawFinish(f, scene.course.length / 1000);
  // Przeszkody nad kurczakami, bo młot i brama spadają z góry; w locie kurczak jest nad nimi.
  for (const flying of [false, true]) {
    for (const bird of scene.chickens) if (!bird.me && (bird.fly !== null) === flying) drawChicken(f, bird);
    for (const bird of scene.chickens) if (bird.me && (bird.fly !== null) === flying) drawChicken(f, bird);
    if (!flying) scene.course.zones.forEach((z, i) => seen(z.at, z.at + z.depth) && drawBarrier(f, z, scene.time, i % 2 === 1));
  }

  for (const p of scene.feathers) {
    c.globalAlpha = Math.max(0, p.life);
    disc(c, f.left + f.width * 0.5 + p.x * s, y(p.y), 0.5 * s, 1.3 * s, p.color, p.angle);
  }
  c.globalAlpha = 1;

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
    c.globalAlpha = Math.min(1, l.life * 3);
    c.font = `800 ${Math.round(8 * s)}px ${theme.font}`;
    c.lineWidth = 2 * s;
    c.strokeStyle = theme.bg;
    c.fillStyle = theme.fg;
    const row = y(l.x) - (1 - l.life) * 6 * s;
    c.strokeText(l.text, w / 2, row);
    c.fillText(l.text, w / 2, row);
  }
  c.globalAlpha = 1;
}

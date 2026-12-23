import { RYBY_WATERS, type RybyWater } from "@kwadrans/games";
import { RYBY_KIT, RYBY_SCENES } from "./colors.ts";
import type { SceneView } from "./rybyKamera.ts";

// Widok z portu: trzy łowiska o różnej porze dnia, malowane na canvasie. Tylko obraz, nic nie wynika z niego dla zasad.

type C = CanvasRenderingContext2D;

const fillDown = (c: C, y0: number, y1: number, width: number, stops: readonly string[]) => {
  const g = c.createLinearGradient(0, y0, 0, y1);
  stops.forEach((color, i) => g.addColorStop(i / (stops.length - 1), color));
  c.fillStyle = g;
  c.fillRect(-20, y0, width + 40, y1 - y0);
};
const halo = (c: C, x: number, y: number, r: number, color: string, power: number) => {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, `${color}00`);
  c.save();
  c.globalAlpha *= power;
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
  c.restore();
};
const disc = (c: C, x: number, y: number, r: number, color: string) => {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
};
/** Grzbiet lądu od lewej do prawej; `shape` podaje wysokość nad wodą w miejscu 0-1. */
const ridge = (c: C, width: number, base: number, color: string, shape: (u: number) => number) => {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, base + 1);
  for (let i = 0; i <= 48; i++) c.lineTo((width * i) / 48, base - shape(i / 48));
  c.lineTo(width, base + 1);
  c.closePath();
  c.fill();
};
/** Odbicie światła: krótkie kreski coraz szersze ku dołowi, migoczą z falą. */
const glitter = (c: C, x: number, top: number, bottom: number, color: string, time: number) => {
  c.save();
  c.strokeStyle = color;
  c.lineCap = "round";
  for (let i = 0; i < 13; i++) {
    const t = (i + 0.5) / 13;
    const half = (6 + t * 26) * (0.65 + 0.35 * Math.sin(time * 1.7 + i * 2.1));
    c.globalAlpha = 0.5 * (1 - t * 0.75);
    c.lineWidth = 1.5 + t * 2;
    c.beginPath();
    const [cx, y] = [x + Math.sin(time * 0.9 + i * 1.3) * (2 + t * 7), top + 3 + (bottom - top) * t];
    c.moveTo(cx - half, y);
    c.lineTo(cx + half, y);
    c.stroke();
  }
  c.restore();
};

function pond(c: C, w: number, h: number, water: number, z: number, calm: number, time: number) {
  const p = RYBY_SCENES.staw;
  const sun = { x: w * 0.3, y: water - z * 0.075 };
  halo(c, sun.x, sun.y, z * 0.42, p.light, 0.75);
  disc(c, sun.x, sun.y, z * 0.05, p.light);
  ridge(c, w, water, p.far, (u) => z * (0.075 + 0.03 * Math.sin(u * 9 + 1) + 0.018 * Math.abs(Math.sin(u * 31))));
  ridge(c, w, water, p.near, (u) => z * Math.max(0.012, 0.15 * Math.max(0, u - 0.62) ** 0.6 + 0.02 * Math.abs(Math.sin(u * 40))));
  glitter(c, sun.x, water, h * 0.8, p.light, time);
  // Lilie; nad łowiącymi rybami tylko by przeszkadzały.
  c.save();
  c.globalAlpha *= calm;
  for (const [lx, ly, r] of [[0.13, 0.6, 13], [0.22, 0.655, 17], [0.88, 0.57, 12], [0.76, 0.52, 9]]) {
    const [x, y] = [w * lx + Math.sin(time * 0.8 + lx * 9) * 1.5, water + (h - water) * (ly - 0.44) / 0.56];
    c.fillStyle = p.leaf;
    c.beginPath();
    c.moveTo(x, y);
    c.ellipse(x, y, r, r * 0.36, 0, 0.35, Math.PI * 2 - 0.1);
    c.closePath();
    c.fill();
    if (r > 14) for (const a of [-0.9, -0.3, 0.3, 0.9]) {
      c.fillStyle = p.flower;
      c.beginPath();
      c.ellipse(x + a * 5, y - 4, 2.6, 5.5, a, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.restore();
}
function lake(c: C, w: number, h: number, water: number, z: number, calm: number, time: number) {
  const p = RYBY_SCENES.jezioro;
  const sun = { x: w * 0.64, y: water - z * 0.16 };
  halo(c, sun.x, sun.y, z * 0.36, p.light, 0.7);
  disc(c, sun.x, sun.y, z * 0.034, p.light);
  const peak = (u: number, at: number, half: number, top: number) => Math.max(0, 1 - Math.abs(u - at) / half) * top;
  const jag = (u: number) => 0.009 * Math.abs(Math.sin(u * 47));
  ridge(c, w, water, p.far, (u) => z * (Math.max(peak(u, 0.2, 0.34, 0.25), peak(u, 0.5, 0.3, 0.17), peak(u, 0.88, 0.34, 0.28)) + jag(u)));
  // Śnieg na dwóch szczytach.
  for (const [at, top] of [[0.2, 0.25], [0.88, 0.28]]) {
    const [x, y] = [w * at, water - z * top];
    c.fillStyle = p.snow;
    c.beginPath();
    c.moveTo(x, y - 1);
    c.lineTo(x + w * 0.062, y + z * 0.05);
    c.lineTo(x + w * 0.02, y + z * 0.035);
    c.lineTo(x - w * 0.012, y + z * 0.058);
    c.lineTo(x - w * 0.058, y + z * 0.047);
    c.closePath();
    c.fill();
  }
  ridge(c, w, water, p.mid, (u) => z * (0.06 + 0.035 * Math.sin(u * 7 + 0.5)));
  c.fillStyle = p.near;
  for (let i = 0; i < 26; i++) {
    const x = ((i + 0.5) / 26) * w;
    const edge = Math.abs(i / 25 - 0.5) * 2;
    const top = z * (0.028 + 0.095 * edge ** 1.6 + 0.014 * (i % 3));
    c.beginPath();
    c.moveTo(x, water - top);
    c.lineTo(x + top * 0.28, water + 1);
    c.lineTo(x - top * 0.28, water + 1);
    c.fill();
  }
  glitter(c, sun.x, water, h * 0.76, p.light, time);
  // Mgła sunie nad wodą.
  for (const [i, y] of [water - z * 0.015, water + z * 0.03].entries()) {
    const g = c.createLinearGradient(0, y - z * 0.035, 0, y + z * 0.035);
    g.addColorStop(0, `${p.mist}00`);
    g.addColorStop(0.5, `${p.mist}66`);
    g.addColorStop(1, `${p.mist}00`);
    c.fillStyle = g;
    c.save();
    c.translate(Math.sin(time * 0.12 + i * 2) * w * 0.1, 0);
    c.fillRect(-w * 0.2, y - z * 0.035, w * 1.4, z * 0.07);
    c.restore();
  }
}
function sea(c: C, w: number, h: number, water: number, z: number, calm: number, time: number) {
  const p = RYBY_SCENES.glebina;
  for (let i = 0; i < 46; i++) {
    const [x, y] = [((i * 0.7549) % 1) * w, water - z * 0.06 - ((i * 0.5698) % 1) * z * 0.72];
    c.save();
    c.globalAlpha *= 0.35 + 0.45 * Math.sin(time * (0.7 + (i % 5) * 0.3) + i) ** 2;
    disc(c, x, y, 0.8 + (i % 3) * 0.45, p.light);
    c.restore();
  }
  const moon = { x: w * 0.5, y: water - z * 0.3 };
  halo(c, moon.x, moon.y, z * 0.24, p.light, 0.4);
  disc(c, moon.x, moon.y, z * 0.055, p.light);
  c.save();
  c.globalAlpha *= 0.14;
  for (const [dx, dy, r] of [[-0.018, -0.012, 0.013], [0.016, 0.01, 0.017], [0.008, -0.026, 0.008]]) disc(c, moon.x + z * dx, moon.y + z * dy, z * r, p.far);
  c.restore();
  // Latarnia na skale i obracający się snop światła.
  const lamp = { x: w * 0.84, y: water - z * 0.16 };
  const sweep = Math.cos(time * 0.7);
  c.save();
  c.globalAlpha *= 0.1 + 0.2 * Math.abs(sweep);
  c.fillStyle = p.lamp;
  c.beginPath();
  c.moveTo(lamp.x, lamp.y);
  c.lineTo(lamp.x + sweep * w * 0.95, lamp.y - z * 0.05);
  c.lineTo(lamp.x + sweep * w * 0.95, lamp.y + z * 0.06);
  c.fill();
  c.restore();
  halo(c, lamp.x, lamp.y, z * 0.07, p.lamp, 0.8);
  ridge(c, w, water, p.near, (u) => z * 0.055 * Math.max(0, 1 - ((u - 0.86) / 0.2) ** 2));
  c.fillStyle = p.tower;
  c.beginPath();
  c.moveTo(lamp.x - z * 0.013, lamp.y + 3);
  c.lineTo(lamp.x + z * 0.013, lamp.y + 3);
  c.lineTo(lamp.x + z * 0.021, water - z * 0.045);
  c.lineTo(lamp.x - z * 0.021, water - z * 0.045);
  c.fill();
  c.fillStyle = RYBY_KIT.red;
  c.fillRect(lamp.x - z * 0.017, lamp.y + z * 0.04, z * 0.034, z * 0.024);
  c.fillRect(lamp.x - z * 0.015, lamp.y - z * 0.014, z * 0.03, z * 0.009);
  disc(c, lamp.x, lamp.y + 1, z * 0.009, p.lamp);
  glitter(c, moon.x, water, h * 0.82, p.light, time);
}
const PAINT: Record<RybyWater, typeof pond> = { staw: pond, jezioro: lake, glebina: sea };
/** Jak mocno faluje woda i kołysze się łódź. */
export const SWELL: Record<RybyWater, number> = { staw: 0.5, jezioro: 0.8, glebina: 1.6 };

/** Jedno łowisko. `view.play` rozjaśnia głębię, żeby cienie i żyłka były czytelne w holu. */
export function drawPlace(c: C, id: RybyWater, view: SceneView, time: number, open = true) {
  const p = RYBY_SCENES[id];
  const { width: w, height: h, horizon: water, above, below, zoom, play } = view;
  fillDown(c, -above, water, w, p.sky);
  fillDown(c, water, h, w, p.water);
  if (play > 0) {
    c.save();
    c.globalAlpha *= play;
    fillDown(c, water, h, w, p.play);
    c.restore();
  }
  // Najazd: krajobraz rośnie wokół środka linii wody, a woda pod nim zostaje na miejscu.
  c.save();
  c.translate(w / 2, water);
  c.scale(zoom, zoom);
  c.translate(-w / 2, -water);
  PAINT[id](c, w, h, water, h, 1 - play, time);
  c.restore();
  // Tytuł ekranu stoi na niebie, więc u samej góry jest ciemniej.
  const scrim = c.createLinearGradient(0, -above, 0, -above + 130);
  scrim.addColorStop(0, `${RYBY_SCENES.veil}e0`);
  scrim.addColorStop(0.5, `${RYBY_SCENES.veil}a8`);
  scrim.addColorStop(1, `${RYBY_SCENES.veil}00`);
  c.fillStyle = scrim;
  c.fillRect(-20, -above, w + 40, 130);
  c.save();
  c.strokeStyle = p.wave;
  c.lineCap = "round";
  c.lineWidth = 2;
  for (let i = 0; i < 15; i++) {
    const t = ((i + 1) / 15) ** 1.4;
    const y = water + 6 + (h - water) * t;
    const half = 6 + t * 24;
    const x = ((i * 137 + time * (5 + t * 14)) % (w + 100)) - 50;
    c.globalAlpha = 0.12 + t * 0.2;
    c.beginPath();
    c.moveTo(x - half, y);
    c.quadraticCurveTo(x, y - (3 + t * 5) * SWELL[id] - Math.sin(time + i), x + half, y);
    c.stroke();
  }
  c.restore();
  if (open) return;
  // Niedostępne łowisko widać przez mrok: wiadomo, po co zbierać.
  c.save();
  c.globalAlpha *= 0.42;
  c.fillStyle = RYBY_SCENES.veil;
  c.fillRect(-20, -above, w + 40, h + above + below);
  c.restore();
}

/** Łowiska obok siebie; `camera` 0-2 to miejsce patrzenia, między nimi widać dwa. */
export function drawWaters(c: C, camera: number, view: SceneView, time: number, open: (id: RybyWater) => boolean) {
  const { width: w, height: h, above, below } = view;
  RYBY_WATERS.forEach((id, i) => {
    const x = (i - camera) * w;
    if (Math.abs(x) >= w) return;
    c.save();
    c.beginPath();
    // Na skraju ekranu zostaje zapas na drgnięcie kadru.
    c.rect(x > 0 ? x : -20, -above, w - Math.abs(x) + 20, h + above + below);
    c.clip();
    c.translate(x, 0);
    drawPlace(c, id, view, time, open(id));
    c.restore();
  });
}

/** Pod burtą obraz przechodzi w tło ekranu, na którym leżą panele. */
export function drawFloor(c: C, { width: w, height: h, below }: SceneView, bg: string) {
  const fade = c.createLinearGradient(0, h - 2, 0, h + 12);
  fade.addColorStop(0, `${bg}00`);
  fade.addColorStop(1, bg);
  c.fillStyle = fade;
  c.fillRect(-20, h - 2, w + 40, 15);
  c.fillStyle = bg;
  c.fillRect(-20, h + 12, w + 40, below + 40);
}

/** Trzciny i świetliki w stawie, przed wodą; `power` gaśnie, gdy kamera odjeżdża. */
export function drawReeds(c: C, w: number, h: number, time: number, power: number) {
  if (power <= 0) return;
  const p = RYBY_SCENES.staw;
  c.save();
  c.globalAlpha *= power;
  c.lineCap = "round";
  for (let i = 0; i < 9; i++) {
    const x = w * 0.02 + i * 7.5;
    const top = h * (0.62 - 0.05 * ((i * 5) % 4));
    const lean = Math.sin(time * 0.9 + i * 0.6) * 4 + (i - 4) * 1.5;
    c.strokeStyle = i % 2 ? p.reed : p.near;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x, h);
    c.quadraticCurveTo(x, (top + h) / 2, x + lean, top);
    c.stroke();
    if (i % 3 === 1) {
      c.strokeStyle = p.cattail;
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(x + lean, top);
      c.lineTo(x + lean * 0.8, top + 17);
      c.stroke();
    }
  }
  for (let i = 0; i < 7; i++) {
    const [x, y] = [w * ((i * 0.618 + 0.05 * Math.sin(time * 0.4 + i * 3)) % 1), h * (0.34 + 0.05 * (i % 5) + 0.02 * Math.sin(time * 0.9 + i * 2))];
    const glow = Math.max(0, Math.sin(time * 1.6 + i * 1.9));
    halo(c, x, y, 9, p.light, glow * 0.8);
    disc(c, x, y, 1.2 + glow, p.light);
  }
  c.restore();
}

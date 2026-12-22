import type { RybySize, RybySpeciesId } from "@kwadrans/games";
import { RYBY_LOOKS, RYBY_WATER } from "./colors.ts";
import { type FishPose, paintFish } from "./rybyLook.ts";

// Scena holu „Na ryby” na Canvas 2D. Rysuje to, co dostanie, i niczego nie liczy z zasad.

/** Cień każdej ryby, taki sam dla wszystkich gatunków, w polu 100 × 40, głową w prawo. Ogon jest osobno, żeby mógł machać wokół punktu (31, 20). */
export const FISH_BODY = "M98 20C86 4 58 0 28 16L28 24C58 40 86 36 98 20Z";
export const FISH_TAIL = "M33 20L4 3Q12 20 4 37Z";
export const FISH_WIDTH: Record<RybySize, number> = { small: 52, medium: 92, big: 148 };
/** Długość wyciągniętej ryby: tu gracz ma rozpoznać gatunek, więc nawet mała jest duża. */
export const CAUGHT_LENGTH: Record<RybySize, number> = { small: 120, medium: 160, big: 220 };

export interface RybyInk {
  bg: string;
  water: string;
  text: string;
  muted: string;
  warning: string;
  success: string;
  font: string;
}
export function rybyInk(canvas: HTMLCanvasElement): RybyInk {
  const css = getComputedStyle(canvas);
  const token = (name: string) => css.getPropertyValue(`--color-${name}`).trim();
  return { bg: token("bg"), water: token("water"), text: token("fg"), muted: token("fg-muted"), warning: token("warning-text"), success: token("success"), font: css.fontFamily };
}

export type Drop = { x: number; y: number; vx: number; vy: number; r: number; life: number };
export type Ripple = { x: number; y: number; r: number; life: number };
export type Label = { x: number; y: number; text: string; good: boolean; life: number };

export interface RybyScene {
  width: number;
  height: number;
  /** Sekundy zegara ekranu. */
  time: number;
  shake: { x: number; y: number; roll: number };
  tip: { x: number; y: number };
  /** 0-1, ugięcie wędki. */
  bend: number;
  /** Obrót korbki w radianach. */
  reel: number;
  line: { x: number; y: number; tension: number; color: "text" | "warning"; tremble: number } | null;
  /** Zerwana żyłka: 0-1, zwija się do wędki. */
  whip: number | null;
  bobber: { x: number; y: number; sunk: number } | null;
  fish: { x: number; y: number; angle: number; scale: number; wag: number; alpha: number; size: RybySize; air?: boolean; lit: { species: RybySpeciesId; pose: FishPose; dark: boolean } | null } | null;
  drops: Drop[];
  ripples: Ripple[];
  labels: Label[];
}

let body: Path2D | undefined;
let tail: Path2D | undefined;

export function drawFish(c: CanvasRenderingContext2D, f: NonNullable<RybyScene["fish"]>, ink: RybyInk) {
  body ??= new Path2D(FISH_BODY);
  tail ??= new Path2D(FISH_TAIL);
  const k = (FISH_WIDTH[f.size] / 100) * f.scale;
  c.save();
  c.globalAlpha = f.alpha;
  c.translate(f.x, f.y);
  c.rotate(f.angle);
  // Ryba płynąca w lewo nie leży do góry brzuchem.
  c.scale(k, Math.cos(f.angle) < 0 ? -k : k);
  if (f.lit) {
    c.translate(-50, 0);
    paintFish(c, f.lit.species, f.lit.pose, f.lit.dark ? ink.bg : undefined);
  } else {
    c.translate(-50, -20);
    c.fillStyle = ink.bg;
    c.save();
    c.translate(31, 20);
    c.rotate(f.wag);
    c.translate(-31, -20);
    c.fill(tail);
    c.restore();
    c.fill(body);
  }
  c.restore();
}

/** Ryba ze środkiem w (x, y); `turn` ujemne obraca ją w lewo. */
export function placeFish(c: CanvasRenderingContext2D, id: RybySpeciesId, x: number, y: number, length: number, angle: number, turn: number, pose: FishPose, silhouette?: string) {
  c.save();
  c.translate(x, y);
  c.scale(turn, 1);
  c.rotate(angle);
  c.scale(length / 100, length / 100);
  c.translate(-50, 0);
  paintFish(c, id, pose, silhouette);
  c.restore();
}

/** Poświata ryby i jej iskry; `sparks` 0 zostawia samą poświatę. */
export function drawGlow(c: CanvasRenderingContext2D, id: RybySpeciesId, x: number, y: number, r: number, time: number, power: number, sparks = power) {
  const { side } = RYBY_LOOKS[id];
  const light = c.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, side);
  light.addColorStop(1, `${side}00`);
  c.save();
  c.globalAlpha *= (0.34 + 0.07 * Math.sin(time * 2.2)) * power;
  c.fillStyle = light;
  c.fillRect(x - r, y - r, r * 2, r * 2);
  c.restore();
  c.save();
  c.fillStyle = RYBY_LOOKS.light;
  for (let i = 0; i < 9; i++) {
    const life = (time * 0.45 + i * 0.37) % 1;
    const a = i * 2.4;
    const size = Math.sin(life * Math.PI) * 4.5;
    const [sx, sy] = [x + Math.cos(a) * r * 0.68, y + Math.sin(a) * r * 0.36 - life * 16];
    c.globalAlpha = sparks * Math.sin(life * Math.PI);
    c.beginPath();
    c.moveTo(sx, sy - size);
    c.quadraticCurveTo(sx, sy, sx + size, sy);
    c.quadraticCurveTo(sx, sy, sx, sy + size);
    c.quadraticCurveTo(sx, sy, sx - size, sy);
    c.quadraticCurveTo(sx, sy, sx, sy - size);
    c.fill();
  }
  c.restore();
}

export function drawWater(c: CanvasRenderingContext2D, { width, height, time }: Pick<RybyScene, "width" | "height" | "time">, ink: RybyInk) {
  c.fillStyle = ink.water;
  c.fillRect(-20, -20, width + 40, height + 40);
  const depth = c.createLinearGradient(0, 0, 0, height);
  depth.addColorStop(0, RYBY_WATER.deep);
  depth.addColorStop(1, RYBY_WATER.shore);
  c.fillStyle = depth;
  c.fillRect(-20, -20, width + 40, height + 40);
  c.strokeStyle = RYBY_WATER.wave;
  c.lineWidth = 2;
  c.lineCap = "round";
  c.beginPath();
  for (let i = 0; i < 11; i++) {
    const y = ((i + 0.5) / 11) * height;
    const x = ((i * 137 + time * (6 + (i % 3) * 4)) % (width + 80)) - 40;
    const half = 12 + (i % 4) * 7;
    c.moveTo(x - half, y);
    c.quadraticCurveTo(x, y - 4 - Math.sin(time + i) * 2, x + half, y);
  }
  c.stroke();
}

function drawRod(c: CanvasRenderingContext2D, s: RybyScene, ink: RybyInk) {
  const base = { x: s.width * 0.94, y: s.height + 12 };
  c.lineCap = "round";
  c.strokeStyle = ink.muted;
  // Dwa odcinki krzywej, coraz cieńsze; ugięcie przesuwa punkt kontrolny.
  const mid = { x: (base.x + s.tip.x) / 2 + 10 + s.bend * 26, y: (base.y + s.tip.y) / 2 - 10 - s.bend * 34 };
  for (const [from, to, width] of [[0, 0.5, 7], [0.5, 0.8, 5], [0.8, 1, 3]]) {
    c.lineWidth = width;
    c.beginPath();
    for (let i = 0; i <= 6; i++) {
      const t = from + ((to - from) * i) / 6;
      const u = 1 - t;
      const x = u * u * base.x + 2 * u * t * mid.x + t * t * s.tip.x;
      const y = u * u * base.y + 2 * u * t * mid.y + t * t * s.tip.y;
      if (i) c.lineTo(x, y);
      else c.moveTo(x, y);
    }
    c.stroke();
  }
  const reel = { x: s.width * 0.88, y: s.height - 20 };
  c.fillStyle = ink.bg;
  c.beginPath();
  c.arc(reel.x, reel.y, 13, 0, Math.PI * 2);
  c.fill();
  c.lineWidth = 3;
  c.stroke();
  c.beginPath();
  c.moveTo(reel.x, reel.y);
  c.lineTo(reel.x + Math.cos(s.reel) * 18, reel.y + Math.sin(s.reel) * 18);
  c.stroke();
  c.fillStyle = ink.text;
  c.beginPath();
  c.arc(reel.x + Math.cos(s.reel) * 18, reel.y + Math.sin(s.reel) * 18, 4, 0, Math.PI * 2);
  c.fill();
}

function drawLine(c: CanvasRenderingContext2D, s: RybyScene, ink: RybyInk) {
  c.lineCap = "round";
  if (s.whip !== null) {
    if (s.whip >= 1) return;
    c.globalAlpha = 1 - s.whip;
    c.strokeStyle = ink.warning;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(s.tip.x, s.tip.y);
    for (let i = 1; i <= 14; i++) {
      const far = i * 7 * (1 - s.whip * 0.7);
      c.lineTo(s.tip.x - far * 0.5 + Math.sin(i * 1.3 + s.whip * 14) * i * 1.4, s.tip.y - far);
    }
    c.stroke();
    c.globalAlpha = 1;
    return;
  }
  if (!s.line) return;
  const { x, y, tension, color, tremble } = s.line;
  // Luźna żyłka zwisa, napięta jest prosta i drży przy zapowiedzi oraz blisko zerwania.
  const sag = (1 - tension) * 46;
  const jig = tremble * Math.sin(s.time * 70) * 5;
  c.strokeStyle = ink[color];
  c.lineWidth = color === "warning" ? 2.5 : 1.5;
  c.beginPath();
  c.moveTo(s.tip.x, s.tip.y);
  c.quadraticCurveTo((s.tip.x + x) / 2 + jig, (s.tip.y + y) / 2 + sag - jig, x, y);
  c.stroke();
}

export function drawRyby(c: CanvasRenderingContext2D, s: RybyScene, ink: RybyInk) {
  const ratio = c.canvas.width / s.width;
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.globalAlpha = 1;
  c.save();
  c.translate(s.width / 2 + s.shake.x, s.height / 2 + s.shake.y);
  c.rotate(s.shake.roll);
  c.translate(-s.width / 2, -s.height / 2);
  drawWater(c, s, ink);

  c.strokeStyle = ink.text;
  for (const r of s.ripples) {
    c.globalAlpha = r.life * 0.5;
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(r.x, r.y, r.r * (1.4 - r.life), r.r * (1.4 - r.life) * 0.45, 0, 0, Math.PI * 2);
    c.stroke();
  }
  c.globalAlpha = 1;

  // Żyłka pod rybą, żeby nie przecinała jej, gdy ryba się odwraca. Wyciągnięta ryba leci nad wodą, więc jest nad wędką.
  drawLine(c, s, ink);
  if (s.fish && !s.fish.air) drawFish(c, s.fish, ink);
  if (s.bobber) {
    const { x, y, sunk } = s.bobber;
    c.globalAlpha = 1 - sunk * 0.7;
    c.fillStyle = ink.text;
    c.beginPath();
    c.arc(x, y + sunk * 12, 8 - sunk * 3, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = ink.warning;
    c.beginPath();
    c.arc(x, y + sunk * 12, 8 - sunk * 3, Math.PI, 0);
    c.fill();
    c.globalAlpha = 1;
  }
  drawRod(c, s, ink);
  if (s.fish?.air) drawFish(c, s.fish, ink);
  drawFx(c, s, ink);
  c.restore();
  c.globalAlpha = 1;
}

/** Krople i napisy. */
export function drawFx(c: CanvasRenderingContext2D, s: Pick<RybyScene, "drops" | "labels">, ink: RybyInk) {
  c.fillStyle = ink.text;
  for (const d of s.drops) {
    c.globalAlpha = Math.min(1, d.life * 1.6) * 0.85;
    c.beginPath();
    c.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    c.fill();
  }
  c.textAlign = "center";
  c.font = `800 26px ${ink.font}`;
  c.lineJoin = "round";
  for (const l of s.labels) {
    c.globalAlpha = Math.min(1, l.life * 2.5);
    c.lineWidth = 6;
    c.strokeStyle = ink.bg;
    c.strokeText(l.text, l.x, l.y);
    c.fillStyle = l.good ? ink.success : ink.text;
    c.fillText(l.text, l.x, l.y);
  }
  c.globalAlpha = 1;
}

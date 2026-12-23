import type { RybyGearItem } from "@kwadrans/games";
import { RYBY_KIT, RYBY_SHOP } from "./colors.ts";
import type { RybyInk } from "./rybyDraw.ts";
import { easeOut } from "./rybyFx.ts";
import { drawGoods } from "./rybySprzet.ts";

// Buda wędkarska na canvasie: ściana, lampa, lada i to, co na niej leży.

type C = CanvasRenderingContext2D;
const S = RYBY_SHOP;

/** Wysokość lady nad dołem sceny. */
export const COUNTER = 46;

let sheet: HTMLCanvasElement | null = null;
/** Przedmiot, którego gracz jeszcze nie zna: sam kształt w kolorze tkaniny. */
export function drawHiddenGoods(c: C, item: RybyGearItem, level: number, size: number, ink: RybyInk) {
  sheet ??= document.createElement("canvas");
  const side = Math.ceil(size * 1.2 * 2);
  sheet.width = sheet.height = side;
  const s = sheet.getContext("2d")!;
  s.setTransform(2, 0, 0, 2, side / 2, side / 2);
  drawGoods(s, item, level, size, 0, ink);
  s.setTransform(1, 0, 0, 1, 0, 0);
  s.globalCompositeOperation = "source-in";
  s.fillStyle = S.cloth;
  s.fillRect(0, 0, side, side);
  s.globalCompositeOperation = "source-over";
  c.drawImage(sheet, -side / 4, -side / 4, side / 2, side / 2);
}

/** Lampa zapala się po podniesieniu rolety: dwa mrugnięcia i zostaje. */
export const lampAt = (time: number) => (time < 0.32 ? 0 : time < 0.4 ? 0.7 : time < 0.52 ? 0.2 : Math.min(1, 0.4 + (time - 0.52) * 3));

/** Ściana z drobiazgami, lampa i lada; `light` 0-1 to siła lampy, `charge` 0-1 trzymanie „Kup”. */
export function drawBuda(c: C, width: number, height: number, time: number, light: number, charge: number) {
  const floor = height - COUNTER;
  c.fillStyle = S.wall;
  c.fillRect(0, 0, width, height);
  const plank = width / 7;
  for (let i = 0; i < 7; i++) {
    c.fillStyle = i % 2 ? S.wallDark : S.wall;
    c.fillRect(i * plank, 0, plank, floor);
    c.fillStyle = S.seam;
    c.fillRect(i * plank, 0, 2, floor);
    // Sęki.
    c.beginPath();
    c.ellipse(i * plank + plank * 0.55, floor * (0.25 + ((i * 0.37) % 0.6)), 3, 6, 0, 0, Math.PI * 2);
    c.fill();
  }
  // Sieć z korkami w lewym rogu, koło ratunkowe po prawej.
  c.save();
  c.strokeStyle = S.string;
  c.globalAlpha = 0.28;
  c.lineWidth = 1.2;
  const top = height * 0.24;
  for (let i = 0; i < 6; i++) {
    c.beginPath();
    c.moveTo(0, top + i * 17);
    c.quadraticCurveTo(30, top + 24 + i * 17, 74 - i * 9, top - 4 + i * 6);
    c.moveTo(i * 14, top - 2);
    c.quadraticCurveTo(i * 10 + 6, top + 40, i * 6, top + 92 - i * 9);
    c.stroke();
  }
  c.globalAlpha = 0.9;
  for (const [x, y] of [[20, 19], [44, 14], [68, 3]]) {
    c.fillStyle = RYBY_KIT.cork;
    c.beginPath();
    c.arc(x, top + y, 5, 0, Math.PI * 2);
    c.fill();
  }
  const ring = { x: width - 38, y: top + 34 };
  c.lineWidth = 11;
  for (let i = 0; i < 8; i++) {
    c.strokeStyle = i % 2 ? RYBY_KIT.red : RYBY_KIT.white;
    c.beginPath();
    c.arc(ring.x, ring.y, 22, (i / 8) * Math.PI * 2, ((i + 1) / 8) * Math.PI * 2);
    c.stroke();
  }
  c.restore();

  // Lada: blat z rantem i front.
  c.fillStyle = S.counter;
  c.fillRect(0, floor, width, 20);
  c.fillStyle = S.counterEdge;
  c.fillRect(0, floor, width, 3);
  c.fillStyle = S.counterDark;
  c.fillRect(0, floor + 20, width, 5);
  c.fillStyle = S.front;
  c.fillRect(0, floor + 25, width, height);

  // Bez lampy ledwo widać kształty.
  c.save();
  c.globalAlpha = 0.72 - 0.5 * light + 0.16 * charge;
  c.fillStyle = S.cloth;
  c.fillRect(0, 0, width, height);
  c.restore();

  const sway = Math.sin(time * 1.1) * 5 * Math.max(0.25, 1 - time * 0.25);
  const lamp = { x: width / 2 + sway, y: Math.max(66, height * 0.24) };
  const power = light * (1 + 0.5 * charge);
  c.save();
  const cone = c.createLinearGradient(0, lamp.y, 0, floor + 12);
  cone.addColorStop(0, `${S.lamp}8c`);
  cone.addColorStop(1, `${S.lamp}14`);
  c.fillStyle = cone;
  c.globalAlpha = Math.min(1, power);
  c.beginPath();
  c.moveTo(lamp.x - 20, lamp.y);
  c.lineTo(lamp.x + 20, lamp.y);
  c.lineTo(width * 0.9 + sway * 3, floor + 14);
  c.lineTo(width * 0.1 + sway * 3, floor + 14);
  c.fill();
  const glow = c.createRadialGradient(lamp.x, lamp.y, 0, lamp.x, lamp.y, 90);
  glow.addColorStop(0, S.lamp);
  glow.addColorStop(1, `${S.lamp}00`);
  c.globalAlpha = Math.min(0.8, 0.45 * power);
  c.fillStyle = glow;
  c.fillRect(lamp.x - 90, lamp.y - 90, 180, 180);
  c.restore();
  c.strokeStyle = S.seam;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(width / 2, 0);
  c.lineTo(lamp.x, lamp.y - 18);
  c.stroke();
  c.fillStyle = light > 0.3 ? S.lamp : S.string;
  c.beginPath();
  c.arc(lamp.x, lamp.y, 8, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = S.shade;
  c.beginPath();
  c.moveTo(lamp.x - 9, lamp.y - 20);
  c.lineTo(lamp.x + 9, lamp.y - 20);
  c.lineTo(lamp.x + 27, lamp.y + 1);
  c.lineTo(lamp.x - 27, lamp.y + 1);
  c.fill();
}

const COINS = 16;
/** Ile monet już leży na ladzie. */
export const coinsDown = (charge: number) => Math.floor(Math.max(0, charge * 1.25 - 0.25) * COINS);
/** Monety z portfela u góry spadają na ladę; puszczony przycisk zwraca je tą samą drogą. */
export function drawCoins(c: C, width: number, height: number, charge: number) {
  if (charge <= 0) return;
  const floor = height - COUNTER + 6;
  c.save();
  for (let i = 0; i < COINS; i++) {
    const p = Math.min(1, Math.max(0, (charge * 1.25 - (i / COINS)) / 0.25));
    if (!p) continue;
    const pile = { x: width / 2 + ((i * 37) % 90) - 45, y: floor - (i % 4) * 4 };
    const x = width - 46 + (pile.x - width + 46) * easeOut(p);
    const y = 40 + (pile.y - 40) * p * p;
    c.fillStyle = RYBY_KIT.goldDark;
    c.beginPath();
    c.ellipse(x, y + 2, 9, p === 1 ? 4.5 : 9 * Math.abs(Math.cos(p * 9 + i)) + 1, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = RYBY_KIT.gold;
    c.beginPath();
    c.ellipse(x, y, 9, p === 1 ? 4.5 : 9 * Math.abs(Math.cos(p * 9 + i)) + 1, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

/** Paczka przewiązana sznurkiem, w której czeka zakup. */
export function drawParcel(c: C, size: number) {
  const h = size * 0.72;
  c.fillStyle = S.parcel;
  c.beginPath();
  c.roundRect(-size / 2, -h / 2, size, h, 10);
  c.fill();
  c.fillStyle = S.parcelDark;
  c.fillRect(-size / 2, h * 0.22, size, 4);
  c.fillStyle = S.string;
  c.fillRect(-4, -h / 2, 8, h);
  c.fillRect(-size / 2, -6, size, 8);
  c.strokeStyle = S.string;
  c.lineWidth = 6;
  for (const side of [-1, 1]) {
    c.beginPath();
    c.ellipse(side * 17, -h / 2 - 8, 17, 9, side * 0.35, 0, Math.PI * 2);
    c.stroke();
  }
}

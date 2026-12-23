import type { RybyWater } from "@kwadrans/games";
import { RYBY_MEDALS, RYBY_SCENES } from "./colors.ts";
import { drawPlace, SWELL } from "./rybyKrajobraz.ts";

// Łowisko widziane pod wodą: album i podgląd ryby. `share` 0-1 to część złowionych gatunków; im więcej, tym jaśniej i więcej życia.

type C = CanvasRenderingContext2D;
type Depths = { water: RybyWater; width: number; height: number; time: number; share: number };

/** Sama toń od `top` w dół: kolor, snopy światła i bąble. */
export function drawUnder(c: C, { water, width, height, time, share }: Depths, top = 0) {
  const p = RYBY_SCENES[water];
  const deep = c.createLinearGradient(0, top, 0, height);
  [...p.play, p.water[p.water.length - 1]].forEach((color, i, all) => deep.addColorStop(i / (all.length - 1), color));
  c.fillStyle = deep;
  c.fillRect(0, top, width, height - top);
  // Nieodkryte łowisko jest mętne.
  c.save();
  c.globalAlpha = 0.34 * (1 - share);
  c.fillStyle = RYBY_SCENES.veil;
  c.fillRect(0, top, width, height - top);
  c.restore();

  const reach = Math.min(height - top, 560) * (0.6 + 0.4 * share);
  const light = c.createLinearGradient(0, top, 0, top + reach);
  const color = share === 1 ? RYBY_MEDALS.gold : p.light;
  light.addColorStop(0, color);
  light.addColorStop(1, `${color}00`);
  c.save();
  c.fillStyle = light;
  for (let i = 0; i < 5; i++) {
    const x = width * (0.02 + i * 0.24) + Math.sin(time * 0.25 + i * 1.7) * 14;
    const wide = 16 + (i % 3) * 13;
    c.globalAlpha = (0.07 + 0.2 * share) * (0.7 + 0.3 * Math.sin(time * 0.6 + i * 2.3));
    c.beginPath();
    c.moveTo(x, top);
    c.lineTo(x + wide, top);
    c.lineTo(x + wide * 2.2 - 70, top + reach);
    c.lineTo(x - 90, top + reach);
    c.fill();
  }
  c.restore();

  c.save();
  c.strokeStyle = p.light;
  c.lineWidth = 1.2;
  for (let i = 0; i < 6 + Math.round(share * 12); i++) {
    const life = (time * (0.035 + (i % 4) * 0.012) + i * 0.618) % 1;
    c.globalAlpha = 0.4 * Math.sin(life * Math.PI);
    c.beginPath();
    c.arc(width * ((i * 0.381 + 0.07) % 1) + Math.sin(time + i) * 5, height - life * (height - top), 1.5 + (i % 3) * 1.4, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
}

/** Muł, kamienie i rośliny; dno przechodzi w ciemność, z której zaczyna się niebo następnego łowiska. */
function drawBed(c: C, { water, width, height, time, share }: Depths) {
  const p = RYBY_SCENES[water];
  const grass = water === "staw" ? RYBY_SCENES.staw.leaf : p.near;
  const stems = 5 + Math.round(share * 11);
  c.save();
  c.lineCap = "round";
  c.strokeStyle = grass;
  for (let i = 0; i < stems; i++) {
    // Rośliny stoją przy brzegach, żeby nie zasłaniać ryb i napisów.
    const u = (i * 0.618) % 1;
    const x = width * (i % 2 ? 1 - u * 0.24 : u * 0.24);
    const tall = 60 + ((i * 47) % 90);
    c.lineWidth = 4 + (i % 3) * 1.5;
    c.globalAlpha = 0.85;
    c.beginPath();
    c.moveTo(x, height - 20);
    const sway = Math.sin(time * 0.8 + i) * 9;
    c.bezierCurveTo(x - 9, height - 20 - tall * 0.4, x + 11 + sway * 0.4, height - 20 - tall * 0.7, x + sway, height - 20 - tall);
    c.stroke();
  }
  c.restore();
  for (const [lift, color, seed] of [[62, p.near, 1], [34, RYBY_SCENES.veil, 4]] as const) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, height);
    for (let i = 0; i <= 32; i++) c.lineTo((width * i) / 32, height - lift - 9 * Math.sin(i * 0.42 + seed) - 4 * Math.sin(i * 1.3 + seed));
    c.lineTo(width, height);
    c.fill();
  }
}

/** Całe łowisko w przekroju: krajobraz z portu, tafla, toń i dno. `above` podnosi ciemną górę nieba, gdy nie stoi na niej tytuł ekranu. */
export function drawDepths(c: C, view: Depths & { horizon: number; above: number }) {
  const { water, width, height, horizon, above, time } = view;
  c.save();
  c.beginPath();
  c.rect(0, 0, width, horizon + 1);
  c.clip();
  drawPlace(c, water, { width, height: 320, horizon, top: 0, above, below: 0, shift: 0, zoom: 1, play: 0 }, time);
  c.restore();
  drawUnder(c, view, horizon);
  const p = RYBY_SCENES[water];
  c.save();
  c.strokeStyle = p.light;
  for (const [dy, alpha, wide] of [[0, 0.8, 2.5], [9, 0.25, 1.5]]) {
    c.globalAlpha = alpha;
    c.lineWidth = wide;
    c.beginPath();
    for (let x = 0; x <= width + 8; x += 8) c.lineTo(x, horizon + dy + Math.sin(x * 0.035 + time * 1.3 + dy) * 2.6 * SWELL[water]);
    c.stroke();
  }
  c.restore();
  drawBed(c, view);
}

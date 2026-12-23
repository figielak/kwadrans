import { rybyMedal, type RybyCatch, rybySpecies } from "@kwadrans/games";
import { RYBY_KIT, RYBY_SHOP } from "./colors.ts";
import { drawGlow, placeFish } from "./rybyDraw.ts";
import { easeOut } from "./rybyFx.ts";

// Pomost po wyprawie: żerdź z połowem i wiadro na monety.

type C = CanvasRenderingContext2D;
const K = RYBY_KIT;
const LENGTH = { small: 66, medium: 86, big: 108 } as const;
export const PIER = 44;
/** Tyle ryba spada na hak. */
const DROP_S = 0.22;

const line = (c: C, x1: number, y1: number, x2: number, y2: number, width: number, color: string) => {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();
};

/** Deski pomostu i żerdź na dwóch słupach; zwraca wysokość żerdzi. */
export function drawRack(c: C, width: number, height: number, rail: number) {
  c.save();
  c.lineCap = "round";
  for (const x of [20, width - 20]) {
    line(c, x, rail - 14, x, height - PIER + 6, 11, K.woodDark);
    line(c, x - 2, rail - 14, x - 2, height - PIER + 6, 4, K.wood);
  }
  line(c, 6, rail, width - 6, rail, 9, K.woodDark);
  line(c, 6, rail - 2, width - 6, rail - 2, 4, K.wood);
  c.restore();
  c.fillStyle = K.wood;
  c.fillRect(0, height - PIER, width, PIER);
  c.fillStyle = RYBY_SHOP.counterEdge;
  c.fillRect(0, height - PIER, width, 3);
  c.fillStyle = K.woodDark;
  for (const y of [15, 30]) c.fillRect(0, height - PIER + y, width, 2);
  for (let i = 0; i < 7; i++) c.fillRect(((i * 0.618) % 1) * width, height - PIER + (i % 3) * 15 + 3, 2, 12);
}

export const railSpot = (i: number, n: number, width: number) => width / 2 + (i - (n - 1) / 2) * Math.min(68, (width - 64) / Math.max(1, n));

/** Kołysanie po wpadnięciu na hak: mocne, szybko gaśnie do ledwo widocznego. */
const swing = (since: number, i: number) => Math.sin(since * 7) * 0.32 * Math.exp(-since * 1.9) + Math.sin(since * 1.2 + i) * 0.02;

/** Ryba za pysk na sznurku; `since` to czas od jej kolejki, `still` stawia ją od razu. */
export function hangFish(c: C, fish: RybyCatch, x: number, rail: number, i: number, main: boolean, since: number, time: number, still: boolean) {
  if (since < 0) return;
  const { size, rarity } = rybySpecies(fish.species);
  const length = LENGTH[size] * (main ? 1.2 : 1);
  const rope = main ? 12 : 16 + (i % 2) * 8;
  const p = still ? 1 : Math.min(1, since / DROP_S);
  c.save();
  c.translate(x, rail - (1 - p * p) * 220);
  c.rotate(still ? 0 : swing(Math.max(0, since - DROP_S), i));
  line(c, 0, 0, 0, rope + 3, 2, RYBY_SHOP.string);
  if (main && (rarity === "rare" || rarity === "legendary" || rybyMedal(fish.species, fish.mm) === "gold")) drawGlow(c, fish.species, 0, rope + length / 2, length * 0.8, time, 0.9);
  placeFish(c, fish.species, 0, rope + length / 2, length, -Math.PI / 2, 1, still ? { phase: 0, amp: 0 } : { phase: time * 14, amp: 0.8 * Math.exp(-since * 1.1) + 0.06, gape: 0.4 });
  c.restore();
}

/** Pusta wyprawa: stary but na sznurku, z którego kapie woda. */
export function hangBoot(c: C, x: number, rail: number, since: number, still: boolean) {
  if (since < 0) return;
  const p = still ? 1 : Math.min(1, since / DROP_S);
  c.save();
  c.translate(x, rail - (1 - p * p) * 220);
  c.rotate(still ? 0 : swing(Math.max(0, since - DROP_S), 1));
  line(c, 0, 0, 0, 26, 2, RYBY_SHOP.string);
  c.translate(0, 24);
  c.fillStyle = K.hazelDark;
  c.beginPath();
  c.moveTo(-17, 0);
  c.lineTo(15, 0);
  c.lineTo(17, 44);
  c.quadraticCurveTo(46, 48, 47, 66);
  c.lineTo(47, 72);
  c.lineTo(-19, 72);
  c.closePath();
  c.fill();
  c.fillStyle = K.carbon;
  c.beginPath();
  c.roundRect(-21, 70, 71, 9, 3);
  c.fill();
  c.fillStyle = K.hazel;
  c.fillRect(-18, 0, 34, 7);
  for (let i = 0; i < 4; i++) line(c, -2, 15 + i * 9, 13, 12 + i * 9, 2.5, RYBY_SHOP.string);
  // Łata i wodorost.
  c.fillStyle = K.wood;
  c.fillRect(-13, 48, 15, 13);
  c.strokeStyle = K.grass;
  c.lineWidth = 4;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(-14, 4);
  c.quadraticCurveTo(-30, 22, -20, 40);
  c.stroke();
  if (!still) {
    const drip = (since * 0.9) % 1;
    c.globalAlpha = 1 - drip;
    c.fillStyle = K.steel;
    c.beginPath();
    c.ellipse(38, 82 + drip * drip * 90, 2.5, 4, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

const COINS = 18;
/** Wiadro na pomoście i monety z żerdzi, które do niego lecą; `pour` 0-1. */
export function drawBucket(c: C, x: number, floor: number, rail: number, width: number, pour: number) {
  const full = Math.min(1, pour * 1.1);
  const bump = pour > 0 && pour < 1 ? 1 + 0.04 * Math.sin(pour * 60) : 1;
  c.save();
  c.translate(x, floor);
  c.scale(bump, 2 - bump);
  if (full > 0) {
    c.fillStyle = K.gold;
    c.beginPath();
    c.ellipse(0, -36, 21, 4 + 9 * full, 0, Math.PI, 0);
    c.fill();
  }
  c.strokeStyle = K.steelDark;
  c.lineWidth = 2.5;
  c.beginPath();
  c.arc(0, -36, 25, Math.PI * 1.08, Math.PI * 1.92);
  c.stroke();
  c.fillStyle = K.steel;
  c.beginPath();
  c.moveTo(-26, -38);
  c.lineTo(26, -38);
  c.lineTo(20, 2);
  c.lineTo(-20, 2);
  c.fill();
  c.fillStyle = K.steelDark;
  c.fillRect(-25, -29, 50, 3);
  c.fillRect(-27, -39, 54, 4);
  c.restore();
  if (pour <= 0 || pour >= 1) return;
  for (let i = 0; i < COINS; i++) {
    const p = (pour * 1.35 - (i / COINS)) / 0.35;
    if (p <= 0 || p >= 1) continue;
    const from = { x: width * (0.2 + 0.6 * ((i * 0.618) % 1)), y: rail + 60 };
    const [px, py] = [from.x + (x - from.x) * easeOut(p), from.y + (floor - 42 - from.y) * p - Math.sin(p * Math.PI) * 50];
    for (const [dy, color] of [[2, K.goldDark], [0, K.gold]] as const) {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(px, py + dy, 8, 1.5 + 6.5 * Math.abs(Math.cos(p * 10 + i)), 0, 0, Math.PI * 2);
      c.fill();
    }
  }
}

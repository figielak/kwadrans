import type { RybyGear, RybyGearItem, RybyWater } from "@kwadrans/games";
import { RYBY_KIT } from "./colors.ts";
import type { RybyInk } from "./rybyDraw.ts";
import { restingTackle, type SceneView, sceneTime } from "./rybyKamera.ts";
import { drawFloor, drawPlace } from "./rybyKrajobraz.ts";

// Sprzęt gracza na canvasie: ten sam rysunek w holu, w porcie i w sklepie. Każdy poziom ma inny kształt, nie tylko kolor.

type C = CanvasRenderingContext2D;
type Spot = { x: number; y: number };

const oval = (c: C, x: number, y: number, rx: number, ry = rx) => {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
};
const dot = (c: C, x: number, y: number, r: number, color: string) => {
  oval(c, x, y, r);
  c.fillStyle = color;
  c.fill();
};
const box = (c: C, x: number, y: number, w: number, h: number, r: number, color: string) => {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = color;
  c.fill();
};

const K = RYBY_KIT;
/** `width`: grubość u nasady; `grip`: długość rękojeści w części wędki; `guides`: przelotki, `wraps`: owijki. */
const RODS = [
  { body: K.hazel, dark: K.hazelDark, width: 6, grip: 0, guides: 0, wraps: null, reel: 9, reelColor: K.hazelDark },
  { body: K.glass, dark: K.glassDark, width: 7, grip: 0.16, guides: 3, wraps: K.white, reel: 12, reelColor: K.steelDark },
  { body: K.carbon, dark: K.cork, width: 7, grip: 0.2, guides: 5, wraps: K.red, reel: 14, reelColor: K.steel },
  { body: K.sea, dark: K.carbon, width: 10, grip: 0.24, guides: 6, wraps: K.gold, reel: 18, reelColor: K.gold },
] as const;

/** Wędka od nasady przez punkt ugięcia do szczytówki, z kołowrotkiem obok nasady; `turn` to obrót korbki. */
export function drawRodAt(c: C, level: number, base: Spot, mid: Spot, tip: Spot, reel: Spot, turn: number, ink: RybyInk) {
  const look = RODS[level - 1];
  const at = (t: number): Spot => {
    const u = 1 - t;
    return { x: u * u * base.x + 2 * u * t * mid.x + t * t * tip.x, y: u * u * base.y + 2 * u * t * mid.y + t * t * tip.y };
  };
  const stretch = (from: number, to: number, width: number, color: string) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    for (let i = 0; i <= 6; i++) {
      const { x, y } = at(from + ((to - from) * i) / 6);
      if (i) c.lineTo(x, y);
      else c.moveTo(x, y);
    }
    c.stroke();
  };
  c.save();
  c.lineCap = "round";
  stretch(0, 0.5, look.width, look.body);
  stretch(0.5, 0.8, look.width * 0.7, look.body);
  stretch(0.8, 1, look.width * 0.42, look.body);
  if (look.grip) stretch(0, look.grip, look.width + 4, look.dark);
  else
    // Sęki leszczyny.
    for (const t of [0.18, 0.4, 0.62]) {
      const { x, y } = at(t);
      dot(c, x + 1, y, look.width * 0.62, look.dark);
    }
  for (let i = 1; i <= look.guides; i++) {
    const t = look.grip + 0.06 + (1 - look.grip - 0.06) * (i / look.guides);
    if (look.wraps) stretch(t - 0.025, t, look.width * (1 - t * 0.55) + 1, look.wraps);
    const { x, y } = at(t);
    c.strokeStyle = K.steel;
    c.lineWidth = 1.5;
    oval(c, x - 3, y + 3, 4.2 - 2 * t);
    c.stroke();
  }
  const r = look.reel;
  dot(c, reel.x, reel.y, r, look.reelColor);
  dot(c, reel.x, reel.y, r * 0.68, ink.bg);
  if (level > 2) dot(c, reel.x, reel.y, r * 0.36, look.reelColor);
  const hand = { x: reel.x + Math.cos(turn) * (r + 5), y: reel.y + Math.sin(turn) * (r + 5) };
  c.strokeStyle = level > 1 ? K.steel : look.body;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(reel.x, reel.y);
  c.lineTo(hand.x, hand.y);
  c.stroke();
  dot(c, hand.x, hand.y, level > 3 ? 5.5 : 4, ink.text);
  c.restore();
}

/** Spławik; (x, y) to miejsce, w którym wychodzi z wody. `k` skaluje, przy 1 ma około 30 jednostek wysokości. */
export function drawFloat(c: C, level: number, x: number, y: number, k: number, time: number) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  c.lineCap = "round";
  const stick = (from: number, to: number, width: number, color: string) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(0, from);
    c.lineTo(0, to);
    c.stroke();
  };
  const halo = (r: number, color: string, power: number) => {
    const light = c.createRadialGradient(0, -8, 0, 0, -8, r);
    light.addColorStop(0, color);
    light.addColorStop(1, `${color}00`);
    const alpha = c.globalAlpha;
    c.globalAlpha = alpha * power;
    c.fillStyle = light;
    c.fillRect(-r, -8 - r, r * 2, r * 2);
    c.globalAlpha = alpha;
  };
  const drop = (top: number, bottom: number, half: number, color: string) => {
    c.beginPath();
    c.moveTo(0, top);
    c.bezierCurveTo(half * 1.5, top + (bottom - top) * 0.35, half, bottom - 2, 0, bottom);
    c.bezierCurveTo(-half, bottom - 2, -half * 1.5, top + (bottom - top) * 0.35, 0, top);
    c.fillStyle = color;
    c.fill();
  };
  if (level === 1) {
    stick(-14, 11, 2, K.hazelDark);
    box(c, -6.5, -8, 13, 14, 4, K.cork);
    box(c, -6.5, -2.5, 13, 3, 0, K.hazelDark);
  } else if (level === 2) {
    stick(-17, 12, 5, K.white);
    stick(-17, -9, 5, K.red);
    stick(-3, -1, 6, K.carbon);
  } else if (level === 3) {
    stick(-16, 12, 2.5, K.white);
    dot(c, 0, 0, 9.5, K.white);
    c.beginPath();
    c.arc(0, 0, 9.5, Math.PI, 0);
    c.fillStyle = K.red;
    c.fill();
    box(c, -9.5, -1.5, 19, 3, 0, K.carbon);
  } else if (level === 4) {
    stick(-26, 12, 2.5, K.orange);
    stick(-21, -18, 3, K.carbon);
    drop(-11, 10, 7, K.sea);
    box(c, -7, -2, 14, 2.5, 1, K.white);
  } else if (level === 5) {
    halo(26, K.lime, 0.55 + 0.15 * Math.sin(time * 3));
    stick(-20, 12, 2.5, K.carbon);
    drop(-8, 10, 6.5, K.carbon);
    stick(-20, -9, 7, K.lime);
    stick(-18, -12, 2.5, K.white);
  } else {
    halo(32, K.gold, 0.6 + 0.15 * Math.sin(time * 2.4));
    stick(-16, 13, 2.5, K.goldDark);
    drop(-13, 11, 9, K.gold);
    box(c, -8.5, 0, 17, 3, 1, K.goldDark);
    // Gwiazda na szczycie.
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const [a, r] = [(i / 10) * Math.PI * 2 - Math.PI / 2, i % 2 ? 3 : 7.5];
      c.lineTo(Math.cos(a) * r, -19 + Math.sin(a) * r);
    }
    c.closePath();
    c.fillStyle = K.white;
    c.fill();
  }
  c.restore();
}

/** Wysokość brzegu albo burty nad dołem sceny w miejscu x. */
const deckY = (level: number, x: number, width: number, height: number) => {
  const u = (x / width) * 2 - 1;
  return level === 1 ? height - 20 - 9 * u * u : height - (level === 2 ? 34 : 40) + 12 * u * u;
};

/** To, na czym stoi gracz: trawiasty brzeg, wiosłówka albo motorówka, przez całą szerokość na dole sceny. */
export function drawDeck(c: C, level: number, width: number, height: number) {
  const edge = (shift: number) => {
    for (let i = 0; i <= 24; i++) c.lineTo((width * i) / 24, deckY(level, (width * i) / 24, width, height) + shift);
  };
  const slab = (shift: number, color: string) => {
    c.beginPath();
    c.moveTo(-20, height + 20);
    c.lineTo(-20, deckY(level, 0, width, height) + shift);
    edge(shift);
    c.lineTo(width + 20, deckY(level, width, width, height) + shift);
    c.lineTo(width + 20, height + 20);
    c.closePath();
    c.fillStyle = color;
    c.fill();
  };
  c.save();
  c.lineCap = "round";
  if (level === 1) {
    slab(-3, K.sand);
    slab(3, K.grassDark);
    c.strokeStyle = K.grass;
    c.lineWidth = 2.5;
    c.beginPath();
    for (let i = 0; i < 26; i++) {
      const x = ((i + 0.5) / 26) * width;
      const y = deckY(level, x, width, height) + 5;
      c.moveTo(x, y + 4);
      c.quadraticCurveTo(x, y - 4, x + ((i % 3) - 1) * 5, y - 7 - (i % 4) * 2);
    }
    c.stroke();
  } else if (level === 2) {
    slab(0, K.wood);
    slab(9, K.woodDark);
    c.strokeStyle = K.wood;
    c.lineWidth = 3;
    for (const x of [0.28, 0.72]) {
      c.beginPath();
      c.moveTo(width * x, height + 10);
      c.lineTo(width * x, deckY(level, width * x, width, height) + 6);
      c.stroke();
    }
    // Wiosło oparte o burtę.
    const lock = { x: width * 0.5, y: deckY(level, width * 0.5, width, height) + 4 };
    c.strokeStyle = K.oar;
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(lock.x + 34, lock.y + 26);
    c.lineTo(lock.x - 46, lock.y - 26);
    c.stroke();
    c.lineWidth = 12;
    c.beginPath();
    c.moveTo(lock.x - 40, lock.y - 22);
    c.lineTo(lock.x - 58, lock.y - 34);
    c.stroke();
    dot(c, lock.x, lock.y - 1, 4.5, K.steel);
  } else {
    c.strokeStyle = K.steel;
    c.lineWidth = 3;
    for (const x of [0.06, 0.3, 0.5, 0.7, 0.94]) {
      const y = deckY(level, width * x, width, height);
      c.beginPath();
      c.moveTo(width * x, y);
      c.lineTo(width * x, y - 13);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(-10, deckY(level, 0, width, height) - 13);
    edge(-13);
    c.stroke();
    slab(0, K.white);
    slab(10, K.red);
    slab(17, K.sea);
    const light = { x: width * 0.5, y: deckY(level, width * 0.5, width, height) - 15 };
    dot(c, light.x, light.y, 5, K.lime);
  }
  c.restore();
}

/** Echosonda ze środkiem ekranu w (x, y); poziom 1 to jej brak. */
export function drawSonar(c: C, level: number, x: number, y: number, k: number, time: number) {
  if (level < 2) return;
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  c.lineCap = "round";
  const [w, h] = level === 2 ? [30, 24] : level === 3 ? [44, 31] : [56, 40];
  box(c, -3, h / 2, 6, 24, 2, K.steelDark);
  box(c, -w / 2, -h / 2, w, h, 5, level === 4 ? K.gold : level === 3 ? K.steel : K.carbon);
  const [sw, sh] = [w - 8, h - 8];
  box(c, -sw / 2, -sh / 2, sw, sh, 2, level === 2 ? K.lcd : K.screen);
  c.beginPath();
  c.rect(-sw / 2, -sh / 2, sw, sh);
  c.clip();
  const blip = (time * 0.35) % 1;
  if (level === 2) {
    // Czarno-biały ekran: dno i jedna rybka z kresek.
    c.fillStyle = K.carbon;
    for (let i = 0; i < 6; i++) c.fillRect(-sw / 2 + i * 4, sh / 2 - 3 - (i % 3) * 2, 4, 9);
    c.fillRect(sw / 2 - blip * sw, -3, 6, 3);
  } else if (level === 3) {
    c.fillStyle = K.orange;
    c.beginPath();
    c.moveTo(-sw / 2, sh / 2);
    for (let i = 0; i <= 8; i++) c.lineTo(-sw / 2 + (sw * i) / 8, sh / 2 - 5 - 3 * Math.sin(i * 1.4));
    c.lineTo(sw / 2, sh / 2);
    c.fill();
    c.strokeStyle = K.lime;
    c.lineWidth = 2.5;
    for (const [shift, dy] of [[0, -5], [0.45, 1]]) {
      const bx = sw / 2 - ((blip + shift) % 1) * sw;
      c.beginPath();
      c.arc(bx, dy + 5, 5, Math.PI * 1.2, Math.PI * 1.8);
      c.stroke();
    }
  } else {
    c.strokeStyle = K.lime;
    c.lineWidth = 1.2;
    c.globalAlpha *= 0.7;
    for (const r of [6, 12, 18]) {
      oval(c, 0, 0, r);
      c.stroke();
    }
    c.globalAlpha /= 0.7;
    const a = time * 2;
    c.fillStyle = `${K.lime}66`;
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, 24, a - 0.7, a);
    c.fill();
    dot(c, 10, -6, 2.5, K.white);
    dot(c, -8, 7, 2.5, K.gold);
  }
  c.restore();
}

/** Łódka i echosonda na dole sceny. */
export function drawStand(c: C, gear: RybyGear, width: number, height: number, time: number) {
  const x = Math.max(36, width * 0.13);
  const y = deckY(gear.boat, x, width, height);
  drawSonar(c, gear.sonar, x, y - (gear.boat === 3 ? 28 : 18), 1, time);
  drawDeck(c, gear.boat, width, height);
}

/** Cała łódka z boku, w polu 130 × 130 ze środkiem w (0, 0): w scenie widać tylko jej burtę. Poziom 1 to stołek na brzegu. */
function drawBoat(c: C, level: number, time: number) {
  if (level === 1) {
    c.strokeStyle = K.woodDark;
    c.lineWidth = 6;
    c.beginPath();
    for (const x of [-22, 22]) {
      c.moveTo(x * 0.6, 4);
      c.lineTo(x, 36);
    }
    c.stroke();
    box(c, -30, -6, 60, 11, 5, K.wood);
    c.strokeStyle = K.grass;
    c.lineWidth = 3;
    c.beginPath();
    for (let i = 0; i < 13; i++) {
      const x = -54 + i * 9;
      c.moveTo(x, 40);
      c.lineTo(x + ((i % 3) - 1) * 4, 27 - (i % 4) * 3);
    }
    c.stroke();
    box(c, -58, 37, 116, 8, 4, K.grassDark);
    return;
  }
  const hull = (color: string, top: number, inset = 0) => {
    c.beginPath();
    c.moveTo(-58 + inset, top);
    c.lineTo(62 - inset, top - (level === 3 ? 6 : 8));
    c.quadraticCurveTo(48 - inset, 30, 26, 32);
    c.lineTo(-44 + inset * 0.6, 32);
    c.quadraticCurveTo(-56 + inset, 24, -58 + inset, top);
    c.fillStyle = color;
    c.fill();
  };
  if (level === 2) {
    c.strokeStyle = K.oar;
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(-4, -16);
    c.lineTo(-42, 40);
    c.stroke();
    hull(K.wood, 2);
    c.save();
    c.clip();
    c.strokeStyle = K.woodDark;
    c.lineWidth = 3;
    for (const y of [11, 21]) {
      c.beginPath();
      c.moveTo(-60, y + 2);
      c.lineTo(62, y - 4);
      c.stroke();
    }
    c.restore();
    c.strokeStyle = K.oar;
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(-58, 2);
    c.lineTo(62, -6);
    c.stroke();
    c.beginPath();
    c.moveTo(24, -20);
    c.lineTo(-4, 34);
    c.stroke();
    c.lineWidth = 12;
    c.beginPath();
    c.moveTo(-3, 32);
    c.lineTo(-11, 47);
    c.stroke();
    dot(c, 13, 0, 4, K.steel);
    return;
  }
  // Silnik, szyba i pasy.
  box(c, -66, -16, 16, 22, 4, K.carbon);
  box(c, -61, 4, 6, 34, 2, K.steelDark);
  hull(K.white, 0);
  c.save();
  c.clip();
  c.fillStyle = K.red;
  c.fillRect(-70, 9, 140, 7);
  c.fillStyle = K.sea;
  c.fillRect(-70, 16, 140, 20);
  c.restore();
  c.fillStyle = `${K.steel}aa`;
  c.beginPath();
  c.moveTo(2, -3);
  c.lineTo(16, -26);
  c.lineTo(23, -26);
  c.lineTo(25, -4);
  c.fill();
  box(c, -34, -13, 22, 11, 4, K.red);
  c.strokeStyle = K.steel;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(34, -4);
  c.lineTo(36, -15);
  c.lineTo(58, -16);
  c.stroke();
  dot(c, -30, -24, 4, K.lime);
  c.save();
  c.globalAlpha *= 0.3 + 0.2 * Math.sin(time * 3);
  dot(c, -30, -24, 9, K.lime);
  c.restore();
  c.strokeStyle = K.steel;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(-30, -20);
  c.lineTo(-30, -12);
  c.stroke();
}

/** Jeden przedmiot na ladzie, w odsłonie i na półce: środek w (0, 0), mieści się w polu `size` × `size`. */
export function drawGoods(c: C, item: RybyGearItem, level: number, size: number, time: number, ink: RybyInk) {
  c.save();
  c.lineCap = "round";
  c.lineJoin = "round";
  c.scale(size / 130, size / 130);
  if (item === "rod") drawRodAt(c, level, { x: 52, y: 54 }, { x: 14, y: -20 }, { x: -56, y: -50 }, { x: 30, y: 38 }, 2.4 + time * 0.8, ink);
  else if (item === "float") drawFloat(c, level, 0, 12, 2.7, time);
  else if (item === "boat") drawBoat(c, level, time);
  else if (level > 1) drawSonar(c, level, 0, -10, 1.95, time);
  else {
    // Puste miejsce na echosondę.
    c.strokeStyle = K.steelDark;
    c.lineWidth = 4;
    c.setLineDash([9, 10]);
    c.beginPath();
    c.roundRect(-38, -30, 76, 56, 10);
    c.stroke();
  }
  c.restore();
}

/** Łowisko z moim sprzętem w spoczynku, bez ryb: tło wyniku. */
export function drawShore(c: C, water: RybyWater, gear: RybyGear, view: SceneView, ink: RybyInk) {
  drawPlace(c, water, view, sceneTime());
  drawResting(c, gear, view, 0, ink);
  drawFloor(c, view, ink.bg);
}
/** Łódź, wędka i zwinięty spławik; `sway` to jego kołysanie w px. */
export function drawResting(c: C, gear: RybyGear, view: SceneView, sway: number, ink: RybyInk) {
  const { width, height } = view;
  const { tip, float, scale, slack } = restingTackle(view);
  c.strokeStyle = ink.text;
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(tip.x, tip.y);
  c.quadraticCurveTo((tip.x + float.x) / 2, (tip.y + float.y) / 2 + slack, float.x + sway, float.y);
  c.stroke();
  drawFloat(c, gear.float, float.x + sway, float.y, scale, sceneTime());
  drawStand(c, gear, width, height, sceneTime());
  drawMyRod(c, gear.rod, view, tip, ink);
}
/** Moja wędka w prawym rogu sceny, ze szczytówką w `tip`. */
export function drawMyRod(c: C, level: number, { width, height }: { width: number; height: number }, tip: Spot, ink: RybyInk) {
  const base = { x: width * 0.94, y: height + 12 };
  drawRodAt(c, level, base, { x: (base.x + tip.x) / 2 + 10, y: (base.y + tip.y) / 2 - 10 }, tip, { x: width * 0.88, y: height - 22 }, 2.4, ink);
}

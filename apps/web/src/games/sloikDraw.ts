import { SLOIK_DROP_Y, SLOIK_JAR_HEIGHT, SLOIK_JAR_WIDTH, SLOIK_RADII } from "@kwadrans/games";
import { SLOIK_FRUITS, SLOIK_GLASS, SLOIK_GLOW, SLOIK_LIGHT, SLOIK_RIM_SHADE, SLOIK_SHADE, SLOIK_STEM } from "./colors.ts";

// Rysowanie słoika na Canvas 2D. Same funkcje od danych do pikseli: nic tu nie zmienia symulacji ani stanu Reacta.
// Każdy owoc powstaje raz na rozmiar w osobnym płótnie, a w klatce jest tylko obracany i kopiowany.

const WALL = 3;
const SIDE = 5;
/** Kadr w jednostkach słoika: ściany z marginesem, a nad brzegiem miejsce na wiszący owoc. */
export const FRAME = { left: -SIDE, width: SLOIK_JAR_WIDTH + 2 * SIDE, top: SLOIK_DROP_Y + 13, height: SLOIK_DROP_Y + 13 + SIDE };

/** Sprite jest szerszy od koła, bo ogonek i liść lekko wystają. */
const PAD = 1.22;

const disc = (c: CanvasRenderingContext2D, x: number, y: number, r: number) => {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
};

function leaf(c: CanvasRenderingContext2D, x: number, y: number, length: number, angle: number, color: string) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(length * 0.5, -length * 0.45, length, 0);
  c.quadraticCurveTo(length * 0.5, length * 0.45, 0, 0);
  c.fillStyle = color;
  c.fill();
  c.restore();
}

function stem(c: CanvasRenderingContext2D, bend: number, from = -0.72, to = -1.16) {
  c.beginPath();
  c.moveTo(0, from);
  c.quadraticCurveTo(0, (from + to) / 2, bend, to);
  c.strokeStyle = SLOIK_STEM;
  c.lineWidth = 0.13;
  c.lineCap = "round";
  c.stroke();
}

/** Gwiazdka szypułki u góry owocu. */
function calyx(c: CanvasRenderingContext2D, y: number, size: number, color: string, arms = 5) {
  for (let i = 0; i < arms; i++) leaf(c, 0, y, size, Math.PI * (0.08 + (0.84 * i) / (arms - 1)), color);
}

type Skin = (typeof SLOIK_FRUITS)[number];
/** Szczegół, po którym poznaje się owoc także bez koloru. Koło ma promień 1, `inside` jest przycięte do owocu. */
const DETAILS: { inside?: (c: CanvasRenderingContext2D, s: Skin) => void; over?: (c: CanvasRenderingContext2D, s: Skin) => void }[] = [
  // wiśnia
  {
    over: (c, s) => {
      stem(c, 0.34, -0.7, -1.18);
      leaf(c, 0.05, -0.92, 0.62, -0.12, s.leaf);
    },
  },
  // truskawka
  {
    inside: (c, s) => {
      c.fillStyle = s.mark;
      for (const [x, y] of [[-0.5, -0.15], [0, -0.05], [0.5, -0.15], [-0.28, 0.28], [0.28, 0.28], [0, 0.62], [-0.68, 0.32], [0.68, 0.32]]) {
        c.beginPath();
        c.ellipse(x, y, 0.065, 0.11, 0, 0, Math.PI * 2);
        c.fill();
      }
    },
    over: (c, s) => calyx(c, -0.86, 0.62, s.leaf),
  },
  // winogrono: kiść kulek w kole
  {
    inside: (c, s) => {
      c.fillStyle = s.dark;
      c.fillRect(-1, -1, 2, 2);
      for (const [x, y] of [[0, 0], ...Array.from({ length: 6 }, (_, i) => [Math.cos((i * Math.PI) / 3) * 0.64, Math.sin((i * Math.PI) / 3) * 0.64])]) {
        disc(c, x, y, 0.36);
        c.fillStyle = s.body;
        c.fill();
        disc(c, x - 0.1, y - 0.12, 0.1);
        c.fillStyle = s.mark;
        c.fill();
      }
    },
  },
  // mandarynka
  {
    inside: (c, s) => {
      c.strokeStyle = s.dark;
      c.lineWidth = 0.05;
      c.globalAlpha = 0.55;
      for (const bend of [-0.75, -0.28, 0.28, 0.75]) {
        c.beginPath();
        c.moveTo(0, -0.72);
        c.quadraticCurveTo(bend * 1.5, 0.05, bend * 0.35, 1);
        c.stroke();
      }
    },
    over: (c, s) => {
      calyx(c, -0.74, 0.32, s.leaf, 4);
      leaf(c, 0, -0.8, 0.6, -0.35, s.leaf);
    },
  },
  // pomarańcza: przekrój
  {
    inside: (c, s) => {
      disc(c, 0, 0, 0.86);
      c.fillStyle = s.mark;
      c.fill();
      c.fillStyle = s.body;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        c.beginPath();
        c.moveTo(Math.cos(a + 0.39) * 0.12, Math.sin(a + 0.39) * 0.12);
        c.arc(0, 0, 0.77, a + 0.07, a + 0.71);
        c.closePath();
        c.fill();
      }
    },
  },
  // jabłko
  {
    inside: (c, s) => {
      c.beginPath();
      c.ellipse(0, -0.82, 0.42, 0.2, 0, 0, Math.PI * 2);
      c.fillStyle = s.dark;
      c.fill();
      c.fillStyle = s.mark;
      c.globalAlpha = 0.6;
      for (const [x, y] of [[-0.45, 0.35], [0.1, 0.55], [0.5, 0.1], [0.42, 0.62], [-0.15, 0.1], [-0.62, -0.1]]) {
        disc(c, x, y, 0.045);
        c.fill();
      }
    },
    over: (c, s) => {
      stem(c, 0.12, -0.78, -1.14);
      leaf(c, 0.05, -0.95, 0.55, -0.2, s.leaf);
    },
  },
  // gruszka: jaśniejsza sylwetka w kole i piegi
  {
    inside: (c, s) => {
      c.beginPath();
      c.moveTo(0, -0.8);
      c.bezierCurveTo(0.45, -0.8, 0.3, -0.2, 0.62, 0.12);
      c.bezierCurveTo(0.95, 0.75, 0.4, 0.86, 0, 0.86);
      c.bezierCurveTo(-0.4, 0.86, -0.95, 0.75, -0.62, 0.12);
      c.bezierCurveTo(-0.3, -0.2, -0.45, -0.8, 0, -0.8);
      c.strokeStyle = s.dark;
      c.lineWidth = 0.06;
      c.globalAlpha = 0.75;
      c.stroke();
      c.fillStyle = s.mark;
      for (const [x, y] of [[-0.3, 0.3], [0.05, 0.5], [0.35, 0.35], [-0.12, 0.08], [0.18, 0.12], [-0.4, 0.6], [0.36, 0.66]]) {
        disc(c, x, y, 0.035);
        c.fill();
      }
    },
    over: (c, s) => {
      stem(c, -0.12, -0.8, -1.14);
      leaf(c, -0.02, -0.95, 0.42, -0.25, s.leaf);
    },
  },
  // brzoskwinia: rumieniec i bruzda
  {
    inside: (c, s) => {
      disc(c, 0.55, 0.3, 0.72);
      c.fillStyle = s.dark;
      c.globalAlpha = 0.45;
      c.fill();
      c.globalAlpha = 0.9;
      c.beginPath();
      c.moveTo(0, -0.98);
      c.quadraticCurveTo(-0.62, -0.1, -0.12, 0.92);
      c.strokeStyle = s.dark;
      c.lineWidth = 0.055;
      c.stroke();
    },
    over: (c, s) => {
      leaf(c, 0, -0.9, 0.62, -0.18, s.leaf);
      leaf(c, 0, -0.9, 0.5, Math.PI + 0.25, s.leaf);
    },
  },
  // ananas: kratka i pióropusz
  {
    inside: (c, s) => {
      c.strokeStyle = s.dark;
      c.lineWidth = 0.05;
      c.globalAlpha = 0.8;
      for (let d = -2; d <= 2; d += 0.36) {
        for (const way of [1, -1]) {
          c.beginPath();
          c.moveTo(-1, d - way);
          c.lineTo(1, d + way);
          c.stroke();
        }
      }
      c.fillStyle = s.mark;
      for (let x = -0.9; x <= 0.9; x += 0.36) for (let y = -0.38; y <= 0.9; y += 0.36) {
        disc(c, x, y, 0.045);
        c.fill();
      }
    },
    over: (c, s) => {
      for (const [angle, length] of [[-2.75, 0.55], [-0.39, 0.55], [-2.3, 0.62], [-0.84, 0.62], [-Math.PI / 2, 0.6]]) leaf(c, 0, -0.56, length, angle, s.leaf);
    },
  },
  // melon: żebra i siatka
  {
    inside: (c, s) => {
      c.strokeStyle = s.dark;
      c.lineWidth = 0.06;
      for (const rx of [0.28, 0.68]) {
        c.beginPath();
        c.ellipse(0, 0, rx, 1, 0, 0, Math.PI * 2);
        c.stroke();
      }
      c.strokeStyle = s.mark;
      c.lineWidth = 0.03;
      for (let y = -0.85; y < 1; y += 0.24) {
        c.beginPath();
        for (let x = -1; x <= 1.001; x += 0.125) c.lineTo(x, y + (Math.round(x * 8) % 2 ? 0.07 : -0.07));
        c.stroke();
      }
    },
    over: (c) => stem(c, 0.1, -0.88, -1.08),
  },
  // arbuz: ząbkowane pasy
  {
    inside: (c, s) => {
      c.fillStyle = s.dark;
      for (const at of [-0.78, -0.4, 0, 0.4, 0.78]) {
        c.beginPath();
        const edge = (y: number, side: number) => at * Math.sqrt(Math.max(0, 1 - y * y)) * 1.05 + side * (0.075 + (Math.round(y * 10) % 2 ? 0.045 : 0)) * Math.sqrt(Math.max(0, 1 - y * y));
        for (let y = -1; y <= 1.001; y += 0.1) c.lineTo(edge(y, -1), y);
        for (let y = 1; y >= -1.001; y -= 0.1) c.lineTo(edge(y, 1), y);
        c.fill();
      }
    },
    over: (c) => stem(c, 0.08, -0.92, -1.08),
  },
];

const sprites = new Map<string, HTMLCanvasElement>();

function sprite(key: string, size: number, paint: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const known = sprites.get(key);
  if (known) return known;
  // Zmiana rozmiaru ekranu zostawia stare rozmiary; bez limitu zbierałyby się przy każdym obrocie telefonu.
  if (sprites.size > 80) sprites.clear();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.ceil(size * PAD * 2);
  const c = canvas.getContext("2d");
  if (c) {
    c.translate(canvas.width / 2, canvas.height / 2);
    c.scale(size, size);
    paint(c);
  }
  sprites.set(key, canvas);
  return canvas;
}

/** Owoc bez światła: kolor i szczegóły, to się obraca. */
const fruitSprite = (kind: number, size: number) =>
  sprite(`f${kind}:${size}`, size, (c) => {
    const skin = SLOIK_FRUITS[kind];
    const { inside, over } = DETAILS[kind];
    c.save();
    disc(c, 0, 0, 1);
    c.fillStyle = skin.body;
    c.fill();
    c.clip();
    inside?.(c, skin);
    c.restore();
    c.save();
    over?.(c, skin);
    c.restore();
  });

/** Światło z lewej góry, to samo dla każdego owocu; nie obraca się z nim, więc lampa stoi w miejscu. */
const lightSprite = (size: number) =>
  sprite(`l:${size}`, size, (c) => {
    const shade = c.createRadialGradient(-0.3, -0.35, 0.2, 0, 0, 1);
    SLOIK_RIM_SHADE.forEach((color, i) => shade.addColorStop([0, 0.6, 1][i], color));
    disc(c, 0, 0, 1);
    c.fillStyle = shade;
    c.fill();
    const glow = c.createRadialGradient(-0.4, -0.45, 0, -0.4, -0.45, 0.5);
    SLOIK_GLOW.forEach((color, i) => glow.addColorStop(i, color));
    c.fillStyle = glow;
    c.fill();
    c.save();
    c.translate(-0.42, -0.5);
    c.rotate(-0.7);
    c.beginPath();
    c.ellipse(0, 0, 0.2, 0.1, 0, 0, Math.PI * 2);
    c.globalAlpha = 0.75;
    c.fillStyle = SLOIK_LIGHT;
    c.fill();
    c.restore();
    // Odbicie od szkła przy dolnej krawędzi.
    c.beginPath();
    c.arc(0, 0, 0.9, 0.35, 1.25);
    c.globalAlpha = 0.22;
    c.strokeStyle = SLOIK_LIGHT;
    c.lineWidth = 0.07;
    c.lineCap = "round";
    c.stroke();
  });

export interface DrawnFruit {
  kind: number;
  x: number;
  y: number;
  angle: number;
  /** Bez pola: pełny promień rodzaju. */
  r?: number;
  /** Ściśnięcie w pionie po uderzeniu, 0-0,2. */
  squash?: number;
}
export interface Drop {
  x: number;
  y: number;
  r: number;
  kind: number;
  /** 1 na początku, 0 gdy gaśnie. */
  life: number;
}
export interface Label {
  x: number;
  y: number;
  text: string;
  size: number;
  life: number;
}
export interface Scene {
  fruits: Iterable<DrawnFruit>;
  /** Owoc do upuszczenia: `floor` to wysokość, na której dotknie słoika albo stosu. */
  hanging?: DrawnFruit & { floor: number; ready: boolean };
  drops?: readonly Drop[];
  labels?: readonly Label[];
  /** Przesunięcie całego słoika w jednostkach. */
  jolt?: number;
  /** Od 0 do 1: jak blisko przepełnienia. */
  danger?: number;
}
export interface Ink {
  player: string;
  line: string;
  text: string;
  warning: string;
  font: string;
}

/** Kolory i krój z tokenów; płótno nie czyta klas samo. */
export function inkOf(canvas: HTMLCanvasElement, player?: string): Ink {
  const css = getComputedStyle(canvas);
  const token = (name: string) => css.getPropertyValue(`--color-${name}`).trim();
  return { player: player ?? token("fg"), line: token("fg-muted"), text: token("fg"), warning: token("warning"), font: css.fontFamily };
}

function drawFruit(c: CanvasRenderingContext2D, scale: number, { kind, x, y, angle, r = SLOIK_RADII[kind], squash = 0 }: DrawnFruit) {
  const size = Math.max(4, Math.round(SLOIK_RADII[kind] * scale));
  const half = r * PAD;
  c.save();
  // Dół owocu zostaje na miejscu, ściska się od góry.
  c.translate(x, -y + squash * r);
  c.scale(1 + squash * 0.7, 1 - squash);
  c.save();
  c.rotate(-angle);
  c.drawImage(fruitSprite(kind, size), -half, -half, 2 * half, 2 * half);
  c.restore();
  c.drawImage(lightSprite(size), -half, -half, 2 * half, 2 * half);
  c.restore();
}

/** Szkło za owocami: jasne wnętrze, ściany, dno i brzeg. */
function drawGlass(c: CanvasRenderingContext2D) {
  const W = SLOIK_JAR_WIDTH;
  const H = SLOIK_JAR_HEIGHT;
  c.save();
  c.beginPath();
  c.ellipse(W / 2, WALL + 1, W / 2 + 3, 1.6, 0, 0, Math.PI * 2);
  c.globalAlpha = 0.5;
  c.fillStyle = SLOIK_SHADE;
  c.fill();
  c.fillStyle = SLOIK_GLASS;
  c.globalAlpha = 0.05;
  c.fillRect(0, -H, W, H);
  c.beginPath();
  c.moveTo(-WALL, -H);
  c.lineTo(-WALL, -4);
  c.quadraticCurveTo(-WALL, WALL, 4, WALL);
  c.lineTo(W - 4, WALL);
  c.quadraticCurveTo(W + WALL, WALL, W + WALL, -4);
  c.lineTo(W + WALL, -H);
  c.lineTo(W, -H);
  c.lineTo(W, 0);
  c.lineTo(0, 0);
  c.lineTo(0, -H);
  c.closePath();
  c.globalAlpha = 0.34;
  c.fill();
  c.globalAlpha = 0.6;
  c.lineWidth = 0.5;
  c.strokeStyle = SLOIK_GLASS;
  c.stroke();
  // Pogrubiony brzeg, bez pokrywki.
  c.globalAlpha = 0.75;
  for (const x of [-WALL - 1, W - 0.4]) {
    c.beginPath();
    c.roundRect(x, -H - 1.5, WALL + 1.4, 4, 1.6);
    c.fill();
  }
  c.restore();
}

/** Odbicia na przedniej ścianie, nad owocami. */
function drawShine(c: CanvasRenderingContext2D) {
  const H = SLOIK_JAR_HEIGHT;
  c.save();
  c.fillStyle = SLOIK_LIGHT;
  for (const [x, width, top, bottom, alpha] of [[5, 5, 12, 10, 0.1], [12, 1.6, 16, 30, 0.08], [93, 2, 10, 55, 0.09]]) {
    c.globalAlpha = alpha;
    c.beginPath();
    c.roundRect(x, -H + top, width, H - top - bottom, width / 2);
    c.fill();
  }
  c.restore();
}

export function drawScene(c: CanvasRenderingContext2D, scene: Scene, ink: Ink) {
  const scale = c.canvas.width / FRAME.width;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  // Dalej jednostki słoika: x w prawo, y w dół z zerem na dnie, więc wysokości mają minus.
  c.setTransform(scale, 0, 0, scale, -FRAME.left * scale, (FRAME.top + (scene.jolt ?? 0)) * scale);
  drawGlass(c);

  const danger = scene.danger ?? 0;
  c.save();
  c.setLineDash([2.5, 2.5]);
  c.lineWidth = danger ? 1 : 0.5;
  c.globalAlpha = danger ? 0.5 + 0.5 * danger : 0.35;
  c.strokeStyle = danger ? ink.warning : ink.line;
  c.beginPath();
  c.moveTo(1, -SLOIK_JAR_HEIGHT);
  c.lineTo(SLOIK_JAR_WIDTH - 1, -SLOIK_JAR_HEIGHT);
  c.stroke();
  c.restore();

  const { hanging } = scene;
  if (hanging) {
    const r = SLOIK_RADII[hanging.kind];
    c.save();
    c.strokeStyle = ink.player;
    c.globalAlpha = hanging.ready ? 0.75 : 0.25;
    c.lineWidth = 0.8;
    c.setLineDash([1.6, 2.4]);
    c.beginPath();
    c.moveTo(hanging.x, -(hanging.y - r - 1));
    c.lineTo(hanging.x, -hanging.floor);
    c.stroke();
    c.setLineDash([]);
    disc(c, hanging.x, -hanging.floor, r);
    c.globalAlpha *= 0.6;
    c.stroke();
    disc(c, hanging.x, -hanging.y, r + 1.4);
    c.globalAlpha = hanging.ready ? 0.9 : 0.3;
    c.stroke();
    c.globalAlpha = hanging.ready ? 1 : 0.55;
    drawFruit(c, scale, hanging);
    c.restore();
  }

  for (const fruit of scene.fruits) drawFruit(c, scale, fruit);

  for (const drop of scene.drops ?? []) {
    disc(c, drop.x, -drop.y, drop.r * (0.4 + 0.6 * drop.life));
    c.globalAlpha = Math.min(1, drop.life * 1.6);
    c.fillStyle = SLOIK_FRUITS[drop.kind].body;
    c.fill();
  }
  c.globalAlpha = 1;
  drawShine(c);

  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineJoin = "round";
  for (const { x, y, text, size, life } of scene.labels ?? []) {
    c.font = `700 ${size}px ${ink.font}`;
    c.globalAlpha = Math.min(1, life * 2.5);
    c.lineWidth = size * 0.22;
    c.strokeStyle = SLOIK_SHADE;
    c.strokeText(text, x, -y);
    c.fillStyle = ink.text;
    c.fillText(text, x, -y);
  }
  c.globalAlpha = 1;
}

/** Sam owoc na środku płótna (następny owoc w statystykach). */
export function drawIcon(c: CanvasRenderingContext2D, kind: number) {
  const { width, height } = c.canvas;
  const size = Math.floor(Math.min(width, height) / (2 * PAD));
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, width, height);
  for (const image of [fruitSprite(kind, size), lightSprite(size)]) c.drawImage(image, (width - image.width) / 2, (height - image.height) / 2);
}

/** Rozmiar płótna w pikselach ekranu, najwyżej 2 na piksel CSS: więcej kosztuje, a różnicy nie widać. */
export function fitCanvas(canvas: HTMLCanvasElement) {
  const dpr = Math.min(2, devicePixelRatio || 1);
  const [width, height] = [Math.round(canvas.clientWidth * dpr), Math.round(canvas.clientHeight * dpr)];
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
}

import type { RybySpeciesId } from "@kwadrans/games";
import { RYBY_LOOKS } from "./colors.ts";

// Wygląd 24 gatunków. Jeden model kształtów rysuje canvas (`paintFish`) i SVG (`RybyRyba.tsx`), więc ryba w holu i w albumie jest ta sama.
// Ryba ma 100 jednostek długości, pysk przy x = 100, ogon przy x = 0, oś ciała na y = 0, grzbiet w górę (y ujemne).

export type Pt = readonly [x: number, y: number];
export type Palette = { back: string; side: string; belly: string; fin: string; mark: string; eye: string };
type Ink = keyof Palette | "light" | "shade";

/** Płetwa na grzbiecie albo brzuchu: `edge` to punkty [x, wysokość nad ciałem]; dwa takie same punkty z rzędu dają ostry róg. */
type Fin = { on: "back" | "belly"; from: number; to: number; edge: readonly Pt[]; rays?: number; ink?: Ink };
/** Płetwa piersiowa na wierzchu ciała. `stalk`: mięsista nasada. */
type Paddle = { x: number; v: number; length: number; width: number; angle: number; stalk?: boolean };
/** Znaki w układzie ciała: `x` wzdłuż, `v` od 0 (grzbiet) do 1 (brzuch). */
type Mark =
  | { kind: "bars"; at: readonly number[]; from: number; to: number; width: number; lean?: number; wave?: number; ink?: Ink; alpha?: number }
  | { kind: "spots"; count: number; x: Pt; v: Pt; r: number; ink?: Ink; alpha?: number }
  | { kind: "line"; v: number; from: number; to: number; width: number; ink?: Ink; alpha?: number };

export type Look = {
  back: readonly Pt[];
  belly: readonly Pt[];
  tail: readonly Pt[];
  fins: readonly Fin[];
  paddles?: readonly Paddle[];
  /** Koniec głowy (skrzela). */
  head: number;
  eye: { x: number; v: number; r: number };
  /** Drugie oko po tej samej stronie (płastugi). */
  eye2?: { x: number; v: number };
  /** `open`: jak szeroko ryba łapie powietrze. */
  mouth: { to: number; v: number; drop: number; open: number };
  /** Wielkość łuski; bez niej skóra jest gładka. */
  scales?: number;
  marks?: readonly Mark[];
  /** Wąsy: od punktu ciała przez punkt pośredni do końca. */
  barbels?: readonly (readonly [Pt, Pt, Pt])[];
  /** Falowanie ciała: ile fal na długość, jak mocno i spoczynkowe wygięcie. */
  swim?: { waves: number; amp: number; rest?: number };
  /** Legendarna: poświata w tym kolorze i lekko prześwitujące ciało. */
  glow?: true;
  alpha?: number;
};

/** Ogon z wcięciem. */
const fork = (end: number, h: number, spread: number, notch: number, tip = 1): Pt[] => [
  [end + 4, -h], [end - (end - tip) * 0.45, -spread * 0.55], [tip, -spread], [tip, -spread], [notch - 1, -spread * 0.22],
  [notch, 0],
  [notch - 1, spread * 0.22], [tip, spread], [tip, spread], [end - (end - tip) * 0.45, spread * 0.55], [end + 4, h],
];
/** Ogon zaokrąglony. */
const fan = (end: number, h: number, spread: number): Pt[] => [
  [end + 4, -h], [end * 0.55, -spread * 0.85], [end * 0.22, -spread], [2, -spread * 0.6], [0, 0], [2, spread * 0.6], [end * 0.22, spread], [end * 0.55, spread * 0.85], [end + 4, h],
];
/** Płetwa miękka: wysoka z przodu, opada do tyłu. */
const sail = (on: Fin["on"], from: number, to: number, height: number, sweep = 4, rays = 7): Fin => ({
  on, from, to, rays, edge: [[from, 0], [from - (from - to) * 0.25, height], [from - (from - to) * 0.25, height], [to + (from - to) * 0.25, height * 0.5], [to - sweep, height * 0.28], [to - sweep, height * 0.28], [to, 0]],
});
/** Długa płetwa o prawie równej wysokości. */
const ribbon = (on: Fin["on"], from: number, to: number, height: number, rays = 14): Fin => ({
  on, from, to, rays, edge: [[from, 0], [from - 4, height * 0.8], [from - (from - to) * 0.35, height], [to + (from - to) * 0.3, height * 0.85], [to, height * 0.7], [to, 0]],
});
/** Płetwa kolczasta: ząbki między promieniami. */
const spiny = (from: number, to: number, height: number, spikes: number): Fin => {
  const edge: Pt[] = [[from, 0]];
  for (let i = 0; i < spikes; i++) {
    const t = i / (spikes - 1);
    const x = from - 1 - (from - to - 2) * t;
    const h = height * (0.55 + 0.75 * Math.sin(Math.PI * (0.18 + t * 0.62))) * (1 - t * 0.35);
    edge.push([x - 2, h], [x - 2, h]);
    if (i < spikes - 1) edge.push([x - (from - to) / spikes / 1.6, h * 0.72]);
  }
  edge.push([to, 0]);
  return { on: "back", from, to, rays: spikes, edge };
};
const every = (from: number, to: number, count: number) => Array.from({ length: count }, (_, i) => from + ((to - from) * i) / (count - 1));

const PIKE = {
  back: [[100, 1], [97, -1.5], [86, -3.5], [76, -6.5], [60, -8.5], [40, -8], [28, -5], [19, -3.6]],
  belly: [[100, 1], [96, 3], [84, 5], [70, 7.5], [50, 8.5], [34, 6.5], [19, 3.6]],
} as const satisfies Partial<Look>;

export const LOOKS: Record<RybySpeciesId, Look> = {
  // Staw
  ploc: {
    back: [[100, 0], [97, -4], [88, -8.5], [70, -13], [58, -13], [38, -8.5], [21, -4]],
    belly: [[100, 0], [96, 4], [84, 9], [64, 12], [44, 9], [21, 4]],
    tail: fork(21, 4, 14, 11),
    fins: [sail("back", 58, 44, 13), sail("belly", 42, 30, 9), sail("belly", 60, 54, 8, 2, 4)],
    paddles: [{ x: 76, v: 0.72, length: 13, width: 5, angle: 0.5 }],
    head: 79, eye: { x: 90, v: 0.4, r: 2.9 }, mouth: { to: 95, v: 0.5, drop: 1.5, open: 3 }, scales: 5,
  },
  karas: {
    back: [[100, 0], [97, -5], [88, -12], [74, -20], [60, -22], [42, -16], [22, -6]],
    belly: [[100, 0], [96, 5], [84, 13], [64, 19], [44, 15], [22, 6]],
    tail: fork(22, 6, 14, 6, 2),
    fins: [ribbon("back", 66, 32, 9, 11), sail("belly", 42, 31, 8), sail("belly", 64, 55, 9, 2, 4)],
    paddles: [{ x: 76, v: 0.72, length: 13, width: 6, angle: 0.7 }],
    head: 78, eye: { x: 89, v: 0.4, r: 2.8 }, mouth: { to: 95, v: 0.52, drop: 1, open: 3 }, scales: 6,
    marks: [{ kind: "spots", count: 1, x: [25, 27], v: [0.4, 0.6], r: 3.2, alpha: 0.55 }],
  },
  lin: {
    back: [[100, 1], [97, -3.5], [86, -9], [68, -14], [50, -14], [32, -10.5], [18, -8]],
    belly: [[100, 1], [96, 5], [84, 10], [62, 14], [42, 12], [18, 8]],
    tail: [[22, -8], [10, -11.5], [2, -10], [1, 0], [2, 10], [10, 11.5], [22, 8]],
    fins: [
      { on: "back", from: 56, to: 42, rays: 7, edge: [[56, 0], [53, 9], [46, 12], [39, 9], [38, 4], [42, 0]] },
      { on: "belly", from: 40, to: 29, rays: 5, edge: [[40, 0], [37, 8], [31, 9], [26, 6], [29, 0]] },
      { on: "belly", from: 60, to: 53, rays: 4, edge: [[60, 0], [57, 9], [50, 10], [48, 5], [53, 0]] },
    ],
    paddles: [{ x: 76, v: 0.72, length: 15, width: 9, angle: 0.55 }],
    head: 78, eye: { x: 89, v: 0.36, r: 2.1 }, mouth: { to: 95, v: 0.55, drop: 1.5, open: 3 },
    barbels: [[[96, 4], [96, 6], [94, 8]]],
  },
  karp: {
    back: [[100, 3], [97, -2], [88, -9], [74, -17], [58, -18], [38, -12], [21, -6]],
    belly: [[100, 3], [96, 6], [84, 11], [62, 15], [42, 12], [21, 6]],
    tail: fork(21, 6, 15, 9),
    fins: [{ on: "back", from: 66, to: 32, rays: 12, edge: [[66, 0], [63, 11], [63, 11], [54, 7], [42, 6], [30, 6], [30, 6], [32, 0]] }, sail("belly", 38, 29, 9), sail("belly", 60, 52, 9, 3, 5)],
    paddles: [{ x: 75, v: 0.76, length: 14, width: 6.5, angle: 0.55 }],
    head: 77, eye: { x: 88, v: 0.36, r: 2.4 }, mouth: { to: 95, v: 0.6, drop: 1.5, open: 4 }, scales: 8,
    barbels: [[[96, 6], [97, 9], [95, 12]], [[93, 7.5], [92, 10], [90, 11.5]]],
  },
  wzdrega: {
    back: [[100, -3], [97, -6], [88, -10], [72, -16], [58, -17], [40, -11], [22, -4.5]],
    belly: [[100, -3], [96, 2], [86, 10], [66, 17], [46, 13], [22, 4.5]],
    tail: fork(22, 4.5, 16, 11),
    fins: [sail("back", 50, 37, 13), sail("belly", 43, 28, 11), sail("belly", 64, 57, 10, 3, 4)],
    paddles: [{ x: 76, v: 0.68, length: 13, width: 5.5, angle: 0.6 }],
    head: 78, eye: { x: 89, v: 0.38, r: 3 }, mouth: { to: 95, v: 0.3, drop: 4, open: 3 }, scales: 5.5,
  },
  amur: {
    back: [[100, 1], [97, -3], [88, -7], [70, -9.5], [50, -9.5], [32, -7.5], [19, -4.5]],
    belly: [[100, 1], [96, 4.5], [84, 8], [62, 10], [42, 8.5], [19, 4.5]],
    tail: fork(19, 4.5, 14, 10),
    fins: [sail("back", 57, 47, 11, 3, 6), sail("belly", 31, 23, 7, 2, 5), sail("belly", 56, 49, 8, 2, 4)],
    paddles: [{ x: 78, v: 0.74, length: 12, width: 5, angle: 0.4 }],
    head: 81, eye: { x: 91, v: 0.48, r: 2 }, mouth: { to: 95, v: 0.45, drop: 2.5, open: 3.5 }, scales: 7.5,
  },
  wegorz: {
    back: [[100, 0], [97, -2.4], [90, -3.8], [76, -4.8], [50, -4.6], [25, -3.2], [6, -1]],
    belly: [[100, 0], [97, 2.2], [88, 3.8], [74, 4.8], [50, 4.6], [25, 3.2], [6, 1]],
    tail: [[14, -2.5], [4, -4], [0, 0], [4, 4], [14, 2.5]],
    fins: [
      { on: "back", from: 70, to: 6, rays: 26, edge: [[70, 0], [60, 2.5], [30, 3.6], [10, 3.4], [2, 1], [6, 0]] },
      { on: "belly", from: 56, to: 6, rays: 20, edge: [[56, 0], [48, 2.4], [28, 3.2], [10, 3], [2, 1], [6, 0]] },
    ],
    paddles: [{ x: 84, v: 0.6, length: 7, width: 4.5, angle: 0.35 }],
    head: 85, eye: { x: 94, v: 0.36, r: 1.5 }, mouth: { to: 91, v: 0.58, drop: 1, open: 2.6 },
    swim: { waves: 1.25, amp: 9, rest: 9 },
  },
  "zlota-rybka": {
    back: [[100, 0], [97, -5], [90, -10], [78, -17], [64, -18], [50, -11], [40, -5]],
    belly: [[100, 0], [96, 5], [86, 12], [70, 17], [54, 12], [40, 5]],
    tail: [[46, -5], [30, -15], [12, -24], [-3, -25], [-3, -25], [6, -13], [2, -7], [-4, -2], [-4, -2], [9, 3], [3, 13], [-3, 25], [-3, 25], [14, 22], [32, 13], [46, 5]],
    fins: [
      { on: "back", from: 76, to: 48, rays: 9, edge: [[76, 0], [71, 13], [66, 16], [66, 16], [54, 12], [40, 13], [40, 13], [44, 5], [48, 0]] },
      { on: "belly", from: 58, to: 48, rays: 5, edge: [[58, 0], [50, 9], [36, 17], [36, 17], [40, 7], [48, 0]] },
      { on: "belly", from: 74, to: 66, rays: 5, edge: [[74, 0], [68, 10], [56, 17], [56, 17], [60, 7], [66, 0]] },
    ],
    paddles: [{ x: 80, v: 0.7, length: 15, width: 7, angle: 0.75 }],
    head: 82, eye: { x: 91, v: 0.38, r: 3.6 }, mouth: { to: 96, v: 0.5, drop: 1, open: 3 }, scales: 5.5,
    swim: { waves: 0.8, amp: 5 }, glow: true,
  },

  // Jezioro
  okon: {
    back: [[100, 1], [97, -2], [88, -7], [74, -15], [62, -16], [40, -9.5], [21, -4.5]],
    belly: [[100, 1], [96, 5], [84, 10], [64, 13], [44, 10], [21, 4.5]],
    tail: fork(21, 4.5, 13, 9, 2),
    fins: [
      { ...spiny(74, 48, 12, 8), ink: "back" }, { ...sail("back", 45, 32, 9, 2), ink: "back" },
      sail("belly", 41, 30, 9), sail("belly", 70, 62, 10, 3, 5),
    ],
    paddles: [{ x: 75, v: 0.7, length: 12, width: 5.5, angle: 0.45 }],
    head: 77, eye: { x: 89, v: 0.36, r: 2.9 }, mouth: { to: 90, v: 0.55, drop: 2, open: 5 }, scales: 4.5,
    marks: [{ kind: "bars", at: every(70, 27, 6), from: 0, to: 0.72, width: 4.4, lean: -1 }],
  },
  leszcz: {
    back: [[100, 1], [97, -3], [89, -9], [76, -22], [62, -25], [42, -16], [21, -5]],
    belly: [[100, 1], [96, 5], [84, 13], [66, 20], [48, 17], [21, 5]],
    tail: fork(21, 5, 18, 11, 0),
    fins: [sail("back", 56, 45, 16, 2, 7), { ...sail("belly", 50, 23, 10, 1, 14) }, sail("belly", 66, 59, 9, 3, 4)],
    paddles: [{ x: 76, v: 0.72, length: 15, width: 5.5, angle: 0.65 }],
    head: 79, eye: { x: 90, v: 0.4, r: 2.8 }, mouth: { to: 95, v: 0.55, drop: 1.5, open: 3 }, scales: 5,
  },
  sandacz: {
    back: [[100, 1], [97, -1.5], [86, -5.5], [70, -9.5], [52, -9.5], [34, -7], [19, -4]],
    belly: [[100, 1], [96, 3.5], [84, 7], [64, 9.5], [44, 8.5], [19, 4]],
    tail: fork(19, 4, 12, 9),
    fins: [spiny(74, 52, 10, 9), sail("back", 49, 29, 9, 2, 9), sail("belly", 41, 31, 8), sail("belly", 71, 64, 8, 3, 4)],
    paddles: [{ x: 76, v: 0.72, length: 11, width: 4.5, angle: 0.4 }],
    head: 78, eye: { x: 89.5, v: 0.33, r: 2.8 }, mouth: { to: 88, v: 0.55, drop: 1.5, open: 5 },
    marks: [
      { kind: "bars", at: every(72, 26, 8), from: 0, to: 0.55, width: 3, alpha: 0.45 },
      { kind: "spots", count: 16, x: [30, 74], v: [0.1, 0.45], r: 1, alpha: 0.5 },
    ],
  },
  szczupak: {
    ...PIKE,
    tail: fork(19, 3.6, 12.5, 9),
    fins: [
      { on: "back", from: 36, to: 24, rays: 7, edge: [[36, 0], [33, 9], [27, 11], [21, 8], [20, 3], [24, 0]] },
      { on: "belly", from: 35, to: 24, rays: 6, edge: [[35, 0], [32, 8], [26, 9], [20, 6], [24, 0]] },
      sail("belly", 57, 51, 7, 3, 4),
    ],
    paddles: [{ x: 73, v: 0.82, length: 10, width: 4.5, angle: 0.55 }],
    head: 74, eye: { x: 86.5, v: 0.2, r: 2.1 }, mouth: { to: 86, v: 0.5, drop: 1, open: 5.5 },
    marks: [{ kind: "spots", count: 44, x: [23, 72], v: [0.14, 0.78], r: 1.35, alpha: 0.9 }],
  },
  sielawa: {
    back: [[100, 1], [97, -1], [87, -4.5], [68, -7.5], [52, -7.5], [32, -5], [19, -2.8]],
    belly: [[100, 1], [96, 3], [84, 6], [62, 8.5], [42, 6.5], [19, 2.8]],
    tail: fork(19, 2.8, 12.5, 11, 1),
    fins: [
      sail("back", 58, 49, 10, 2, 5),
      { on: "back", from: 30, to: 26, edge: [[30, 0], [26, 3.6], [23, 3.4], [26, 0]] },
      sail("belly", 36, 27, 6, 1, 5), sail("belly", 56, 51, 6, 2, 4),
    ],
    paddles: [{ x: 78, v: 0.76, length: 9, width: 3.6, angle: 0.3 }],
    head: 81, eye: { x: 90.5, v: 0.4, r: 2.9 }, mouth: { to: 95, v: 0.42, drop: 1.5, open: 2.6 }, scales: 4,
  },
  bolen: {
    back: [[100, -1], [97, -3], [87, -6], [78, -9.5], [62, -11.5], [40, -8.5], [20, -4]],
    belly: [[100, -1], [95, 4], [84, 7.5], [64, 10], [44, 8.5], [20, 4]],
    tail: fork(20, 4, 18, 13, -1),
    fins: [sail("back", 54, 45, 16, 3, 6), { on: "belly", from: 41, to: 28, rays: 7, edge: [[41, 0], [38, 12], [38, 12], [32, 5], [26, 3], [26, 3], [28, 0]] }, sail("belly", 58, 51, 9, 3, 4)],
    paddles: [{ x: 76, v: 0.75, length: 14, width: 5, angle: 0.35 }],
    head: 78, eye: { x: 89.5, v: 0.38, r: 2.2 }, mouth: { to: 88, v: 0.32, drop: 4.5, open: 5 }, scales: 4.5,
    marks: [{ kind: "line", v: 0.5, from: 76, to: 22, width: 0.9, alpha: 0.6 }],
  },
  sum: {
    back: [[100, 2], [98, -2.5], [90, -6.5], [78, -9], [62, -8.5], [40, -5.5], [14, -2.5]],
    belly: [[100, 2], [97, 6.5], [88, 10], [70, 13], [54, 9], [34, 5], [14, 2.5]],
    tail: fan(14, 3, 7.5),
    fins: [
      { on: "back", from: 68, to: 63, rays: 3, edge: [[68, 0], [65, 7], [61, 7], [63, 0]] },
      { on: "belly", from: 54, to: 14, rays: 22, edge: [[54, 0], [50, 5.5], [34, 6.5], [18, 5], [12, 3], [14, 0]] },
      sail("belly", 62, 57, 6, 3, 4),
    ],
    paddles: [{ x: 75, v: 0.72, length: 13, width: 7.5, angle: 0.5 }],
    head: 76, eye: { x: 91, v: 0.27, r: 1.4 }, mouth: { to: 87, v: 0.48, drop: 1.5, open: 7 },
    marks: [{ kind: "spots", count: 34, x: [18, 80], v: [0.05, 0.66], r: 3, alpha: 0.42 }],
    barbels: [[[95, -1], [99, -11], [90, -20]], [[93, 8], [92, 13], [87, 18]], [[89, 9.5], [88, 14], [83, 16]]],
    swim: { waves: 0.9, amp: 6 },
  },
  "szczupak-widmo": {
    ...PIKE,
    tail: [[23, -3.6], [12, -10], [-3, -19], [-3, -19], [5, -9], [-6, -6], [-6, -6], [7, -1], [-5, 6], [-5, 6], [6, 8], [-2, 19], [-2, 19], [13, 10], [23, 3.6]],
    fins: [
      { on: "back", from: 40, to: 24, rays: 6, edge: [[40, 0], [34, 13], [28, 17], [28, 17], [28, 10], [19, 14], [19, 14], [21, 7], [13, 6], [13, 6], [24, 0]] },
      { on: "belly", from: 38, to: 24, rays: 6, edge: [[38, 0], [33, 11], [26, 15], [26, 15], [27, 8], [17, 11], [17, 11], [24, 0]] },
      { on: "belly", from: 60, to: 52, rays: 4, edge: [[60, 0], [54, 9], [45, 14], [45, 14], [49, 6], [43, 6], [43, 6], [52, 0]] },
    ],
    paddles: [{ x: 73, v: 0.8, length: 15, width: 5, angle: 0.6 }],
    head: 74, eye: { x: 86.5, v: 0.22, r: 2.6 }, mouth: { to: 84, v: 0.5, drop: 1, open: 6.5 },
    marks: [
      { kind: "line", v: 0.42, from: 73, to: 21, width: 1.3, ink: "light", alpha: 0.9 },
      { kind: "bars", at: every(69, 30, 10), from: 0.16, to: 0.82, width: 1.2, lean: -5, ink: "light", alpha: 0.75 },
    ],
    swim: { waves: 1, amp: 6 }, glow: true, alpha: 0.88,
  },

  // Głębina
  sledz: {
    back: [[100, -1], [97, -3], [87, -6.5], [68, -9], [50, -8.5], [32, -5.5], [19, -2.8]],
    belly: [[100, -1], [95, 3.5], [84, 7.5], [62, 10.5], [42, 7.5], [19, 2.8]],
    tail: fork(19, 2.8, 14, 12, 0),
    fins: [sail("back", 56, 45, 8, 1, 6), sail("belly", 34, 23, 4, 1, 6), sail("belly", 50, 46, 5, 2, 3)],
    paddles: [{ x: 78, v: 0.8, length: 9, width: 3.5, angle: 0.3 }],
    head: 79, eye: { x: 90, v: 0.4, r: 3 }, mouth: { to: 93, v: 0.3, drop: 3.5, open: 3 }, scales: 5,
  },
  makrela: {
    back: [[100, 0], [96, -3], [84, -7], [66, -9], [48, -7.5], [28, -3], [18, -1.6]],
    belly: [[100, 0], [95, 3], [82, 7], [64, 9], [46, 7], [28, 3], [18, 1.6]],
    tail: fork(18, 1.8, 14, 14, 3),
    fins: [
      sail("back", 70, 58, 9, 0, 6), sail("back", 46, 38, 6, 1, 5), sail("belly", 44, 36, 6, 1, 5),
      ...[34, 30, 26, 22].flatMap((x): Fin[] => (["back", "belly"] as const).map((on) => ({ on, from: x + 1.6, to: x, edge: [[x + 1.6, 0], [x - 1.6, 2.6], [x - 1.6, 2.6], [x, 0]] }))),
    ],
    paddles: [{ x: 77, v: 0.45, length: 9, width: 4, angle: 0.1 }],
    head: 79, eye: { x: 90, v: 0.42, r: 2.6 }, mouth: { to: 90, v: 0.52, drop: 1, open: 4 },
    marks: [{ kind: "bars", at: every(76, 24, 14), from: 0, to: 0.46, width: 1.9, wave: 1.7, lean: -1 }],
    swim: { waves: 0.9, amp: 5 },
  },
  fladra: {
    back: [[100, -2], [97, -6], [88, -12], [72, -21], [56, -23], [36, -14], [20, -5]],
    belly: [[100, -2], [96, 3], [86, 11], [70, 19], [54, 21], [36, 14], [20, 5]],
    tail: fan(20, 5, 10),
    fins: [
      { on: "back", from: 92, to: 24, rays: 24, edge: [[92, 0], [80, 4], [58, 8], [38, 7], [26, 3], [24, 0]] },
      { on: "belly", from: 80, to: 24, rays: 20, edge: [[80, 0], [70, 5], [54, 8], [38, 7], [26, 3], [24, 0]] },
    ],
    paddles: [{ x: 76, v: 0.52, length: 12, width: 5, angle: 0.15 }],
    head: 80, eye: { x: 91, v: 0.34, r: 2.5 }, eye2: { x: 86, v: 0.16 }, mouth: { to: 95, v: 0.6, drop: 2, open: 3 },
    marks: [{ kind: "spots", count: 17, x: [26, 78], v: [0.1, 0.9], r: 2.2 }],
    swim: { waves: 1.1, amp: 5 },
  },
  dorsz: {
    back: [[100, 0], [97, -4], [88, -9], [72, -13], [56, -12], [36, -7], [18, -3.4]],
    belly: [[100, 0], [96, 5.5], [84, 11], [66, 14], [48, 10], [32, 6], [18, 3.4]],
    tail: [[22, -3.4], [10, -8], [2, -10], [2, -10], [3, 0], [2, 10], [2, 10], [10, 8], [22, 3.4]],
    fins: [
      { on: "back", from: 72, to: 59, rays: 6, edge: [[72, 0], [67, 11], [62, 10], [57, 4], [59, 0]] },
      { on: "back", from: 56, to: 40, rays: 7, edge: [[56, 0], [51, 9.5], [44, 8], [38, 3], [40, 0]] },
      { on: "back", from: 37, to: 24, rays: 6, edge: [[37, 0], [33, 8], [27, 7], [22, 3], [24, 0]] },
      { on: "belly", from: 56, to: 41, rays: 7, edge: [[56, 0], [51, 8], [44, 7], [39, 3], [41, 0]] },
      { on: "belly", from: 37, to: 25, rays: 5, edge: [[37, 0], [33, 7], [27, 6], [23, 2], [25, 0]] },
      sail("belly", 76, 71, 7, 2, 4),
    ],
    paddles: [{ x: 74, v: 0.6, length: 12, width: 6, angle: 0.3 }],
    head: 76, eye: { x: 89, v: 0.34, r: 2.8 }, mouth: { to: 89, v: 0.6, drop: 1.5, open: 5.5 },
    marks: [
      { kind: "spots", count: 46, x: [22, 84], v: [0.06, 0.6], r: 1.7, alpha: 0.6 },
      { kind: "line", v: 0.4, from: 76, to: 20, width: 1.6, ink: "belly" },
    ],
    barbels: [[[93, 8], [93, 11], [91, 13]]],
  },
  belona: {
    back: [[100, -0.3], [94, -0.9], [82, -1.6], [77, -3.4], [66, -4.6], [46, -4.6], [28, -3.2], [16, -1.8]],
    belly: [[100, -0.3], [94, 0.5], [82, 1.2], [77, 3], [64, 4.4], [46, 4.4], [28, 3.2], [16, 1.8]],
    tail: fork(16, 1.8, 9.5, 9, 1),
    fins: [sail("back", 34, 20, 7, 0, 8), sail("belly", 36, 20, 7, 0, 8), sail("belly", 50, 46, 4, 2, 3)],
    paddles: [{ x: 68, v: 0.5, length: 8, width: 3.2, angle: 0.15 }],
    head: 70, eye: { x: 77, v: 0.42, r: 2.2 }, mouth: { to: 80, v: 0.58, drop: 0, open: 4 },
    marks: [{ kind: "line", v: 0.42, from: 70, to: 18, width: 0.9, alpha: 0.7 }],
    swim: { waves: 1.2, amp: 4 },
  },
  halibut: {
    back: [[100, 0], [97, -3.5], [87, -8], [70, -12], [52, -14.5], [34, -8], [17, -3]],
    belly: [[100, 0], [96, 4], [86, 8], [70, 11.5], [52, 14.5], [34, 8], [17, 3]],
    tail: [[21, -3], [10, -9], [0, -14], [0, -14], [5, 0], [0, 14], [0, 14], [10, 9], [21, 3]],
    fins: [
      { on: "back", from: 86, to: 25, rays: 22, edge: [[86, 0], [72, 3], [52, 9], [52, 9], [38, 5], [25, 1.5], [25, 0]] },
      { on: "belly", from: 78, to: 25, rays: 20, edge: [[78, 0], [68, 3], [52, 9], [52, 9], [38, 5], [25, 1.5], [25, 0]] },
    ],
    paddles: [{ x: 76, v: 0.5, length: 12, width: 5, angle: 0.1 }],
    head: 79, eye: { x: 91, v: 0.42, r: 2.1 }, eye2: { x: 87.5, v: 0.18 }, mouth: { to: 91, v: 0.7, drop: 1.5, open: 5 },
    marks: [{ kind: "spots", count: 20, x: [26, 80], v: [0.08, 0.92], r: 2.8, alpha: 0.3 }],
    swim: { waves: 1, amp: 5 },
  },
  miecznik: {
    back: [[104, 0.6], [90, -0.6], [76, -1.6], [71, -4.6], [62, -8.2], [48, -8], [30, -4], [16, -1.6]],
    belly: [[104, 0.6], [90, 1.2], [76, 1.8], [71, 4.6], [60, 7.4], [46, 7], [30, 4], [16, 1.6]],
    tail: fork(16, 1.8, 21, 14, 1),
    fins: [
      { on: "back", from: 63, to: 52, rays: 6, edge: [[63, 0], [58, 12], [51, 20], [51, 20], [53, 8], [48, 1], [52, 0]] },
      { on: "back", from: 23, to: 20, edge: [[23, 0], [20, 3], [18, 3], [20, 0]] },
      { on: "belly", from: 39, to: 31, rays: 4, edge: [[39, 0], [34, 8], [30, 11], [30, 11], [31, 4], [29, 0.5], [31, 0]] },
    ],
    paddles: [{ x: 61, v: 0.82, length: 17, width: 4.5, angle: 0.75 }],
    head: 62, eye: { x: 70, v: 0.42, r: 2.3 }, mouth: { to: 68, v: 0.72, drop: 0.5, open: 2.4 },
    marks: [{ kind: "line", v: 0.56, from: 61, to: 18, width: 0.8, ink: "light", alpha: 0.4 }],
    swim: { waves: 0.7, amp: 5 },
  },
  latimeria: {
    back: [[100, 1], [97, -4.5], [88, -9.5], [72, -13], [54, -13], [34, -11], [18, -8.5]],
    belly: [[100, 1], [96, 6.5], [84, 11], [64, 13.5], [44, 12], [30, 10.5], [18, 8.5]],
    tail: [[24, -8.5], [15, -15], [7, -14], [6, -7], [4, -3.5], [-4, -3.5], [-6, 0], [-4, 3.5], [4, 3.5], [6, 7], [7, 14], [15, 15], [24, 8.5]],
    fins: [
      { on: "back", from: 70, to: 60, rays: 6, edge: [[70, 0], [66, 11], [66, 11], [59, 11], [56, 5], [60, 0]] },
      // Mięsiste płetwy na trzonkach, jak nogi.
      { on: "back", from: 45, to: 39, rays: 4, edge: [[45, 0], [43, 5], [44, 9], [37, 14], [31, 10], [35, 5], [39, 0]] },
      { on: "belly", from: 42, to: 36, rays: 4, edge: [[42, 0], [40, 5], [41, 9], [34, 14], [28, 10], [32, 5], [36, 0]] },
      { on: "belly", from: 63, to: 57, rays: 4, edge: [[63, 0], [61, 5], [62, 9], [55, 14], [49, 10], [53, 5], [57, 0]] },
    ],
    paddles: [{ x: 76, v: 0.66, length: 17, width: 8, angle: 0.7, stalk: true }],
    head: 76, eye: { x: 89, v: 0.34, r: 2.9 }, mouth: { to: 90, v: 0.58, drop: 2, open: 5 }, scales: 7,
    marks: [{ kind: "spots", count: 26, x: [16, 84], v: [0.08, 0.92], r: 2.1, alpha: 0.9 }],
    swim: { waves: 0.7, amp: 4 }, glow: true,
  },
};

/** Poza ryby w jednej chwili. `phase` w radianach napędza falowanie, `amp` 0 to ryba nieruchoma. */
export type FishPose = { phase: number; amp: number; gape?: number; flap?: number };
export const STILL: FishPose = { phase: 0, amp: 0 };
/** Gotowy kształt: `fill` zamyka punkty, `stroke` rysuje linię. */
export type FishShape = { points: Pt[]; paint: "fill" | "stroke"; color: string; alpha: number; width?: number; outline?: true };

const LIGHT: Ink = "light";
const inkOf = (palette: Palette, ink: Ink) => (ink === "light" ? RYBY_LOOKS.light : ink === "shade" ? RYBY_LOOKS.shade : palette[ink]);

/** Gładki profil y(x) przez punkty, bez przestrzelenia (Fritsch-Carlson). */
function profile(points: readonly Pt[]): (x: number) => number {
  const p = [...points].sort((a, b) => a[0] - b[0]);
  const slope = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0]));
  const tangent = p.map((_, i) => {
    if (i === 0) return slope[0];
    if (i === p.length - 1) return slope[i - 1];
    return slope[i - 1] * slope[i] <= 0 ? 0 : (2 * slope[i - 1] * slope[i]) / (slope[i - 1] + slope[i]);
  });
  return (x) => {
    if (x <= p[0][0]) return p[0][1];
    if (x >= p[p.length - 1][0]) return p[p.length - 1][1];
    let i = 0;
    while (x > p[i + 1][0]) i++;
    const h = p[i + 1][0] - p[i][0];
    const t = (x - p[i][0]) / h;
    const [t2, t3] = [t * t, t * t * t];
    return (2 * t3 - 3 * t2 + 1) * p[i][1] + (t3 - 2 * t2 + t) * h * tangent[i] + (3 * t2 - 2 * t3) * p[i + 1][1] + (t3 - t2) * h * tangent[i + 1];
  };
}

/** Krzywa przez punkty; powtórzony punkt zostaje ostrym rogiem. */
function smooth(points: readonly Pt[], steps = 6): Pt[] {
  const out: Pt[] = [points[0]];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    if (b[0] === c[0] && b[1] === c[1]) continue;
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      const at = (n: 0 | 1) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t);
      out.push([at(0), at(1)]);
    }
  }
  return out;
}

const mix = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const oval = (x: number, y: number, rx: number, ry = rx, n = 14): Pt[] => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * rx, y + Math.sin((i / n) * Math.PI * 2) * ry]);
/** Równomierne, powtarzalne rozrzucenie znaków, bez losowania. */
const scatter = (i: number, step: number) => (0.5 + i * step) % 1;

type Part = { points: Pt[]; paint: "fill" | "stroke"; ink: Ink | "gape"; alpha?: number; width?: number; outline?: true; pivot?: Pt };

/** Nieruchome kształty gatunku, od spodu; liczone raz. */
function build(look: Look): Part[] {
  const top = profile(look.back);
  const bottom = profile(look.belly);
  const [nose, end] = [look.back[0][0], look.back[look.back.length - 1][0]];
  const at = (x: number, v: number): Pt => [x, top(x) + (bottom(x) - top(x)) * v];
  const parts: Part[] = [];
  const rays = (base: (t: number) => Pt, edge: Pt[], count: number) => {
    for (let i = 1; i <= count; i++) {
      const t = i / (count + 1);
      const tip = edge[Math.round(t * (edge.length - 1))];
      parts.push({ points: [base(t), mix(base(t), tip, 0.86)], paint: "stroke", ink: "shade", alpha: 0.3, width: 0.55 });
    }
  };
  const fin = (edge: Pt[], base: (t: number) => Pt, count: number, ink: Ink = "fin") => {
    parts.push({ points: [...edge, base(1), base(0)], paint: "fill", ink, outline: true });
    rays(base, edge, count);
  };

  const tailEdge = smooth(look.tail);
  const [t0, t1] = [look.tail[0], look.tail[look.tail.length - 1]];
  fin(tailEdge, (t) => mix([t0[0] + 2, t0[1] * 0.6], [t1[0] + 2, t1[1] * 0.6], t), 9);
  for (const { on, from, to, edge, rays: count = 0, ink } of look.fins) {
    const side = on === "back" ? top : bottom;
    const up = on === "back" ? -1 : 1;
    const deep = (x: number) => Math.min(2, (bottom(x) - top(x)) * 0.3);
    fin(smooth(edge).map(([x, h]) => [x, side(x) + up * h]), (t) => [from + (to - from) * t, side(from + (to - from) * t) - up * deep(from + (to - from) * t)], count, ink);
  }

  // Gęściej przy pysku, gdzie obrys szybko skręca.
  const along = (from: number, to: number, n: number) => Array.from({ length: n + 1 }, (_, i) => from + (to - from) * (i / n) ** 1.7);
  const spine = along(nose, end, 44);
  // Ciało wchodzi w ogon łukiem, a nie prostym cięciem.
  const cap = (v0: number, v1: number): Pt[] =>
    [0.2, 0.4, 0.6, 0.8].map((t) => {
      const v = v0 + (v1 - v0) * t;
      return [end - (bottom(end) - top(end)) * 0.55 * Math.sqrt(1 - (2 * v - 1) ** 2), at(end, v)[1]];
    });
  const band = (v0: number, v1: number): Pt[] => [...spine.map((x) => at(x, v0)), ...cap(v0, v1), ...[...spine].reverse().map((x) => at(x, v1))];
  for (const [from, mid, tip] of look.barbels ?? []) parts.push({ points: smooth([from, mid, tip], 8), paint: "stroke", ink: "fin", width: 1.3, outline: true });
  parts.push({ points: band(0, 1), paint: "fill", ink: "side", outline: true });
  parts.push({ points: band(0, 0.4), paint: "fill", ink: "back", alpha: 0.5 });
  parts.push({ points: band(0, 0.24), paint: "fill", ink: "back" });
  parts.push({ points: band(0.62, 1), paint: "fill", ink: "belly", alpha: 0.5 });
  parts.push({ points: band(0.78, 1), paint: "fill", ink: "belly" });

  if (look.scales) {
    const size = look.scales;
    const tall = Math.max(...spine.map((x) => bottom(x) - top(x)));
    const rows = Math.max(3, Math.round(tall / (size * 0.72)));
    for (let r = 1; r < rows; r++)
      for (let x = look.head - size * (r % 2 ? 0.9 : 1.4); x > end + 3; x -= size) {
        const v = r / rows;
        const reach = 0.5 / rows;
        parts.push({ points: smooth([at(x, v - reach), at(x - size * 0.45, v), at(x, v + reach)], 3), paint: "stroke", ink: "shade", alpha: 0.24, width: 0.6 });
      }
  }
  for (const mark of look.marks ?? []) {
    const { ink = "mark", alpha = 1 } = mark;
    if (mark.kind === "line") parts.push({ points: along(mark.from, mark.to, 20).map((x) => at(x, mark.v)), paint: "stroke", ink, alpha, width: mark.width });
    else if (mark.kind === "spots")
      for (let i = 0; i < mark.count; i++) {
        const [x, y] = at(mark.x[0] + (mark.x[1] - mark.x[0]) * scatter(i, 0.7549), mark.v[0] + (mark.v[1] - mark.v[0]) * scatter(i, 0.5698));
        const r = mark.r * (0.75 + 0.5 * scatter(i, 0.618));
        parts.push({ points: oval(x, y, r * 1.15, r * 0.85, 10), paint: "fill", ink, alpha });
      }
    else
      for (const x of mark.at) {
        const { from, to, width, lean = 0, wave = 0 } = mark;
        const n = 8;
        const edge = (side: 1 | -1) =>
          Array.from({ length: n + 1 }, (_, i): Pt => {
            const t = i / n;
            // Pręga zwęża się ku brzuchowi.
            return at(x + lean * t * 2 + Math.sin(t * Math.PI * 2) * wave + (side * width * (1 - t * 0.7)) / 2, from + (to - from) * t);
          });
        parts.push({ points: [...edge(1), ...edge(-1).reverse()], paint: "fill", ink, alpha });
      }
  }
  const shine = along(look.head, end + 6, 24);
  parts.push({ points: [...shine.map((x) => at(x, 0.27)), ...[...shine].reverse().map((x, i) => at(x, 0.27 + 0.09 * Math.sin((Math.PI * i) / 24)))], paint: "fill", ink: LIGHT, alpha: 0.3 });
  parts.push({ points: band(0.91, 1), paint: "fill", ink: "shade", alpha: 0.2 });
  parts.push({ points: smooth([at(look.head + 1.5, 0.12), at(look.head - 1.5, 0.5), at(look.head + 2, 0.9)]), paint: "stroke", ink: "shade", alpha: 0.42, width: 1 });

  const lip = at(nose - 0.4, look.mouth.v);
  const corner = at(look.mouth.to, look.mouth.v);
  const jaw: Pt = [corner[0], corner[1] + look.mouth.drop];
  parts.push({ points: [lip, jaw], paint: "stroke", ink: "shade", alpha: 0.6, width: 0.9 });
  parts.push({ points: [lip, jaw], paint: "fill", ink: "gape", width: look.mouth.open });

  for (const { x, v } of look.eye2 ? [look.eye2, look.eye] : [look.eye]) {
    const [ex, ey] = at(x, v);
    const r = look.eye.r;
    parts.push({ points: oval(ex, ey, r), paint: "fill", ink: "eye" }, { points: oval(ex + r * 0.1, ey, r * 0.6), paint: "fill", ink: "shade" }, { points: oval(ex + r * 0.3, ey - r * 0.3, r * 0.24, undefined, 8), paint: "fill", ink: LIGHT });
  }
  for (const { x, v, length: l, width: w, angle, stalk } of look.paddles ?? []) {
    const pivot = at(x, v);
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const place = ([dx, dy]: Pt): Pt => [pivot[0] - dx * c + dy * s, pivot[1] + dx * s + dy * c];
    const edge = stalk ? smooth([[0, -w * 0.25], [l * 0.4, -w * 0.25], [l * 0.7, -w * 0.6], [l, 0], [l * 0.7, w * 0.6], [l * 0.4, w * 0.25], [0, w * 0.25]]) : smooth([[0, -w * 0.2], [l * 0.5, -w * 0.5], [l, -w * 0.15], [l * 0.85, w * 0.4], [l * 0.4, w * 0.45], [0, w * 0.2]]);
    parts.push({ points: edge.map(place), paint: "fill", ink: "fin", pivot });
    parts.push({ points: edge.map(place), paint: "stroke", ink: "shade", alpha: 0.35, width: 0.6, pivot });
    for (const k of [-0.22, 0, 0.22]) parts.push({ points: [place([l * (stalk ? 0.45 : 0.15), k * w * 0.4]), place([l * 0.82, k * w])], paint: "stroke", ink: "shade", alpha: 0.3, width: 0.5, pivot });
  }
  return parts;
}

const cache = new Map<RybySpeciesId, Part[]>();
const partsOf = (id: RybySpeciesId) => {
  let parts = cache.get(id);
  if (!parts) cache.set(id, (parts = build(LOOKS[id])));
  return parts;
};

/** Kształty gatunku w danej pozie, w kolejności rysowania. */
export function fishShapes(id: RybySpeciesId, pose: FishPose = STILL, silhouette?: string): FishShape[] {
  const palette = RYBY_LOOKS[id];
  const look = LOOKS[id];
  const { waves = 0.75, amp = 4.5, rest = 0 } = look.swim ?? {};
  const k = (waves * Math.PI * 2) / 100;
  // Oś ciała: fala idzie od głowy do ogona i rośnie po drodze; węgorz jest wygięty także w bezruchu.
  const axis = (x: number) => {
    const u = (100 - x) / 100;
    const grow = 0.06 + 0.94 * Math.max(0, u) ** 1.7;
    return amp * pose.amp * grow * Math.sin(k * (100 - x) - pose.phase) + rest * 0.55 * Math.sin(k * (100 - x) + 0.4);
  };
  // Ogon macha też „do nas i od nas”: skraca się, gdy fala go mija.
  const swish = 1 - 0.16 * Math.min(1, pose.amp) * (0.5 + 0.5 * Math.cos(pose.phase));
  const tailAt = look.back[look.back.length - 1][0];
  const bend = ([x0, y]: Pt): Pt => {
    const x = x0 < tailAt ? tailAt - (tailAt - x0) * swish : x0;
    const slope = Math.atan((axis(x + 1) - axis(x - 1)) / 2);
    return [x - y * Math.sin(slope), axis(x) + y * Math.cos(slope)];
  };
  const flap = (pose.flap ?? 0) * 0.5;
  const shapes: FishShape[] = [];
  for (const part of partsOf(id)) {
    if (silhouette && !part.outline) continue;
    let { points } = part;
    if (part.ink === "gape") {
      const open = (pose.gape ?? 0) * (part.width ?? 0);
      if (open < 0.2) continue;
      const [lip, jaw] = points;
      points = smooth([[lip[0] + 1, lip[1] - open * 0.45], jaw, jaw, [lip[0] + 0.5, lip[1] + open * 0.55]], 4);
    } else if (part.pivot && flap) {
      const [px, py] = part.pivot;
      const [c, s] = [Math.cos(flap), Math.sin(flap)];
      points = points.map(([x, y]) => [px + (x - px) * c + (y - py) * s, py - (x - px) * s + (y - py) * c]);
    }
    shapes.push({
      points: points.map(bend),
      paint: part.paint,
      color: silhouette ?? inkOf(palette, part.ink === "gape" ? "shade" : part.ink),
      alpha: silhouette ? 1 : (part.alpha ?? 1) * (look.alpha ?? 1),
      ...(part.paint === "stroke" && { width: part.width }),
    });
  }
  return shapes;
}

/** Rysuje rybę wokół środka (50, 0) w jednostkach gatunku; skalę i obrót ustawia wywołujący. */
export function paintFish(c: CanvasRenderingContext2D, id: RybySpeciesId, pose: FishPose, silhouette?: string) {
  const alpha = c.globalAlpha;
  c.lineCap = "round";
  c.lineJoin = "round";
  for (const { points, paint, color, alpha: own, width } of fishShapes(id, pose, silhouette)) {
    c.globalAlpha = alpha * own;
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    if (paint === "fill") {
      c.closePath();
      c.fillStyle = color;
      c.fill();
    } else {
      c.strokeStyle = color;
      c.lineWidth = width ?? 1;
      c.stroke();
    }
  }
  c.globalAlpha = alpha;
}

/** Pole rysunku SVG: ryba ma 100 jednostek, a zapas mieści wąsy suma, welon i miecz. */
export const FISH_BOX = { x: -11, y: -40, width: 122, height: 80 } as const;

/** Ścieżka SVG tego samego kształtu. */
export const pathOf = ({ points, paint }: FishShape) => `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}${paint === "fill" ? "Z" : ""}`;

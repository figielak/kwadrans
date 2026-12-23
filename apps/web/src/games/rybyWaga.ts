import { RYBY_CARD, RYBY_KIT, RYBY_SHOP } from "./colors.ts";
import type { RybyInk } from "./rybyDraw.ts";
import type { DialMark } from "./rybyZawodyShow.ts";

// Waga portowa na canvasie: tarcza ze wskazówką, znaki rywali i belka na ryby.

type C = CanvasRenderingContext2D;
type Spot = { x: number; y: number };
/** Skala zaczyna się w lewym dolnym rogu tarczy i idzie górą na prawo. */
const START = Math.PI * 0.8;
const SWEEP = Math.PI * 1.4;
const TICKS = 28;
const TAG = 11;
/** Ile px od brzegu tarczy stoi podpis: na zewnątrz albo w środku. */
const LANE = [18, -30] as const;
/** Podpis miniętego rywala podskakuje. */
const POP_S = 0.25;

const line = (c: C, from: Spot, to: Spot, width: number, color: string) => {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(from.x, from.y);
  c.lineTo(to.x, to.y);
  c.stroke();
};
const disc = (c: C, { x, y }: Spot, r: number, color: string) => {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
};

/** Wskazówka na sprężynie: dogania cel, lekko go mija i staje dokładnie na nim. */
export function createNeedle() {
  let speed = 0;
  const needle = {
    at: 0,
    follow(goal: number, dt: number, jump = false) {
      if (jump) {
        needle.at = goal;
        speed = 0;
        return;
      }
      // Krótkie kroki, bo po dłuższej klatce sprężyna by się rozbujała.
      for (let left = dt / 1000; left > 0; left -= 0.008) {
        const s = Math.min(left, 0.008);
        speed += ((goal - needle.at) * 90 - speed * 12) * s;
        needle.at += speed * s;
      }
      if (Math.abs(goal - needle.at) < 0.0005 && Math.abs(speed) < 0.005) needle.follow(goal, 0, true);
    },
  };
  return needle;
}

type Dial = {
  center: Spot;
  r: number;
  /** Wskazówka i moje wcześniejsze najlepsze podejście, 0-1. */
  value: number;
  best: number | null;
  max: number;
  marks: readonly DialMark[];
  /** Ile sekund temu wskazówka minęła rywala; null, gdy jeszcze nie. */
  passed: (mark: number) => number | null;
};

export function drawScale(c: C, width: number, rail: number, { center, r, value, best, max, marks, passed }: Dial, ink: RybyInk) {
  const on = (part: number, radius: number): Spot => {
    const a = START + SWEEP * Math.max(-0.02, Math.min(1.02, part));
    return { x: center.x + Math.cos(a) * radius, y: center.y + Math.sin(a) * radius };
  };
  c.save();
  c.lineCap = "round";
  // Belka pod dachem, pręt i ramię z hakami.
  c.fillStyle = RYBY_KIT.wood;
  c.fillRect(-20, -20, width + 40, 32);
  c.fillStyle = RYBY_KIT.woodDark;
  c.fillRect(-20, 12, width + 40, 5);
  line(c, { x: center.x, y: 16 }, { x: center.x, y: rail }, 9, RYBY_KIT.steelDark);
  line(c, { x: 34, y: rail }, { x: width - 34, y: rail }, 9, RYBY_KIT.steelDark);
  line(c, { x: 34, y: rail - 2 }, { x: width - 34, y: rail - 2 }, 3, RYBY_KIT.steel);

  disc(c, center, r + 8, RYBY_SHOP.shade);
  disc(c, center, r, RYBY_CARD.paper);
  for (let i = 0; i <= TICKS; i++) {
    const long = i % 4 === 0;
    line(c, on(i / TICKS, r - 5), on(i / TICKS, r - (long ? 14 : 10)), long ? 2.5 : 1.5, long ? RYBY_CARD.ink : RYBY_CARD.edge);
  }
  // Moje wcześniejsze najlepsze: czerwony klin na brzegu.
  if (best !== null) line(c, on(best, r - 3), on(best, r - 17), 6, RYBY_CARD.stamp);

  c.textAlign = "center";
  c.textBaseline = "middle";
  marks.forEach(({ label, points, lane }, i) => {
    const part = points / max;
    const since = passed(i);
    const color = since === null ? ink.bg : ink.success;
    line(c, on(part, r + 6), on(part, r - 6), 4, color);
    if (lane === null) return;
    const spot = on(part, r + LANE[lane]);
    const pop = since === null ? 1 : 1 + 0.45 * Math.sin(Math.PI * Math.min(1, since / POP_S));
    disc(c, spot, TAG * pop, color);
    c.fillStyle = since === null ? ink.text : ink.bg;
    c.font = `700 ${12 * pop}px ${ink.font}`;
    c.fillText(label, spot.x, spot.y + 1);
  });

  line(c, on(value, -14), on(value, r - 12), 5, RYBY_CARD.stamp);
  disc(c, center, 8, RYBY_CARD.ink);
  disc(c, center, 3, RYBY_CARD.edge);
  c.restore();
}

// Przeszkody i budowa toru Wyścigu kurczaków jako zwykłe dane. Odległości w tysięcznych jednostki, czas w tyknięciach (ZASADY-GIER.md §17).
// `back` to miejsce powrotu po wpadce.

export interface Water {
  from: number;
  to: number;
  back: number;
  /** Przerwa w moście: rysuje się jak dziura, działa jak woda. */
  gap?: boolean;
}
export interface Log {
  at: number;
  half: number;
  sway: number;
  cycle: number;
  offset: number;
}
export interface Fence {
  at: number;
  depth: number;
  back: number;
}
export interface Hammer {
  at: number;
  depth: number;
  cycle: number;
  closed: number;
  offset: number;
  back: number;
}
export interface Pad {
  at: number;
  half: number;
}
export interface Bridge {
  from: number;
  to: number;
  back: number;
}

/** Tor gotowy do biegu, policzony z `Track`. */
export interface Course {
  length: number;
  waters: Water[];
  logs: Log[];
  fences: Fence[];
  hammers: Hammer[];
  pads: Pad[];
  grains: number[];
  bridge: Bridge | null;
}

/** Tor w stanie gry; most jest ostatni. */
export interface Track {
  sections: { id: string; level: number; offset: number }[];
}

const UNIT = 1000;
export const START = 30 * UNIT;
export const SECTION = 130 * UNIT;
export const FINAL = "most";
const FINAL_LENGTH = 160 * UNIT;
export const LEVELS = 3;

interface Section {
  cycle: number;
  build(level: number, offset: number): Partial<Course>;
}

const CYCLE = { log: 240, hammer: 120 };

/** Liczby jak w tabeli zasad, w jednostkach; na tysięczne zamienia je `courseOf`. */
export const SECTIONS: Record<string, Section> = {
  rzeka: {
    cycle: 1,
    build: (l) => ({ waters: [{ from: 40, to: 40 + [16, 20, 24][l], back: 24 }, { from: 90, to: 90 + [18, 22, 26][l], back: 76 }], grains: [88] }),
  },
  klody: {
    cycle: CYCLE.log,
    build: (l, offset) => {
      const log = { half: [8, 7, 6][l], sway: [3, 5, 7][l], cycle: CYCLE.log };
      return { waters: [{ from: 35, to: 105, back: 20 }], logs: [{ ...log, at: 54, offset }, { ...log, at: 82, offset: offset + 80 }] };
    },
  },
  plotki: {
    cycle: 1,
    build: (l) => {
      const step = [24, 20, 18][l];
      return { fences: Array.from({ length: 3 + l }, (_, i) => ({ at: 34 + i * step, depth: 2, back: 22 + i * step })), grains: [34 + step + 9] };
    },
  },
  mlot: {
    cycle: CYCLE.hammer,
    build: (l, offset) => ({
      hammers: (l ? [45, 90] : [70]).map((at, i) => ({ at, depth: 10, cycle: CYCLE.hammer, closed: [60, 70, 78][l], offset: offset + 60 * i, back: at - 15 })),
    }),
  },
  trampolina: {
    cycle: 1,
    build: (l) => {
      const half = [6, 5, 4][l];
      return { pads: [{ at: 46, half }], waters: [{ from: 46 + half, to: 108, back: 24 }] };
    },
  },
  [FINAL]: {
    cycle: 1,
    build: (l) => {
      const gaps = [[13, 17, 21], [14, 19, 24], [15, 21, 27]][l];
      const waters: Water[] = [];
      let at = 40;
      for (const gap of gaps) {
        waters.push({ from: at, to: at + gap, back: 10, gap: true });
        at += gap + 16;
      }
      const last = waters[waters.length - 1];
      return { waters, grains: [last.from - 2], bridge: { from: 20, to: last.to, back: 10 } };
    },
  },
};

export const cycleOf = (id: string) => SECTIONS[id].cycle;

/** Pola, które są odległościami; reszta to tyknięcia. */
const DISTANCES = new Set(["from", "to", "back", "at", "half", "sway", "depth"]);
const place = <T extends object>(o: T, shift: number): T =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, DISTANCES.has(k) ? v * UNIT + (k === "half" || k === "sway" || k === "depth" ? 0 : shift) : v])) as T;

/** Liczy tor z zapisu w stanie. */
export function courseOf({ sections }: Track, start = START): Course {
  const course: Course = { length: start, waters: [], logs: [], fences: [], hammers: [], pads: [], grains: [], bridge: null };
  for (const { id, level, offset } of sections) {
    const part = SECTIONS[id].build(level, offset);
    const from = course.length;
    for (const w of part.waters ?? []) course.waters.push(place(w, from));
    for (const l of part.logs ?? []) course.logs.push(place(l, from));
    for (const f of part.fences ?? []) course.fences.push(place(f, from));
    for (const h of part.hammers ?? []) course.hammers.push(place(h, from));
    for (const p of part.pads ?? []) course.pads.push(place(p, from));
    for (const g of part.grains ?? []) course.grains.push(g * UNIT + from);
    if (part.bridge) course.bridge = place(part.bridge, from);
    course.length += id === FINAL ? FINAL_LENGTH : SECTION;
  }
  return course;
}

export const isClosed = (h: Hammer, tick: number) => (tick + h.offset) % h.cycle < h.closed;

/** Środek kłody w tyknięciu: równo tam i z powrotem. */
export function logAt(log: Log, tick: number): number {
  const half = log.cycle / 2;
  const phase = (tick + log.offset) % log.cycle;
  return log.at - log.sway + Math.floor((2 * log.sway * (phase < half ? phase : log.cycle - phase)) / half);
}

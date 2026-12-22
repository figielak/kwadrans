// Przeszkody i budowa toru Wyścigu kurczaków jako zwykłe dane. Odległości w tysięcznych jednostki, czas w tyknięciach (ZASADY-GIER.md §16).

/** Strefa z cyklem: zamknięta, gdy (tyknięcie + offset) mod cycle < closed. Trafiony ląduje środkiem w `at - knock`. `kind` mówi ekranowi, co narysować. */
export interface Zone {
  kind: "hammer" | "gate" | "road" | "bigHammer" | "bigGate" | "highway";
  at: number;
  depth: number;
  cycle: number;
  closed: number;
  knock: number;
  offset: number;
}

export interface Ground {
  kind: "belt" | "puddle";
  from: number;
  to: number;
}

/** Tor gotowy do biegu, policzony z `Track`. */
export interface Course {
  length: number;
  zones: Zone[];
  grounds: Ground[];
}

/** Tor w stanie gry: same identyfikatory i przesunięcia, finał ostatni. */
export interface Track {
  sections: { id: string; offset: number }[];
}

interface Section {
  name: string;
  zones: Zone[];
  grounds?: Ground[];
}

const UNIT = 1000;
export const SECTION = 130 * UNIT;
export const START = 30 * UNIT;

/** Wartości jak w tabeli zasad, w jednostkach; `shift` to przesunięcie względem odcinka. */
const zone = (kind: Zone["kind"], at: number, depth: number, cycle: number, closed: number, knock: number, shift = 0): Zone => ({
  kind, at: at * UNIT, depth: depth * UNIT, cycle, closed, knock: knock * UNIT, offset: shift,
});
const ground = (kind: Ground["kind"], from: number, to: number): Ground => ({ kind, from: from * UNIT, to: to * UNIT });

export const SECTIONS: Record<string, Section> = {
  mlot: { name: "Młot", zones: [zone("hammer", 70, 10, 130, 52, 15)] },
  "dwa-mloty": { name: "Dwa młoty", zones: [zone("hammer", 45, 8, 110, 40, 14), zone("hammer", 90, 8, 110, 40, 14, 55)] },
  bramka: { name: "Bramka", zones: [zone("gate", 70, 6, 150, 75, 12)] },
  ulica: { name: "Ulica", zones: [zone("road", 60, 12, 110, 34, 17)] },
  dwupasmowka: { name: "Dwupasmówka", zones: [zone("road", 45, 12, 120, 38, 17), zone("road", 90, 12, 110, 34, 15, 30)] },
  tasmociag: { name: "Taśmociąg", zones: [zone("gate", 100, 6, 150, 75, 12)], grounds: [ground("belt", 30, 80)] },
  kaluza: { name: "Kałuża", zones: [zone("hammer", 64, 10, 130, 52, 32)], grounds: [ground("puddle", 35, 60)] },
};

export const FINALS: Record<string, Section> = {
  "wielki-mlot": { name: "Wielki młot", zones: [zone("bigHammer", 100, 12, 190, 128, 85)] },
  brama: { name: "Brama", zones: [zone("bigGate", 100, 8, 190, 130, 85)] },
  autostrada: { name: "Autostrada", zones: [zone("highway", 90, 10, 180, 106, 80), zone("highway", 102, 10, 180, 106, 80, 160)] },
};

/** Odcinki od trzeciej gonitwy. */
export const HARD_SECTIONS = ["dwupasmowka", "tasmociag"];

const sectionOf = (id: string) => SECTIONS[id] ?? FINALS[id];

export const isClosed = (zone: Zone, tick: number) => (tick + zone.offset) % zone.cycle < zone.closed;

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
/** Wspólny cykl wszystkich stref odcinka. */
export const cycleOf = (id: string) => sectionOf(id).zones.reduce((all, { cycle }) => (all * cycle) / gcd(all, cycle), 1);

/** Liczy tor z zapisu w stanie. */
export function courseOf({ sections }: Track, start = START): Course {
  const from = (i: number) => start + i * SECTION;
  return {
    length: from(sections.length),
    zones: sections.flatMap(({ id, offset }, i) => sectionOf(id).zones.map((z) => ({ ...z, at: z.at + from(i), offset: z.offset + offset }))),
    grounds: sections.flatMap(({ id }, i) => (sectionOf(id).grounds ?? []).map((g) => ({ ...g, from: g.from + from(i), to: g.to + from(i) }))),
  };
}

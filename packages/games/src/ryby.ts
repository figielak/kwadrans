import { type Rng, shuffle } from "./core.ts";

// Prototyp „Na ryby” (faza 26): same zasady holu, poza rejestrem `GAMES`.
// Hol liczy się krokami 1/60 s tylko z `+ - * /`, żeby serwer mógł go później odtworzyć z zapisu dotknięć.

export const CASTS = 10;
export const SIZES = ["small", "medium", "big"] as const;
export type Size = (typeof SIZES)[number];
export const TEMPERAMENTS = ["calm", "jerky", "diver", "stubborn"] as const;
export type Temperament = (typeof TEMPERAMENTS)[number];

/** Punkty za wyciągniętą rybę: najmniej i najwięcej dla wielkości. */
export const POINTS: Record<Size, readonly [min: number, max: number]> = { small: [10, 40], medium: [35, 70], big: [65, 100] };

export const TICKS_PER_SECOND = 60;
/** Po tylu tickach ryba ucieka. */
export const MAX_TICKS = 60 * TICKS_PER_SECOND;
/** Tyle ticków przed szarpnięciem ekran je zapowiada. */
export const JERK_WARNING = 24;
/** Tyle ticków z rzędu przy napięciu 100 zrywa żyłkę. */
export const SNAP_TICKS = 36;
/** Tyle ticków z rzędu przy napięciu 0 uwalnia rybę. */
export const SLACK_TICKS = 120;
export const MAX_TENSION = 100;
/** Odległość, od której ryba dalej nie odpływa; ekran skaluje do niej scenę. */
export const MAX_DISTANCE = 100;

const START_TENSION = 30;
/** Spadek napięcia na tick po puszczeniu. */
const LOOSEN = 2.1;
/** O tyle ryba odpływa na tick po puszczeniu. */
const SWIM = 0.03;
/** Pierwsze szarpnięcie najwcześniej po tylu tickach. */
const FIRST_JERK = 60;

/** `strength` mnoży napinanie i szarpnięcia. */
const BODY: Record<Size, { distance: number; strength: number }> = {
  small: { distance: 40, strength: 0.75 },
  medium: { distance: 65, strength: 1 },
  big: { distance: 90, strength: 1.25 },
};

/**
 * `tighten` i `reel`: napięcie i odległość na tick trzymania. `pull` i `flee`: dodatkowe napięcie i odległość na tick szarpnięcia.
 * `gap` i `ticks`: zakres przerwy między szarpnięciami (z zapowiedzią) i długości szarpnięcia.
 */
const NATURE: Record<Temperament, { tighten: number; reel: number; pull: number; flee: number; gap: readonly [number, number]; ticks: readonly [number, number] }> = {
  calm: { tighten: 0.32, reel: 0.1, pull: 4.2, flee: 0.025, gap: [340, 420], ticks: [39, 53] },
  jerky: { tighten: 0.26, reel: 0.14, pull: 5.1, flee: 0.035, gap: [120, 180], ticks: [36, 48] },
  diver: { tighten: 0.28, reel: 0.11, pull: 2.5, flee: 0.08, gap: [340, 420], ticks: [66, 90] },
  stubborn: { tighten: 0.7, reel: 0.12, pull: 3, flee: 0.015, gap: [360, 450], ticks: [52, 68] },
};

/** Mnożnik napinania dla ryby cięższej niż wędka o 0, 1, 2 i 3 klasy. */
const OVERWEIGHT = [1, 1.25, 2.5, 4];

/** Szarpnięcie od ticku `at` przez `ticks` ticków. */
export type Jerk = { at: number; ticks: number };
/**
 * Wszystko, co hol wie o rybie. `weight`: klasa, czyli poziom wędki, która ją udźwignie; bez niej pasuje każda wędka.
 * `vigor`: mnożnik siły od długości, domyślnie 1.
 */
export type HaulFish = { size: Size; temperament: Temperament; jerks: Jerk[]; weight?: number; vigor?: number };
export type Fish = HaulFish & { points: number };
export type HaulStatus = "fighting" | "landed" | "snapped" | "slack" | "timeout";
export type HaulPhase = "calm" | "warning" | "jerk";
export type Haul = {
  fish: HaulFish;
  /** Mnożnik napinania, gdy ryba jest cięższa niż wędka. */
  strain: number;
  tick: number;
  tension: number;
  distance: number;
  /** Ile ticków z rzędu napięcie wynosi 100 albo 0. */
  full: number;
  loose: number;
  status: HaulStatus;
};

export const between = ([min, max]: readonly [number, number], rng: Rng) => min + Math.floor(rng() * (max - min + 1));

export function jerkPlan(temperament: Temperament, rng: Rng): Jerk[] {
  const { gap, ticks } = NATURE[temperament];
  const jerks: Jerk[] = [];
  let at = between([FIRST_JERK, gap[1]], rng);
  while (at < MAX_TICKS) {
    const jerk = { at, ticks: between(ticks, rng) };
    jerks.push(jerk);
    at += jerk.ticks + between(gap, rng);
  }
  return jerks;
}

/** Rzuty wyprawy, w każdym po jednym cieniu każdej wielkości. Temperamenty są rozdane po równo z jednej talii. */
export function createTrip(rng: Rng): Fish[][] {
  const deck = shuffle(Array.from({ length: CASTS * SIZES.length }, (_, i) => TEMPERAMENTS[i % TEMPERAMENTS.length]), rng);
  return Array.from({ length: CASTS }, (_, cast) =>
    SIZES.map((size, i) => {
      const temperament = deck[cast * SIZES.length + i];
      return { size, temperament, points: between(POINTS[size], rng), jerks: jerkPlan(temperament, rng) };
    }),
  );
}

export function haulPhase(fish: HaulFish, tick: number): HaulPhase {
  for (const { at, ticks } of fish.jerks) {
    if (tick < at - JERK_WARNING) return "calm";
    if (tick < at) return "warning";
    if (tick < at + ticks) return "jerk";
  }
  return "calm";
}

/** `rod`: poziom wędki od 1; bez niego wędka pasuje do ryby. */
export const createHaul = (fish: HaulFish, rod = Infinity): Haul => ({
  fish,
  strain: OVERWEIGHT[Math.max(0, (fish.weight ?? 1) - rod)],
  tick: 0,
  tension: START_TENSION,
  distance: BODY[fish.size].distance,
  full: 0,
  loose: 0,
  status: "fighting",
});

/** Jeden krok 1/60 s. Po końcu holu nic nie zmienia. */
export function stepHaul(haul: Haul, holding: boolean): Haul {
  if (haul.status !== "fighting") return haul;
  const { fish, strain } = haul;
  const strength = BODY[fish.size].strength * (fish.vigor ?? 1);
  const nature = NATURE[fish.temperament];
  let tension = haul.tension + (holding ? nature.tighten * strength * strain : -LOOSEN);
  let distance = haul.distance + (holding ? -nature.reel : SWIM);
  // Luźnej żyłki ryba nie ma za co szarpnąć, więc bez trzymania hol zawsze kończy się ucieczką.
  if (haulPhase(fish, haul.tick) === "jerk" && (holding || haul.tension > 0)) {
    tension += nature.pull * strength * strain;
    distance += nature.flee * strength;
  }
  tension = Math.min(MAX_TENSION, Math.max(0, tension));
  distance = Math.min(MAX_DISTANCE, Math.max(0, distance));
  const tick = haul.tick + 1;
  const full = tension === MAX_TENSION ? haul.full + 1 : 0;
  const loose = tension === 0 ? haul.loose + 1 : 0;
  let status: HaulStatus = "fighting";
  if (distance === 0) status = "landed";
  else if (full >= SNAP_TICKS) status = "snapped";
  else if (loose >= SLACK_TICKS) status = "slack";
  else if (tick >= MAX_TICKS) status = "timeout";
  return { fish, strain, tick, tension, distance, full, loose, status };
}

/** Zapis holu: rosnące ticki, w których gracz na przemian trzyma i puszcza, od pierwszego trzymania. */
export const isHaulInput = (input: unknown): input is number[] =>
  Array.isArray(input) && input.every((tick, i) => Number.isInteger(tick) && tick >= 0 && tick < MAX_TICKS && (i === 0 || tick > input[i - 1]));

/** Cały hol z zapisu, który przeszedł `isHaulInput`. */
export function replayHaul(fish: HaulFish, input: readonly number[], rod?: number): Haul {
  let haul = createHaul(fish, rod);
  let i = 0;
  while (haul.status === "fighting") {
    if (input[i] === haul.tick) i++;
    haul = stepHaul(haul, i % 2 === 1);
  }
  return haul;
}

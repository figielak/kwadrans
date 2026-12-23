import type { Rng } from "./core.ts";
import { type HaulFish, type Jerk, jerkPlan, type Size, SIZES, type Temperament } from "./ryby.ts";

// Gatunki, sprzęt i losowanie rzutu w „Na ryby”. Zasady: ZASADY-GIER.md §19.

/** W kolejności łódek: łowisko o indeksie i otwiera łódka poziomu i + 1. */
export const WATERS = ["staw", "jezioro", "glebina"] as const;
export type Water = (typeof WATERS)[number];
export const RARITIES = ["common", "uncommon", "rare", "legendary"] as const;
export type Rarity = (typeof RARITIES)[number];
export type Medal = "bronze" | "silver" | "gold";

/** Ceny kolejnych poziomów; pierwszy ma każdy od początku. */
export const GEAR = {
  rod: [0, 450, 2600, 7500],
  float: [0, 400, 1300, 2100, 4500, 9500],
  boat: [0, 1000, 4800],
  sonar: [0, 1600, 3600, 8500],
} as const satisfies Record<string, readonly number[]>;
export type GearItem = keyof typeof GEAR;
/** Posiadane poziomy, od 1. */
export type Gear = Record<GearItem, number>;

/** Szansa gatunku w rzucie, wśród cieni jego wielkości, dla kolejnych spławików. Resztę dzielą po równo pospolite. */
export const ODDS: Record<Exclude<Rarity, "common">, readonly number[]> = {
  uncommon: [0, 0.12, 0.18, 0.18, 0.21, 0.24],
  rare: [0, 0, 0, 0.04, 0.07, 0.07],
  legendary: [0, 0, 0, 0, 0, 0.008],
};

/** Jednorazowe premie na łowisku: za nowy gatunek i za pierwszy medal danego koloru w gatunku. */
export const BONUS: Record<Water, Record<"species" | Medal, number>> = {
  staw: { species: 20, bronze: 10, silver: 20, gold: 50 },
  jezioro: { species: 100, bronze: 50, silver: 100, gold: 250 },
  glebina: { species: 300, bronze: 150, silver: 300, gold: 750 },
};
export type Bonus = { kind: "species" | Medal; coins: number };

/** `weight`: klasa, czyli poziom wędki, która udźwignie rybę. `mm` i `coins`: zakresy od najkrótszej do najdłuższej. */
type Row = {
  id: string;
  name: string;
  water: Water;
  rarity: Rarity;
  size: Size;
  temperament: Temperament;
  weight: number;
  mm: readonly [min: number, max: number];
  coins: readonly [min: number, max: number];
};

/** `id` to klucz w bazie: nigdy się nie zmienia. */
const ROWS = [
  { id: "ploc", name: "Płoć", water: "staw", rarity: "common", size: "small", temperament: "jerky", weight: 1, mm: [120, 350], coins: [6, 18] },
  { id: "karas", name: "Karaś", water: "staw", rarity: "common", size: "medium", temperament: "calm", weight: 1, mm: [150, 450], coins: [14, 34] },
  { id: "lin", name: "Lin", water: "staw", rarity: "common", size: "medium", temperament: "diver", weight: 1, mm: [200, 600], coins: [16, 36] },
  { id: "karp", name: "Karp", water: "staw", rarity: "common", size: "big", temperament: "stubborn", weight: 2, mm: [350, 1100], coins: [40, 90] },
  { id: "wzdrega", name: "Wzdręga", water: "staw", rarity: "uncommon", size: "small", temperament: "calm", weight: 1, mm: [150, 380], coins: [14, 40] },
  { id: "amur", name: "Amur", water: "staw", rarity: "uncommon", size: "big", temperament: "calm", weight: 2, mm: [500, 1200], coins: [55, 130] },
  { id: "wegorz", name: "Węgorz", water: "staw", rarity: "rare", size: "medium", temperament: "stubborn", weight: 2, mm: [400, 1200], coins: [90, 220] },
  { id: "zlota-rybka", name: "Złota Rybka", water: "staw", rarity: "legendary", size: "small", temperament: "jerky", weight: 1, mm: [80, 200], coins: [500, 1200] },

  { id: "okon", name: "Okoń", water: "jezioro", rarity: "common", size: "small", temperament: "jerky", weight: 2, mm: [150, 500], coins: [12, 36] },
  { id: "leszcz", name: "Leszcz", water: "jezioro", rarity: "common", size: "medium", temperament: "calm", weight: 2, mm: [250, 750], coins: [28, 68] },
  { id: "sandacz", name: "Sandacz", water: "jezioro", rarity: "common", size: "medium", temperament: "stubborn", weight: 2, mm: [350, 1000], coins: [32, 72] },
  { id: "szczupak", name: "Szczupak", water: "jezioro", rarity: "common", size: "big", temperament: "diver", weight: 3, mm: [450, 1300], coins: [95, 215] },
  { id: "sielawa", name: "Sielawa", water: "jezioro", rarity: "uncommon", size: "small", temperament: "calm", weight: 2, mm: [140, 320], coins: [28, 80] },
  { id: "bolen", name: "Boleń", water: "jezioro", rarity: "uncommon", size: "medium", temperament: "jerky", weight: 3, mm: [400, 900], coins: [70, 170] },
  { id: "sum", name: "Sum", water: "jezioro", rarity: "rare", size: "big", temperament: "stubborn", weight: 4, mm: [900, 2500], coins: [260, 620] },
  { id: "szczupak-widmo", name: "Szczupak Widmo", water: "jezioro", rarity: "legendary", size: "big", temperament: "diver", weight: 4, mm: [1000, 1600], coins: [1200, 2800] },

  { id: "sledz", name: "Śledź", water: "glebina", rarity: "common", size: "small", temperament: "calm", weight: 3, mm: [150, 400], coins: [22, 64] },
  { id: "makrela", name: "Makrela", water: "glebina", rarity: "common", size: "medium", temperament: "jerky", weight: 3, mm: [250, 600], coins: [60, 145] },
  { id: "fladra", name: "Flądra", water: "glebina", rarity: "common", size: "medium", temperament: "stubborn", weight: 3, mm: [200, 500], coins: [60, 145] },
  { id: "dorsz", name: "Dorsz", water: "glebina", rarity: "common", size: "big", temperament: "diver", weight: 4, mm: [400, 1500], coins: [180, 410] },
  { id: "belona", name: "Belona", water: "glebina", rarity: "uncommon", size: "small", temperament: "jerky", weight: 3, mm: [450, 950], coins: [50, 140] },
  { id: "halibut", name: "Halibut", water: "glebina", rarity: "uncommon", size: "big", temperament: "stubborn", weight: 4, mm: [700, 2500], coins: [290, 670] },
  { id: "miecznik", name: "Miecznik", water: "glebina", rarity: "rare", size: "big", temperament: "jerky", weight: 4, mm: [1500, 4500], coins: [700, 1650] },
  { id: "latimeria", name: "Latimeria", water: "glebina", rarity: "legendary", size: "medium", temperament: "stubborn", weight: 4, mm: [1200, 2000], coins: [2200, 5000] },
] as const satisfies readonly Row[];

export type SpeciesId = (typeof ROWS)[number]["id"];
export type Species = Row & { id: SpeciesId };
export const SPECIES: readonly Species[] = ROWS;

const BY_ID = new Map(SPECIES.map((species) => [species.id, species]));
export function speciesOf(id: SpeciesId): Species {
  const species = BY_ID.get(id);
  if (!species) throw new Error(`Nieznany gatunek: ${id}`);
  return species;
}

/** Ryba pod cieniem: tajna, dopóki gracz jej nie wyciągnie. */
export type HiddenFish = { species: SpeciesId; mm: number; jerks: Jerk[] };

export const isOpen = (water: Water, gear: Gear) => WATERS.indexOf(water) < gear.boat;
/** Poziom 1 to brak echosondy, każdy następny obejmuje kolejne łowisko. */
export const hasSonar = (water: Water, gear: Gear) => WATERS.indexOf(water) < gear.sonar - 1;

function drawSpecies(water: Water, size: Size, float: number, rng: Rng): Species {
  const pool = SPECIES.filter((s) => s.water === water && s.size === size);
  let roll = rng();
  for (const species of pool) {
    if (species.rarity === "common") continue;
    const chance = ODDS[species.rarity][float - 1];
    if (roll < chance) return species;
    roll -= chance;
  }
  const common = pool.filter((s) => s.rarity === "common");
  return common[Math.floor(rng() * common.length)];
}

/** Trzy ryby jednego rzutu w kolejności `SIZES`. Długość losuje się bez udziału sprzętu. */
export function drawCast(water: Water, gear: Gear, rng: Rng): HiddenFish[] {
  if (!isOpen(water, gear)) throw new Error(`Łowisko ${water} wymaga lepszej łódki`);
  return SIZES.map((size) => {
    const { id, mm: [min, max], temperament } = drawSpecies(water, size, gear.float, rng);
    const roll = rng();
    return { species: id, mm: min + Math.round(roll * roll * (max - min)), jerks: jerkPlan(temperament, rng) };
  });
}

/** Miejsce w zakresie długości gatunku: 0 to najkrótsza, 1 najdłuższa. */
export function lengthShare(id: SpeciesId, mm: number): number {
  const [min, max] = speciesOf(id).mm;
  return (mm - min) / (max - min);
}

/**
 * To, co z ryby widzi hol. Siła rośnie z długością w pięciu stopniach co 5%, a nie płynnie,
 * bo klient dostaje te liczby przed końcem holu i nie może z nich odczytać długości.
 * Pierwiastek odwraca losowanie długości, więc przeciętna ryba ma siłę 1, a hol jest tak trudny jak w strojeniu.
 */
export function haulFish({ species, mm, jerks }: HiddenFish): HaulFish {
  const { size, temperament, weight } = speciesOf(species);
  return { size, temperament, weight, jerks, vigor: (18 + Math.round(Math.sqrt(lengthShare(species, mm)) * 4)) / 20 };
}

export function medal(id: SpeciesId, mm: number): Medal | null {
  const share = lengthShare(id, mm);
  return share >= 0.95 ? "gold" : share >= 0.8 ? "silver" : share >= 0.6 ? "bronze" : null;
}

export function coins(id: SpeciesId, mm: number): number {
  const [min, max] = speciesOf(id).coins;
  return min + Math.round(lengthShare(id, mm) * (max - min));
}

const MEDALS: readonly Medal[] = ["bronze", "silver", "gold"];
/** Premie za rybę. `best`: najdłuższa tego gatunku przed nią, undefined dla nowego. Lepszy medal płaci też za pominięte kolory. */
export function bonuses(id: SpeciesId, mm: number, best: number | undefined): Bonus[] {
  const prize = BONUS[speciesOf(id).water];
  const rank = (length: number) => {
    const won = medal(id, length);
    return won ? MEDALS.indexOf(won) + 1 : 0;
  };
  const fresh = MEDALS.slice(best === undefined ? 0 : rank(best), rank(mm));
  const list: Bonus[] = best === undefined ? [{ kind: "species", coins: prize.species }] : [];
  const top = fresh.at(-1);
  return top ? [...list, { kind: top, coins: fresh.reduce((sum, color) => sum + prize[color], 0) }] : list;
}

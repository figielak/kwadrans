import { isRybyWaterOpen, RYBY_GEAR, RYBY_ODDS, RYBY_SPECIES, RYBY_WATERS, type RybyGear, type RybyGearItem, rybySpecies, type RybySpeciesId, type RybyWater } from "@kwadrans/games";

// Teksty portu i sklepu. Efekt mówi, co się zmieni dla gracza, i nie wymienia rzadszych gatunków niż pospolite.

export const GEAR_ITEMS = ["rod", "float", "boat", "sonar"] as const satisfies readonly RybyGearItem[];
export const ITEM_NAME: Record<RybyGearItem, string> = { rod: "Wędka", float: "Spławik", boat: "Łódka", sonar: "Echosonda" };

/** Nazwa i efekt kolejnych poziomów; pierwszy każdy ma od początku. */
export const LEVELS: Record<RybyGearItem, readonly { name: string; effect: string }[]> = {
  rod: [
    { name: "Kij z leszczyny", effect: "Na małe i średnie ryby ze stawu" },
    { name: "Wędka szklana", effect: "Udźwignie karpia" },
    { name: "Wędka węglowa", effect: "Udźwignie szczupaka" },
    { name: "Wędka morska", effect: "Udźwignie każdą rybę, nawet dorsza" },
  ],
  float: [
    { name: "Korek", effect: "Biorą pospolite ryby" },
    { name: "Pióro", effect: "Biorą też niepospolite ryby" },
    { name: "Bombka", effect: "Niepospolite ryby biorą częściej" },
    { name: "Antena", effect: "Biorą też rzadkie ryby" },
    { name: "Świetlik", effect: "Niepospolite i rzadkie ryby biorą częściej" },
    { name: "Złoty spławik", effect: "Biorą nawet legendarne ryby" },
  ],
  boat: [
    { name: "Brzeg", effect: "Łowisz w Stawie" },
    { name: "Łódź wiosłowa", effect: "Dopłynie na Jezioro" },
    { name: "Łódź motorowa", effect: "Dopłynie na Głębinę" },
  ],
  sonar: [
    { name: "Bez echosondy", effect: "Nie widać, co jest nowe" },
    { name: "Mała echosonda", effect: "Oznacza nowe gatunki w Stawie" },
    { name: "Kolorowa echosonda", effect: "Oznacza nowe gatunki także w Jeziorze" },
    { name: "Radar", effect: "Oznacza nowe gatunki na każdym łowisku" },
  ],
};

/** Następny poziom do kupienia i ile brakuje monet; null, gdy gracz ma najlepszy. */
export function offer(item: RybyGearItem, gear: RybyGear, coins: number) {
  const level = gear[item] + 1;
  const price: number | undefined = RYBY_GEAR[item][level - 1];
  return price === undefined ? null : { level, price, missing: Math.max(0, price - coins), ...LEVELS[item][level - 1] };
}

/** Liczba monet ze spacją co trzy cyfry, także przy czterech. */
export const money = (n: number) => n.toLocaleString("pl", { useGrouping: "always" } as Intl.NumberFormatOptions);

/** Co pokazać najpierw: najtańszy sprzęt, na który gracza stać, a bez pieniędzy ten, do którego brakuje najmniej. */
export function bestOffer(gear: RybyGear, coins: number) {
  const goods = GEAR_ITEMS.flatMap((item) => {
    const next = offer(item, gear, coins);
    return next ? [{ item, ...next }] : [];
  });
  return goods.sort((a, b) => a.missing - b.missing || a.price - b.price)[0] ?? null;
}

/** Pospolita ryba, dla której kupuje się wędkę tej klasy: największa, jaką udźwignie. */
export const ROD_FISH: readonly RybySpeciesId[] = ["lin", "karp", "szczupak", "dorsz"];

const RARITY_ROWS = { uncommon: "Szansa na niepospolitą", rare: "Szansa na rzadką", legendary: "Szansa na legendarną" } as const;
const percent = (share: number) => (share ? `${(share * 100).toLocaleString("pl", { maximumFractionDigits: 1 })}%` : "brak");

/** Co dokładnie zmienia ten poziom względem poprzedniego; liczby pochodzą z zasad, nie z tekstów. */
export function changes(item: RybyGearItem, level: number): { label: string; from: string; to: string }[] {
  if (item === "rod") return [{ label: "Największa ryba", from: rybySpecies(ROD_FISH[level - 2]).name, to: rybySpecies(ROD_FISH[level - 1]).name }];
  if (item === "float")
    return (["uncommon", "rare", "legendary"] as const).flatMap((rarity) => {
      const [from, to] = [RYBY_ODDS[rarity][level - 2], RYBY_ODDS[rarity][level - 1]];
      return from === to ? [] : [{ label: RARITY_ROWS[rarity], from: percent(from), to: percent(to) }];
    });
  const waters = RYBY_WATERS.length;
  if (item === "boat") {
    const species = (boat: number) => RYBY_SPECIES.filter((s) => RYBY_WATERS.indexOf(s.water) < boat).length;
    return [{ label: "Dostępne łowiska", from: `${level - 1} z ${waters}`, to: `${level} z ${waters}` }, { label: "Gatunki w zasięgu", from: `${species(level - 1)}`, to: `${species(level)}` }];
  }
  return [{ label: "Łowiska z echosondą", from: `${level - 2} z ${waters}`, to: `${level - 1} z ${waters}` }];
}

/** Łowisko, na którym ten poziom widać najlepiej. */
export function showWater(item: RybyGearItem, level: number, gear: RybyGear): RybyWater {
  if (item === "rod") return rybySpecies(ROD_FISH[level - 1]).water;
  if (item === "boat") return RYBY_WATERS[level - 1];
  if (item === "sonar") return RYBY_WATERS[Math.max(0, level - 2)];
  return RYBY_WATERS[gear.boat - 1];
}

/** Sprzęt, który pokaże się w pełni dopiero z łodzią, mówi to przed zakupem. */
export function boatNeeded(item: RybyGearItem, level: number, gear: RybyGear): string | null {
  if (item === "boat") return null;
  const water = showWater(item, level, gear);
  return isRybyWaterOpen(water, gear) ? null : `Przyda się z: ${LEVELS.boat[RYBY_WATERS.indexOf(water)].name.toLowerCase()}`;
}

/** Jak głośno świętować: najlepszy poziom najmocniej, potem według ceny. */
export function buyTier(item: RybyGearItem, level: number): 1 | 2 | 3 {
  return level === RYBY_GEAR[item].length ? 3 : RYBY_GEAR[item][level - 1] >= 2000 ? 2 : 1;
}

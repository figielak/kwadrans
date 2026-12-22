import { RYBY_GEAR, type RybyGear, type RybyGearItem } from "@kwadrans/games";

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

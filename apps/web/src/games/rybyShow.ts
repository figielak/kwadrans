import { RYBY_SPECIES, type RybyCatch, rybyMedal, type RybyRun, type RybySize, type RybyWater } from "@kwadrans/games";

/** Tak blisko brzegu przegrana to „prawie”. */
const NEAR = 15;

/** Okaz: srebrny albo złoty medal w swoim gatunku. */
export function isTrophy({ species, mm }: RybyCatch) {
  const medal = rybyMedal(species, mm);
  return medal === "silver" || medal === "gold";
}

/** Jedna linia pochwały pod rybą, od najrzadszej; null, gdy nie ma czego świętować. `before`: wyprawa sprzed tego rzutu, `distance`: gdzie skończył się hol, od 0 do 100. */
export function praise(before: Pick<RybyRun, "best" | "row">, fish: RybyCatch | null, distance: number): string | null {
  if (!fish) return distance <= NEAR ? "Była tuż przy brzegu!" : null;
  if (isTrophy(fish)) return "Okaz!";
  if (before.best && before.best.coins < fish.coins) return "Najcenniejsza w tej wyprawie!";
  return before.row >= 2 ? `${before.row + 1} z rzędu!` : null;
}

/** Czego się spodziewać po cieniu tej wielkości. Liczone tylko z pospolitych, żeby nie zdradzać rzadszych gatunków. */
export function lookOf(water: RybyWater, size: RybySize, rod: number) {
  const common = RYBY_SPECIES.filter((s) => s.water === water && s.size === size && s.rarity === "common");
  return {
    coins: [Math.min(...common.map((s) => s.coins[0])), Math.max(...common.map((s) => s.coins[1]))] as [number, number],
    heavy: common.every((s) => s.weight > rod),
  };
}

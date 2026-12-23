import { RYBY_SPECIES, type RybyAlbumEntry, type RybyBonus, type RybyCatch, rybyContestPoints, rybyMedal, type RybyRun, type RybySize, rybySpecies, type RybySpeciesId, type RybyWater } from "@kwadrans/games";
import { money } from "./rybySklep.ts";

export const WATER_NAME: Record<RybyWater, string> = { staw: "Staw", jezioro: "Jezioro", glebina: "Głębina" };
/** Długość w centymetrach, po polsku. */
export const cm = (mm: number) => `${(mm / 10).toLocaleString("pl")} cm`;

/** Tak blisko brzegu przegrana to „prawie”. */
const NEAR = 15;

/** Okaz: srebrny albo złoty medal w swoim gatunku. */
export function isTrophy({ species, mm }: RybyCatch) {
  const medal = rybyMedal(species, mm);
  return medal === "silver" || medal === "gold";
}

/** Jedna linia pochwały pod rybą, od najrzadszej; null, gdy nie ma czego świętować. `before`: wyprawa sprzed tego rzutu, `distance`: gdzie skończył się hol, od 0 do 100, `contest`: połów tygodnia. */
export function praise(before: Pick<RybyRun, "best" | "row">, fish: RybyCatch | null, distance: number, contest = false): string | null {
  if (!fish) return distance <= NEAR ? "Była tuż przy brzegu!" : null;
  if (isTrophy(fish)) return "Okaz!";
  if (before.best && before.best.coins < fish.coins) return contest ? "Najlepsza w tym podejściu!" : "Najcenniejsza w tej wyprawie!";
  return before.row >= 2 ? `${before.row + 1} z rzędu!` : null;
}

/** Gatunki rodzaju żeńskiego: „twoja największa płoć”. */
const FEMININE = new Set<RybySpeciesId>(["ploc", "wzdrega", "zlota-rybka", "sielawa", "makrela", "fladra", "belona", "latimeria"]);

/** Co ta ryba zmieniła w albumie; `album` jest już po połowie. Null, gdy nic. */
export function albumNews({ species, mm }: RybyCatch, album: readonly RybyAlbumEntry[]): string | null {
  const entry = album.find((e) => e.species === species);
  if (!entry || entry.mm !== mm) return null;
  if (entry.count === 1) return `Nowy gatunek! ${album.length}/${RYBY_SPECIES.length}`;
  const { name, rarity } = rybySpecies(species);
  return `${FEMININE.has(species) ? "Twoja największa" : "Twój największy"} ${rarity === "legendary" ? name : name.toLowerCase()}`;
}

const BONUS_NAME: Record<RybyBonus["kind"], string> = { species: "nowy gatunek", bronze: "brązowy medal", silver: "srebrny medal", gold: "złoty medal" };
/** Za co są premie doliczone do ryby; null, gdy ich nie ma. */
export const bonusText = (bonuses: readonly RybyBonus[]) => (bonuses.length ? `w tym ${bonuses.map(({ kind, coins }) => `${BONUS_NAME[kind]} +${money(coins)}`).join(", ")}` : null);

/** Czego się spodziewać po cieniu tej wielkości. Liczone tylko z pospolitych, żeby nie zdradzać rzadszych gatunków. `contest`: punkty połowu tygodnia zamiast monet. */
export function lookOf(water: RybyWater, size: RybySize, rod: number, contest = false) {
  const common = RYBY_SPECIES.filter((s) => s.water === water && s.size === size && s.rarity === "common");
  const worth = common.map((s) => (contest ? s.mm.map((mm) => rybyContestPoints(s.id, mm)) : s.coins));
  return {
    coins: [Math.min(...worth.map((range) => range[0])), Math.max(...worth.map((range) => range[1]))] as [number, number],
    heavy: common.every((s) => s.weight > rod),
  };
}

/** Tyle ryb mieści się na żerdzi po wyprawie. */
const RACK = 5;
/**
 * Połów na żerdź: najcenniejsza na środku, następne na przemian z prawej i z lewej.
 * `kept` zna tylko ryby od ostatniego wczytania strony; `best` i `landed` pochodzą z zapisu, więc wygrywają. `more`: ile ryb się nie zmieściło.
 */
export function rack(kept: readonly RybyCatch[], best: RybyCatch | null, landed: number): { hung: RybyCatch[]; more: number } {
  const known = !best || kept.some((f) => f.species === best.species && f.mm === best.mm);
  const top = [...kept, ...(known ? [] : [best])].sort((a, b) => b.coins - a.coins).slice(0, RACK);
  const hung = top.reduce<RybyCatch[]>((row, fish, i) => (i % 2 ? [...row, fish] : [fish, ...row]), []);
  return { hung, more: Math.max(0, landed - hung.length) };
}

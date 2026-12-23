import { RYBY_SPECIES, type RybyAlbumEntry, rybyMedal, rybySpecies, type RybySpeciesId, type RybyWater } from "@kwadrans/games";

// Co album mówi o moich rybach: ile brakuje do medalu i co doszło od ostatniej wizyty.

export const speciesIn = (water: RybyWater) => RYBY_SPECIES.filter((s) => s.water === water);

type MedalName = NonNullable<ReturnType<typeof rybyMedal>>;
export const TO_MEDAL: Record<MedalName, string> = { bronze: "brązu", silver: "srebra", gold: "złota" };
export const LIVES: Record<RybyWater, string> = { staw: "Żyje w stawie", jezioro: "Żyje w jeziorze", glebina: "Żyje w głębinie" };
export const FISH_IN: Record<RybyWater, string> = { staw: "Łów w stawie", jezioro: "Łów w jeziorze", glebina: "Łów w głębinie" };

/** Następny medal gatunku i ile milimetrów do niego brakuje; null przy złotym. Progi zna tylko `rybyMedal`. */
export function medalGoal(id: RybySpeciesId, mm: number): { medal: MedalName; missing: number } | null {
  const now = rybyMedal(id, mm);
  for (let longer = mm + 1; longer <= rybySpecies(id).mm[1]; longer++) {
    const medal = rybyMedal(id, longer);
    if (medal && medal !== now) return { medal, missing: longer - mm };
  }
  return null;
}

/** Gdzie na skali od najkrótszej do najdłuższej ryby (0-1) zaczyna się każdy medal. */
export function medalShares(id: RybySpeciesId): Record<MedalName, number> {
  const [min, max] = rybySpecies(id).mm;
  const from = (medal: MedalName) => {
    let mm = min;
    while (mm < max && rybyMedal(id, mm) !== medal) mm++;
    return (mm - min) / (max - min);
  };
  return { bronze: from("bronze"), silver: from("silver"), gold: from("gold") };
}

/** Medal, do którego brakuje najmniej względem zakresu gatunku. */
export function nearestMedal(album: readonly RybyAlbumEntry[]) {
  return (
    album
      .flatMap(({ species, mm }) => {
        const goal = medalGoal(species, mm);
        const [min, max] = rybySpecies(species).mm;
        return goal ? [{ species, ...goal, far: goal.missing / (max - min) }] : [];
      })
      .sort((a, b) => a.far - b.far)
      .map(({ far: _, ...goal }) => goal)[0] ?? null
  );
}

export const freshIn = (album: readonly RybyAlbumEntry[], seen: readonly string[] | null) => album.map((e) => e.species).filter((id) => !seen?.includes(id));

const RARITY = ["common", "uncommon", "rare", "legendary"];
/** Ryba na zdjęcie w karcie wędkarskiej: najrzadsza, a wśród równych najbliższa rekordu swojego gatunku. */
export function pride(album: readonly RybyAlbumEntry[]): RybyAlbumEntry | null {
  const rank = ({ species, mm }: RybyAlbumEntry) => {
    const { rarity, mm: [min, max] } = rybySpecies(species);
    return RARITY.indexOf(rarity) + (mm - min) / (max - min + 1);
  };
  return album.reduce<RybyAlbumEntry | null>((best, entry) => (!best || rank(entry) > rank(best) ? entry : best), null);
}

const SEEN = "mg.ryby.album";
/** Gatunki widziane w albumie na tym urządzeniu; null przed pierwszą wizytą. */
export function readSeen(): string[] | null {
  try {
    const seen: unknown = JSON.parse(localStorage.getItem(SEEN) ?? "null");
    return Array.isArray(seen) ? seen.filter((id) => typeof id === "string") : null;
  } catch {
    return null;
  }
}
export function writeSeen(album: readonly RybyAlbumEntry[]) {
  try {
    localStorage.setItem(SEEN, JSON.stringify(album.map((e) => e.species)));
  } catch {}
}

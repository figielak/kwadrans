import { isRybyWaterOpen, RYBY_WATERS, type RybyAlbumEntry, type RybyGear, rybySpecies, type RybyWater } from "@kwadrans/games";
import { Lock } from "@phosphor-icons/react";
import { FISH_IN, nearestMedal, TO_MEDAL } from "./rybyAlbum.ts";
import { LEVELS } from "./rybySklep.ts";
import { cm } from "./rybyShow.ts";

/** Wyjście na ryby prosto z albumu; zamknięte łowisko prowadzi do sklepu po łódź. */
export function GoFishing({ water, gear, className, short = false, onSail, onShop }: { water: RybyWater; gear: RybyGear; className: string; short?: boolean; onSail: (water: RybyWater) => void; onShop: () => void }) {
  if (isRybyWaterOpen(water, gear))
    return (
      <button type="button" className={`btn ${className}`} onClick={() => onSail(water)}>
        {FISH_IN[water]}
      </button>
    );
  return (
    <button type="button" className={`btn ${className}`} onClick={onShop}>
      <Lock size={18} weight="bold" aria-hidden />
      Potrzebna {short ? "łódź" : LEVELS.boat[RYBY_WATERS.indexOf(water)].name.toLowerCase()}
    </button>
  );
}

/** Najbliższy medal na tym łowisku: powód, żeby wrócić nad wodę także po komplecie. */
export function NextMedal({ entries }: { entries: readonly RybyAlbumEntry[] }) {
  const goal = nearestMedal(entries);
  if (!goal) return null;
  return (
    <p className="text-sm">
      {rybySpecies(goal.species).name}: jeszcze <span className="font-mono font-bold whitespace-nowrap tabular-nums">{cm(goal.missing)}</span> do {TO_MEDAL[goal.medal]}
    </p>
  );
}

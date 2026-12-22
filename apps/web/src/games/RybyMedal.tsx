import { type RybySpeciesId, rybyMedal } from "@kwadrans/games";
import { Medal } from "@phosphor-icons/react";
import { RYBY_MEDALS } from "./colors.ts";

const NAME = { bronze: "Brązowy medal", silver: "Srebrny medal", gold: "Złoty medal" } as const;

/** Medal za długość w swoim gatunku; bez medalu nic. `short`: sam znak, nazwa dla czytnika. */
export function RybyMedal({ species, mm, short = false }: { species: RybySpeciesId; mm: number; short?: boolean }) {
  const medal = rybyMedal(species, mm);
  if (!medal) return null;
  return (
    <span className="inline-flex items-center gap-1 font-bold">
      <Medal size={22} weight="fill" color={RYBY_MEDALS[medal]} aria-hidden />
      <span className={short ? "sr-only" : ""}>{NAME[medal]}</span>
    </span>
  );
}

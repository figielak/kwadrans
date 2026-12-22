import { type RybyCatch, rybyMedal } from "@kwadrans/games";

/** Tak blisko brzegu przegrana to „prawie”. */
const NEAR = 15;

/** Okaz: srebrny albo złoty medal w swoim gatunku. */
export function isTrophy({ species, mm }: RybyCatch) {
  const medal = rybyMedal(species, mm);
  return medal === "silver" || medal === "gold";
}

/** Jedna linia pochwały pod ostatnim rzutem wyprawy, od najrzadszej; null, gdy nie ma czego świętować. `distance`: gdzie skończył się hol, od 0 do 100. */
export function praise(casts: (RybyCatch | null)[], distance: number): string | null {
  const last = casts[casts.length - 1];
  if (!last) return distance <= NEAR ? "Była tuż przy brzegu!" : null;
  if (isTrophy(last)) return "Okaz!";
  const before = casts.slice(0, -1).filter((c) => c !== null);
  if (before.length && before.every((c) => c.coins < last.coins)) return "Najcenniejsza w tej wyprawie!";
  let row = 0;
  while (casts[casts.length - 1 - row]) row++;
  return row >= 3 ? `${row} z rzędu!` : null;
}

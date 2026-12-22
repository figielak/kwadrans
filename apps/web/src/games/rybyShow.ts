import { RYBY_POINTS, type RybyFish } from "@kwadrans/games";

/** Koniec holu w każdej mechanice; `distance` od 0 do 100. */
export type Catch = { fish: RybyFish; landed: boolean; distance: number; lost: [title: string, reason: string] | null };

/** Górna część zakresu punktów wielkości, od której ryba jest okazem. */
const TROPHY = 0.8;
/** Tak blisko brzegu przegrana to „prawie”. */
const NEAR = 15;

export const isTrophy = ({ size, points }: RybyFish) => {
  const [min, max] = RYBY_POINTS[size];
  return points >= min + (max - min) * TROPHY;
};

/** Jedna linia pochwały pod wynikiem ostatniego rzutu, od najrzadszej; null, gdy nie ma czego świętować. */
export function praise(hauls: Catch[]): string | null {
  const last = hauls[hauls.length - 1];
  if (!last.landed) return last.distance <= NEAR ? "Była tuż przy brzegu!" : null;
  if (isTrophy(last.fish)) return "Okaz!";
  const before = hauls.slice(0, -1).filter((h) => h.landed);
  if (before.length && before.every((h) => h.fish.points < last.fish.points)) return "Najlepsza w tej wyprawie!";
  let row = 0;
  while (hauls[hauls.length - 1 - row]?.landed) row++;
  return row >= 3 ? `${row} z rzędu!` : null;
}

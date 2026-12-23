import { type RybyBeatenRecord, type RybyRecordNews, type RybyRecordsView, rybySpecies, type RybySpeciesId, type RybyWater } from "@kwadrans/games";
import { cm } from "./rybyShow.ts";

// Teksty rekordów gatunków. Nicków i czasowników nie odmieniamy, a gatunek spoza albumu nie ma nazwy.

const FROM: Record<RybyWater, string> = { staw: "ze stawu", jezioro: "z jeziora", glebina: "z głębiny" };

/** Linia pod rybą, która zabrała komuś rekord. */
export const beatenText = ({ nick, mm }: RybyBeatenRecord) => `Rekord! Poprzedni: ${nick}, ${cm(mm)}`;

export const holderText = ({ nick, mm, me }: RybyRecordsView["records"][number]) => `${me ? "ty" : nick}, ${cm(mm)}`;

/** `known`: gatunki z mojego albumu. */
export function newsText({ species, mm, previous, winner, loser, won, lost }: RybyRecordNews, known: ReadonlySet<RybySpeciesId>) {
  const { name, water, rarity } = rybySpecies(species);
  const fish = known.has(species) ? (rarity === "legendary" ? name : name.toLowerCase()) : `nieznana ryba ${FROM[water]}`;
  return { title: `${won ? "Ty" : winner}: ${fish}, ${cm(mm)}`, detail: lost ? `To był twój rekord: ${cm(previous)}` : `Poprzedni rekord: ${loser}, ${cm(previous)}` };
}

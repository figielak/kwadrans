import type { MafiaAction, MafiaKnown, MafiaRole } from "@kwadrans/games";

export const ROLE_NAMES: Record<MafiaRole, string> = { mafia: "Mafia", detective: "Detektyw", doctor: "Lekarz", citizen: "Mieszkaniec" };

/** Karty akcji: nazwa, działanie i ile osób trzeba wskazać. */
export const KARTY: Record<MafiaAction, { name: string; text: string; pick: number }> = {
  revive: { name: "Wskrzeszenie", text: "Osoba poza grą wraca z tą samą rolą.", pick: 1 },
  peek: { name: "Podgląd", text: "Poznajesz dokładną rolę jednej osoby.", pick: 1 },
  trace: { name: "Ślad", text: "Dowiadujesz się, kogo ta osoba wskazała ostatniej nocy.", pick: 1 },
  compare: { name: "Porównanie", text: "Dowiadujesz się, czy dwie osoby są po tej samej stronie.", pick: 2 },
  steal: { name: "Kradzież", text: "Zabierasz komuś niezagraną kartę akcji, jeśli ją ma.", pick: 1 },
  immunity: { name: "Immunitet", text: "Dziś nie można na ciebie głosować.", pick: 0 },
  double: { name: "Podwójny głos", text: "Dziś twój głos liczy się za dwa.", pick: 0 },
  silence: { name: "Uciszenie", text: "Wybrana osoba dziś nie głosuje.", pick: 1 },
  barricade: { name: "Barykada", text: "Najbliższej nocy mafia nie usunie tej osoby. Możesz wskazać siebie.", pick: 1 },
  amnesty: { name: "Amnestia", text: "Dziś nie ma głosowania, od razu zapada noc.", pick: 0 },
};

type Nick = (id: string) => string;

/** Jawne ogłoszenie zagrania, bez wyniku: „Ola: Podgląd, Kuba”. */
export const announce = (p: { by: string; card: MafiaAction; targets: string[] }, nick: Nick) =>
  `${nick(p.by)}: ${KARTY[p.card].name}${p.targets.length ? `, ${p.targets.map(nick).join(" i ")}` : ""}`;

/** Wynik karty dla osoby, która ją zagrała. */
export function resultText(k: MafiaKnown, nick: Nick): string {
  const who = k.targets.map(nick);
  if (k.role) return `${who[0]}: ${ROLE_NAMES[k.role].toLowerCase()}`;
  if (k.card === "compare") return `${who.join(" i ")}: ${k.same ? "ta sama strona" : "różne strony"}`;
  if (k.card === "trace") return k.pointed ? `${who[0]} nocą: ${nick(k.pointed)}` : `${who[0]} nocą: nikt`;
  return k.got ? `Masz nową kartę: ${KARTY[k.got].name}` : `${who[0]}: bez karty`;
}

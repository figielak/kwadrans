import { GAMES } from "@kwadrans/games";

/** Gra z adresu `/?gra=statki`: pokój od razu z nią. Zaproszenie z kodem wygrywa, a nieznane id znaczy brak gry. */
export function gameInLink(search: string): string | null {
  const query = new URLSearchParams(search);
  const id = query.get("gra");
  return id && !query.get("kod") && Object.hasOwn(GAMES, id) ? id : null;
}

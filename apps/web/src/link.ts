import { entryPage, GAMES } from "@kwadrans/games";

/** Gra z adresu `/?gra=statki`: pokój od razu z nią. Zaproszenie z kodem wygrywa, a nieznane id znaczy brak gry. */
export function gameInLink(search: string): string | null {
  const query = new URLSearchParams(search);
  const id = query.get("gra");
  return id && !query.get("kod") && Object.hasOwn(GAMES, id) ? id : null;
}

/** Strona gry, z której przyszedłem (`document.referrer`): id gry albo `gry` dla listy; null z każdego innego miejsca. */
export function pageBefore(referrer: string, origin: string): string | null {
  if (!URL.canParse(referrer)) return null;
  const from = new URL(referrer);
  return from.origin === origin ? entryPage(from.pathname) : null;
}

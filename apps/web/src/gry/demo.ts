import { MINI_GAME_IDS } from "@kwadrans/games";

/** Ustawienia dema: ile osób siedzi przy stole (gracz i boty), który tryb i jak długo bot „myśli”, żeby animacja poprzedniego ruchu zdążyła się skończyć. */
export type Demo = { people: number; mode?: string; think: number };

const SOLO: Demo = { people: 1, think: 0 };

/** Gry z demem pod `/demo/<id>`. Partie są krótkie: najmniejsza plansza i mało osób. */
export const DEMOS: Record<string, Demo> = {
  ...Object.fromEntries([...MINI_GAME_IDS, "sloik", "klocki"].map((id) => [id, SOLO])),
  statki: { people: 2, mode: "szybki", think: 1300 },
  "piec-w-rzedzie": { people: 2, think: 900 },
  "kropki-i-kreski": { people: 2, mode: "mala", think: 1000 },
  labirynt: { people: 2, mode: "szybki", think: 1100 },
  memory: { people: 2, mode: "mala", think: 1500 },
  chinczyk: { people: 3, mode: "szybki", think: 2000 },
  poprawka: { people: 3, think: 1600 },
  licytacja: { people: 4, think: 700 },
  "kampus-tour": { people: 3, think: 2800 },
};

export const hasDemo = (id: string) => Object.hasOwn(DEMOS, id);
/** Gra z adresu `/demo/<id>`; null dla każdego innego. */
export function demoGame(path: string): string | null {
  const id = path.match(/^\/demo\/([\w-]+)\/?$/)?.[1];
  return id && hasDemo(id) ? id : null;
}

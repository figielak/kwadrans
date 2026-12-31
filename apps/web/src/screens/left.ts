import { type LobbyPlayer, nickKey, type RoomView } from "@kwadrans/games";
import type { MomentData } from "../moments.ts";

/** Osoba przy planszy. `left`: wyszła z trwającej partii, więc na liście pokoju już jej nie ma. */
export type Person = LobbyPlayer & { left?: true };

/** Jedyna lista osób dla plansz: gra dalej mówi o kimś, kto wyszedł, więc zachowuje on nick i kolor. Kolejność miejsc jest w `seats`. */
export const peopleOf = (view: RoomView): Person[] =>
  view.game?.left ? [...view.players, ...view.game.left.map((p) => ({ ...p, connected: false, ready: false, left: true as const }))] : view.players;

/** Dokłada osoby widziane wcześniej: po walkowerze i wyjściu z wyników nie ma ich już w pokoju, a plansza dalej o nich mówi. `seen` pamięta ekran. */
export function remembered(present: Person[], seen: Map<string, Person>): Person[] {
  // Serwer podaje o osobie poza partią tylko nick i kolor; postać pamięta ekran, który ją widział.
  const people = present.map((p) => (p.left && !p.look ? { ...p, look: seen.get(p.id)?.look } : p));
  const now = new Set(people.map((p) => p.id));
  const missing = [...seen.values()].filter((p) => !now.has(p.id));
  for (const { left: _, ...p } of people) seen.set(p.id, p);
  return missing.length ? [...people, ...missing.map((p) => ({ ...p, connected: false }))] : people;
}

/** Tyle stoi komunikat o wyjściu i powrocie: nikt się go nie spodziewa, więc dłużej niż chwile z gry. */
const LEFT_MS = 2500;

/** Wyjście albo powrót z porównania dwóch widoków tej samej partii. Bez poprzedniego (odświeżenie) nie ma czego ogłaszać. */
export function leftMoment(prev: RoomView | null, next: RoomView): MomentData | null {
  if (prev?.phase !== "playing" || next.phase !== "playing" || prev.gameId !== next.gameId) return null;
  const [before, after] = [prev.game?.left ?? [], next.game?.left ?? []];
  const out = after.filter((p) => !before.some((q) => q.id === p.id));
  if (out.length > 0) {
    return { text: `${out.map((p) => p.nick).join(" i ")} ${out.length > 1 ? "wychodzą" : "wychodzi"}, gracie dalej`, playerId: out[0].id, ms: LEFT_MS };
  }
  // Wracający ma nowe id, a nick mógł wpisać inaczej.
  const keys = before.filter((p) => !after.some((q) => q.id === p.id)).map((p) => nickKey(p.nick));
  const back = next.players.find((p) => next.seats.includes(p.id) && !prev.seats.includes(p.id) && keys.includes(nickKey(p.nick)));
  return back ? { text: `${back.nick} wraca`, playerId: back.id, ms: LEFT_MS } : null;
}

/** Skutek wyjścia z pokoju w trakcie partii (serwer rozlicza je w `removePlayer`). */
export function leaveEffect(view: RoomView, me: string): string {
  if (!view.seats.includes(me)) return "Partia potoczy się dalej bez Ciebie.";
  // We dwoje Podróbka nie ma na kogo głosować, a suma Wyznań zdradziłaby odpowiedzi (ZASADY-GIER.md §11 i §28).
  if ((view.gameId === "podrobka" || view.gameId === "anonimowe-wyznania") && view.seats.length === 3) return "Zostaną dwie osoby, więc partia skończy się z obecnymi punktami.";
  if (view.seats.length > 2) {
    const how = view.party ? "wrócić, dosiadając się do tego stołu" : "wrócić kodem pokoju";
    return `Reszta gra dalej. ${view.tournament ? "Do końca serii możesz" : "Możesz"} ${how}.`;
  }
  if (view.tournament) return `Ta gra ${view.tournament.cup ? "Igrzysk" : "turnieju"} przepadnie bez punktów.`;
  return "Rywal wygra walkowerem.";
}

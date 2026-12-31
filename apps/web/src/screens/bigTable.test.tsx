import { type LobbyPlayer, MAFIA_COLORS, type RoomView } from "@kwadrans/games";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";

// Duży stół imprezy: grę wybiera się przy stole, a po partii wraca się tutaj bez wstawania.
vi.hoisted(() => {
  Object.assign(globalThis, { location: { hostname: "localhost", origin: "http://localhost", search: "", hash: "" } });
});
const { BigTable, fits } = await import("./BigTable.tsx");
const text = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");

const room = (n: number, wishes: Record<string, string> = {}) => {
  const players: LobbyPlayer[] = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, nick: `Osoba ${i}`, color: MAFIA_COLORS[i], connected: true, ready: false }));
  return { code: "STOL", hostId: "p0", players, phase: "lobby", solo: false, party: { code: "ABCD", name: "Sylwester", large: true, mine: null }, gameId: null, seats: [], tournament: null, scores: {}, wishes, evening: { games: 0, played: [], table: [], titles: [] } } as unknown as RoomView;
};
const render = (view: RoomView, me: string) => renderToStaticMarkup(<BigTable view={view} me={me} dropped={false} send={() => {}} onLeave={() => {}} />);

test("gra mówi, ilu osób brakuje albo ile będzie oglądać", () => {
  const spies = { minPlayers: 4, maxPlayers: 10 };
  expect(fits(spies, 3)).toEqual({ note: "Brakuje 1 osoby", short: true });
  expect(fits(spies, 2).note).toBe("Brakuje 2 osób");
  expect(fits(spies, 7)).toEqual({ note: "4-10 osób", short: false });
  expect(fits(spies, 12)).toEqual({ note: "10 gra, 2 oglądają", short: false });
});

test("cztery gry w kolejności, gospodarz zaprasza, a gość wskazuje życzenie", () => {
  const host = render(room(5, { p1: "mafia" }), "p0");
  expect([...host.matchAll(/data-spot="(tajniacy|mafia|pod-przykrywka|czolko)"/g)].map((m) => m[1])).toEqual(["tajniacy", "mafia", "pod-przykrywka", "czolko"]);
  expect(text(host)).toContain("Czółko: Kim jestem?");
  expect(text(host)).toContain("Zaproś do stołu");
  expect(host).not.toContain("aria-pressed");
  const guest = render(room(5, { p1: "mafia" }), "p1");
  expect(guest.match(/aria-pressed="true"/g)).toHaveLength(1);
  expect(text(guest)).toContain("Chcesz zagrać: Mafia");
});

test("piętnaście osób stoi po pięć w rzędzie, bez kafla „Zaproś”, i widać, że stół jest pełny", () => {
  const html = render(room(15), "p0");
  expect(html).toContain("repeat(5, minmax(0, 1fr))");
  expect(text(html)).toContain("Stół jest pełny");
  expect(html.match(/Osoba \d+</g)!.length).toBeGreaterThanOrEqual(15);
});

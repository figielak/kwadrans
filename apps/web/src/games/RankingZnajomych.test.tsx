// Ekran Rankingu Znajomych: postacie na podium, remisy na równych stopniach, cudze podia zostają tajne.
import { createRng, defaultLook, rankingZnajomych, type RankingZnajomychView } from "@kwadrans/games";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";

vi.hoisted(() => Object.assign(globalThis, { location: { hostname: "localhost", origin: "http://localhost", search: "", hash: "" } }));
const { RankingZnajomych } = await import("./RankingZnajomych.tsx");

const start = (n: number) => rankingZnajomych.setup(["a", "b", "c", "d", "e", "f"].slice(0, n), createRng(3));
type S = ReturnType<typeof start>;
const html = (s: S, me: string, dropped = false) => {
  const waiting = rankingZnajomych.waitingFor(s);
  return renderToStaticMarkup(
    <RankingZnajomych view={rankingZnajomych.playerView(s, me) as RankingZnajomychView} me={me} nick={(id) => `Nick-${id}`} look={(id) => defaultLook(`Nick-${id}`)} color={(id) => `#${id.repeat(6)}`} waiting={waiting} canMove={waiting.includes(me) && !dropped} onMove={() => {}} />,
  );
};
const play = (s: S, orders: (string | null)[]) =>
  orders.reduce((next, o, i) => rankingZnajomych.applyMove(next, s.players[i], (o ? { type: "vote", round: 1, order: [...o] } : { type: "pass", round: 1 }) as never, createRng(1)), s);
const steps = (page: string) => [...page.matchAll(/data-step="(\d)" data-who="(\w)"/g)].map((m) => m[1] + m[2]);

test("wybór: każda osoba jest postacią do dotknięcia, przycisk mówi, które miejsce teraz", () => {
  const page = html(start(6), "a");
  expect(page.match(/aria-pressed="false"/g)).toHaveLength(6);
  expect(page).toMatch(/<button[^>]*disabled=""[^>]*>Wybierz 1\. miejsce/);
  expect(html(start(6), "a", true)).toContain("Nick-f");
});

test("po oddaniu widać własne podium i kto jeszcze układa, bez cudzych wyborów", () => {
  const s = play(start(4), ["dcb"]);
  expect(steps(html(s, "a"))).toEqual(["2c", "1d", "3b"]);
  expect(html(s, "a")).toContain("Czekamy na 3 osoby");
  for (const id of ["", "b"]) expect(html(s, id)).not.toContain("data-step");
});

test("odsłona: pierwsze miejsce w środku, reszta stołu pod podium, punkty za trafienia", () => {
  const page = html(play(start(4), ["abc", "abc", "abd", "bac"]), "a");
  expect(steps(page)).toEqual(["2b", "1a", "3c"]);
  expect(page).toContain("+3 pkt");
  expect(page).toMatch(/4\. Nick-d/);
});

test("remisy stoją na równych stopniach, także gdy na podium jest cały stół", () => {
  expect(steps(html(play(start(3), ["abc", "bac", null]), "a")).sort()).toEqual(["1a", "1b", "3c"]);
  expect(steps(html(play(start(6), ["abc", "bca", "cab", "def", "efd", "fde"]), "a"))).toHaveLength(6);
});

test("reflektor świeci na miejsce do obsadzenia, a w odsłonie na każdą osobę z pierwszego miejsca, która dostaje koronę", () => {
  const lights = (page: string) => page.match(/rz-beam/g)?.length ?? 0;
  const crowns = (page: string) => page.match(/text-gold/g)?.length ?? 0;
  expect(lights(html(start(4), "a"))).toBe(1);
  expect(lights(html(play(start(4), ["dcb"]), ""))).toBe(0);
  const tied = html(play(start(3), ["abc", "bac", null]), "a");
  expect([lights(tied), crowns(tied)]).toEqual([2, 2]);
  expect(crowns(html(play(start(4), ["abc", "abc", "abd", "bac"]), "a"))).toBe(1);
});

test("obserwator widzi samo zestawienie, a przy jednym podium nikt nie widzi głosów", () => {
  expect(html(play(start(3), ["abc", "bac", null]), "")).not.toMatch(/typ|pkt/);
  const page = html(play(start(3), ["abc", null, null]), "a");
  expect(page).toContain("Za mało głosów");
  expect(page).not.toMatch(/data-step|\+0/);
});

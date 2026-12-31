// Ekran Anonimowych wyznań: zerwane połączenie to nie pas, a odsłona mówi tylko, ile osób odpowiedziało „Tak”.
import { createRng, defaultLook, wyznania, type WyznaniaView } from "@kwadrans/games";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";

vi.hoisted(() => Object.assign(globalThis, { location: { hostname: "localhost", origin: "http://localhost", search: "", hash: "" } }));
const { Wyznania } = await import("./Glosowanie.tsx");

const ids = ["a", "b", "c", "d"];
const start = wyznania.setup(ids, createRng(3));
const colors: Record<string, string> = { a: "#111111", b: "#222222", c: "#333333", d: "#444444" };
type S = typeof start;
const html = (s: S, me: string, dropped = false) => {
  const waiting = wyznania.waitingFor(s);
  return renderToStaticMarkup(
    <Wyznania view={wyznania.playerView(s, me) as WyznaniaView} me={me} nick={(id) => `Nick-${id}`} look={(id) => defaultLook(`Nick-${id}`)} color={(id) => colors[id]} waiting={waiting} canMove={waiting.includes(me) && !dropped} onMove={() => {}} />,
  );
};
const move = (s: S, id: string, m: object) => wyznania.applyMove(s, id, { round: s.round, ...m } as never, createRng(1));
const reveal = (yes: number, count = 4) => ids.reduce((s, id, i) => move(s, id, i < count ? { type: "vote", yes: i < yes, guess: 2 } : { type: "pass" }), start);

test("po zerwaniu połączenia zostaje formularz z nieczynnymi akcjami, a nie informacja o pasie", () => {
  const page = html(start, "a", true);
  expect(page).toContain("Ile osób odpowie");
  expect(page).not.toContain("Spasowano");
  expect(page.match(/<button[^>]*disabled=""[^>]*>(Pas|Zatwierdź)/g)).toHaveLength(2);
});

test("po oddaniu widać własny typ i kto już skończył, ale nie odpowiedź", () => {
  const [yes, no] = [true, false].map((value) => html(move(start, "a", { type: "vote", yes: value, guess: 2 }), "a"));
  expect(yes).toBe(no);
  expect(yes).toContain("Twój typ: 2");
  expect(yes).toContain("Czekamy na 3 osoby");
  expect(html(move(start, "a", { type: "pass" }), "a")).toContain("Spasowano");
});

test("odsłona: tyle uniesionych rąk, ile odpowiedzi „Tak”, zawsze od lewej, bez nicków i kolorów innych osób", () => {
  for (const yes of [0, 1, 4]) {
    const page = html(reveal(yes), "a");
    const hands = [...page.matchAll(/data-up="(true|false)"/g)].map((m) => m[1] === "true");
    expect(hands).toEqual([0, 1, 2, 3].map((i) => i < yes));
    expect(page).not.toMatch(/Nick-|#222222|#333333|#444444/);
  }
});

test("za mało odpowiedzi: bez liczby i bez uniesionych rąk", () => {
  const page = html(reveal(2, 2), "a");
  expect(page).toContain("Wynik zostaje tajemnicą");
  expect(page).not.toContain('data-up="true"');
  expect(page).not.toMatch(/2 z 2|\+0/);
});

test("koniec we dwoje: ekran mówi, dlaczego partia skończyła się wcześniej", () => {
  const over = ["d", "c"].reduce((s, id) => wyznania.leave!(s, id, createRng(1)), start);
  const page = html(over, "a");
  expect(page).toContain("Zostały dwie osoby, więc partia skończyła się przed czasem.");
  expect(page).not.toContain("Wynik zostaje tajemnicą");
  expect(html(reveal(2), "a")).not.toContain("Zostały dwie osoby");
});

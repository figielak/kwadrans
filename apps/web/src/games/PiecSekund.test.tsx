// Ekran 5 sekund: kto mówi, kto ocenia i kto potem; zadanie dopiero po starcie; sędzia ma swoje przyciski.
import { createRng, defaultLook, piecSekund as g, type PiecSekundView } from "@kwadrans/games";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";

vi.hoisted(() => Object.assign(globalThis, { location: { hostname: "localhost", origin: "http://localhost", search: "", hash: "" } }));
const { PiecSekund } = await import("./PiecSekund.tsx");

const rng = createRng(3);
const start = (n: number) => g.setup(["a", "b", "c", "d", "e", "f"].slice(0, n), createRng(5));
type S = ReturnType<typeof start>;
const step = (s: S, ok = true) => {
  const id = g.waitingFor(s)[0];
  return g.applyMove(s, id, s.phase === "check" ? { type: "mark", round: s.round, ok } : g.timeoutMove!(s, id, rng), rng);
};
const html = (s: S, me: string, dropped = false, msLeft = 5000) =>
  renderToStaticMarkup(
    <PiecSekund view={g.playerView(s, me) as PiecSekundView} me={me} nick={(id) => `Nick-${id}`} look={(id) => defaultLook(`Nick-${id}`)} color={(id) => `#${id.repeat(6)}`} canMove={g.waitingFor(s).includes(me) && !dropped} msLeft={msLeft} onMove={() => {}} />,
  );

test("przed startem mówiący ma przycisk, a reszta widzi, kto ocenia; zadania nie ma nikt", () => {
  const s = start(6);
  const [a, b, c] = s.players;
  expect(html(s, a)).toMatch(/Twoja kolej.*Start<\/button>/s);
  expect(html(s, b)).toMatch(/Ocenia i mówi potem.*Ty oceniasz/s);
  expect(html(s, c)).toContain(`Nick-${b}`);
  for (const id of [a, b, c, ""]) expect(html(s, id)).not.toContain(s.prompts[0]);
  expect(html(s, "")).not.toContain("<button");
});

test("podczas odpowiedzi każdy widzi zadanie i zegar, nikt nie ma przycisków", () => {
  const s = step(step(start(3)));
  for (const id of [...s.players, ""]) {
    const page = html(s, id);
    expect(page).toContain(s.prompts[0]);
    expect(page).toContain('role="timer"');
    expect(page).not.toContain("<button");
  }
});

test("ocenia tylko sędzia; zerwane połączenie zostawia mu nieczynne przyciski", () => {
  const s = step(step(step(start(3))));
  const [a, b] = s.players;
  expect(html(s, b)).toMatch(/Nie<\/button>.*Zalicz<\/button>/s);
  expect(html(s, b, true).match(/disabled=""/g)).toHaveLength(2);
  expect(html(s, a)).not.toContain("<button");
  expect(html(s, a)).toContain("Czekasz na ocenę");
});

test("werdykt stoi na ekranie następnej tury, a w ostatniej sędzia już nie mówi potem", () => {
  let s = step(step(step(step(start(3)))));
  const [a, , c] = s.players;
  expect(html(s, a)).toMatch(/Twoja odpowiedź.*\+1 pkt/s);
  expect(html(s, c)).toMatch(new RegExp(`Nick-${a}.*\\+1 pkt`, "s"));
  while (s.round < 9) s = step(s, false);
  expect(html(s, a)).toContain("bez punktu");
  expect(html(s, a)).not.toContain("mówi potem");
  while (s.phase !== "over") s = step(s);
  expect(html(s, a)).toContain("Zaliczone · +1 pkt");
});

test("po starcie najpierw samo czytanie: zadanie widać, zegar jeszcze nie idzie, nikt nie ma przycisków", () => {
  const s = step(start(3));
  for (const id of [...s.players, ""]) {
    const page = html(s, id);
    expect(page).toContain(s.prompts[0]);
    expect(page).toContain("Czytaj");
    expect(page).not.toContain('role="timer"');
    expect(page).not.toContain("<button");
  }
});

test("postać panikuje dopiero w ostatnich dwóch sekundach", () => {
  const s = step(step(start(3)));
  expect(html(s, s.players[0], false, 2100)).not.toContain("ps-panic");
  expect(html(s, s.players[0], false, 2000)).toContain("ps-panic");
});

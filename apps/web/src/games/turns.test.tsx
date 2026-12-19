import { type ChinczykView, createRng, GAMES, type LobbyPlayer, type StatkiView } from "@kwadrans/games";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { Chinczyk } from "./Chinczyk.tsx";
import { Statki } from "./Statki.tsx";

// Statki i Chińczyk (22-06):
// - S01: miniatura drugiej planszy stoi nad dużą planszą (i nad przyciskiem strzału), więc mieści się na 360×640,
// - S02: w rozstawianiu „Obróć” i „Losuj” to rząd nad tacą, w tacy sama gotowość na całą szerokość,
// - S03: plansze zamieniają się bez view transition (nakładające się plansze były nieczytelne),
// - C01: pasek czekającego mówi o ostatnim rzucie bez czasu teraźniejszego („Twój rzut: 2”), bo nagłówek mówi już, kto ma ruch,
// - C02: jeden możliwy pionek (albo same pionki w bazie) jest wybrany od razu, przycisk nazywa ruch.

const A = "p1";
const B = "p2";
const lobby = (id: string, nick: string, color: string): LobbyPlayer => ({ id, nick, color, connected: true, ready: false });
const PLAYERS = [lobby(A, "Ania", "#3b9eff"), lobby(B, "Bartek", "#ffc53d")];
const noop = () => {};

describe("Statki", () => {
  const statki = GAMES.statki;
  const placing = statki.playerView(statki.setup([A, B], createRng(1)), A) as StatkiView;
  const battle = (shooter: string): StatkiView => ({ ...placing, phase: "battle", shooter });

  test("S01: w mojej turze miniatura mojej floty stoi nad celem i nad przyciskiem strzału", () => {
    const html = renderToStaticMarkup(<Statki view={battle(A)} me={A} players={PLAYERS} canMove onMove={noop} />);
    const thumb = html.search(/<svg[^>]*aria-label="Twoja flota"/);
    const target = html.indexOf('aria-label="Cel: Bartek"');
    expect(thumb).toBeGreaterThan(-1);
    expect(target).toBeGreaterThan(thumb);
    expect(html.indexOf('class="tray')).toBeGreaterThan(target);
    expect(html).not.toContain("w-3/5");
  });

  test("S01: czekając, widzę dużą własną flotę, a cel jako miniaturę nad nią", () => {
    const html = renderToStaticMarkup(<Statki view={battle(B)} me={A} players={PLAYERS} canMove={false} onMove={noop} />);
    const thumb = html.search(/<svg[^>]*aria-label="Cel: Bartek"/);
    expect(thumb).toBeGreaterThan(-1);
    expect(html.indexOf('<section aria-label="Twoja flota"')).toBeGreaterThan(thumb);
  });

  test("S02: „Obróć” i „Losuj” nad tacą, w tacy sama gotowość na całą szerokość", () => {
    const html = renderToStaticMarkup(<Statki view={placing} me={A} players={PLAYERS} canMove onMove={noop} />);
    const tray = html.indexOf('class="tray');
    expect(html.indexOf("Losuj")).toBeLessThan(tray);
    expect(html.indexOf("Obróć")).toBeLessThan(tray);
    expect(html.slice(tray)).toMatch(/<button[^>]*class="[^"]*w-full[^"]*"[^>]*>.*Zgłaszam gotowość/);
  });

  test("S03: plansze zamieniają się bez view transition", () => {
    const source = readFileSync(new URL("./Statki.tsx", import.meta.url), "utf8");
    const css = readFileSync(new URL("../index.css", import.meta.url), "utf8");
    expect(source).not.toContain("startViewTransition");
    expect(css).not.toContain("statki-own");
  });
});

describe("Chińczyk", () => {
  const chinczyk = GAMES.chinczyk;
  const base = chinczyk.playerView(chinczyk.setup([A, B], createRng(1)), A) as ChinczykView;
  const moving = (pawns: number[], dice: number, movable: number[], targets: Record<number, number>): ChinczykView => ({
    ...base,
    pawns: { ...base.pawns, [A]: pawns },
    phase: "move",
    turn: A,
    dice,
    movable,
    targets,
    last: { roll: 1, player: A, dice },
  });
  const render = (view: ChinczykView, canMove = true) =>
    renderToStaticMarkup(<Chinczyk view={view} me={A} players={PLAYERS} canMove={canMove} onMove={noop} />);

  test("C02: jeden pionek z ruchem jest wybrany, przycisk od razu nazywa ruch", () => {
    const html = render(moving([5, -1, -1, -1], 4, [0], { 0: 9 }));
    expect(html).toContain("Rusz o 4 pola");
    expect(html).not.toContain("Dotknij pionka");
  });

  test("C02: same pionki w bazie to jeden wybór: „Wyjdź na start”", () => {
    const html = render(moving([-1, -1, -1, -1], 6, [0, 1, 2, 3], { 0: 0, 1: 0, 2: 0, 3: 0 }));
    expect(html).toContain("Wyjdź na start");
  });

  test("C02: przy kilku różnych pionkach dalej trzeba dotknąć pionka", () => {
    const html = render(moving([5, 12, -1, -1], 4, [0, 1], { 0: 9, 1: 16 }));
    expect(html).toContain("Dotknij pionka");
  });

  test("C01: po moim rzucie bez szóstki pasek mówi o rzucie, nie „wyrzucasz”", () => {
    const view: ChinczykView = {
      ...base,
      phase: "roll",
      turn: B,
      dice: null,
      movable: [],
      targets: {},
      last: { roll: 1, player: A, dice: 2, note: "none" },
    };
    const html = render(view, false);
    expect(html).toContain("Twój</span> rzut: 2");
    expect(html).toContain("Bez szóstki, koniec tury.");
    expect(html).not.toMatch(/wyrzucasz|tura przechodzi/);
  });

  test("C01: rzut rywala to „Bartek: rzut 4”", () => {
    const view: ChinczykView = {
      ...base,
      phase: "roll",
      turn: A,
      dice: null,
      movable: [],
      targets: {},
      last: { roll: 1, player: B, dice: 4, note: "none" },
    };
    expect(render(view, false)).toContain("Bartek</span>: rzut 4");
  });
});

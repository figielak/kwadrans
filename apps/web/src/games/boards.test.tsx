import { type ChinczykView, createRng, GAMES, type LabiryntView, type LobbyPlayer, type MemoryView, type PiecWRzedzieView } from "@kwadrans/games";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { Chinczyk } from "./Chinczyk.tsx";
import { Labirynt } from "./Labirynt.tsx";
import { Memory } from "./Memory.tsx";
import { PiecWRzedzie } from "./PiecWRzedzie.tsx";

// Gry planszowe po kolei (22-05):
// - W06: czekający nie widzi zdania „Ola się zastanawia…” / „szuka pary…”, bo nagłówek mówi „Ruch: Ola”; zdanie zostaje dla czytnika ekranu,
// - L02: w turze Labiryntu przełącznik pionek/ściana i przycisk ruchu stoją w jednym rzędzie (przełącznik to dwie ikony 48 px).

const A = "p1";
const B = "p2";
const lobby = (id: string, nick: string, color: string): LobbyPlayer => ({ id, nick, color, connected: true, ready: false });
const PLAYERS = [lobby(A, "Ania", "#3b9eff"), lobby(B, "Bartek", "#ffc53d")];
const noop = () => {};

describe("czekający (W06)", () => {
  test("Gomoku: kto się zastanawia tylko dla czytnika ekranu", () => {
    const view = GAMES["piec-w-rzedzie"].playerView(GAMES["piec-w-rzedzie"].setup([A, B], createRng(1)), B) as PiecWRzedzieView;
    const html = renderToStaticMarkup(<PiecWRzedzie view={view} players={PLAYERS} canMove={false} onMove={noop} />);
    expect(html).toMatch(/<span class="sr-only">Ania się zastanawia/);
  });

  test("Memory: kto szuka pary tylko dla czytnika ekranu, własna tura dalej mówi, co odkryć", () => {
    const view = GAMES.memory.playerView(GAMES.memory.setup([A, B], createRng(1)), B) as MemoryView;
    expect(renderToStaticMarkup(<Memory view={view} players={PLAYERS} canMove={false} onMove={noop} />)).toMatch(/<span class="sr-only">Ania szuka pary/);
    expect(renderToStaticMarkup(<Memory view={view} players={PLAYERS} canMove onMove={noop} />)).toContain("Odkryj pierwszą kartę");
  });
});

describe("Labirynt: sterowanie w jednym rzędzie (L02)", () => {
  const view = GAMES.labirynt.playerView(GAMES.labirynt.setup([A, B], createRng(1)), A) as LabiryntView;
  const html = renderToStaticMarkup(<Labirynt view={view} me={A} players={PLAYERS} canMove onMove={noop} />);

  test("przełącznik to dwie ikony z nazwą dla czytnika i liczbą ścian", () => {
    expect(html).toMatch(/<button[^>]*aria-pressed="true"[^>]*aria-label="Pionek"|<button[^>]*aria-label="Pionek"[^>]*aria-pressed="true"/);
    expect(html).toMatch(/aria-label="Ściana, zostało 10"/);
  });

  test("przełącznik i przycisk ruchu w jednym rzędzie, bez kolumny", () => {
    const source = readFileSync(new URL("./Labirynt.tsx", import.meta.url), "utf8");
    expect(source).not.toContain('<div className="flex w-full flex-col gap-2">');
    expect(html).toMatch(/role="group" aria-label="Rodzaj ruchu"/);
  });
});

describe("40-10: Labirynt bez jednej osoby", () => {
  const seats = [A, B, "p3"];
  const state = { ...GAMES.labirynt.setup(seats, createRng(1)) as LabiryntView, pawns: [{ x: 4, y: 5 }, { x: 4, y: 4 }, { x: 4, y: 0 }] };
  const celina = lobby("p3", "Celina", "#46a758");
  const draw = (view: LabiryntView, bartek: LobbyPlayer) => renderToStaticMarkup(<Labirynt view={view} me={A} players={[PLAYERS[0], bartek, celina]} canMove onMove={noop} />);

  test("pionek osoby poza grą jest przygaszony i leży pod kropką ruchu na jego polu", () => {
    const left = { ...PLAYERS[1], connected: false, left: true as const };
    const html = draw(GAMES.labirynt.leave!(state, B, createRng(1)) as LabiryntView, left);
    expect(html).toContain("Bartek: kolumna 5, rząd 5, poza grą");
    expect(html).toMatch(/<g[^>]*opacity="0.4"/);
    expect(html.indexOf(">B</text>")).toBeLessThan(html.indexOf('cx="45" cy="45" r="1.6"'));
  });

  test("obecny pionek zajmuje pole: kropka jest za nim", () => {
    const html = draw(state, PLAYERS[1]);
    expect(html).not.toContain('cx="45" cy="45" r="1.6"');
    expect(html).toContain('cx="45" cy="35" r="1.6"');
    expect(html).not.toMatch(/opacity="0.4"/);
  });
});

describe("40-11: Chińczyk bez jednej osoby", () => {
  const seats = [A, B, "p3"];
  const gone = { ...PLAYERS[1], connected: false, left: true as const };
  const celina = lobby("p3", "Celina", "#46a758");
  const state = GAMES.chinczyk.setup(seats, createRng(1), "klasyczny") as ChinczykView;
  const home = [43, 42, 41, 40];
  const done = (player: string, ranking: string[]) => ({
    ...state,
    turn: "p3",
    movable: [],
    targets: {},
    pawns: { ...state.pawns, [player]: home },
    ranking,
    last: { roll: 9, player, dice: 1, move: { pawn: 3, from: 39, to: 40, captured: [] } },
  });
  const draw = (view: ChinczykView, bartek: LobbyPlayer) => renderToStaticMarkup(<Chinczyk view={view} me="p3" players={[PLAYERS[0], bartek, celina]} canMove={false} onMove={noop} />);

  test("pionki osoby poza grą są przygaszone, pozostałe nie", () => {
    const view = GAMES.chinczyk.playerView(state, "p3") as ChinczykView;
    expect(draw(view, gone).match(/opacity-40/g)).toHaveLength(4);
    expect(draw(view, PLAYERS[1])).not.toContain("opacity-40");
  });

  test("miejsce na mecie liczy tylko obecnych, tak jak wynik partii", () => {
    expect(draw(done(A, [B, A]), gone)).toContain("Ania kończy na 1. miejscu!");
    expect(draw(done(A, [B, A]), PLAYERS[1])).toContain("Ania kończy na 2. miejscu!");
    expect(draw(done(B, [B]), gone)).not.toContain("miejscu!");
  });
});

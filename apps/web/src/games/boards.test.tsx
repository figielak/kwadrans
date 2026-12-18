import { createRng, GAMES, type LabiryntView, type LobbyPlayer, type MemoryView, type PiecWRzedzieView } from "@kwadrans/games";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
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

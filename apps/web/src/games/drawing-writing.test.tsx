import { createRng, GAMES, type KalamburyView, type LobbyPlayer, type PanstwaMiastaView, PM_CATEGORIES } from "@kwadrans/games";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, test, vi } from "vitest";
import { Kalambury } from "./Kalambury.tsx";
import { PanstwaMiasta } from "./PanstwaMiasta.tsx";

// Kalambury i Państwa-miasta (22-08), wiersze spisu:
// - W08/K04: po własnym „Dalej” taca ma notkę bez wypełnienia (klepsydra), nie wyszarzony przycisk z listą nicków,
// - K01: przy wyborze hasła bez zdania o limicie, hasła zaraz pod nagłówkiem,
// - K02: w odsłonie pierwszej rundy sam wynik, bez „+15” obok tej samej sumy,
// - K03: po trafieniu jedno zdanie w tacy, linia „Trafione” bez mnie,
// - Q01: pisanie bez przycisku „Dalej”, następne pole to ikona,
// - Q02: po własnym STOP „Oddajesz kartkę”, bez zdania „Czekamy, aż reszta skończy pisać”,
// - Q03: objaśnienie głosowania tylko w pierwszej rundzie.

const [A, B, C, D] = ["p1", "p2", "p3", "p4"];
const lobby = (id: string, nick: string, color: string): LobbyPlayer => ({ id, nick, color, connected: true, ready: false });
const PLAYERS = [lobby(A, "Ania", "#3b9eff"), lobby(B, "Bartek", "#ffc53d"), lobby(C, "Celina", "#46a758"), lobby(D, "Darek", "#8e7cff")];
const text = (markup: string) => markup.replace(/<span class="sr-only">.*?<\/span>/g, " ").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
const buttons = (markup: string) => (markup.match(/<button[^>]*>.*?<\/button>/g) ?? []).map((b) => ({ html: b, label: b.replace(/<[^>]*>/g, "").trim() }));
const noop = () => {};

beforeAll(() => {
  // Płótno Kalamburów mierzy wysokość okna już przy pierwszym renderze.
  vi.stubGlobal("window", { innerHeight: 640, innerWidth: 360 });
});

describe("Kalambury", () => {
  const game = GAMES.kalambury;
  const start = game.setup([A, B, C, D], createRng(1));
  const base = (me: string) => game.playerView(start, me) as KalamburyView;
  const render = (view: KalamburyView, me: string) =>
    renderToStaticMarkup(<Kalambury view={view} me={me} players={PLAYERS} timer={<span />} onMove={noop} />);
  const drawer = base(A).drawer;
  const guesser = [A, B, C, D].find((p) => p !== drawer)!;
  const other = [A, B, C, D].find((p) => p !== drawer && p !== guesser)!;
  const nick = (id: string) => PLAYERS.find((p) => p.id === id)!.nick;
  const reveal = (round: number, ready: string[]): KalamburyView => ({
    ...base(guesser),
    phase: "reveal",
    round,
    word: "kot",
    guessed: [guesser],
    ready,
    roundScores: { [drawer]: 5, [guesser]: 15, [other]: 0, ...Object.fromEntries([A, B, C, D].filter((p) => p !== drawer && p !== guesser && p !== other).map((p) => [p, 0])) },
    totals: { [A]: 0, [B]: 0, [C]: 0, [D]: 0, [drawer]: round === 0 ? 5 : 25, [guesser]: round === 0 ? 15 : 30 },
  });

  test("K01: rysujący wybiera hasło bez zdania o limicie", () => {
    const html = render({ ...base(drawer), choices: ["kot", "dom", "rower"] }, drawer);
    expect(text(html)).not.toContain("Gdy czas minie");
    expect(buttons(html).map((b) => b.label)).toEqual(expect.arrayContaining(["kot", "dom", "rower"]));
  });

  test("K02: w odsłonie pierwszej rundy bez przyrostu obok tej samej sumy", () => {
    const first = text(render(reveal(0, []), guesser));
    expect(first).not.toContain("+15");
    expect(first).not.toContain("+5");
    const second = text(render(reveal(1, []), guesser));
    expect(second).toContain("+15");
    expect(second).toContain("+5");
  });

  test("K03: po trafieniu jedno zdanie w tacy, w linii trafień tylko inni", () => {
    const drawing: KalamburyView = { ...base(guesser), phase: "draw", guessed: [guesser] };
    const alone = text(render(drawing, guesser));
    expect(alone.match(/Trafione/g)).toHaveLength(1);
    expect(alone).not.toContain(`Trafione: ${nick(guesser)}`);
    const both = text(render({ ...drawing, guessed: [guesser, other] }, guesser));
    expect(both).toContain(`Trafione: ${nick(other)}`);
    expect(both).not.toContain(`${nick(guesser)},`);
  });

  test("W08/K04: po własnym „Dalej” notka w tacy zamiast wyszarzonego przycisku", () => {
    const html = render(reveal(0, [guesser]), guesser);
    expect(buttons(html).find((b) => b.label.startsWith("Czekamy"))).toBeUndefined();
    expect(html).toMatch(/role="status"[^>]*>.*Czekamy na 3 osoby/);
    const last = render(reveal(0, [A, B, C, D].filter((p) => p !== other)), guesser);
    expect(text(last)).toContain(`Czekamy na: ${nick(other)}`);
  });
});

describe("Państwa-miasta", () => {
  const game = GAMES["panstwa-miasta"];
  const start = game.setup([A, B, C, D], createRng(1)) as PanstwaMiastaView;
  const letter = start.letters[0];
  const render = (view: PanstwaMiastaView, waitingFor: string[] = []) =>
    renderToStaticMarkup(<PanstwaMiasta view={view} me={A} players={PLAYERS} waitingFor={waitingFor} timer={<span />} onMove={noop} />);
  const answers = Object.fromEntries([A, B, C, D].map((p) => [p, PM_CATEGORIES.map((_, i) => (i === 0 ? `${letter}abc` : ""))]));

  test("Q01: niepełna kartka ma STOP i ikonę następnego pola, bez „Dalej”", () => {
    const html = render({ ...start, answers });
    const labels = buttons(html).map((b) => b.label);
    expect(labels).not.toContain("Dalej");
    expect(labels).toContain("STOP");
    expect(buttons(html).some((b) => b.html.includes('aria-label="Następne pole"'))).toBe(true);
  });

  test("Q02: po własnym STOP „Oddajesz kartkę”, bez zdania o czekaniu na pisanie", () => {
    const t = text(render({ ...start, answers, stop: A, done: [A] }, [B, C, D]));
    expect(t).toContain("Oddajesz kartkę");
    expect(t).not.toContain("Ania oddaje");
    expect(t).not.toContain("Czekamy, aż reszta skończy pisać");
  });

  test("Q03: objaśnienie głosowania tylko w pierwszej rundzie", () => {
    const vote = { ...start, answers, phase: "vote" as const, done: [A, B, C, D], stop: B };
    expect(text(render(vote, [A, B, C, D]))).toContain("Dotknij cudzej odpowiedzi");
    expect(text(render({ ...vote, round: 1, letters: [letter, letter] }, [A, B, C, D]))).not.toContain("Dotknij cudzej odpowiedzi");
  });

  test("W08: po własnym „Dalej” w wynikach rundy notka w tacy zamiast wyszarzonego przycisku", () => {
    const summary = { ...start, answers, phase: "summary" as const, ready: [A], roundScores: Object.fromEntries([A, B, C, D].map((p) => [p, PM_CATEGORIES.map(() => 0)])) };
    const html = render(summary, [B, C, D]);
    expect(buttons(html).find((b) => b.label.startsWith("Czekamy"))).toBeUndefined();
    expect(html).toMatch(/role="status"[^>]*>.*Czekamy na 3 osoby/);
  });
});

import type { KampusStats } from "@kwadrans/games";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { KampusSummary } from "./KampusSummary.tsx";

// Kampus Tour (22-09), wiersze spisu:
// - T01: decyzja zaraz po zatrzymaniu pionka; pominięcie animacji zostaje, ale bez napisu, że trzeba dotknąć,
// - T02: budowa w jednej linii: sama nazwa pola (uwaga o komplecie jest przy wyborze poziomu),
// - T03: podsumowanie jak wynik innych gier: tytuł (podbity u zwycięzcy), miejsca, linia wieczoru, potem wykres; reakcje zwinięte,
// - T04: narożne kafle bez „wygrane 0”,
// - W06: czekający nie czyta, że rywal rzuca kośćmi (mówi to nagłówek „Ruch: …”).

const tour = readFileSync(new URL("./KampusTour.tsx", import.meta.url), "utf8");
const game = readFileSync(new URL("../screens/Game.tsx", import.meta.url), "utf8");
const kampusBranch = game.slice(game.indexOf('if (def.id === "kampus-tour") {'), game.indexOf("// Labirynt: przy wygranych"));

describe("Kampus Tour: plansza", () => {
  test("T01: bez napisu „Dotknij, aby przejść do decyzji”", () => {
    expect(tour).not.toContain("Dotknij, aby przejść do decyzji");
    expect(tour).toContain('aria-label="Pomiń animację"');
  });

  test("T02: budowa w jednej linii, bez uwagi o komplecie w środku planszy", () => {
    expect(tour).not.toContain("wyższe poziomy po zebraniu kompletu");
    expect(tour).toMatch(/<p className="truncate text-center text-sm font-medium">\s*Budujesz: \{BOARD\[here\]\.name\}/);
  });

  test("T04: narożne kafle bez punktów wieczoru", () => {
    expect(tour).not.toContain("wygrane {scores");
  });

  test("W06: bez zdania, że rywal rzuca kośćmi", () => {
    expect(tour).not.toContain("rzuca kośćmi…");
    expect(tour).not.toMatch(/\{nick\(view\.turn!\)\} decyduje o/);
  });
});

describe("Kampus Tour: podsumowanie (T03)", () => {
  const stats: KampusStats = { wealth: { a: [200, 260], b: [200, 180] }, rentPaid: {}, tileIncome: {}, doubles: {} } as unknown as KampusStats;
  const render = (pop: boolean) =>
    renderToStaticMarkup(
      <KampusSummary
        title="Wygrywasz!"
        winner="a"
        pop={pop}
        stats={stats}
        players={["a", "b"]}
        nick={(id) => (id === "a" ? "Ania" : "Bartek")}
        color={() => "#3b9eff"}
        finalWealth={(id) => (id === "a" ? 300 : 150)}
        actions={<button type="button">Rewanż</button>}
        hero={<ol data-hero="1" />}
        evening="Prowadzisz w wieczorze"
        onClose={() => {}}
      />,
    );

  test("kolejność: tytuł, miejsca, linia wieczoru, wykres, akcje", () => {
    const html = render(false);
    const at = (s: string) => html.indexOf(s);
    expect(at("Wygrywasz!")).toBeGreaterThan(-1);
    expect(at('data-hero="1"')).toBeGreaterThan(at("Wygrywasz!"));
    expect(at("Prowadzisz w wieczorze")).toBeGreaterThan(at('data-hero="1"'));
    expect(at("<svg")).toBeGreaterThan(at("Prowadzisz w wieczorze"));
    expect(at("Rewanż")).toBeGreaterThan(at("<svg"));
  });

  test("tytuł podbity tylko u zwycięzcy", () => {
    expect(render(true)).toContain("animate-[title-pop");
    expect(render(false)).not.toContain("animate-[title-pop");
  });

  test("ekran gry: reakcje po partii zwinięte, wiersze bohatera z podbiciem i linia wieczoru", () => {
    expect(kampusBranch).not.toContain("<ReactionBar");
    expect(kampusBranch).toContain("<ReactionToggle");
    expect(kampusBranch).toMatch(/<ResultHero [^\n]*rowsOnly pop=\{winPop\}/);
    expect(kampusBranch).toContain("evening={");
  });
});

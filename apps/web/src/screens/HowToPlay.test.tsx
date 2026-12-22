import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { RulesBody, RulesButton } from "./HowToPlay.tsx";
import { HOW_TO_PLAY } from "./howToPlay.ts";

const card = HOW_TO_PLAY.podrobka!;

describe("RulesBody", () => {
  const html = renderToStaticMarkup(<RulesBody card={card} />);
  test("pokazuje cztery nagłówki, cel i wszystkie punkty", () => {
    for (const head of ["Cel", "Przebieg", "Punktacja", "Uważaj"]) expect(html).toContain(`>${head}<`);
    for (const line of [card.goal, ...card.flow, ...card.scoring, ...card.watch]) {
      expect(html).toContain(line.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;"));
    }
  });
});

describe("RulesButton", () => {
  test("gra bez karty daje pusty markup", () => {
    expect(renderToStaticMarkup(<RulesButton gameId="nie-ma" />)).toBe("");
  });
  test("karta daje przycisk z aria-label i zamknięty dialog", () => {
    const html = renderToStaticMarkup(<RulesButton gameId="podrobka" />);
    expect(html).toMatch(/<button[^>]*type="button"[^>]*aria-label="Jak grać"|<button[^>]*aria-label="Jak grać"[^>]*type="button"/);
    expect(html).toContain("<dialog");
    expect(html).not.toMatch(/<dialog[^>]*\sopen/);
    expect(html).toContain("Czas tury biegnie dalej");
    expect(html).toContain("Podróbka");
    expect(html).not.toContain("—");
  });
  test("31-09: przed partią przycisk ma widoczny podpis, a okno nie mówi o czasie tury", () => {
    const html = renderToStaticMarkup(<RulesButton gameId="podrobka" before />);
    expect(html).toContain(">Jak grać</span>");
    expect(html).not.toContain("Czas tury");
  });
  test("Kampus Tour: karta w układzie poziomym, obrócona jak plansza (22-03, W11)", () => {
    const html = renderToStaticMarkup(<RulesButton gameId="kampus-tour" landscape />);
    expect(html).toContain('aria-label="Jak grać"');
    expect(html).toMatch(/<dialog[\s\S]*class="landscape/);
    expect(html).toContain("Kampus Tour");
  });
});

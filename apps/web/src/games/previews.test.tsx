import { readFileSync } from "node:fs";
import { MINI_GAME_IDS, PLAYER_COLORS, SOLO_GAME_IDS } from "@kwadrans/games";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { GamePreview, PREVIEWS } from "./previews.tsx";

// 19-03: podgląd z ekranu instrukcji jest też kaflem gry; na kaflu stoi (`.still`), animuje się tylko wybrany.
const css = readFileSync(new URL("../index.css", import.meta.url), "utf8");

describe("rejestr podglądów", () => {
  test("każda mini-gra ma podgląd, bez wpisów spoza listy", () => {
    expect(Object.keys(PREVIEWS).sort()).toEqual([...SOLO_GAME_IDS].sort());
  });

  test.each([...SOLO_GAME_IDS])("%s: podgląd renderuje się bez stanu gry", (id) => {
    expect(renderToStaticMarkup(<GamePreview id={id} />)).not.toBe("");
  });

  test("nieruchomy podgląd ma klasę still, wybrany nie", () => {
    expect(renderToStaticMarkup(<GamePreview id="refleks" still />)).toContain("still");
    expect(renderToStaticMarkup(<GamePreview id="refleks" />)).not.toContain("still");
  });

  test("ramka podglądu jest o stopień ciemniejsza od tła pod nią, z promieniem komórki (20-10)", () => {
    const onRaised = renderToStaticMarkup(<GamePreview id="refleks" />);
    const onSurface = renderToStaticMarkup(<GamePreview id="refleks" on="surface" />);
    expect(onRaised).toMatch(/rounded-card bg-surface/);
    expect(onSurface).toMatch(/rounded-card bg-bg/);
  });

  test(".still zatrzymuje animacje potomków na klatce bazowej", () => {
    const rule = css.match(/\.still[^{]*\{([^}]*)\}/)?.[1] ?? "";
    expect(rule).toMatch(/animation-play-state: paused/);
  });

  // Na kaflu podgląd ma 88 px szerokości, więc jednostka rysunku to 0,55 px: 15 jednostek to około 8 px.
  const drawn = MINI_GAME_IDS.filter((id) => id !== "obrot");

  test.each(drawn)("%s: rysunek w ramce 160 × 100 z czytelnym tekstem", (id) => {
    const html = renderToStaticMarkup(<GamePreview id={id} still />);
    expect(html).toContain('viewBox="0 0 160 100"');
    for (const [, size] of html.matchAll(/font-size="([\d.]+)"/g)) expect(Number(size)).toBeGreaterThanOrEqual(15);
  });

  test("bez podanego koloru podgląd ma kolor gry solo, a w pokoju kolor gracza", () => {
    expect(renderToStaticMarkup(<GamePreview id="balon" still />)).toContain(PLAYER_COLORS[0]);
    expect(renderToStaticMarkup(<GamePreview id="balon" still color={PLAYER_COLORS[1]} />)).toContain(PLAYER_COLORS[1]);
  });
});

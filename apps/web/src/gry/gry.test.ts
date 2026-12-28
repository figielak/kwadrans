import { existsSync, readFileSync } from "node:fs";
import { GAMES } from "@kwadrans/games";
import { describe, expect, test } from "vitest";
import { HOW_TO_PLAY } from "../screens/howToPlay.ts";
import { PAGES } from "./pages.ts";
import { renderPage } from "./render.tsx";

// 39-02: publiczne strony gier. Statyczny HTML: cała treść stoi bez JavaScriptu, a zasady i liczby pochodzą z tych samych danych co w aplikacji.
const web = new URL("../../", import.meta.url);
const template = readFileSync(new URL("index.html", web), "utf8");
/** Tekst jak w przeglądarce: bez znaczników, z encjami zamienionymi z powrotem. */
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/\s+/g, " ");
const meta = (html: string, name: string) => new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`).exec(html)?.[1];

describe.each(Object.keys(PAGES))("strona gry: %s", (id) => {
  const page = PAGES[id];
  const html = renderPage(id, template);
  const body = text(html.slice(html.indexOf("<body")));

  test("opisuje istniejącą grę i pokazuje całe zasady oraz tryby bez JavaScriptu", () => {
    const game = GAMES[id];
    expect(html).not.toContain("<script");
    expect(html.match(/<h1/g)).toHaveLength(1);
    const card = HOW_TO_PLAY[id];
    for (const line of [card.goal, ...card.flow, ...card.scoring, ...card.watch]) expect(body).toContain(line.replace(/\s+/g, " "));
    for (const mode of game.modes ?? []) {
      expect(body).toContain(mode.name);
      expect(body).toContain(mode.hint);
    }
    expect(body).toContain(game.minPlayers === game.maxPlayers ? `${game.minPlayers} osoby` : `${game.minPlayers}-${game.maxPlayers} os`);
  });

  test("„Zagraj” prowadzi do pokoju z tą grą", () => {
    expect(html).toContain(`href="/?gra=${id}"`);
  });

  test("ma własny tytuł, opis, adres kanoniczny i podgląd linku", () => {
    const title = /<title>([^<]*)<\/title>/.exec(html)![1];
    expect(title).toBe(page.title);
    expect(title.length).toBeLessThanOrEqual(60);
    expect(meta(html, "description")).toBe(page.description);
    expect(page.description.length).toBeLessThanOrEqual(160);
    expect(html.match(/rel="canonical"/g)).toHaveLength(1);
    expect(html).toContain(`<link rel="canonical" href="https://games.figielak.dev/gry/${id}" />`);
    expect(meta(html, "og:title")).toBe(page.title);
    expect(meta(html, "og:description")).toBe(page.description);
    expect(html).not.toContain(/<title>([^<]*)<\/title>/.exec(template)![1]);
  });

  test("zrzuty istnieją i mają opis", () => {
    expect(page.shots.length).toBeGreaterThan(0);
    for (const shot of page.shots) {
      expect(existsSync(new URL(`public${shot.src}`, web)), shot.src).toBe(true);
      expect(shot.alt.length).toBeGreaterThan(20);
    }
  });

  test("teksty bez em-dashy", () => expect(html.slice(html.indexOf("<body"))).not.toContain("—"));
});

test("zmieniony szablon strony głównej przerywa budowanie zamiast dać zły opis", () => {
  expect(() => renderPage("statki", template.replace("og:title", "og:tytul"))).toThrow("og:title");
});

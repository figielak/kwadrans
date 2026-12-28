import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";

// 39-01: ekran główny otwarty z adresu z grą, bez zapamiętanego nicku.
vi.hoisted(() => {
  Object.assign(globalThis, { location: { hostname: "localhost", origin: "http://localhost", search: "", hash: "" } });
});
const { Home } = await import("./Home.tsx");
const html = (search: string) => {
  location.search = search;
  return renderToStaticMarkup(<Home onRoom={() => {}} onParty={() => {}} />);
};
beforeEach(() => void (location.search = ""));

test("nowy gracz widzi, do jakiej gry wpisuje nick", () => {
  expect(html("?gra=statki")).toContain("Wpisz nick, żeby utworzyć pokój: Statki");
});

test("nieznana gra to zwykły ekran główny", () => {
  expect(html("?gra=szachy")).toBe(html(""));
  expect(html("")).not.toContain("Wpisz nick, żeby");
});

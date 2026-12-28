import { expect, test } from "vitest";
import { gameInLink } from "./link.ts";

// 39-01: adres `/?gra=statki` prowadzi prosto do pokoju z wybraną grą.
test("znane id gry z adresu", () => {
  expect(gameInLink("?gra=statki")).toBe("statki");
  expect(gameInLink("?a=1&gra=piec-w-rzedzie")).toBe("piec-w-rzedzie");
});

test("nieznane id, brak gry i nazwy z prototypu obiektu dają zwykły ekran główny", () => {
  for (const search of ["", "?gra=", "?gra=szachy", "?gra=constructor", "?gra=__proto__"]) expect(gameInLink(search)).toBeNull();
});

test("zaproszenie z kodem wygrywa z grą", () => {
  expect(gameInLink("?gra=statki&kod=ABCD")).toBeNull();
});

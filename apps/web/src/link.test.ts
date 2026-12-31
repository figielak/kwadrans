import { expect, test } from "vitest";
import { gameInLink, pageBefore } from "./link.ts";

// 39-01: adres `/?gra=statki` prowadzi prosto do pokoju z wybraną grą.
test("znane id gry z adresu", () => {
  expect(gameInLink("?gra=statki")).toBe("statki");
  expect(gameInLink("?a=1&gra=piec-w-rzedzie")).toBe("piec-w-rzedzie");
});

test("nieznane id, brak gry i nazwy z prototypu obiektu dają zwykły ekran główny", () => {
  for (const search of ["", "?gra=", "?gra=szachy", "?gra=constructor", "?gra=__proto__", "?gra=mafia", "?gra=pod-przykrywka"]) expect(gameInLink(search)).toBeNull();
});

test("zaproszenie z kodem wygrywa z grą", () => {
  expect(gameInLink("?gra=statki&kod=ABCD")).toBeNull();
});

// 39-06: ze strony gry przychodzi się zwykłym linkiem, więc stronę zna adres poprzedniej karty.
test("strona gry, z której ktoś wszedł", () => {
  const origin = "https://games.figielak.dev";
  expect(pageBefore(`${origin}/gry/statki`, origin)).toBe("statki");
  expect(pageBefore(`${origin}/gry?utm_source=x`, origin)).toBe("gry");
  for (const from of ["", `${origin}/`, `${origin}/statystyki`, `${origin}/gry/szachy`, `${origin}/gry/constructor`, "https://google.com/gry/statki", "https://google.com/", "nie adres"]) expect(pageBefore(from, origin), from).toBeNull();
});

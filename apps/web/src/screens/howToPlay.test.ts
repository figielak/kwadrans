import {
  GAMES,
  isMainGame,
  KALAMBURY_HALF_SECONDS,
  KAMPUS_ROUNDS,
  KAPSLE_AIM_SECONDS,
  KAPSLE_ROUNDS,
  KRESKI_TURN_SECONDS,
  LICYTACJA_CHOOSE_SECONDS,
  LICYTACJA_ROUNDS,
  PODROBKA_ROUNDS,
  PODROBKA_VOTE_SECONDS,
  PODROBKA_WRITE_SECONDS,
  POPRAWKA_TURN_SECONDS,
} from "@kwadrans/games";
import { expect, test } from "vitest";
import { HOW_TO_PLAY, type HowToPlay } from "./howToPlay.ts";

const GAME_IDS = ["anonimowe-wyznania", "ranking-znajomych", "piec-sekund", "pod-przykrywka", "tajniacy", "klocki", "sloik", "podrobka", "czolko", "poprawka", "licytacja", "kapsle", "minigolf", "wyscig-kurczakow", "kropki-i-kreski", "piec-w-rzedzie", "statki", "chinczyk", "memory", "kalambury", "labirynt", "panstwa-miasta"];
const CARDS = [...GAME_IDS, "kampus-tour"];
const limit = (id: string) => (id === "kampus-tour" ? 1800 : 900);
const text = (card: HowToPlay) => [card.goal, ...card.flow, ...card.scoring, ...card.watch].join(" ");

test("karty gier istnieją, a klucze to id z GAMES", () => {
  for (const id of CARDS) expect(HOW_TO_PLAY[id], id).toBeDefined();
  for (const id of Object.keys(HOW_TO_PLAY)) expect(GAMES[id], id).toBeDefined();
});

test("karta ma cel, 2-4 punkty przebiegu, 1-4 punktacji i 2-3 uwagi", () => {
  for (const id of CARDS) {
    const card = HOW_TO_PLAY[id]!;
    expect(card.goal.trim().length, id).toBeGreaterThan(0);
    expect(card.flow.length, id).toBeGreaterThanOrEqual(2);
    expect(card.flow.length, id).toBeLessThanOrEqual(4);
    expect(card.scoring.length, id).toBeGreaterThanOrEqual(1);
    expect(card.scoring.length, id).toBeLessThanOrEqual(4);
    expect(card.watch.length, id).toBeGreaterThanOrEqual(2);
    expect(card.watch.length, id).toBeLessThanOrEqual(3);
  }
});

test("karta ma najwyżej 900 znaków, Kampus Tour 1800", () => {
  for (const id of CARDS) expect(text(HOW_TO_PLAY[id]!).length, id).toBeLessThanOrEqual(limit(id));
});

test("karty bez em-dasha i nazw cudzych gier", () => {
  for (const id of CARDS) expect(text(HOW_TO_PLAY[id]!), id).not.toMatch(/—|Skull|Uno|Quoridor|Business Tour/);
});

test("liczby rund i limitów pochodzą ze stałych gier", () => {
  expect(text(HOW_TO_PLAY.kapsle!)).toContain(String(KAPSLE_ROUNDS));
  expect(text(HOW_TO_PLAY.kapsle!)).toContain(String(KAPSLE_AIM_SECONDS));
  expect(text(HOW_TO_PLAY.podrobka!)).toContain(String(PODROBKA_ROUNDS));
  expect(text(HOW_TO_PLAY.podrobka!)).toContain(String(PODROBKA_WRITE_SECONDS));
  expect(text(HOW_TO_PLAY.podrobka!)).toContain(String(PODROBKA_VOTE_SECONDS));
});

test("Poprawka nazywa wszystkie siedem kart z efektem i limit tury", () => {
  const card = text(HOW_TO_PLAY.poprawka!);
  for (const name of ["Kolokwium", "Dziekanka", "Zmiana planu", "Termin zerowy", "Warunek", "Przepisywanie", "Sesja"]) expect(card).toContain(name);
  expect(card).toContain(`${POPRAWKA_TURN_SECONDS} s`);
});

test("Chińczyk opisuje tryb Szybki, Statki trafienie z kolejnym strzałem, Labirynt wybór kroku albo ścianki", () => {
  expect(text(HOW_TO_PLAY.chinczyk!)).toMatch(/Szybki/);
  expect(text(HOW_TO_PLAY.statki!)).toMatch(/Trafienie[^.]*kolejny strzał|kolejny strzał/i);
  expect(text(HOW_TO_PLAY.labirynt!)).toMatch(/krok/i);
  expect(text(HOW_TO_PLAY.labirynt!)).toMatch(/ściank/i);
});

test("Kalambury i Państwa-miasta wyjaśniają limit fazy i głosowanie", () => {
  expect(text(HOW_TO_PLAY.kalambury!)).toContain(String(KALAMBURY_HALF_SECONDS));
  expect(text(HOW_TO_PLAY["panstwa-miasta"]!)).toMatch(/STOP/);
  expect(text(HOW_TO_PLAY["panstwa-miasta"]!)).toMatch(/głosu/i);
});

test("strażnik: każda gra główna ma kartę, a kart nie ma nic poza grami głównymi", () => {
  const main = Object.keys(GAMES).filter(isMainGame);
  for (const id of main) expect(HOW_TO_PLAY[id], id).toBeDefined();
  for (const id of Object.keys(HOW_TO_PLAY)) expect(main, id).toContain(id);
  expect(Object.keys(HOW_TO_PLAY).sort()).toEqual([...main].sort());
});

test("Kampus Tour podaje 20 rund jako granicę długości partii", () => {
  expect(KAMPUS_ROUNDS).toBe(20);
  expect(text(HOW_TO_PLAY["kampus-tour"]!)).toContain(String(KAMPUS_ROUNDS));
});

test("Kropki i kreski podają limit ruchu i kolejny ruch po zamknięciu kwadratu", () => {
  const card = text(HOW_TO_PLAY["kropki-i-kreski"]!);
  expect(card).toContain(String(KRESKI_TURN_SECONDS));
  expect(card).toMatch(/kolejn\w+ (ruch|kresk)/i);
});

test("Licytacja podaje rundy, czas wyboru, znoszenie równych kart i przechodzenie nagrody", () => {
  const card = text(HOW_TO_PLAY.licytacja!);
  expect(card).toContain(String(LICYTACJA_ROUNDS));
  expect(card).toContain(String(LICYTACJA_CHOOSE_SECONDS));
  expect(card).toMatch(/znoszą/);
  expect(card).toMatch(/przechodzi do następnej rundy/);
});

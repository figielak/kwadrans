import { GAMES, MINI_GAME_IDS, type PiecWRzedzieView } from "@kwadrans/games";
import { describe, expect, test } from "vitest";
import { BOTS } from "./boty.ts";
import { DEMOS, demoGame, hasDemo } from "./demo.ts";
import { LocalMatch } from "./lokalna.ts";

const withBots = Object.keys(DEMOS).filter((id) => DEMOS[id].people > 1);

test("demo ma każda mini-gra i dłuższa gra solo, a adres prowadzi tylko do gier z demem", () => {
  for (const id of [...MINI_GAME_IDS, "sloik", "klocki"]) expect(DEMOS[id].people, id).toBe(1);
  expect(demoGame("/demo/statki")).toBe("statki");
  expect(demoGame("/demo/constructor")).toBeNull();
  expect(demoGame("/demo/mafia")).toBeNull();
  expect(demoGame("/gry/statki")).toBeNull();
  expect(hasDemo("toString")).toBe(false);
});

describe.each(withBots)("boty: %s", (id) => {
  const { people, mode } = DEMOS[id];

  test("skład i tryb istnieją", () => {
    expect(people).toBeGreaterThanOrEqual(GAMES[id].minPlayers);
    expect(people).toBeLessThanOrEqual(GAMES[id].maxPlayers);
    if (mode) expect(GAMES[id].modes!.map((m) => m.id)).toContain(mode);
    expect(BOTS[id]).toBeDefined();
  });

  test("same boty dogrywają partię do końca", () => {
    for (const seed of [1, 2, 3]) {
      const match = new LocalMatch(id, people, mode, seed);
      for (let i = 0; i < 4000 && !match.def.isOver(match.state); i++) expect(match.bot(match.def.waitingFor(match.state)[0]), `${id}, ruch ${i}`).toBe(true);
      expect(match.def.isOver(match.state), `ziarno ${seed}`).not.toBeNull();
    }
  });
});

/** Ile z `n` partii wygrywa bot z losowymi ruchami zegara. */
const winsAgainstChance = (id: string, n: number) => {
  let wins = 0;
  for (let seed = 1; seed <= n; seed++) {
    const match = new LocalMatch(id, 2, DEMOS[id].mode, seed);
    while (!match.def.isOver(match.state)) {
      const [player] = match.def.waitingFor(match.state);
      if (player === "g1") match.bot(player);
      else match.tick(player);
    }
    if (match.def.isOver(match.state)!.winner === "g1") wins++;
  }
  return wins;
};

test.each(["statki", "piec-w-rzedzie", "kropki-i-kreski", "labirynt", "memory"])("bot gra lepiej niż losowo: %s", (id) => {
  expect(winsAgainstChance(id, 12)).toBeGreaterThanOrEqual(9);
});

test("Gomoku: bot blokuje cztery w linii", () => {
  const match = new LocalMatch("piec-w-rzedzie", 2, undefined, 1);
  // Czwórka przy krawędzi ma jeden wolny koniec.
  for (const [mine, bot] of [[0, 100], [1, 130], [2, 160], [3, null]] as const) {
    match.move("g0", { x: mine, y: 7 });
    if (bot !== null) match.move("g1", { x: bot % 15, y: Math.floor(bot / 15) });
  }
  match.bot("g1");
  expect((match.state as PiecWRzedzieView).lastMove).toEqual({ x: 4, y: 7 });
});

import { RYBY_GEAR, RYBY_SPECIES } from "@kwadrans/games";
import { expect, test } from "vitest";
import { GEAR_ITEMS, LEVELS, money, offer } from "./rybySklep.ts";

const gear = { rod: 1, float: 6, boat: 1, sonar: 1 };

test("każdy poziom ma własną nazwę i efekt", () => {
  for (const item of GEAR_ITEMS) {
    expect(LEVELS[item]).toHaveLength(RYBY_GEAR[item].length);
    expect(new Set(LEVELS[item].map((l) => l.name)).size).toBe(LEVELS[item].length);
  }
});

test("wędka obiecuje pospolitą rybę dokładnie swojej klasy", () => {
  for (const [id, stem, level] of [["karp", "karpia", 2], ["szczupak", "szczupaka", 3], ["dorsz", "dorsza", 4]] as const) {
    expect(LEVELS.rod[level - 1].effect).toContain(stem);
    expect(RYBY_SPECIES.find((s) => s.id === id)).toMatchObject({ weight: level, rarity: "common" });
  }
});

test("oferta: następny poziom, brakujące monety, a przy najlepszym nic", () => {
  expect(offer("rod", gear, 400)).toMatchObject({ level: 2, price: 450, missing: 50, name: "Wędka szklana" });
  expect(offer("rod", gear, 450)?.missing).toBe(0);
  expect(offer("float", gear, 99999)).toBe(null);
});

test("kwota ma odstęp co trzy cyfry", () => {
  expect([money(450), money(3800), money(14500)].map((s) => s.replace(/\s/g, " "))).toEqual(["450", "3 800", "14 500"]);
});

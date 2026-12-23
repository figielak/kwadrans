import { RYBY_GEAR, RYBY_SPECIES } from "@kwadrans/games";
import { expect, test } from "vitest";
import { bestOffer, boatNeeded, buyTier, changes, GEAR_ITEMS, LEVELS, money, offer, ROD_FISH } from "./rybySklep.ts";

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

test("każdy zakup coś zmienia i umie to pokazać", () => {
  for (const item of GEAR_ITEMS) {
    for (let level = 2; level <= RYBY_GEAR[item].length; level++) {
      const rows = changes(item, level);
      expect(rows.length, `${item} ${level}`).toBeGreaterThan(0);
      for (const { from, to } of rows) expect(from, `${item} ${level}`).not.toBe(to);
    }
  }
});

test("liczby spławika biorą się z zasad", () => {
  expect(changes("float", 3)).toEqual([{ label: "Szansa na niepospolitą", from: "12%", to: "18%" }]);
  expect(changes("float", 4)).toEqual([{ label: "Szansa na rzadką", from: "brak", to: "4%" }]);
  expect(changes("float", 6).map((r) => r.to)).toEqual(["24%", "0,8%"]);
  expect(changes("boat", 2).map((r) => r.to)).toEqual(["2 z 3", "16"]);
});

test("ryba wędki jest pospolita i ma jej klasę", () => {
  ROD_FISH.forEach((id, i) => expect(RYBY_SPECIES.find((s) => s.id === id)).toMatchObject({ weight: i + 1, rarity: "common" }));
});

test("sklep otwiera się na tym, na co stać, a potem na najbliższym celu", () => {
  const start = { rod: 1, float: 1, boat: 1, sonar: 1 };
  expect(bestOffer(start, 5000)).toMatchObject({ item: "float", missing: 0 });
  expect(bestOffer(start, 420)).toMatchObject({ item: "float", missing: 0 });
  expect(bestOffer({ ...start, float: 2 }, 100)).toMatchObject({ item: "rod", missing: 350 });
  expect(bestOffer({ rod: 4, float: 6, boat: 3, sonar: 4 }, 0)).toBe(null);
});

test("sprzęt na zamknięte łowisko mówi o łodzi przed zakupem", () => {
  expect(boatNeeded("rod", 3, gear)).toBe("Przyda się z: łódź wiosłowa");
  expect(boatNeeded("rod", 3, { ...gear, boat: 2 })).toBe(null);
  expect(boatNeeded("sonar", 4, gear)).toBe("Przyda się z: łódź motorowa");
  expect(boatNeeded("float", 3, gear)).toBe(null);
});

test("świętowanie rośnie z ceną, a najlepszy poziom ma największe", () => {
  expect([buyTier("float", 2), buyTier("rod", 3), buyTier("boat", 3)]).toEqual([1, 2, 3]);
});

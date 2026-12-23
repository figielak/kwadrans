import { createRng, GAMES, type InnyView } from "@kwadrans/games";
import { expect, test } from "vitest";
import { difference } from "./Inny.tsx";

test("Inny element: zdanie po czasie nazywa prawdziwą różnicę", () => {
  const base = { sides: 5, angle: 10, hue: 200, light: 55, size: 80 };
  expect(difference(base, { ...base, sides: 6 })).toBe("inny kształt");
  expect(difference(base, { ...base, size: 70 })).toBe("trochę mniejszy");
  expect(difference(base, { ...base, size: 90 })).toBe("trochę większy");
  expect(difference(base, { ...base, light: 60.5 })).toBe("trochę jaśniejszy");
  expect(difference(base, { ...base, light: 50.1 })).toBe("trochę ciemniejszy");
  expect(difference(base, { ...base, angle: 2 })).toBe("trochę obrócony");
});

test("każda plansza partii ma nazwę różnicy", () => {
  const { trials } = GAMES.inny.setup(["a"], createRng(3)) as InnyView;
  expect(new Set(trials.map((t) => difference(t.base, t.other))).size).toBe(6);
});

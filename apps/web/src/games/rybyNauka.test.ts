import type { RybyHaulFish } from "@kwadrans/games";
import { expect, test } from "vitest";
import { createFight } from "./rybyFight.ts";
import { lessonText } from "./rybyNauka.ts";

test("podpowiedzi: puszczanie przy wysokim napięciu w pierwszym rzucie, przy pierwszym szarpnięciu w drugim", () => {
  const calm: RybyHaulFish = { size: "small", temperament: "jerky", jerks: [] };
  const jerks = [{ at: 90, ticks: 40 }, { at: 280, ticks: 40 }];
  const jerky: RybyHaulFish = { ...calm, jerks };
  const at = (fish: RybyHaulFish, tick: number, tension: number) => {
    const fight = createFight(fish, 1);
    return { ...fight, haul: { ...fight.haul, tick, tension } };
  };
  expect(lessonText(0, at(calm, 10, 40))).toBe(null);
  expect(lessonText(0, at(calm, 10, 85))).toEqual({ text: "Puść na chwilę", alarm: true });

  const [first, second] = jerks;
  const hint = { text: "Puść, gdy ryba szarpie", alarm: true };
  expect(lessonText(1, at(jerky, 0, 40))).toBe(null);
  expect(lessonText(1, at(jerky, first.at - 1, 40))).toEqual(hint);
  expect(lessonText(1, at(jerky, first.at, 40))).toEqual(hint);
  expect(lessonText(1, at(jerky, second.at - 1, 40))).toBe(null);
  expect(lessonText(2, at(jerky, first.at, 85))).toBe(null);
});

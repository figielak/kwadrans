import { createRng, createRybyHaul, createRybyTrip, stepRybyHaul } from "@kwadrans/games";
import { expect, test } from "vitest";
import { createFight } from "./rybyFight.ts";
import { lessonText, withLessons } from "./rybyNauka.ts";

const lessons = (seed: number) => {
  const rng = createRng(seed);
  const casts = createRybyTrip(rng);
  return { casts, taught: withLessons(casts, rng) };
};

test("pierwsze dwa rzuty mają po jednej małej rybie: spokojnej bez szarpnięć i płochliwej; reszta wyprawy bez zmian", () => {
  for (let seed = 1; seed <= 30; seed++) {
    const { casts, taught } = lessons(seed);
    expect(taught.slice(0, 2).map((c) => c.map((f) => [f.size, f.temperament]))).toEqual([[["small", "calm"]], [["small", "jerky"]]]);
    expect(taught[0][0].jerks).toEqual([]);
    expect(taught.slice(2)).toEqual(casts.slice(2));
  }
});

test("druga ryba szarpnie, zanim da się ją wyciągnąć", () => {
  for (let seed = 1; seed <= 30; seed++) {
    const fish = lessons(seed).taught[1][0];
    let haul = createRybyHaul(fish);
    while (haul.tick < fish.jerks[0].at && haul.status === "fighting") haul = stepRybyHaul(haul, true);
    expect(haul.status).toBe("fighting");
  }
});

test("podpowiedzi: puszczanie przy wysokim napięciu w pierwszym rzucie, przy pierwszym szarpnięciu w drugim", () => {
  const [[calm], [jerky]] = lessons(1).taught;
  const at = (fish: typeof calm, tick: number, tension: number) => ({ ...createFight(fish), haul: { ...createRybyHaul(fish), tick, tension } });
  expect(lessonText(0, at(calm, 10, 40))).toBe(null);
  expect(lessonText(0, at(calm, 10, 85))).toEqual({ text: "Puść na chwilę", alarm: true });

  const [first, second] = jerky.jerks;
  const hint = { text: "Puść, gdy ryba szarpie", alarm: true };
  expect(lessonText(1, at(jerky, 0, 40))).toBe(null);
  expect(lessonText(1, at(jerky, first.at - 1, 40))).toEqual(hint);
  expect(lessonText(1, at(jerky, first.at, 40))).toEqual(hint);
  expect(lessonText(1, at(jerky, second.at - 1, 40))).toBe(null);
  expect(lessonText(2, at(jerky, first.at, 85))).toBe(null);
});

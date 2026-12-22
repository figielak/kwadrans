import { createRng, createRybyTrip, isRybyHaulInput, replayRybyHaul } from "@kwadrans/games";
import { expect, test } from "vitest";
import { createFight, outcomeOf, stepFight } from "./rybyFight.ts";

test("zapis dotknięć z ekranu odtwarza na serwerze ten sam hol", () => {
  const rng = createRng(5);
  for (const fish of Array.from({ length: 10 }, () => createRybyTrip(rng)).flat(2)) {
    const heavy = { ...fish, weight: 2, vigor: 1.05 };
    for (const rod of [1, 2]) {
      let fight = createFight(heavy, rod);
      let down = rng() < 0.5;
      while (!outcomeOf(fight)) {
        if (rng() < 0.04) down = !down;
        fight = stepFight(fight, down);
      }
      expect(isRybyHaulInput(fight.ticks)).toBe(true);
      expect(replayRybyHaul(heavy, fight.ticks, rod)).toEqual(fight.haul);
    }
  }
});

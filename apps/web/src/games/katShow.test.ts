import { expect, test } from "vitest";
import { katHabit } from "./katShow.ts";

const truths = [20, 40, 60, 80, 90, 100, 120, 140, 160, 170];

test("zdanie o kątach rozdziela ostre i rozwarte tylko, gdy naprawdę się różnią", () => {
  expect(katHabit([5, 8, 4, 6, 0, -5, -9, -3, -7, -4], truths)).toBe("Ostre kąty zawyżone, rozwarte zaniżone");
  expect(katHabit([5, 8, 4, 6, 0, 1, -1, 0, 2, -2], truths)).toBe("Ostre kąty zwykle zawyżone");
  expect(katHabit([1, 0, -1, 1, 0, -5, -9, -3, -7, -4], truths)).toBe("Rozwarte kąty zwykle zaniżone");
  // Ten sam kierunek, brak nawyku i brak odpowiedzi: wspólne zdanie.
  expect(katHabit([-5, -8, -4, -6, 0, -5, -9, -3, -7, -4], truths)).toBeNull();
  expect(katHabit([20, -20, 1, 0, 0, 3, -4, 2, -1, 0], truths)).toBeNull();
  expect(katHabit([], truths)).toBeNull();
});

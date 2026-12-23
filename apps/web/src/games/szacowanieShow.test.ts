import { expect, test } from "vitest";
import { habit } from "./szacowanieShow.ts";

test("zdanie o nawyku: kierunek tylko, gdy naprawdę przeważa", () => {
  expect(habit([0, 0, 0], "")).toBe("Same idealne trafienia!");
  expect(habit([-2, -3, -1, 0, -4], "")).toBe("Zwykle o 2 za mało");
  expect(habit([6, 8, 7, -1], "°")).toBe("Zwykle o 5° za dużo");
  expect(habit([-3, 3, 0, 4], "")).toBe("Idealnie: 1, najdalej w rundzie 4 (+4)");
  expect(habit([-3, 5, -4, 2], "°")).toBe("Najdalej w rundzie 2 (+5°)");
  expect(habit([], "")).toBeNull();
});

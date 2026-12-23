import { expect, test } from "vitest";
import { miscount, pace } from "./dziesiatkiShow.ts";

test("rachunek po pomyłce", () => {
  expect(miscount(7, 4, 10)).toBe("7 + 4 = 11, o 1 za dużo");
  expect(miscount(2, 2, 10)).toBe("2 + 2 = 4, o 6 za mało");
});

test("zdanie o tempie", () => {
  expect(pace([1000, 1000, 1000])).toBeNull();
  expect(pace([2000, 2000, 1000, 1000])).toBe("Druga połowa szybsza o 1,0 s na parę");
  expect(pace([1000, 1000, 9000, 1500, 1500])).toBe("Druga połowa wolniejsza o 0,5 s na parę");
  expect(pace([1000, 1100, 1000, 1100])).toBe("Równe tempo, najdłużej 1,1 s");
});

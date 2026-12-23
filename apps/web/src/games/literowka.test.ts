import { expect, test } from "vitest";
import { split } from "./Literowka.tsx";

test("Literówka: po pomyłce świecą dokładnie te litery, w których był błąd", () => {
  expect(split("ogród", "ogrud")).toEqual({ right: ["ogr", "ó", "d"], wrong: ["ogr", "u", "d"] });
  expect(split("rzeka", "żeka")).toEqual({ right: ["", "rz", "eka"], wrong: ["", "ż", "eka"] });
  expect(split("lekarz", "lekaż")).toEqual({ right: ["leka", "rz", ""], wrong: ["leka", "ż", ""] });
  expect(split("hałas", "chałas")).toEqual({ right: ["", "h", "ałas"], wrong: ["", "ch", "ałas"] });
  expect(split("chleb", "hleb")).toEqual({ right: ["", "ch", "leb"], wrong: ["", "h", "leb"] });
  expect(split("duch", "duh")).toEqual({ right: ["du", "ch", ""], wrong: ["du", "h", ""] });
});

import { MAFIA_ACTIONS } from "@kwadrans/games";
import { expect, test } from "vitest";
import { decisionKey } from "../vibrate.ts";
import { momentFrom } from "../moments.ts";
import { announce, KARTY, resultText } from "./mafiaKarty.ts";

const nick = (id: string) => ({ a: "Ala", b: "Bartek", c: "Celina" })[id] ?? "?";

test("każda karta ma nazwę i opis bez em-dasha", () => {
  for (const id of MAFIA_ACTIONS) expect(KARTY[id].text, id).toMatch(/^[^—]{10,80}\.$/);
});
test("ogłoszenie mówi kto, co i na kogo, a wynik zna tylko osobny tekst", () => {
  expect(announce({ by: "a", card: "peek", targets: ["b"] }, nick)).toBe("Ala: Podgląd, Bartek");
  expect(announce({ by: "a", card: "compare", targets: ["b", "c"] }, nick)).toBe("Ala: Porównanie, Bartek i Celina");
  expect(announce({ by: "a", card: "amnesty", targets: [] }, nick)).toBe("Ala: Amnestia");
  const k = { day: 1, targets: ["b"] };
  expect(resultText({ ...k, card: "peek", role: "doctor" }, nick)).toBe("Bartek: lekarz");
  expect(resultText({ ...k, card: "compare", targets: ["b", "c"], same: false }, nick)).toBe("Bartek i Celina: różne strony");
  expect(resultText({ ...k, card: "trace", pointed: "c" }, nick)).toBe("Bartek nocą: Celina");
  expect(resultText({ ...k, card: "trace", pointed: null }, nick)).toBe("Bartek nocą: nikt");
  expect(resultText({ ...k, card: "steal", got: "double" }, nick)).toBe("Masz nową kartę: Podwójny głos");
  expect(resultText({ ...k, card: "steal", got: null }, nick)).toBe("Bartek: bez karty");
});
test("nową kartę ogłasza komunikat raz, a zastana po odświeżeniu milczy", () => {
  const at = (plays: object[]) => ({ phase: "day", nonce: 1, rev: 3, plays });
  const play = { day: 1, by: "a", card: "double", targets: [] };
  expect(momentFrom("mafia", at([]), at([play]), "b", nick)).toEqual({ text: "Ala: Podwójny głos", playerId: "a" });
  expect(momentFrom("mafia", at([play]), at([play]), "b", nick)).toBeNull();
  expect(momentFrom("mafia", null, at([play]), "b", nick)).toBeNull();
  expect(momentFrom("mafia", { ...at([play]), nonce: 2 }, at([play]), "b", nick)).toBeNull();
});
test("wibracja decyzji jest jedna na fazę u każdego, zagrana karta jej nie powtarza", () => {
  const v = { phase: "day", nonce: 1, rev: 3, plays: [] as object[] };
  expect(decisionKey("mafia", v, "a", ["a"])).toBe(decisionKey("mafia", { ...v, plays: [{}] }, "a", ["a", "b"]));
});

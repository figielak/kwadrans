import type { RybyRecordNews } from "@kwadrans/games";
import { expect, test } from "vitest";
import { beatenText, holderText, newsText } from "./rybyRekordy.ts";

const news = (over: Partial<RybyRecordNews> = {}): RybyRecordNews => ({ id: 1, species: "ploc", mm: 251, previous: 240, winner: "Kuba", loser: "Ola", won: false, lost: false, at: 0, unread: false, ...over });
const KNOWN = new Set(["ploc"] as const);

test("pobity rekord pod rybą, bez odmieniania nicku i czasownika", () => {
  expect(beatenText({ nick: "Kuba", mm: 1180 })).toBe("Rekord! Poprzedni: Kuba, 118 cm");
});

test("rekordzista na karcie ryby", () => {
  expect(holderText({ species: "ploc", mm: 251, nick: "Kuba", me: false })).toBe("Kuba, 25,1 cm");
  expect(holderText({ species: "ploc", mm: 251, nick: "Ala", me: true })).toBe("ty, 25,1 cm");
});

test("wiadomość mówi, kto, co i czyj rekord przepadł", () => {
  expect(newsText(news(), KNOWN)).toEqual({ title: "Kuba: płoć, 25,1 cm", detail: "Poprzedni rekord: Ola, 24 cm" });
  expect(newsText(news({ lost: true }), KNOWN).detail).toBe("To był twój rekord: 24 cm");
  expect(newsText(news({ won: true }), KNOWN)).toEqual({ title: "Ty: płoć, 25,1 cm", detail: "Poprzedni rekord: Ola, 24 cm" });
});

test("gatunek spoza albumu nie ma nazwy, tylko łowisko", () => {
  const { title, detail } = newsText(news({ species: "szczupak-widmo", mm: 1300, lost: true, previous: 1200 }), KNOWN);
  expect(title).toBe("Kuba: nieznana ryba z jeziora, 130 cm");
  expect(detail).toBe("To był twój rekord: 120 cm");
});

import { describe, expect, it } from "vitest";
import { cleanLook, defaultLook, LOOK_PARTS, lookOr, readLook, withPart } from "./look.ts";

// 45-01: wygląd postaci to dziewięć znaków, po jednym na część. Listy wariantów można tylko wydłużać: zapisany wygląd zna numery, nie nazwy.
const ids = LOOK_PARTS.map((p) => p.id);
// Zapisane przed dopisaniem przesadzonych wariantów.
const DEFAULTS = ["310000003", "740000003", "640000000"];

describe("format wyglądu", () => {
  it("kolejność części i liczba wariantów są stałe", () => {
    expect(LOOK_PARTS.map((p) => [p.id, p.options.length])).toEqual([
      ["hair", 16], ["eyes", 9], ["brows", 7], ["mouth", 9], ["beard", 9], ["marks", 7], ["hat", 12], ["glasses", 9], ["outfit", 10],
    ]);
  });
  it("warianty jednej części mają różne nazwy", () => {
    for (const { options } of LOOK_PARTS) expect(new Set(options).size).toBe(options.length);
  });
  it("czyta każdą część i zmienia tylko wskazaną", () => {
    for (const { id, options } of LOOK_PARTS) {
      const look = withPart("000000000", id, options.length - 1);
      expect(cleanLook(look)).toBe(look);
      expect(readLook(look)).toEqual({ ...Object.fromEntries(ids.map((i) => [i, 0])), [id]: options.length - 1 });
    }
  });
});

describe("wygląd z sieci", () => {
  it("odrzuca zły typ i długość", () => {
    for (const bad of [undefined, null, 5, {}, "", "0000", "0000000000", "0".repeat(5000)]) expect(cleanLook(bad)).toBeNull();
  });
  it("nieznany wariant zmienia na zerowy tylko w tej części", () => {
    expect(cleanLook("3z2100000")).toBe("302100000");
    expect(cleanLook("3<2100000")).toBe("302100000");
    expect(readLook("3z2100000")).toMatchObject({ hair: 3, eyes: 0, brows: 2, mouth: 1 });
  });
  it("bez poprawnego wyglądu bierze domyślny z nicku", () => {
    expect(lookOr("112000000", "Ala")).toBe("112000000");
    for (const bad of [undefined, "zły"]) expect(lookOr(bad, "Ala")).toBe(defaultLook("Ala"));
  });
});

describe("wygląd domyślny", () => {
  it("jest stały dla osoby, bez względu na pisownię nicku", () => {
    expect(defaultLook("Ala")).toBe(defaultLook(" ala "));
    expect(defaultLook("Żaneta")).toBe(defaultLook("zaneta"));
  });
  it("nie zmienia się po dopisaniu wariantów i nie daje przesadzonych: te mają być wyborem", () => {
    expect(["Ala", "Ola", "Kuba"].map(defaultLook)).toEqual(DEFAULTS);
    for (let i = 0; i < 200; i++) {
      const { hair, eyes, outfit } = readLook(defaultLook(`Gracz ${i}`));
      expect([hair < 10, eyes < 5, outfit < 5]).toEqual([true, true, true]);
    }
  });
  it("różni się między osobami, ale nie zakłada nikomu dodatków", () => {
    const looks = Array.from({ length: 60 }, (_, i) => defaultLook(`Gracz ${i}`));
    expect(new Set(looks).size).toBeGreaterThan(25);
    for (const look of looks) {
      expect(cleanLook(look)).toBe(look);
      expect(readLook(look)).toMatchObject({ beard: 0, marks: 0, hat: 0, glasses: 0 });
    }
  });
});

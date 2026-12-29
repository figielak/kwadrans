import { describe, expect, test } from "vitest";
import { normalize } from "./core.ts";
import { DECKS } from "./czolko-dane.ts";
import { WORDS } from "./kalambury-dane.ts";

// Ustalają kształt talii Czółka: liczby haseł, długość, brak powtórek w talii i między taliami, mało wspólnego z Kalamburami.
// Czy hasło jest znane i śmieszne, ocenia człowiek.

const COUNTS = { ogolne: 600, pokaz: 250, dorosli: 250 };

describe("talie Czółka", () => {
  test("są trzy talie o ustalonej liczbie haseł", () => {
    expect(Object.fromEntries(Object.entries(DECKS).map(([id, words]) => [id, words.length]))).toEqual(COUNTS);
  });

  test("hasło ma do 3 słów i 24 znaków, bez zewnętrznych spacji i em-dashy", () => {
    for (const word of Object.values(DECKS).flat()) {
      expect(word, word).toBe(word.trim());
      expect(word.length, word).toBeGreaterThan(1);
      expect(word.length, word).toBeLessThanOrEqual(24);
      expect(word.split(" ").length, word).toBeLessThanOrEqual(3);
      expect(word, word).not.toContain("—");
    }
  });

  test("żadne hasło się nie powtarza, także między taliami", () => {
    const seen = new Set<string>();
    const twice = Object.values(DECKS).flat().filter((word) => seen.size === seen.add(normalize(word)).size);
    expect(twice).toEqual([]);
  });

  test("talia ogólna ma najwyżej 20% haseł wspólnych z Kalamburami", () => {
    const kalambury = new Set(WORDS.map(normalize));
    expect(DECKS.ogolne.filter((word) => kalambury.has(normalize(word))).length).toBeLessThanOrEqual(120);
  });
});

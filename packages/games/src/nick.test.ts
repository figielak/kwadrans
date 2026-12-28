import { expect, test } from "vitest";
import { cleanNick, rudeNick } from "./index.ts";

// 39-04: wulgarny nick nie trafia do pokoi ani rankingów. Pomyłka w drugą stronę też boli, więc niewinne nicki mają własny test.
test.each([
  "kurwa", "KURWA", "Kurwiarz", "kurrrwa", "k u r w a", "ku rw a", "kur wa", "k.u.r.w.a", "k_u_r_w_a", "kurwa123", "Janek kurwa", "kurw4", "kórwa",
  "chuj", "Chuj69", "ch uj", "huj", "pierdol się", "wypierdalaj", "spierdalaj", "jebać", "JEBAĆ", "j3bac", "zajebisty", "pojeb", "pizda", "pi$da pizdą",
  "kutas", "cipa", "Cipka", "dziwka", "skurwysyn", "cwel", "pedał", "ciota", "fuck", "F U C K", "fuuuck", "motherfucker", "cunt", "nigger", "n1gger", "nigga", "hitler", "Bitch",
  "Czarnuch", "czarnuchy", "cz4rnuch", "c z a r n u c h", "Ciapaty", "ciapak", "pedofil", "Gwałciciel", "nazista", "Nazi", "faggot",
])("odrzuca: %s", (nick) => {
  expect(rudeNick(nick)).toBe(true);
  expect(cleanNick(nick)).toBeNull();
});

test.each([
  "Ala", "Łukasz", "Kurka", "Kurt", "Kur", "Kurde", "Arktur Wojtek", "Maciej Ebert", "MaciejEbert", "Wojciech Ujma", "Lech", "Hubert", "Hujer", "Jebediah",
  "Ciocia", "Ciotka", "Cypr", "Cipiński", "Nigeria", "Niger", "Nigel", "Scunthorpe", "Korwin", "Pedałek", "Pedalarz", "Dziwny", "Epizod", "Dick", "Fukuda",
  "Czarny", "Czarnuszka", "Czarek", "Ciapek", "Nazim", "Ignazio", "Fagot", "Pedro", "Olek 7", "Gracz 1", "p1", "Z3", "🐟", "Żółw", "A B C D",
])("przepuszcza: %s", (nick) => {
  expect(rudeNick(nick)).toBe(false);
  expect(cleanNick(nick)).toBe(nick);
});

test("pusty i za długi nick to nie wulgaryzm", () => {
  expect(rudeNick("")).toBe(false);
  expect(cleanNick("a".repeat(17))).toBeNull();
});

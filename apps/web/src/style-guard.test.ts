import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, test } from "vitest";

// 20-02: strażnik stylu G. Kod ekranów bierze kolory, promienie i fonty tylko z tokenów `index.css`.
// Lista wyjątków to zapadka: liczby muszą równać się stanowi, więc poprawa pliku wymusza obniżenie wpisu,
// a nowe naruszenie łamie test. Faza 20 kończy się pustą listą (spis: `.planning/STYL-G-SPIS.md` §E).
const src = new URL(".", import.meta.url).pathname;

/** Pliki, w których stałe kolory są treścią gry, nie wyglądem (kolory grup, kolory w Kolorze liter). */
const CONTENT_COLORS = new Set(["games/colors.ts"]);

/** Długość w nawiasie (`text-[10px]`, `text-[min(12vw,3.5rem)]`) to rozmiar, nie kolor. */
const LENGTH = /^(?:-?[\d.]+(?:px|rem|em|cqw|vw|vh|%)?|(?:min|max|clamp|calc)\(.*\))$/;

const RULES: [name: string, re: RegExp][] = [
  ["stały kolor #hex", /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/g],
  ["stały kolor rgb()", /\brgba?\(/g],
  ["biel lub czerń spoza tokenów", /\b(?:text|bg|border|fill|stroke|ring|outline)-(?:white|black)\b/g],
  ["cień (bez cieni poza papierem)", /\bshadow-\[[^\]]+\]/g],
  ["promień spoza skali", /\brounded(?:-[a-z]+)?-\[[^\]]+\]/g],
  ["rozmycie szkła", /\bbackdrop-blur(?:-[a-z]+)?\b/g],
  ["stary font", /\b(?:Satoshi|Geist)\b/g],
  ["stary token", /(?:-|--color-)(?:surface-raised|surface-inset|surface-glass|accent-hover|accent-fg|line-hover)\b/g],
  ["stary promień rounded-inset", /\brounded-inset\b/g],
  ["tekst ostrzeżenia w warning zamiast warning-text", /\b(?:text|fill|stroke)-warning(?![\w-])/g],
];

const ARBITRARY = /\b(?:bg|text|border|ring|fill|stroke|outline|from|to|via|divide|decoration|caret|accent)-\[([^\]]+)\]/g;

/** Naruszenia w jednym pliku źródłowym, jako `reguła: fragment`. */
function violations(code: string, file = ""): string[] {
  const out: string[] = [];
  for (const [name, re] of RULES) {
    if (CONTENT_COLORS.has(file) && name.startsWith("stały kolor")) continue;
    for (const m of code.matchAll(re)) out.push(`${name}: ${m[0]}`);
  }
  for (const m of code.matchAll(ARBITRARY)) {
    if (!LENGTH.test(m[1]) && !/^var\(--(?!color-)[\w-]+\)$/.test(m[1])) out.push(`dowolna wartość koloru: ${m[0]}`);
  }
  return out;
}

const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.name === "node_modules" ? [] : e.isDirectory() ? walk(join(dir, e.name)) : /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [join(dir, e.name)] : [],
  );

/**
 * Wyjątki na starcie fazy 20 (plik → liczba naruszeń). Wolno je tylko obniżać i usuwać.
 * Stare tokeny i `rounded-inset` znikną w 20-04/20-05, reszta w zadaniach ekranowych.
 */
const EXCEPTIONS: Record<string, number> = {
  "Dev.tsx": 1,
  "clock.ts": 1,
  "games/Balon.tsx": 3,
  "games/Chinczyk.tsx": 3,
  "games/Dziesiatki.tsx": 4,
  "games/Kalambury.tsx": 5,
  "games/KampusSummary.tsx": 3,
  "games/KampusTour.tsx": 36,
  "games/Kolo.tsx": 2,
  "games/Kolor.tsx": 5,
  "games/KropkiIKreski.tsx": 3,
  "games/Labirynt.tsx": 3,
  "games/Licytacja.tsx": 10,
  "games/Memory.tsx": 7,
  "games/Nozyczki.tsx": 1,
  "games/PanstwaMiasta.tsx": 9,
  "games/PiecWRzedzie.tsx": 4,
  "games/Podrobka.tsx": 6,
  "games/Przytrzymaj.tsx": 1,
  "games/Quiz.tsx": 6,
  "games/Refleks.tsx": 1,
  "games/Rok.tsx": 1,
  "games/Sabotaz.tsx": 18,
  "games/Schulte.tsx": 3,
  "games/Simon.tsx": 6,
  "games/Srodek.tsx": 1,
  "games/Statki.tsx": 4,
  "games/Stoj.tsx": 1,
  "games/Stoper.tsx": 1,
  "games/Stroop.tsx": 4,
  "games/Sudoku.tsx": 4,
  "games/Szacowanie.tsx": 1,
  "games/Tort.tsx": 1,
  "games/WPamieci.tsx": 1,
  "games/Wieza.tsx": 1,
  "games/Wyprawa.tsx": 13,
  "games/Zakupy.tsx": 5,
  "games/Zaslona.tsx": 1,
  "games/previews.tsx": 1,
  "screens/Game.tsx": 5,
  "screens/Home.tsx": 4,
  "screens/HowToPlay.tsx": 2,
  "screens/Lobby.tsx": 6,
  "screens/MiniGames.tsx": 5,
  "screens/Profile.tsx": 5,
  "screens/Records.tsx": 6,
  "screens/Setup.tsx": 9,
  "screens/Statystyki.tsx": 6,
  "screens/ui.tsx": 13,
};

describe("strażnik stylu G (20-02)", () => {
  const found = Object.fromEntries(
    walk(src)
      .map((path) => [relative(src, path), violations(readFileSync(path, "utf8"), relative(src, path))] as const)
      .filter(([, list]) => list.length > 0),
  );

  test("żaden plik nie ma więcej naruszeń niż jego wyjątek", () => {
    const over = Object.entries(found)
      .filter(([file, list]) => list.length > (EXCEPTIONS[file] ?? 0))
      .map(([file, list]) => `${file} (${list.length} > ${EXCEPTIONS[file] ?? 0}):\n  ${list.join("\n  ")}`);
    expect(over, "kolory, promienie i fonty tylko z tokenów index.css").toEqual([]);
  });

  test("wyjątki nie są za duże (po poprawie obniż albo usuń wpis)", () => {
    const stale = Object.entries(EXCEPTIONS)
      .filter(([file, n]) => (found[file]?.length ?? 0) < n)
      .map(([file, n]) => `${file}: wpis ${n}, jest ${found[file]?.length ?? 0}`);
    expect(stale).toEqual([]);
  });
});

describe("wykrywacz naruszeń", () => {
  test("łapie stały kolor, dowolną wartość koloru, promień, szkło, stary font i token", () => {
    expect(violations('<div className="bg-[#123456] rounded-[10px] backdrop-blur" />')).toEqual([
      "stały kolor #hex: #123456",
      "promień spoza skali: rounded-[10px]",
      "rozmycie szkła: backdrop-blur",
      "dowolna wartość koloru: bg-[#123456]",
    ]);
    expect(violations('const c = "#123456";')).toEqual(["stały kolor #hex: #123456"]);
    expect(violations("font-family: Satoshi; color: var(--color-surface-raised)")).toHaveLength(2);
    expect(violations('className="bg-surface-inset text-warning"')).toHaveLength(2);
  });

  test("przepuszcza tokeny, rozmiary w nawiasie, zmienne bez koloru i warning-text", () => {
    expect(violations('className="bg-raised text-[10px] text-[min(12vw,3.5rem)] border-[var(--pm-color)] text-warning-text bg-warning rounded-full"')).toEqual([]);
  });

  test("moduł kolorów treści może mieć stałe kolory, ale nie stare tokeny", () => {
    expect(violations('export const RED = "#ff2445";', "games/colors.ts")).toEqual([]);
    expect(violations('className="bg-surface-raised"', "games/colors.ts")).toHaveLength(1);
  });
});

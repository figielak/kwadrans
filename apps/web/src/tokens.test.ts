import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { PLAYER_COLORS, MAFIA_COLORS, TABLE_COLORS } from "@kwadrans/games";
import { MAFIA_SKY, TAJNIACY_COVERS, TAJNIACY_TEAMS, KAMPUS_CORNERS, KAMPUS_GROUPS, KLOCKI_WOOD } from "./games/colors.ts";

// P4-050: wspólna klasa akcji gracza, tokeny w swoich rolach, drugi znak właściciela i wyboru, nazwane wyjątki treści.
const src = new URL(".", import.meta.url).pathname;
const read = (file: string) => readFileSync(join(src, file), "utf8");
const css = read("index.css");
const design = readFileSync(join(src, "../../../DESIGN.md"), "utf8");
const rules = readFileSync(join(src, "../../../ZASADY.md"), "utf8");
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith(".tsx") ? [join(dir, e.name)] : []));

describe("akcja gracza", () => {
  test("btn-player w index.css i w każdym przycisku akcji gracza zamiast text-bg", () => {
    expect(css).toMatch(/\.btn-player \{/);
    for (const file of files(src)) {
      // Sama klasa `btn`, nie `rounded-btn` (promień przycisku).
      for (const line of readFileSync(file, "utf8").split("\n").filter((l) => /(?<![\w-])btn(?![\w-])/.test(l))) expect(line, file).not.toMatch(/\btext-bg\b/);
    }
    expect(rules).toContain("`btn-player`");
  });
});

describe("powierzchnie, etykiety i fonty stylu G (19-02, 20-04)", () => {
  const rule = (selector: string) => css.match(new RegExp(`\\${selector} \\{([^}]*)\\}`))?.[1] ?? "";

  test(".label w kroju tekstu (--font-sans), bez wersalików i rozstrzelenia", () => {
    const label = rule(".label");
    expect(label).toContain("var(--font-sans)");
    expect(label).not.toMatch(/font-mono|text-transform|letter-spacing/);
  });

  test("raised w @theme i w tabeli DESIGN §2", () => {
    expect(css).toMatch(/--color-raised: #[0-9a-f]{6};/);
    expect(design).toContain("| `raised` |");
  });

  test("kafle gier: lista mini-gier na raised, siatka lobby to .tile na surface (DESIGN G §3.2)", () => {
    expect(read("screens/MiniGames.tsx")).toContain("bg-raised");
    expect(read("screens/Lobby.tsx")).toContain('className={`tile relative flex min-h-23');
    expect(read("screens/Lobby.tsx")).not.toContain("bg-raised");
  });

  test("fonty stylu G z public/fonts, każdy z podzbiorem latin-ext dla polskich liter", () => {
    expect(css).toMatch(/--font-sans: "Bricolage Grotesque"/);
    expect(css).toMatch(/--font-mono: "Martian Mono"/);
    for (const file of ["BricolageGrotesque-latin", "BricolageGrotesque-latin-ext", "MartianMono-latin", "MartianMono-latin-ext"]) {
      expect(css).toContain(`url("/fonts/${file}.woff2")`);
      expect(existsSync(join(src, `../public/fonts/${file}.woff2`)), file).toBe(true);
    }
  });
});

describe("tokeny w swoich rolach", () => {
  test("bez bieli i czerni spoza tokenów", () => {
    expect(css).not.toMatch(/#fff\b|#000\b/);
    for (const name of ["KampusTour", "PiecWRzedzie"]) expect(read(`games/${name}.tsx`), name).not.toMatch(/\bwhite\b/);
  });

  test("accent-ink tylko na akcencie", () => {
    for (const name of ["Simon", "Stoj"]) expect(read(`games/${name}.tsx`), name).not.toContain("accent-ink");
  });

  test("Statki: strefa zakazana, zły duch, trafienie i zatopienie w warning, bez akcentu", () => {
    const code = read("games/Statki.tsx");
    expect(code).not.toContain("accent");
    expect(code).not.toMatch(/hull\(RED, true\)/);
    expect(code).toMatch(/hull\(WARN, true\)/);
  });

  test("Państwa-miasta: odrzucona bez tła akcentu, kafel litery z line, gotowość w fg, zła litera z ikoną i tekstem", () => {
    const code = read("games/PanstwaMiasta.tsx");
    expect(code).not.toContain("accent");
    expect(code).not.toContain("border-line-hover bg-surface text-7xl");
    expect(code).toMatch(/className="text-fg" aria-label="gotowe"/);
    expect(code).toContain("Zła litera");
  });

  test("Rekordy: liczba „Do pobicia” bez ostrzeżenia", () => {
    expect(read("screens/Records.tsx")).not.toMatch(/warn: toBeat/);
  });

  test("Kampus Tour: kolory grup i rogów co najmniej 3:1 na brązowym polu, obrys wolnego pola 3:1 na planszy", () => {
    const token = (name: string) => css.match(new RegExp(`--color-${name}: (#[0-9a-f]{6});`))![1];
    const lum = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
    expect(new Set(TABLE_COLORS).size).toBe(10);
    expect(new Set(MAFIA_COLORS).size).toBe(15);
    for (const c of [...MAFIA_COLORS, ...Object.values(TAJNIACY_TEAMS)]) expect(ratio(c, token("bg")), c).toBeGreaterThanOrEqual(4.5);
    for (const c of Object.values(TAJNIACY_TEAMS)) expect(ratio(c, token("raised")), c).toBeGreaterThanOrEqual(4.5);
    for (const c of [...Object.values(TAJNIACY_COVERS), ...Object.values(MAFIA_SKY)]) expect(ratio(c, token("fg")), c).toBeGreaterThanOrEqual(4.5);
    expect(ratio(KLOCKI_WOOD, token("raised")), "Klocki").toBeGreaterThanOrEqual(3);
    for (const c of KAMPUS_GROUPS) expect(ratio(c, token("raised")), c).toBeGreaterThanOrEqual(3);
    for (const c of Object.values(KAMPUS_CORNERS)) expect(ratio(c, token("line")), c).toBeGreaterThanOrEqual(3);
    expect(ratio(token("fg-subtle"), token("surface"))).toBeGreaterThanOrEqual(3);
    expect(read("games/KampusTour.tsx")).toContain('TILE_RING = "inset 0 0 0 1px var(--color-fg-subtle)"');
  });

  test("Poprawka: kolory graczy co najmniej 3:1 na suknie stołu", () => {
    const felt = css.match(/--color-felt: (#[0-9a-f]{6});/)![1];
    const lum = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    for (const c of PLAYER_COLORS) expect((lum(c) + 0.05) / (lum(felt) + 0.05), c).toBeGreaterThanOrEqual(3);
  });

  test("Kampus Tour: pola do wyboru w kolorze gracza, nie akcentu", () => {
    expect(read("games/KampusTour.tsx")).not.toContain("outline-accent");
  });

  test("Setup: wybrany tryb w kolorze gracza z ikoną Check", () => {
    const code = read("screens/Setup.tsx");
    expect(code).not.toContain("border-accent bg-accent-soft");
    expect(code).toMatch(/<Check\b/);
  });

  test("pasek limitu w kolorze gracza w Kampus Tour i Państwach-miastach", () => {
    const code = read("screens/Game.tsx");
    expect(code).toMatch(/<Countdown game=\{game\} total=\{def\.turnSeconds\} color=\{turnColor\} \/>/);
    expect(code).toMatch(/<Countdown game=\{game\} total=\{def\.turn\?\.\(game\.view\)\.seconds\} color=\{turnColor\} tense \/>/);
  });
});

describe("drugi znak oprócz koloru", () => {
  test.each(["PiecWRzedzie", "Chinczyk", "Labirynt", "Memory", "Zakupy"])("%s: inicjał właściciela na elemencie", (name) => {
    expect(read(`games/${name}.tsx`)).toMatch(/initials\(/);
  });

  test("Kampus Tour: ikona postaci właściciela na polu, widoczna", () => {
    const code = read("games/KampusTour.tsx");
    expect(code).not.toContain('<span className="sr-only">Właściciel:');
    expect(code).toMatch(/token\(owner, /);
  });

  test("Śledzenie: cele w pokazie mają widoczny obrys, nie tylko kolor", () => {
    expect(read("games/Sledzenie.tsx")).toMatch(/phase === "show" && isTarget\(i\)[^\n]*outline/);
  });
});

describe("skala promieni i nazwane wyjątki", () => {
  test("bez promieni spoza skali", () => {
    expect(read("games/Statki.tsx")).not.toContain("rounded-[1px]");
    expect(read("games/Chinczyk.tsx")).not.toContain("rounded-[6px]");
    expect(read("games/Wieza.tsx")).not.toContain("rounded-sm");
  });

  test("DESIGN §6 nazywa wyjątki treści", () => {
    for (const s of ["uchwyt suwaka", "figury Obrotu", "gradient oceny", "4 px", "2.5D", "rogi"]) expect(design, s).toContain(s);
  });
});

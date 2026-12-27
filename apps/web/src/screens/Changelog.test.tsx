import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { CHANGELOG, Changelog, VERSION } from "./Changelog.tsx";
import { Home } from "./Home.tsx";
import { Profile } from "./Profile.tsx";

// Home.tsx przez net.ts czyta `location` już przy imporcie; testy idą w node, więc dostaje namiastkę.
vi.hoisted(() => {
  Object.assign(globalThis, { location: { hostname: "localhost", origin: "http://localhost", search: "" } });
});

const text = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");

describe("changelog", () => {
  test("historia zaczyna się od wersji 2.0.0: nowe gry i ekrany poza grami", () => {
    expect(CHANGELOG.at(-1)!.version).toBe("2.0.0");
    const t = CHANGELOG.at(-1)!.changes.join(" ");
    for (const s of ["Wyścig kurczaków", "Klocki", "Igrzyska", "Owocowy słoik", "Dla was teraz", "Losuj", "lobby", "Głosowanie", "Wyniki", "Ekran główny", "Rekordy", "Profil", "wieczoru", "Wróć"]) expect(t).toContain(s);
  });

  test("aktualna wersja to najnowszy wpis, numery się nie powtarzają", () => {
    expect(VERSION).toBe(CHANGELOG[0].version);
    expect(new Set(CHANGELOG.map((e) => e.version)).size).toBe(CHANGELOG.length);
  });

  test("każda wersja ma numer X.Y.Z, datę i opis bez em-dashy", () => {
    for (const { version, date, changes } of CHANGELOG) {
      expect(version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(changes.length).toBeGreaterThan(0);
      for (const change of changes) expect(change).not.toContain("—");
    }
  });

  test("31-14: każda wersja ma własny tytuł, rozwinięta jest tylko najnowsza", () => {
    expect(new Set(CHANGELOG.map((e) => e.title)).size).toBe(CHANGELOG.length);
    const html = renderToStaticMarkup(<Changelog onBack={() => {}} />);
    expect(html.match(/<details/g) ?? []).toHaveLength(CHANGELOG.length - 1);
    expect(html).not.toMatch(/<details[^>]* open/);
    expect(html).toContain(CHANGELOG[0].changes[0]);
    // Bez starszych wersji nie ma pustej sekcji.
    expect(html.includes("Wcześniej")).toBe(CHANGELOG.length > 1);
  });

  test("ekran pokazuje wersję, datę i opis zmian", () => {
    const t = text(renderToStaticMarkup(<Changelog onBack={() => {}} />));
    for (const s of ["Co nowego", "Wróć", "2.0.0", "22 grudnia 2026", "Kwadrans 2.0"]) expect(t).toContain(s);
  });

  test("21-06: wersja i „Co nowego” są na własnym profilu, nie na ekranie głównym", () => {
    expect(text(renderToStaticMarkup(<Home onRoom={() => {}} onParty={() => {}} />))).not.toContain("Co nowego");
    const own = text(renderToStaticMarkup(<Profile nick="Ala" me="Ala" onBack={() => {}} changelog />));
    expect(own).toContain(`Wersja ${VERSION} · Co nowego`);
    const other = text(renderToStaticMarkup(<Profile nick="Ola" me="Ala" onBack={() => {}} changelog />));
    expect(other).not.toContain("Co nowego");
  });
});

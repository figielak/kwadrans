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
  test("zaczyna się od wersji 1.0.0 z dodaniem changelogu", () => {
    expect(CHANGELOG.at(-1)).toMatchObject({ version: "1.0.0", changes: ["Dodanie changelogu"] });
  });

  test("wersja 1.1.0 opisuje nowe gry i Jak grać", () => {
    const entry = CHANGELOG.find((e) => e.version === "1.1.0")!;
    expect(entry.date).toBe("2026-11-09");
    const t = entry.changes.join(" ");
    for (const s of ["Sabotaż", "Wyprawa", "Podróbka", "Jak grać"]) expect(t).toContain(s);
  });

  test("wersja 1.2.0 to jeden wpis: lobby, przerywanie partii, Rekordy, gospodarz i partia, która przeżywa aktualizację", () => {
    const entry = CHANGELOG.find((e) => e.version === "1.2.0")!;
    expect(entry.date).toBe("2026-11-11");
    const t = entry.changes.join(" ");
    for (const s of ["lobby", "wyrzucić", "przerwać", "Rekordy", "gospodarz", "aktualizację", "Odświeżenie"]) expect(t).toContain(s);
  });

  test("najnowsza wersja 1.17.0 opisuje ekrany poza grami: wybór, lobby, głosowanie, wyniki, start, rekordy, profil i wieczór", () => {
    expect(VERSION).toBe("1.17.0");
    const t = CHANGELOG[0].changes.join(" ");
    for (const s of ["Dla was teraz", "Losuj", "lobby", "Głosowanie", "Wyniki", "Ekran główny", "Rekordy", "Profil", "wieczoru", "Wróć"]) expect(t).toContain(s);
  });

  test("wersja 1.16.0 przedstawia Wyścig kurczaków, Zawody i Igrzyska", () => {
    const t = CHANGELOG.find((e) => e.version === "1.16.0")!.changes.join(" ");
    for (const s of ["Wyścig kurczaków", "na żywo", "zryw", "most", "podwójnie", "Zawody", "Kapsle", "Minigolf", "Igrzyska", "dogrywka"]) expect(t).toContain(s);
  });

  test("wersja 1.15.0 przedstawia Klocki: przeciąganie, linie naraz, odrzucenie i wspólna kolejność", () => {
    const t = CHANGELOG.find((e) => e.version === "1.15.0")!.changes.join(" ");
    for (const s of ["Klocki", "Przeciągasz", "7×7", "dwie naraz 40", "odrzucić", "48 klocków", "rekordy", "gwiazdek"]) expect(t).toContain(s);
  });

  test("wersja 1.14.0 przedstawia Poprawkę: dokładanie, efekty kart i ostatnia karta", () => {
    const t = CHANGELOG.find((e) => e.version === "1.14.0")!.changes.join(" ");
    for (const s of ["Poprawka", "2-6", "przedmiotem", "Kolokwium", "Przepisywanie", "ostatnia karta"]) expect(t).toContain(s);
  });

  test("wersja 1.13.0 przedstawia Minigolf: proca, wspólny dołek, rywale na żywo i losowane dołki", () => {
    const t = CHANGELOG.find((e) => e.version === "1.13.0")!.changes.join(" ");
    for (const s of ["Minigolf", "2-6", "procy", "naraz", "na żywo", "wiatrak", "portal"]) expect(t).toContain(s);
  });

  test("wersja 1.12.0 przedstawia Owocowy słoik: łączenie, wspólna kolejka, przepełnienie i rekordy", () => {
    const text = CHANGELOG.find((e) => e.version === "1.12.0")!.changes.join(" ");
    for (const word of ["Owocowy słoik", "łączą się", "120 owoców", "przepełniony", "rekordów"]) expect(text).toContain(word);
  });

  test("wersja 1.11.0 opisuje emotki: wielkość, wspólny śmiech, serię, podsuwanie, zestaw i Kampus Tour", () => {
    const entry = CHANGELOG.find((e) => e.version === "1.11.0")!;
    expect(entry.date).toBe("2026-12-21");
    const t = entry.changes.join(" ");
    for (const s of ["duża emotka z nickiem", "Wspólny śmiech", "całym ekranie", "kilka pod rząd", "pojawiają się same", "😂", "Kampus Tour"]) expect(t).toContain(s);
  });

  test("wersja 1.10.0 opisuje zmienne pola i odsłonę Kapsli: układy, cele, tempo, zderzenia, punkty i wibracja", () => {
    const entry = CHANGELOG.find((e) => e.version === "1.10.0")!;
    expect(entry.date).toBe("2026-12-21");
    const t = entry.changes.join(" ");
    for (const s of ["Kapsle", "Pierścień", "Wyspy", "Potem", "wypadł", "celował", "tempie", "zderzenia", "drga", "lukę", "nad kapslem", "zawibruje"]) expect(t).toContain(s);
  });

  test("wersja 1.9.0 przedstawia Kapsle: strzały naraz, układ zostaje na stole, punkty, luki i zostań", () => {
    const entry = CHANGELOG.find((e) => e.version === "1.9.0")!;
    expect(entry.date).toBe("2026-12-21");
    const t = entry.changes.join(" ");
    for (const s of ["Kapsle", "2-6", "naraz", "następną rundę", "5 pkt", "lukę", "Zostań"]) expect(t).toContain(s);
    expect(CHANGELOG.map((e) => e.version)).toEqual(["1.17.0", "1.16.0", "1.15.0", "1.14.0", "1.13.0", "1.12.0", "1.11.0", "1.10.0", "1.9.0", "1.8.1", "1.8.0", "1.7.1", "1.7.0", "1.6.0", "1.5.0", "1.4.0", "1.3.0", "1.2.0", "1.1.0", "1.0.0"]);
  });

  test("wersja 1.8.1 mówi o usunięciu Sabotażu i Wyprawy", () => {
    const entry = CHANGELOG.find((e) => e.version === "1.8.1")!;
    expect(entry.date).toBe("2026-12-21");
    const t = entry.changes.join(" ");
    for (const s of ["Sabotaż", "Wyprawa", "historii"]) expect(t).toContain(s);
  });

  test("wersja 1.8.0 opisuje ekrany gier głównych: nagłówek, wynik, Statki, Chińczyk, Wyprawa i ekran wyboru gry", () => {
    const entry = CHANGELOG.find((e) => e.version === "1.8.0")!;
    expect(entry.date).toBe("2026-12-19");
    const t = entry.changes.join(" ").toLowerCase();
    for (const s of ["twój ruch", "twój wybór", "zwycięzcę", "wieczorze", "rewanż", "statki", "chińczyk", "wyprawa", "kampus tour", "jak grać", "trybu"]) expect(t).toContain(s);
  });

  test("wersja 1.7.1 to poprawka czarnego ekranu w mini-grach", () => {
    const entry = CHANGELOG.find((e) => e.version === "1.7.1")!;
    expect(entry.date).toBe("2026-12-17");
    const t = entry.changes.join(" ").toLowerCase();
    for (const s of ["mini-gier", "czarny ekran"]) expect(t).toContain(s);
  });

  test("wersja 1.7.0 opisuje ekran główny, cel po mini-grze, wynik raz, nagrodę, wersję w profilu i listę mini-gier", () => {
    const entry = CHANGELOG.find((e) => e.version === "1.7.0")!;
    expect(entry.date).toBe("2026-12-17");
    const t = entry.changes.join(" ").toLowerCase();
    for (const s of ["ekran główny", "wyzwanie dnia", "cele", "awans", "lider", "raz", "jeszcze raz", "wibruje", "profilu", "liście mini-gier"]) expect(t).toContain(s);
  });

  test("wersja 1.6.0 opisuje nowy wygląd: tło, czcionki, tacę z akcjami, papierowe karty i plansze", () => {
    const entry = CHANGELOG.find((e) => e.version === "1.6.0")!;
    expect(entry.date).toBe("2026-12-17");
    const t = entry.changes.join(" ").toLowerCase();
    for (const s of ["nowy wygląd", "brązowe tło", "czcionki", "na dole ekranu", "twój kolor", "papieru", "kara", "plansze", "statkach"]) expect(t).toContain(s);
  });

  test("wersja 1.5.0 opisuje wyzwanie dnia, serię, podglądy, propozycje, pojedynki i rekord stołu", () => {
    const entry = CHANGELOG.find((e) => e.version === "1.5.0")!;
    expect(entry.date).toBe("2026-11-19");
    const t = entry.changes.join(" ").toLowerCase();
    for (const s of ["wyzwanie dnia", "pierwsza próba", "trening", "seria dni", "podgląd", "dla was teraz", "pojedynki", "rekord stołu", "jaśniejsze"]) expect(t).toContain(s);
  });

  test("wersja 1.4.0 opisuje Licytację na ślepo", () => {
    const entry = CHANGELOG.find((e) => e.version === "1.4.0")!;
    expect(entry.date).toBe("2026-11-18");
    const t = entry.changes.join(" ");
    for (const s of ["Licytacja na ślepo", "2-6 osób", "znoszą", "następnej rundy"]) expect(t.toLowerCase()).toContain(s.toLowerCase());
  });

  test("wersja 1.3.0 opisuje profil gracza", () => {
    const t = CHANGELOG.find((e) => e.version === "1.3.0")!.changes.join(" ");
    for (const s of ["Profil", "historię partii", "Nick zmienisz", "rekordach", "wieczoru"]) expect(t.toLowerCase()).toContain(s.toLowerCase());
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
    expect(html.match(/<details/g)).toHaveLength(CHANGELOG.length - 1);
    expect(html).not.toMatch(/<details[^>]* open/);
    expect(html.indexOf(CHANGELOG[0].changes[0])).toBeLessThan(html.indexOf("<details"));
  });

  test("ekran pokazuje wersję, datę i opis zmian", () => {
    const t = text(renderToStaticMarkup(<Changelog onBack={() => {}} />));
    for (const s of ["Co nowego", "Wróć", "1.0.0", "6 listopada 2026", "Dodanie changelogu"]) expect(t).toContain(s);
  });

  test("21-06: wersja i „Co nowego” są na własnym profilu, nie na ekranie głównym", () => {
    expect(text(renderToStaticMarkup(<Home onRoom={() => {}} />))).not.toContain("Co nowego");
    const own = text(renderToStaticMarkup(<Profile nick="Ala" me="Ala" onBack={() => {}} changelog />));
    expect(own).toContain(`Wersja ${VERSION} · Co nowego`);
    const other = text(renderToStaticMarkup(<Profile nick="Ola" me="Ala" onBack={() => {}} changelog />));
    expect(other).not.toContain("Co nowego");
  });
});

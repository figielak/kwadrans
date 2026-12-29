import { describe, expect, test } from "vitest";
import { myPhaseTitle, teamWaitingTitle, waitingTitle } from "./header.ts";

// Nagłówek partii (22-03, spis W04 i W05):
// - w grze, w której wszyscy decydują naraz, mój nagłówek mówi, co teraz robię, a nie samą nazwę gry,
// - fazy bez wyboru (odsłona, podsumowanie) mają nazwę fazy,
// - mini-gry zostają przy nazwie gry (kafel gry mówi, co mierzy),
// - czekanie na kilka osób jest krótkie i odmienione, żeby mieściło się obok ikon.

describe("myPhaseTitle", () => {
  test("decyzje w grach równoczesnych to mój wybór", () => {
    expect(myPhaseTitle("kapsle", { phase: "aim" }, "Kapsle", false)).toBe("Twój strzał");
    expect(myPhaseTitle("licytacja", { phase: "choose" }, "Licytacja na ślepo", false)).toBe("Twój wybór");
    expect(myPhaseTitle("podrobka", { phase: "write" }, "Podróbka", false)).toBe("Twoja odpowiedź");
  });

  test("fazy bez wyboru mają nazwę fazy", () => {
    expect(myPhaseTitle("kapsle", { phase: "reveal" }, "Kapsle", false)).toBe("Odsłona");
    expect(myPhaseTitle("podrobka", { phase: "vote" }, "Podróbka", false)).toBe("Głosowanie");
    expect(myPhaseTitle("podrobka", { phase: "summary" }, "Podróbka", false)).toBe("Odsłona");
    expect(myPhaseTitle("licytacja", { phase: "reveal" }, "Licytacja na ślepo", false)).toBe("Odsłona");
  });

  test("Wyścig kurczaków: bieg i tabela gonitwy", () => {
    expect(myPhaseTitle("wyscig-kurczakow", { phase: "run" }, "Wyścig kurczaków", false)).toBe("Twój bieg");
    expect(myPhaseTitle("wyscig-kurczakow", { phase: "reveal" }, "Wyścig kurczaków", false)).toBe("Tabela");
  });

  test("rozstawianie statków", () => {
    expect(myPhaseTitle("statki", { phase: "placing" }, "Statki", false)).toBe("Ustaw statki");
  });

  test("mini-gra zostaje przy nazwie gry", () => {
    expect(myPhaseTitle("stoper", {}, "Stoper", true)).toBe("Stoper");
  });

  test("nieznana faza gry głównej to mój wybór, nie nazwa gry", () => {
    expect(myPhaseTitle("podrobka", { phase: "nowa" }, "Podróbka", false)).toBe("Twój wybór");
  });
});

describe("waitingTitle", () => {
  test("liczba osób odmieniona", () => {
    expect(waitingTitle(1)).toBe("Jeszcze 1 osoba");
    expect(waitingTitle(2)).toBe("Jeszcze 2 osoby");
    expect(waitingTitle(4)).toBe("Jeszcze 4 osoby");
    expect(waitingTitle(5)).toBe("Jeszcze 5 osób");
  });

  // Obok trzech ikon zostaje około 160 px, czyli 15 znaków pogrubionego tekstu 16 px: zrzut z „Czekamy na 5 osób” łamał się na dwie linie.
  test("mieści się w jednej linii obok trzech ikon nagłówka na 360 px", () => {
    for (let n = 1; n <= 6; n++) expect(waitingTitle(n).length, String(n)).toBeLessThanOrEqual(15);
  });
});

describe("teamWaitingTitle", () => {
  test("Tajniacy: co robi drużyna zamiast liczby osób, bo strzela dowolny agent; w jednej linii obok ikon", () => {
    expect(teamWaitingTitle("clue")).toBe("Szef podpowiada");
    expect(teamWaitingTitle("guess")).toBe("Agenci zgadują");
    for (const phase of ["clue", "guess"]) expect(teamWaitingTitle(phase)!.length).toBeLessThanOrEqual(15);
  });
  test("przy ustalaniu składów czekamy na osoby", () => {
    expect(teamWaitingTitle("teams")).toBeNull();
  });
});

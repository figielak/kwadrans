import { describe, expect, test } from "vitest";
import { dailyStatus, goalText, homeGoals, rybyNews, rybyTile } from "./home.ts";

const row = (nick: string, best: number) => ({ nick, best, tie: null, played: 1 });

describe("21-07: cele na ekranie głównym", () => {
  test("do pobicia: mój wynik → rekord lidera; do obrony: mój rekord i osoba tuż za mną", () => {
    // Stoper: niżej lepiej; Refleks też (ms).
    const records = {
      stoper: [row("Ola", 85), row("Ala", 300), row("Ewa", 900)],
      refleks: [row("Ala", 200), row("Ola", 260)],
    };
    const goals = homeGoals({ records, me: "Ala", skip: null });
    expect(goals).toEqual([
      { id: "stoper", kind: "chase", own: 300, target: 85, who: "Ola" },
      { id: "refleks", kind: "defend", own: 200, target: 260, who: "Ola" },
    ]);
  });

  test("gra dnia nie jest celem, a zero w grze, w której więcej znaczy lepiej, nie jest rekordem", () => {
    const records = { stoper: [row("Ola", 85), row("Ala", 300)], liczenie: [row("Ala", 0), row("Ola", 0)] };
    expect(homeGoals({ records, me: "Ala", skip: "stoper" })).toEqual([]);
  });

  test("21-10: do obrony nie ma czego, gdy osoba za mną ma zero w grze, w której więcej znaczy lepiej", () => {
    // Narysuj koło: wyżej lepiej. „100,0% → 0,0%” nie jest celem; przy niżej lepiej zero za mną nie zachodzi.
    const records = { kolo: [row("Ala", 1000), row("Ola", 0), row("Ewa", 0)], liczenie: [row("Ala", 12), row("Ola", 9)] };
    expect(homeGoals({ records, me: "Ala", skip: null })).toEqual([{ id: "liczenie", kind: "defend", own: 12, target: 9, who: "Ola" }]);
  });

  test("bez nicku albo rekordów: brak celów", () => {
    expect(homeGoals({ records: null, me: "Ala", skip: null })).toEqual([]);
    expect(homeGoals({ records: { stoper: [row("Ola", 85)] }, me: "", skip: null })).toEqual([]);
  });
});

test("31-12: cel mówi, kto prowadzi albo goni, bez odmiany nicku", () => {
  expect(goalText("chase", "Kuba")).toBe("Prowadzi Kuba");
  expect(goalText("defend", "Igor")).toBe("Goni cię Igor");
});

describe("21-07: jedna linia stanu wyzwania dnia", () => {
  const daily = (rows: ReturnType<typeof row>[]) => ({ gameId: "stoper", rows, me: null });

  test("bez wyniku: zasada", () => {
    expect(dailyStatus(daily([row("Ola", 85)]), "Ala")).toBe("Liczy się pierwsza próba");
    expect(dailyStatus(daily([]), "")).toBe("Liczy się pierwsza próba");
  });

  test("zagrane: miejsce dziś", () => {
    expect(dailyStatus(daily([row("Ola", 85), row("Ewa", 200), row("Ala", 300)]), "ala")).toBe("Dziś 3. z 3 · Zagraj trening");
    expect(dailyStatus(daily([row("Ala", 85)]), "Ala")).toBe("Dziś 1. z 1 · Zagraj trening");
  });
});

describe("28-09: kafel „Na ryby”", () => {
  const tile = { beaten: false, fresh: false, place: null, album: 7 };

  test("pierwsza pasująca wiadomość, kropka tylko przy dwóch najważniejszych", () => {
    expect(rybyTile({ ...tile, beaten: true, fresh: true, place: 2 })).toEqual({ text: "Pobity rekord", dot: true });
    expect(rybyTile({ ...tile, fresh: true })).toEqual({ text: "Nowy połów", dot: true });
    expect(rybyTile({ ...tile, place: 2 })).toEqual({ text: "2. miejsce", dot: false });
    expect(rybyTile(tile)).toEqual({ text: "album 7/24", dot: false });
    expect(rybyTile(null)).toEqual({ text: "album 24 ryb", dot: false });
  });

  test("ekran startowy mówi to samo całym zdaniem, a album pokazuje już karta", () => {
    expect(rybyNews({ ...tile, beaten: true, fresh: true })).toBe("Ktoś pobił twój rekord. Szczegóły pod dzwonkiem w porcie.");
    expect(rybyNews({ ...tile, fresh: true })).toBe("Nowy połów tygodnia czeka w porcie.");
    expect(rybyNews({ ...tile, place: 2 })).toBe("Połów tygodnia: 2. miejsce");
    expect(rybyNews(tile)).toBeNull();
    expect(rybyNews(null)).toBeNull();
  });
});

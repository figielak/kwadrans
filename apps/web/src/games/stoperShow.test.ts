import { createRng, GAMES, type LobbyPlayer, type StoperView } from "@kwadrans/games";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { MiniGame } from "./MiniGame.tsx";
import { axisAt, counterAt, note, triesOf, verdict } from "./stoperShow.ts";

describe("werdykt próby", () => {
  test.each([
    [10_000, "W punkt!"],
    [9900, "W punkt!"],
    [10_101, "O włos!"],
    [9750, "O włos!"],
    [9749, "Za wcześnie"],
    [10_251, "Za późno"],
    [15_000, "Nie zatrzymano"],
  ])("cel 10 s, stop %i ms: %s", (stopped, title) => expect(verdict(stopped, 10_000).title).toBe(title));

  test("druga linia dopowiada to, czego nie mówi tytuł", () => {
    expect(note(9880, 10_000)).toBe("120 ms za wcześnie");
    expect(note(10_200, 10_000)).toBe("200 ms za późno");
    expect(note(10_000, 10_000)).toBe("Co do milisekundy");
    // Kierunek jest już w „Za wcześnie” i „Za późno”.
    expect(note(9000, 10_000)).toBe("1000 ms");
    expect(note(15_000, 10_000)).toBe("Liczy się 5000 ms");
  });
});

describe("odsłona", () => {
  test("oś: cel w środku, wcześniej na lewo, małe różnice są widoczne", () => {
    expect(axisAt(10_000, 10_000)).toBe(50);
    expect(axisAt(9800, 10_000)).toBeLessThan(45);
    expect(axisAt(10_200, 10_000)).toBeGreaterThan(55);
    for (const t of [0, 15_000]) {
      expect(axisAt(t, 10_000)).toBeGreaterThanOrEqual(2);
      expect(axisAt(t, 10_000)).toBeLessThanOrEqual(98);
    }
  });

  test("licznik rusza tam, gdzie zniknął, i staje dokładnie na zatrzymanym czasie", () => {
    expect(counterAt(0, 9300)).toBe(3000);
    expect(counterAt(1, 9300)).toBe(9300);
    expect(counterAt(0.5, 9300)).toBeGreaterThan(6150);
    // Zatrzymany, zanim zniknął: od zera.
    expect(counterAt(0, 1200)).toBe(0);
  });
});

describe("wynik", () => {
  const players: LobbyPlayer[] = [{ id: "a", nick: "Ala", color: "#3b9eff", connected: true, ready: false }];
  const html = (view: unknown) => renderToStaticMarkup(createElement(MiniGame, { id: "stoper", view, me: "a", players, ranking: ["a"], onMove: () => {} })).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");

  test("trzy próby ze znakiem przy swoich celach", () => {
    const def = GAMES.stoper;
    const s = def.applyMove(def.setup(["a"], createRng(1)), "a", { type: "result", deviation: 200, tries: [4900, 10_300, 7200] }, createRng(1));
    expect(triesOf(s as StoperView, "a")).toEqual([{ target: 5000, stopped: 4900 }, { target: 10_000, stopped: 10_300 }, { target: 7000, stopped: 7200 }]);
    const text = html(s);
    for (const t of ["200 ms", "5 s", "−100 ms", "10 s", "+300 ms", "7 s", "+200 ms"]) expect(text).toContain(t);
  });

  test("dawna rekordowa partia z jedną próbą dalej się otwiera, bez czasu zatrzymania też", () => {
    const old = { players: ["a"], target: 8000, nonce: 1, results: { a: 85 } };
    expect(triesOf({ ...old, stops: { a: 8085 } } as unknown as StoperView, "a")).toEqual([{ target: 8000, stopped: 8085 }]);
    expect(html({ ...old, stops: { a: 8085 } })).toContain("Zatrzymane na 8,09 s, za późno");
    expect(triesOf(old as unknown as StoperView, "a")).toEqual([]);
    expect(html(old)).toContain("85 ms");
  });
});

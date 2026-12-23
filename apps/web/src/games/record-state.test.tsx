import { createRng, GAMES, soloState, type LobbyPlayer, type KlockiView, type RytmView, type StoperView } from "@kwadrans/games";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { KLOCKI_WOOD } from "./colors.ts";
import { Klocki } from "./Klocki.tsx";
import { Rytm } from "./Rytm.tsx";
import { Stoper } from "./Stoper.tsx";

const A = "ania";
const players: LobbyPlayer[] = [{ id: A, nick: "Ania", color: "#3b9eff", connected: true, ready: false }];
const noMove = () => { throw new Error("Ekran wyniku nie wysyła ruchu"); };
const text = (html: string) => html.replace(/<[^>]*>/g, "");
function finish(id: "stoper" | "rytm", data: unknown) {
  const game = GAMES[id], rng = createRng(1), state = game.setup([A], rng);
  const move = game.moveSchema.parse(data);
  expect(game.validateMove(state, A, move)).toBe(true);
  return game.applyMove(state, A, move, rng);
}

describe("P4-033: odświeżenie i rekordowa partia bez stanu lokalnego", () => {
  test("Stoper zachowuje próby ze znakiem po ponownym montażu i soloState", () => {
    const state = finish("stoper", { type: "result", deviation: 193, tries: [5000 - 123, 10_000, 7000 + 456] });
    for (const record of [false, true]) {
      const view = JSON.parse(JSON.stringify(record ? soloState(state, A) : state)) as StoperView;
      const html = text(renderToStaticMarkup(<Stoper view={view} me={record ? "" : A} players={players} onMove={noMove} />));
      // Bohater to średnia odchyłka w jednostce rekordu (raz), próby to drobne szczegóły pod nią.
      expect(html).toContain("Średnia odchyłka");
      for (const t of ["−123 ms", "0 ms", "+456 ms"]) expect(html).toContain(t);
      expect(html.split("193 ms").length - 1).toBe(1);
    }
  });

  test.each([-123, 0, 456])("Stoper: dawna rekordowa partia z jedną próbą zachowuje czas i kierunek %i", (offset) => {
    const view: StoperView = { players: [A], target: 10_000, nonce: 1, results: { [A]: Math.abs(offset) }, stops: { [A]: 10_000 + offset } };
    const html = text(renderToStaticMarkup(<Stoper view={view} me="" players={players} onMove={noMove} />));
    expect(html).toContain(`Zatrzymane na ${((10_000 + offset) / 1000).toFixed(2).replace(".", ",")} s`);
    expect(html).toContain(offset < 0 ? "za wcześnie" : offset > 0 ? "za późno" : "w punkt");
    expect(html.split(`${Math.abs(offset)} ms`).length - 1).toBe(1);
  });

  test("Stoper ze starego detail pokazuje odchyłkę bez wymyślonego czasu i znaku", () => {
    const view: StoperView = { players: [A], target: 8000, nonce: 1, results: { [A]: 123 } };
    const html = text(renderToStaticMarkup(<Stoper view={view} me="" players={players} onMove={noMove} />));
    expect(html).toContain("Odchyłka");
    expect(html.split("123 ms").length - 1).toBe(1);
    expect(html).not.toContain("Zatrzymane");
    expect(html).not.toContain("+123");
    expect(html).not.toContain("−123");
  });

  test("Rytm odtwarza ślad stuknięć ze stanu po ponownym montażu i soloState", () => {
    const state = finish("rytm", { type: "result", taps: [750, 500, 600].map((ms) => Array.from({ length: 6 }, (_, i) => (i + 1) * (ms - 40))) });
    for (const record of [false, true]) {
      const view = JSON.parse(JSON.stringify(record ? soloState(state, A) : state)) as RytmView;
      const html = text(renderToStaticMarkup(<Rytm view={view} me={record ? "" : A} players={players} onMove={noMove} />));
      expect(html).toContain("Zwykle stukasz za szybko");
      expect(html.split("40 ms").length - 1).toBe(1);
    }
  });

  test("Rytm bez stuknięć mówi, skąd najgorszy wynik", () => {
    const view = JSON.parse(JSON.stringify(soloState(finish("rytm", { type: "result", taps: [] }), A))) as RytmView;
    const html = text(renderToStaticMarkup(<Rytm view={view} me="" players={players} onMove={noMove} />));
    expect(html).toContain("308 ms");
    expect(html).toContain("Bez stukania liczy się najgorszy wynik");
  });

  test.each([false, true])("Rytm: dawna rekordowa partia z jednym tempem, stuknięcia zapisane=%s", (saved) => {
    const view: RytmView = { players: [A], interval: 600, nonce: 1, results: { [A]: 43 }, ...(saved && { taps: { [A]: [566, 1132] } }) };
    const html = text(renderToStaticMarkup(<Rytm view={view} me="" players={players} onMove={noMove} />));
    expect(html.split("43 ms").length - 1).toBe(1);
    expect(html).not.toContain("NaN");
    if (saved) expect(html).toContain("Tempo 106 BPM, cel 100 BPM");
    else expect(html).not.toContain("BPM");
  });

  test("Klocki rysują planszę i linijkę o próbie ze stanu, także rekordową bez id gracza", () => {
    const game = GAMES.klocki, rng = createRng(1), state = game.setup([A], rng);
    // Pierwszy klocek w rogu, reszta czasu nieużyta.
    const after = game.applyMove(state, A, game.moveSchema.parse({ type: "result", moves: [[0, 0, 0]] }), rng);
    const cells = after.results[A].left;
    expect(cells).toBeGreaterThan(0);
    for (const record of [false, true]) {
      const view = JSON.parse(JSON.stringify(record ? soloState(after, A) : after)) as KlockiView;
      const html = renderToStaticMarkup(<Klocki view={view} me={record ? "" : A} players={players} onMove={noMove} />);
      expect(html.split(KLOCKI_WOOD).slice(1)).toHaveLength(cells);
      expect(text(html)).toContain("Klocki: 1 z 48, linie: 0, najwięcej naraz: 0");
      expect(text(html)).toContain(`zostało ${cells} `);
    }
  });

  test("obserwator partii wieloosobowej nie dostaje kafla cudzej osoby", () => {
    for (const id of ["stoper", "rytm"] as const) {
      const game = GAMES[id], rng = createRng(1);
      let state = game.setup([A, "bartek"], rng);
      for (const p of state.players) {
        const move = game.moveSchema.parse(id === "stoper" ? { type: "result", deviation: 123, tries: [4877, 9877, 6877] } : { type: "result", taps: [[750], [500], [600]] });
        state = game.applyMove(state, p, move, rng);
      }
      const props = { me: "", players, onMove: noMove };
      const html = text(renderToStaticMarkup(id === "stoper" ? <Stoper {...props} view={state} /> : <Rytm {...props} view={state} />));
      // Bez kafla z odchyłką jednej osoby: obaj gracze w wierszach.
      expect(html).not.toContain("Średnia odchyłka");
      expect(html).not.toContain("BPM");
    }
  });
});

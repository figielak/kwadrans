import { describe, expect, test } from "vitest";
import { createRng, soloState } from "./core.ts";
import { giveUp, type Move, type State, stoper as game, TARGETS_MS, WORST_MS } from "./stoper.ts";

// Testy napisane przed implementacją. Ustalają zasady:
// - 1-6 graczy naraz, każdy zatrzymuje stoper u siebie w trzech próbach (5, 10 i 7 s) i oddaje średnią odchyłkę od celu w ms,
// - mniejsza odchyłka wyżej; zwycięzca tylko przy 2+ graczach i bez remisu,
// - cele są stałe dla wszystkich i w każdej partii (dawniej jedna próba: 10 s, wcześniej losowe 6-14 s),
// - próba bez dotknięcia kończy się sama po 1,5 celu, więc trzy próby z przerwami mieszczą się w limicie 60 s,
// - po limicie czasu najgorszy wynik: średnia z celów (tyle daje dotknięcie w zerze w każdej próbie).

const A = "ania";
const B = "bartek";
const C = "celina";

const result = (deviation: number): Move => ({ type: "result", deviation });

function send(s: State, player: string, move: Move): State {
  expect(game.validateMove(s, player, move), `${player} oddaje wynik`).toBe(true);
  return game.applyMove(s, player, move, createRng(1));
}

test("cele zawsze 5, 10 i 7 s, w każdej partii", () => {
  expect(TARGETS_MS).toEqual([5000, 10_000, 7000]);
  for (let i = 0; i < 50; i++) expect(game.setup([A, B], createRng(i)).targets).toEqual(TARGETS_MS);
});

test("trzy próby bez dotknięcia mieszczą się w limicie z zapasem na przerwy", () => {
  expect(TARGETS_MS.map(giveUp)).toEqual([7500, 15_000, 10_500]);
  expect(TARGETS_MS.reduce((sum, t) => sum + giveUp(t), 0)).toBeLessThanOrEqual((game.turnSeconds! - 20) * 1000);
});

test("wynik graniczny: 0 i najgorszy, timeout to najgorszy", () => {
  const s = game.setup([A], createRng(3));
  expect(WORST_MS).toBe(7333);
  expect(game.validateMove(s, A, { type: "result", deviation: 0, tries: [5000, 10_000, 7000] })).toBe(true);
  expect(game.validateMove(s, A, { type: "result", deviation: WORST_MS, tries: [0, 0, 0] })).toBe(true);
  expect(game.validateMove(s, A, result(WORST_MS + 1))).toBe(false);
  expect(game.timeoutMove!(s, A, createRng(1))).toEqual(result(WORST_MS));
});

test("zmiana kształtu stanu podbija wersję, więc dawna partia wraca do lobby", () => {
  expect(game.stateVersion).toBe(1);
});

test("wszyscy grają naraz, rewanż ma inne wyzwanie", () => {
  const s = game.setup([A, B], createRng(1));
  expect(game.waitingFor(s)).toEqual([A, B]);
  expect(game.setup([A, B], createRng(2)).nonce).not.toBe(s.nonce);
});

describe("walidacja", () => {
  const s = game.setup([A, B], createRng(1));
  test.each([[-1], [WORST_MS + 1], [1.5]])("odchyłka %s", (d) => expect(game.validateMove(s, A, result(d))).toBe(false));
  test("obcy gracz", () => expect(game.validateMove(s, C, result(10))).toBe(false));
  test("drugi wynik", () => expect(game.validateMove(send(s, A, result(10)), A, result(5))).toBe(false));
  test("trafienie w punkt", () => expect(game.validateMove(s, A, result(0))).toBe(true));
  test("najgorszy wynik", () => expect(game.validateMove(s, A, result(WORST_MS))).toBe(true));
});

describe("koniec", () => {
  test("mniejsza odchyłka wygrywa", () => {
    let s = game.setup([A, B, C], createRng(1));
    expect(game.isOver(s)).toBeNull();
    s = send(s, A, result(300));
    s = send(s, B, result(15));
    s = send(s, C, result(120));
    expect(game.isOver(s)).toEqual({ winner: B, ranking: [B, C, A] });
  });

  test("remis: bez zwycięzcy", () => {
    let s = game.setup([A, B], createRng(1));
    s = send(s, A, result(40));
    s = send(s, B, result(40));
    expect(game.isOver(s)).toEqual({ ranking: [A, B] });
  });

  test("po limicie czasu najgorszy wynik", () => {
    const s = game.setup([A, B], createRng(1));
    expect(game.timeoutMove!(s, A, createRng(1))).toEqual(result(WORST_MS));
  });
});


// P4-032: nazwane luki istniejących zasad z F4.
test("P4-032/F4-004: definicja 1-6 graczy", () => {
  expect([game.minPlayers, game.maxPlayers, game.turnSeconds]).toEqual([1, 6, 60]);
});

test("P4-032/F4-005: ten sam seed daje ten sam setup", () => {
  const s = game.setup([A, B], createRng(7));
  expect(game.setup([A, B], createRng(7))).toEqual(s);
});


test("P4-032/F4-006: po końcu każdy typ ruchu jest odrzucony dla graczy i obcego", () => {
  let s = game.setup([A, B], createRng(1));
  for (const p of [A, B]) s = send(s, p, result(100));
  expect(game.isOver(s)).not.toBeNull();
  for (const p of [A, B, "obcy"]) for (const move of [result(100)]) expect(game.validateMove(s, p, move)).toBe(false);
});

test.each([null, {}, { type: "nieznany", deviation: 0 }, { type: "result" }, { type: "result", deviation: "0" }])("P4-032/F4-008: schemat odrzuca %j", (move) => {
  expect(game.moveSchema.safeParse(move).success).toBe(false);
});

test.each([A, C])("P4-032/F4-009: wygrywa także %s", (winner) => {
  let s = game.setup([A, B, C], createRng(1));
  for (const p of [A, B, C]) {
    s = send(s, p, result(p === winner ? 0 : 100));
  }
  expect(game.isOver(s)?.winner).toBe(winner);
  expect(game.waitingFor(s)).toEqual([]);
});

test("P4-032/F4-010: każdy typ ruchu bez mutacji zamrożonego wejścia i z JSON round-trip", () => {
  function freeze(value: unknown): void {
    if (value && typeof value === "object") {
      Object.values(value).forEach(freeze);
      Object.freeze(value);
    }
  }
  let s = game.setup([A, B], createRng(1));
  const moves: Move[] = [result(100)];
  for (const move of moves) {
    const before = structuredClone(s);
    freeze(s);
    const after = send(s, A, move);
    expect(s).toEqual(before);
    expect(JSON.parse(JSON.stringify(after))).toEqual(after);
    s = after;
  }
});

// P4-033/F4-016: czasy prób są zapisem pomiaru do ekranu wyniku.
describe("próby ze stanu", () => {
  test("czasy zatrzymania zostają po soloState i JSON", () => {
    const s = game.setup([A, B], createRng(1));
    const move = game.moveSchema.parse({ type: "result", deviation: 200, tries: [4900, 10_300, 7200] });
    const before = structuredClone(s);
    const after = send(s, A, move);
    expect(s).toEqual(before);
    expect(after).toMatchObject({ tries: { [A]: [4900, 10_300, 7200] }, results: { [A]: 200 } });
    const restored = JSON.parse(JSON.stringify(soloState(after, A)));
    expect(game.playerView(restored, "")).toMatchObject({ players: ["1"], tries: { "1": [4900, 10_300, 7200] }, results: { "1": 200 } });
  });

  test("wynik to zaokrąglona średnia odchyłek bez znaku", () => {
    const s = game.setup([A], createRng(1));
    const tries = [4900, 10_100, 7101];
    expect(game.validateMove(s, A, { type: "result", deviation: 100, tries })).toBe(true);
    for (const deviation of [0, 99, 101]) expect(game.validateMove(s, A, { type: "result", deviation, tries })).toBe(false);
  });

  test.each([
    ["za mało prób", [5000, 10_000]],
    ["za dużo prób", [5000, 10_000, 7000, 7000]],
    ["ułamek", [5000.5, 10_000, 7000]],
    ["ujemny czas", [-1, 10_000, 7000]],
    ["tekst", ["5000", 10_000, 7000]],
  ])("odrzuca: %s", (_, tries) => {
    const s = game.setup([A], createRng(1));
    const parsed = game.moveSchema.safeParse({ type: "result", deviation: 0, tries });
    expect(parsed.success && game.validateMove(s, A, parsed.data)).toBe(false);
  });

  test("próba nie trwa dłużej niż 1,5 celu", () => {
    const s = game.setup([A], createRng(1));
    const at = (last: number) => ({ type: "result" as const, deviation: Math.round((last - 7000) / 3), tries: [5000, 10_000, last] });
    expect(game.validateMove(s, A, at(10_500))).toBe(true);
    expect(game.validateMove(s, A, at(10_501))).toBe(false);
  });

  test("ruch bez prób i timeout nie dopisują nieznanych czasów", () => {
    let s = game.setup([A, B], createRng(1));
    s = send(s, A, result(100));
    s = send(s, B, game.timeoutMove!(s, B, createRng(1)));
    expect(s).toMatchObject({ tries: {} });
    expect(game.record!.score(s, A)).toBe(100);
  });
});

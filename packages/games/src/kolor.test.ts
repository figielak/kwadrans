import { describe, expect, test } from "vitest";
import { createRng } from "./core.ts";
import { COUNT, DECOY_RANGE, deltaE, distance, type Hsb, hints, kolor as game, type Move, PAIR_FROM, type State } from "./kolor.ts";

// Testy napisane przed implementacją. Ustalają zasady:
// - 1-6 graczy naraz, każdy odtwarza te same 5 kolorów (HSB, całkowite: H 0-359, S i B 0-100),
// - w dwóch ostatnich rundach widać dwa kolory naraz, a gracz odtwarza ten, który gra wskaże po ich zniknięciu,
// - odległość koloru to podwojone ΔE (CIEDE2000), ucięta do 100; wynik = suma w dziesiątych częściach,
// - mniejsza suma wyżej; pusta odpowiedź (limit czasu) = 100 za każdy kolor.

const A = "ania";
const B = "bartek";
const C = "celina";

const result = (guesses: Hsb[]): Move => ({ type: "result", guesses });

function send(s: State, player: string, move: Move): State {
  expect(game.validateMove(s, player, move), `${player} oddaje odpowiedzi`).toBe(true);
  return game.applyMove(s, player, move, createRng(1));
}

const BLACK = { h: 0, s: 0, b: 0 };
const WHITE = { h: 0, s: 0, b: 100 };

test("5 kolorów w zakresach, rewanż ma inne wyzwanie", () => {
  expect(COUNT).toBe(5);
  const s = game.setup([A, B], createRng(1));
  expect(s.targets).toHaveLength(COUNT);
  for (const { h, s: sat, b } of s.targets) {
    expect([h, sat, b].every(Number.isInteger)).toBe(true);
    expect(h).toBeGreaterThanOrEqual(0);
    expect(h).toBeLessThan(360);
    expect(sat).toBeGreaterThanOrEqual(25);
    expect(sat).toBeLessThanOrEqual(100);
    expect(b).toBeGreaterThanOrEqual(30);
    expect(b).toBeLessThanOrEqual(100);
  }
  expect(game.waitingFor(s)).toEqual([A, B]);
  expect(game.setup([A, B], createRng(2)).targets).not.toEqual(s.targets);
});

describe("dwa kolory naraz", () => {
  const games = Array.from({ length: 200 }, (_, i) => game.setup([A, B], createRng(i + 1)));
  test("tylko w dwóch ostatnich rundach", () => {
    expect(PAIR_FROM).toBe(3);
    for (const s of games) expect(s.decoys.map((d) => d !== null)).toEqual([false, false, false, true, true]);
  });
  test("drugi kolor jest wyraźnie inny, ale nie skrajnie, i mieści się w zakresach celów", () => {
    expect(DECOY_RANGE).toEqual([30, 70]);
    for (const s of games) s.decoys.forEach((d, i) => {
      if (!d) return;
      const gap = distance(s.targets[i], d.color);
      expect(gap).toBeGreaterThanOrEqual(DECOY_RANGE[0]);
      expect(gap).toBeLessThanOrEqual(DECOY_RANGE[1]);
      expect([d.color.h, d.color.s, d.color.b].every(Number.isInteger)).toBe(true);
      expect(d.color.s).toBeGreaterThanOrEqual(25);
      expect(d.color.b).toBeGreaterThanOrEqual(30);
    });
  });
  test("wskazany kolor stoi raz z lewej, raz z prawej", () => {
    const left = games.flatMap((s) => s.decoys).filter((d) => d?.left).length;
    expect(left).toBeGreaterThan(140);
    expect(left).toBeLessThan(260);
  });
  test("zmiana kształtu stanu podbija wersję", () => expect(game.stateVersion).toBe(1));
});

describe("odległość", () => {
  // Pary wzorcowe z pracy Sharmy, Wu i Dalala o CIEDE2000.
  test.each([
    [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425],
    [[50, 0, 0], [50, -1, 2], 2.3669],
    [[50, 2.49, -0.001], [50, -2.49, 0.0009], 7.1792],
    [[50, 2.5, 0], [73, 25, -18], 27.1492],
    [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644],
    [[2.0776, 0.0795, -1.135], [0.9033, -0.0636, -0.5514], 0.9082],
  ])("ΔE %j %j", (a, b, expected) => {
    expect(deltaE(a, b)).toBeCloseTo(expected, 4);
    expect(deltaE(b, a)).toBeCloseTo(expected, 4);
  });
  test("ten sam kolor = 0", () => expect(distance({ h: 120, s: 60, b: 70 }, { h: 120, s: 60, b: 70 })).toBe(0));
  test("czarny i biały = 100", () => expect(distance(BLACK, WHITE)).toBeCloseTo(100, 0));
  test("barwa zawija się: 359 blisko 0", () =>
    expect(distance({ h: 359, s: 80, b: 80 }, { h: 0, s: 80, b: 80 })).toBeLessThan(2));
  test("ucięta do 100", () => expect(distance({ h: 240, s: 100, b: 100 }, { h: 60, s: 100, b: 100 })).toBe(100));
});

describe("walidacja", () => {
  const s = game.setup([A, B], createRng(1));
  const ok = s.targets;
  test.each([
    ["za mało", ok.slice(0, 4)],
    ["za dużo", [...ok, BLACK]],
    ["barwa 360", [...ok.slice(0, 4), { h: 360, s: 50, b: 50 }]],
    ["ujemne", [...ok.slice(0, 4), { h: 0, s: -1, b: 50 }]],
    ["jasność 101", [...ok.slice(0, 4), { h: 0, s: 50, b: 101 }]],
    ["ułamek", [...ok.slice(0, 4), { h: 0.5, s: 50, b: 50 }]],
  ])("%s", (_, guesses) => expect(game.validateMove(s, A, result(guesses))).toBe(false));
  test("obcy gracz", () => expect(game.validateMove(s, C, result(ok))).toBe(false));
  test("drugi wynik", () => expect(game.validateMove(send(s, A, result(ok)), A, result(ok))).toBe(false));
  test("pusta odpowiedź", () => expect(game.validateMove(s, A, result([]))).toBe(true));
});

describe("koniec", () => {
  test("bezbłędnie = 0, pusta = 500 pkt kary (w dziesiątych 5000), odpowiedzi zostają w stanie", () => {
    let s = game.setup([A, B], createRng(1));
    s = send(s, A, result(s.targets));
    s = send(s, B, result([]));
    expect(s.results).toEqual({ [A]: 0, [B]: 5000 });
    expect(s.guesses[A]).toEqual(s.targets);
    expect(game.isOver(s)).toEqual({ winner: A, ranking: [A, B] });
  });

  test("mniejsza suma wygrywa", () => {
    let s = game.setup([A, B, C], createRng(1));
    const off = (d: number) => s.targets.map((t) => ({ ...t, b: t.b > 50 ? t.b - d : t.b + d }));
    expect(game.isOver(s)).toBeNull();
    s = send(s, A, result(off(30)));
    s = send(s, B, result(off(2)));
    s = send(s, C, result(off(10)));
    expect(game.isOver(s)).toEqual({ winner: B, ranking: [B, C, A] });
  });

  test("remis: bez zwycięzcy", () => {
    let s = game.setup([A, B], createRng(1));
    s = send(s, A, result(s.targets));
    s = send(s, B, result(s.targets));
    expect(game.isOver(s)).toEqual({ ranking: [A, B] });
  });

  test("po limicie czasu pusta odpowiedź", () => {
    const s = game.setup([A, B], createRng(1));
    expect(game.timeoutMove!(s, A, createRng(1))).toEqual(result([]));
  });
});

describe("Odcień: podpowiedzi po zatwierdzeniu", () => {
  const t: Hsb = { h: 30, s: 60, b: 60 };

  test("blisko wzoru nie ma podpowiedzi", () => {
    expect(hints(t, { h: 35, s: 65, b: 56 })).toEqual([]);
  });

  test("jasność i nasycenie", () => {
    expect(hints(t, { ...t, b: 40 })).toEqual(["za ciemny"]);
    expect(hints(t, { ...t, b: 80, s: 40 })).toEqual(["za jasny", "za mało nasycony"]);
    expect(hints(t, { ...t, s: 90 })).toEqual(["zbyt nasycony"]);
  });

  test("barwa: kierunek do najbliższej barwy podstawowej, także przez 0°", () => {
    expect(hints(t, { ...t, h: 50 })).toEqual(["za bardzo w stronę żółci"]);
    expect(hints(t, { ...t, h: 10 })).toEqual(["za bardzo w stronę czerwieni"]);
    expect(hints({ ...t, h: 0 }, { ...t, h: 340 })).toEqual(["za bardzo w stronę magenty"]);
    expect(hints({ ...t, h: 350 }, { ...t, h: 20 })).toEqual(["za bardzo w stronę czerwieni"]);
  });

  test("odpowiedź, która minęła jedną barwę, nazywa tę, przy której stoi", () => {
    expect(hints({ ...t, h: 141 }, { ...t, h: 81 })).toEqual(["za bardzo w stronę żółci"]);
    expect(hints({ ...t, h: 100 }, { ...t, h: 170 })).toEqual(["za bardzo w stronę cyjanu"]);
  });
});


// P4-032: nazwane luki istniejących zasad z F4.
test("P4-032/F4-004: definicja 1-6 graczy", () => {
  expect([game.minPlayers, game.maxPlayers, game.turnSeconds]).toEqual([1, 6, 180]);
});

test("P4-032/F4-005: ten sam seed daje ten sam setup", () => {
  const s = game.setup([A, B], createRng(7));
  expect(game.setup([A, B], createRng(7))).toEqual(s);
});


test("P4-032/F4-006: po końcu każdy typ ruchu jest odrzucony dla graczy i obcego", () => {
  let s = game.setup([A, B], createRng(1));
  for (const p of [A, B]) s = send(s, p, result(s.targets));
  expect(game.isOver(s)).not.toBeNull();
  for (const p of [A, B, "obcy"]) for (const move of [result(s.targets)]) expect(game.validateMove(s, p, move)).toBe(false);
});

test.each([null, {}, { type: "nieznany", guesses: [] }, { type: "result" }, { type: "result", guesses: "kolor" }, { type: "result", guesses: [{ h: 0, s: 0 }] }, { type: "result", guesses: [{ h: "0", s: 0, b: 0 }] }])("P4-032/F4-008: schemat odrzuca %j", (move) => {
  expect(game.moveSchema.safeParse(move).success).toBe(false);
});

test.each([C])("P4-032/F4-009: wygrywa także %s", (winner) => {
  let s = game.setup([A, B, C], createRng(1));
  for (const p of [A, B, C]) {
    s = send(s, p, result(p === winner ? s.targets : []));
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
  const moves: Move[] = [result(s.targets)];
  for (const move of moves) {
    const before = structuredClone(s);
    freeze(s);
    const after = send(s, A, move);
    expect(s).toEqual(before);
    expect(JSON.parse(JSON.stringify(after))).toEqual(after);
    s = after;
  }
});

test.each([
  { h: 0, s: 0, b: 0 }, { h: 359, s: 100, b: 100 },
])("P4-032/F4-007: skrajne HSB przechodzą %j", (edge) => {
  const s = game.setup([A, B], createRng(1));
  expect(game.validateMove(s, A, result(Array.from({ length: COUNT }, () => edge)))).toBe(true);
});

test("P4-032/F4-007: barwa -1 odpada", () => {
  const s = game.setup([A, B], createRng(1));
  expect(game.validateMove(s, A, result([...s.targets.slice(0, 4), { h: -1, s: 50, b: 50 }]))).toBe(false);
});

// Zmiana zasad 2026-12-27: po limicie liczy się to, co gracz zdążył zrobić (ruch progress niesie dotychczasowe odpowiedzi).
describe("limit czasu po rozegranych rundach", () => {
  const s = game.setup([A, B], createRng(1));
  const part = s.targets.map((t) => ({ ...t, b: t.b > 60 ? t.b - 20 : t.b + 20 })).slice(0, 3);
  const sofar = (guesses: typeof part): Move => ({ type: "progress", guesses });
  const timeout = (state: State) => {
    const move = game.timeoutMove!(state, A, createRng(1));
    expect(game.moveSchema.safeParse(move).success).toBe(true);
    expect(game.validateMove(state, A, move, { source: "timeout" })).toBe(true);
    return game.applyMove(state, A, move, createRng(1));
  };

  test("błędy z oddanych rund i najgorszy błąd za każdą brakującą", () => {
    const after = timeout(send(s, A, sofar(part)));
    expect(after.results[A]).toBe(Math.round((part.reduce((sum, g, i) => sum + distance(s.targets[i], g), 0) + 2 * 100) * 10));
    expect(after.guesses[A]).toEqual(part);
  });

  test("limit w odsłonie ostatniej rundy daje pełny wynik", () => {
    expect(timeout(send(s, A, sofar(s.targets))).results[A]).toBe(0);
  });

  test("niepełny wynik przyjmuje tylko zegar serwera", () => {
    expect(game.validateMove(s, A, result(part))).toBe(false);
    expect(game.validateMove(s, A, result(part), { source: "client" })).toBe(false);
    expect(game.validateMove(s, A, result(part), { source: "timeout" })).toBe(true);
  });

  test("postęp: te same reguły odpowiedzi co w wyniku, tylko od grającego bez wyniku", () => {
    const bad: unknown[] = [[], [{ h: 360, s: 50, b: 50 }], [...s.targets, s.targets[0]]];
    for (const guesses of bad) {
      const move = { type: "progress", guesses };
      const parsed = game.moveSchema.safeParse(move);
      expect(parsed.success && game.validateMove(s, A, parsed.data), JSON.stringify(guesses).slice(0, 80)).toBe(false);
    }
    expect(game.validateMove(s, C, sofar(part))).toBe(false);
    expect(game.validateMove(timeout(s), A, sofar(part))).toBe(false);
  });

  test("liczy się ostatni postęp; nie odnawia on limitu ani nie kończy gry", () => {
    const after = send(send(send(s, A, sofar(part)), B, sofar(s.targets)), A, sofar(part.slice(0, 1)));
    expect(game.turn!(after)).toEqual({ key: "run", seconds: game.turnSeconds });
    expect(game.turn!(s)).toEqual(game.turn!(after));
    expect(game.waitingFor(after)).toEqual([A, B]);
    expect(timeout(after).guesses[A]).toEqual(part.slice(0, 1));
  });

  test("partia zapisana przed tą zmianą nie ma postępu, limit daje najgorszy wynik", () => {
    const { partial: _, ...old } = s;
    expect(timeout(old).guesses[A]).toEqual([]);
  });
});

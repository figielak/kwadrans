import { describe, expect, test } from "vitest";
import { createRng } from "./core.ts";
import { type Cake, CAKES, DOUBLE, error, tort as game, MAX_ERROR, type Move, slices, type State } from "./tort.ts";

// Testy napisane przed implementacją. Ustalają zasady:
// - 1-6 graczy naraz, każdy dostaje te same 5 tortów: liczby kawałków 3-7 (każda raz, w losowej kolejności)
//   i jedno gotowe cięcie pod losowym kątem (int 0-359°),
// - torty na 4 i 6 kawałków mają podwójną porcję: pierwszy kawałek zgodnie z zegarem od gotowego cięcia ma być 2 razy większy od pozostałych,
// - odpowiedź to dla każdego tortu `pieces − 1` kątów cięć w stopniach (0 ≤ kąt < 360),
// - błąd tortu = suma |kawałek − jego należna wielkość| / 2 w procentach całego tortu (ile trzeba by przełożyć, żeby było równo);
//   kolejność cięć na liście nie ma znaczenia,
// - wynik = suma błędów w dziesiątych częściach procenta (int), mniejsza wyżej; pusta odpowiedź (limit czasu) to 5 × MAX_ERROR,
//   czyli więcej niż najgorsza uczciwa partia.

const A = "ania";
const B = "bartek";
const C = "celina";

const result = (cuts: number[][]): Move => ({ type: "result", cuts });
/** Idealne cięcia tortu: co 360°/n od gotowego, a przy podwójnej porcji co 360°/(n + 1), z pierwszym kawałkiem na dwie części. */
const even = ({ pieces, first, double }: Cake) => {
  const extra = double ? 1 : 0;
  return Array.from({ length: pieces - 1 }, (_, i) => (first + ((i + 1 + extra) * 360) / (pieces + extra)) % 360);
};
const perfect = (s: State) => s.cakes.map(even);
/** Każdy tort z jednym cięciem przesuniętym tak, żeby błąd wyniósł `percent` procent tortu. */
const off = (s: State, percent: number) =>
  s.cakes.map((cake) => {
    const [head, ...rest] = even(cake);
    return [(head + percent * 3.6) % 360, ...rest];
  });

function send(s: State, player: string, move: Move): State {
  expect(game.validateMove(s, player, move), `${player} oddaje odpowiedzi`).toBe(true);
  return game.applyMove(s, player, move, createRng(1));
}

test("definicja: 1-6 graczy, limit 120 s, świeża gra trwa", () => {
  expect(game.id).toBe("tort");
  expect(game.minPlayers).toBe(1);
  expect(game.maxPlayers).toBe(6);
  expect(game.turnSeconds).toBe(120);
  expect(game.isOver(game.setup([A], createRng(1)))).toBeNull();
});

test("5 tortów, liczby kawałków 3-7 każda raz, gotowe cięcie w całych stopniach, rewanż ma inne wyzwanie", () => {
  expect(CAKES).toBe(5);
  const orders = new Set<string>();
  const firsts = new Set<number>();
  for (let seed = 1; seed <= 20; seed++) {
    const s = game.setup([A, B], createRng(seed));
    expect(s.cakes).toHaveLength(CAKES);
    expect(s.cakes.map((c) => c.pieces).sort()).toEqual([3, 4, 5, 6, 7]);
    for (const { first } of s.cakes) {
      expect(Number.isInteger(first)).toBe(true);
      expect(first).toBeGreaterThanOrEqual(0);
      expect(first).toBeLessThan(360);
      firsts.add(first);
    }
    orders.add(s.cakes.map((c) => c.pieces).join());
  }
  // Kolejność tortów i kąt gotowego cięcia są losowe.
  expect(orders.size).toBeGreaterThan(10);
  expect(firsts.size).toBeGreaterThan(50);
  const s = game.setup([A, B], createRng(1));
  expect(game.waitingFor(s)).toEqual([A, B]);
  expect(game.setup([A, B], createRng(1))).toEqual(s);
  expect(game.setup([A, B], createRng(2)).cakes).not.toEqual(s.cakes);
});

test("podwójna porcja jest zawsze w tortach na 4 i 6 kawałków, więc każda partia jest tak samo trudna", () => {
  expect(DOUBLE).toEqual([4, 6]);
  for (let seed = 1; seed <= 20; seed++) {
    for (const cake of game.setup([A], createRng(seed)).cakes) expect(cake.double, `${cake.pieces} kawałków`).toBe(cake.pieces === 4 || cake.pieces === 6);
  }
});

describe("walidacja", () => {
  const s = game.setup([A, B], createRng(1));
  const ok = perfect(s);
  /** Ostatni tort z pierwszym cięciem podmienionym na `angle`. */
  const last = (angle: unknown) => [...ok.slice(0, CAKES - 1), [angle as number, ...ok[CAKES - 1].slice(1)]];
  test.each([
    ["za mało tortów", ok.slice(0, CAKES - 1)],
    ["za dużo tortów", [...ok, ok[0]]],
    ["za mało cięć w torcie", [...ok.slice(0, CAKES - 1), ok[CAKES - 1].slice(1)]],
    ["za dużo cięć w torcie", [...ok.slice(0, CAKES - 1), [...ok[CAKES - 1], 10]]],
    ["kąt ujemny", last(-0.1)],
    ["kąt 360", last(360)],
    ["NaN", last(Number.NaN)],
    ["nieskończoność", last(Number.POSITIVE_INFINITY)],
  ])("odrzucone: %s", (_, cuts) => expect(game.validateMove(s, A, result(cuts))).toBe(false));
  test("brzegi zakresu przechodzą: 0 i tuż poniżej 360, także niecałkowite", () => {
    expect(game.validateMove(s, A, result(last(0)))).toBe(true);
    expect(game.validateMove(s, A, result(last(359.99)))).toBe(true);
  });
  test("dwa cięcia w tym samym miejscu są dozwolone", () =>
    expect(game.validateMove(s, A, result(s.cakes.map((c) => Array(c.pieces - 1).fill(c.first))))).toBe(true));
  test("obcy gracz", () => expect(game.validateMove(s, C, result(ok))).toBe(false));
  test("drugi wynik", () => expect(game.validateMove(send(s, A, result(ok)), A, result(ok))).toBe(false));
  test("pusta odpowiedź", () => expect(game.validateMove(s, A, result([]))).toBe(true));
  test("po końcu gry", () => {
    const done = send(send(s, A, result(ok)), B, result(ok));
    expect(game.validateMove(done, A, result(ok))).toBe(false);
    expect(game.validateMove(done, B, result([]))).toBe(false);
  });

  test("schemat odrzuca śmieci z sieci", () => {
    const parses = (m: unknown) => game.moveSchema.safeParse(m).success;
    expect(parses(result(ok))).toBe(true);
    expect(parses(result([]))).toBe(true);
    expect(parses({ type: "result" })).toBe(false);
    expect(parses({ type: "result", cuts: [["90"]] })).toBe(false);
    expect(parses({ type: "result", cuts: [90] })).toBe(false);
    expect(parses({ type: "result", cuts: Array(CAKES + 1).fill([90]) })).toBe(false);
    expect(parses({ type: "result", cuts: [Array(7).fill(90)] })).toBe(false);
    expect(parses({ type: "skok" })).toBe(false);
  });
});

describe("błąd tortu", () => {
  const cake: Cake = { pieces: 4, first: 0, double: false };
  test("równy podział = 0", () => {
    expect(error(cake, [90, 180, 270])).toBeCloseTo(0);
    expect(error({ pieces: 3, first: 100, double: false }, [220, 340])).toBeCloseTo(0);
  });
  test("ile tortu trzeba przełożyć: cięcie przesunięte o 36° to 10%", () => {
    expect(error(cake, [126, 180, 270])).toBeCloseTo(10);
    expect(error(cake, [54, 180, 270])).toBeCloseTo(10);
  });
  test("kolejność cięć na liście nie ma znaczenia", () => expect(error(cake, [270, 100, 180])).toBeCloseTo(error(cake, [100, 180, 270])));
  test("obrót całego tortu nic nie zmienia, także przez 0°/360°", () => {
    const turned = (by: number) => error({ pieces: 4, first: by, double: false }, [100, 180, 270].map((a) => (a + by) % 360));
    expect(turned(200)).toBeCloseTo(error(cake, [100, 180, 270]));
    expect(turned(350)).toBeCloseTo(error(cake, [100, 180, 270]));
  });
  test("gotowe cięcie się liczy: równe odstępy własnych cięć nie wystarczą", () => {
    // 3 kawałki, gotowe na 0°: cięcia 60° i 180° dają kawałki 60, 120, 180.
    expect(error({ pieces: 3, first: 0, double: false }, [60, 180])).toBeCloseTo(((60 + 0 + 60) / 2 / 360) * 100);
  });
  test.each([3, 4, 5, 6, 7])("wszystkie cięcia w jednym miejscu to (n − 1)/n tortu: %i kawałków", (pieces) => {
    const worst = error({ pieces, first: 45, double: false }, Array(pieces - 1).fill(45));
    expect(worst).toBeCloseTo(((pieces - 1) / pieces) * 100);
    // Najgorszy uczciwy tort kosztuje mniej niż tort po limicie czasu.
    expect(worst).toBeLessThan(MAX_ERROR);
  });
});

describe("podwójna porcja", () => {
  const cake: Cake = { pieces: 4, first: 0, double: true };
  test("pierwszy kawałek od gotowego cięcia, zgodnie z zegarem, dwa razy większy = 0", () => {
    expect(error(cake, [144, 216, 288])).toBeCloseTo(0);
    expect(error({ ...cake, first: 300 }, [84, 156, 228])).toBeCloseTo(0);
  });
  test("równy podział i podwójny kawałek w złym miejscu kosztują", () => {
    expect(error(cake, [90, 180, 270])).toBeCloseTo((54 / 360) * 100);
    expect(error(cake, [72, 144, 216])).toBeCloseTo((72 / 360) * 100);
  });
  test("kolejność cięć na liście nie ma znaczenia", () => expect(error(cake, [288, 144, 216])).toBeCloseTo(0));
  test("tort sprzed tej zasady (bez pola double) liczy się po równo", () => {
    expect(error({ pieces: 4, first: 0 } as Cake, [90, 180, 270])).toBeCloseTo(0);
  });
  test.each([4, 6])("wszystkie cięcia na gotowym kosztują mniej niż tort po limicie: %i kawałków", (pieces) => {
    const worst = error({ pieces, first: 45, double: true }, Array(pieces - 1).fill(45));
    expect(worst).toBeCloseTo((pieces / (pieces + 1)) * 100);
    expect(worst).toBeLessThan(MAX_ERROR);
  });
});

describe("kawałki", () => {
  test("od gotowego cięcia zgodnie z zegarem: skąd, jak duży i jaki miał być (stopnie)", () => {
    expect(slices({ pieces: 3, first: 300, double: false }, [180, 60])).toEqual([
      { from: 300, size: 120, want: 120 },
      { from: 60, size: 120, want: 120 },
      { from: 180, size: 120, want: 120 },
    ]);
    expect(slices({ pieces: 4, first: 0, double: true }, [150, 216, 288])).toEqual([
      { from: 0, size: 150, want: 144 },
      { from: 150, size: 66, want: 72 },
      { from: 216, size: 72, want: 72 },
      { from: 288, size: 72, want: 72 },
    ]);
  });
  test("kawałki zawsze składają się na cały tort, także przy dwóch cięciach w jednym miejscu", () => {
    const list = slices({ pieces: 5, first: 10, double: false }, [10, 200, 200, 359.5]);
    expect(list).toHaveLength(5);
    expect(list.reduce((sum, p) => sum + p.size, 0)).toBeCloseTo(360);
  });
});

describe("koniec", () => {
  test("bezbłędnie = 0, pusta = 5 × MAX_ERROR, cięcia zostają w stanie", () => {
    let s = game.setup([A, B], createRng(1));
    const before = JSON.stringify(s);
    const next = send(s, A, result(perfect(s)));
    expect(JSON.stringify(s), "applyMove nie zmienia poprzedniego stanu").toBe(before);
    s = send(next, B, result([]));
    expect(s.results).toEqual({ [A]: 0, [B]: CAKES * MAX_ERROR * 10 });
    expect(s.cuts[A]).toEqual(perfect(s));
    expect(game.isOver(s)).toEqual({ winner: A, ranking: [A, B] });
    expect(game.waitingFor(s)).toEqual([]);
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });

  test("błędy się sumują w dziesiątych procenta, mniejsza suma wygrywa (także gdy to nie pierwszy gracz)", () => {
    let s = game.setup([A, B, C], createRng(1));
    expect(game.isOver(s)).toBeNull();
    s = send(s, A, result(off(s, 3)));
    expect(game.waitingFor(s)).toEqual([B, C]);
    s = send(s, B, result(off(s, 1)));
    s = send(s, C, result(off(s, 2)));
    expect(s.results).toEqual({ [A]: 150, [B]: 50, [C]: 100 });
    expect(game.isOver(s)).toEqual({ winner: B, ranking: [B, C, A] });
    expect(game.places!(s)).toEqual({ [A]: 3, [B]: 1, [C]: 2 });
  });

  test("remis: bez zwycięzcy", () => {
    let s = game.setup([A, B], createRng(1));
    s = send(s, A, result(off(s, 2)));
    s = send(s, B, result(off(s, 2)));
    expect(game.isOver(s)).toEqual({ ranking: [A, B] });
  });

  test("gra solo kończy się rankingiem bez zwycięzcy", () => {
    const s = game.setup([A], createRng(1));
    expect(game.isOver(send(s, A, result(perfect(s))))).toEqual({ ranking: [A] });
  });

  test("po limicie czasu pusta odpowiedź, czyli najgorszy możliwy wynik", () => {
    const s = game.setup([A, B], createRng(1));
    const move = game.timeoutMove!(s, A, createRng(1));
    expect(move).toEqual(result([]));
    // Rywal kroi najgorzej, jak się da: wszystkie cięcia na gotowym.
    const worst = send(s, B, result(s.cakes.map((c) => Array(c.pieces - 1).fill(c.first))));
    const done = send(worst, A, move);
    expect(done.results[B]).toBeLessThan(done.results[A]);
    expect(game.isOver(done)).toEqual({ winner: B, ranking: [B, A] });
  });
});

test.each([C])("P4-032/F4-009: wygrywa także %s", (winner) => {
  let s = game.setup([A, B, C], createRng(1));
  for (const p of [A, B, C]) {
    s = send(s, p, result(p === winner ? perfect(s) : []));
  }
  expect(game.isOver(s)?.winner).toBe(winner);
  expect(game.waitingFor(s)).toEqual([]);
});

// Zmiana zasad 2026-12-27: po limicie liczy się to, co gracz zdążył zrobić (ruch progress niesie dotychczasowe odpowiedzi).
describe("limit czasu po rozegranych rundach", () => {
  const s = game.setup([A, B], createRng(1));
  const part = off(s, 3).slice(0, 3);
  const sofar = (cuts: typeof part): Move => ({ type: "progress", cuts });
  const timeout = (state: State) => {
    const move = game.timeoutMove!(state, A, createRng(1));
    expect(game.moveSchema.safeParse(move).success).toBe(true);
    expect(game.validateMove(state, A, move, { source: "timeout" })).toBe(true);
    return game.applyMove(state, A, move, createRng(1));
  };

  test("błędy z oddanych rund i najgorszy błąd za każdą brakującą", () => {
    const after = timeout(send(s, A, sofar(part)));
    expect(after.results[A]).toBe((3 * 3 + 2 * MAX_ERROR) * 10);
    expect(after.cuts[A]).toEqual(part);
  });

  test("limit w odsłonie ostatniej rundy daje pełny wynik", () => {
    expect(timeout(send(s, A, sofar(perfect(s)))).results[A]).toBe(0);
  });

  test("niepełny wynik przyjmuje tylko zegar serwera", () => {
    expect(game.validateMove(s, A, result(part))).toBe(false);
    expect(game.validateMove(s, A, result(part), { source: "client" })).toBe(false);
    expect(game.validateMove(s, A, result(part), { source: "timeout" })).toBe(true);
  });

  test("postęp: te same reguły odpowiedzi co w wyniku, tylko od grającego bez wyniku", () => {
    const bad: unknown[] = [[], [[]], [...perfect(s), perfect(s)[0]]];
    for (const cuts of bad) {
      const move = { type: "progress", cuts };
      const parsed = game.moveSchema.safeParse(move);
      expect(parsed.success && game.validateMove(s, A, parsed.data), JSON.stringify(cuts).slice(0, 80)).toBe(false);
    }
    expect(game.validateMove(s, C, sofar(part))).toBe(false);
    expect(game.validateMove(timeout(s), A, sofar(part))).toBe(false);
  });

  test("liczy się ostatni postęp; nie odnawia on limitu ani nie kończy gry", () => {
    const after = send(send(send(s, A, sofar(part)), B, sofar(perfect(s))), A, sofar(part.slice(0, 1)));
    expect(game.turn!(after)).toEqual({ key: "run", seconds: game.turnSeconds });
    expect(game.turn!(s)).toEqual(game.turn!(after));
    expect(game.waitingFor(after)).toEqual([A, B]);
    expect(timeout(after).cuts[A]).toEqual(part.slice(0, 1));
  });

  test("partia zapisana przed tą zmianą nie ma postępu, limit daje najgorszy wynik", () => {
    const { partial: _, ...old } = s;
    expect(timeout(old).cuts[A]).toEqual([]);
  });
});

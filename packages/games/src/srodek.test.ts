import { describe, expect, test } from "vitest";
import { createRng } from "./core.ts";
import { ACCEPT_PX, COUNTED, dropped, error, FIELD, srodek as game, KINDS, type Line, lines, MARGIN, MAX_ERROR, MAX_LEN, MIN_LEN, type Move, offset, type Point, pointAt, project, ROUNDS, type State, total } from "./srodek.ts";

// Testy napisane przed implementacją. Ustalają zasady:
// - 1-6 graczy naraz, każdy dostaje te same 10 linii: 4 proste, 3 łuki, 3 łamane, zawsze w tej kolejności, końce w marginesie,
// - odpowiedź to 10 punktów dotknięcia; liczy się najbliższy punkt linii, a błąd rundy to jego odległość od połowy
//   mierzona po linii, w procentach jej długości (koniec = 50); odchylenie w bok nic nie kosztuje,
// - dotknięcie dalej niż ACCEPT_PX umownych px od linii (pole ma bok FIELD) nie jest odpowiedzią (ruch odrzucony),
// - wynik = suma 9 najmniejszych błędów (najgorsza runda odpada) w dziesiątych częściach procenta (int), mniejsza wyżej;
//   pusta odpowiedź (limit czasu) to 9 × MAX_ERROR, czyli więcej niż najgorsza uczciwa partia.

const A = "ania";
const B = "bartek";
const C = "celina";

const result = (taps: Point[]): Move => ({ type: "result", taps });
const mids = (s: State): Point[] => s.segments.map((line) => pointAt(line, 0.5));
type Straight = { a: Point; b: Point };
const line = ({ a, b }: Straight): Line => [a, b];
/** Połowa długości odcinka w umownych px. */
const halfPx = ({ a, b }: Straight) => (Math.hypot(b.x - a.x, b.y - a.y) / 2) * FIELD;
/** Punkt przesunięty od środka odcinka o `along` umownych px wzdłuż (w stronę b) i `side` px w bok. */
function at({ a, b }: Straight, along: number, side = 0): Point {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const ux = (b.x - a.x) / length;
  const uy = (b.y - a.y) / length;
  return { x: (a.x + b.x) / 2 + (ux * along - uy * side) / FIELD, y: (a.y + b.y) / 2 + (uy * along + ux * side) / FIELD };
}
/** Pierwsza linia partii (prosta) jako para końców. */
const first = (s: State): Straight => ({ a: s.segments[0][0], b: s.segments[0][1] });
/** Każde dotknięcie na linii, `percent` procent długości za połową. */
const off = (s: State, percent: number) => s.segments.map((l) => pointAt(l, 0.5 + percent / 100));
const lengthOf = (l: Line) => l.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - l[i].x, p.y - l[i].y), 0);

function send(s: State, player: string, move: Move): State {
  expect(game.validateMove(s, player, move), `${player} oddaje odpowiedzi`).toBe(true);
  return game.applyMove(s, player, move, createRng(1));
}

test("definicja: 1-6 graczy, limit 60 s, świeża gra trwa", () => {
  expect(game.minPlayers).toBe(1);
  expect(game.maxPlayers).toBe(6);
  expect(game.turnSeconds).toBe(60);
  expect(game.isOver(game.setup([A], createRng(1)))).toBeNull();
});

describe("linie", () => {
  const games = Array.from({ length: 40 }, (_, i) => game.setup([A, B], createRng(i + 1)));
  const of = (kind: (typeof KINDS)[number]) => games.flatMap((s) => s.segments.filter((_, i) => KINDS[i] === kind));

  test("coraz trudniejsze, zawsze w tej samej kolejności: 4 proste, 3 łuki, 3 łamane", () => {
    expect(ROUNDS).toBe(10);
    expect(KINDS).toEqual(["prosta", "prosta", "prosta", "prosta", "luk", "luk", "luk", "lamana", "lamana", "lamana"]);
    for (const s of games) expect(s.segments).toHaveLength(ROUNDS);
    for (const l of of("prosta")) expect(l).toHaveLength(2);
    for (const l of of("luk")) expect(l.length).toBeGreaterThan(20);
    for (const l of of("lamana")) expect(l).toHaveLength(4);
  });

  test("cała linia w marginesie", () => {
    for (const s of games) for (const l of s.segments) for (const { x, y } of l) for (const v of [x, y]) {
      expect(v).toBeGreaterThanOrEqual(MARGIN - 1e-3);
      expect(v).toBeLessThanOrEqual(1 - MARGIN + 1e-3);
    }
  });

  test("proste: długość z całego zakresu, dowolny kąt", () => {
    // Długie odcinki: na krótkim wynik mierzyłby precyzję palca, nie oko.
    expect([MIN_LEN, MAX_LEN]).toEqual([0.5, 0.9]);
    const lengths = of("prosta").map(lengthOf);
    expect(Math.min(...lengths)).toBeGreaterThanOrEqual(MIN_LEN - 1e-3);
    expect(Math.min(...lengths)).toBeLessThan(0.55);
    expect(Math.max(...lengths)).toBeLessThanOrEqual(MAX_LEN + 1e-3);
    expect(Math.max(...lengths)).toBeGreaterThan(0.85);
    const angles = of("prosta").map(([a, b]) => ((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI + 180) % 180);
    expect(new Set(angles.map((d) => Math.floor(d / 20))).size).toBe(9);
  });

  test("łuki i łamane nie są krótsze niż proste, więc dalej liczy się oko", () => {
    for (const l of [...of("luk"), ...of("lamana")]) expect(lengthOf(l)).toBeGreaterThanOrEqual(MIN_LEN);
  });

  test("łuk nie jest symetryczny: połowa leży wyraźnie obok osi między końcami", () => {
    for (const l of of("luk")) {
      const m = pointAt(l, 0.5);
      const [a, b] = [l[0], l[l.length - 1]];
      const skew = Math.abs(Math.hypot(m.x - a.x, m.y - a.y) - Math.hypot(m.x - b.x, m.y - b.y));
      expect(skew).toBeGreaterThan(0.01);
    }
  });

  test("łamana ma trzy różne ramiona i wyraźne zagięcia, każde w przeciwną stronę", () => {
    for (const l of of("lamana")) {
      const arms = [0, 1, 2].map((i) => Math.hypot(l[i + 1].x - l[i].x, l[i + 1].y - l[i].y) / lengthOf(l)).sort((x, y) => x - y);
      expect(arms[0]).toBeGreaterThan(0.15);
      expect(arms[2] - arms[0]).toBeGreaterThan(0.1);
      const turn = (i: number) => {
        const [ux, uy, vx, vy] = [l[i].x - l[i - 1].x, l[i].y - l[i - 1].y, l[i + 1].x - l[i].x, l[i + 1].y - l[i].y];
        return (Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy) * 180) / Math.PI;
      };
      expect(Math.sign(turn(1))).toBe(-Math.sign(turn(2)));
      for (const i of [1, 2]) {
        expect(Math.abs(turn(i))).toBeGreaterThan(40);
        expect(Math.abs(turn(i))).toBeLessThan(115);
      }
    }
  });

  test("to samo ziarno to to samo wyzwanie, rewanż ma inne", () => {
    const s = game.setup([A, B], createRng(1));
    expect(game.waitingFor(s)).toEqual([A, B]);
    expect(game.setup([A, B], createRng(1))).toEqual(s);
    expect(game.setup([A, B], createRng(2)).segments).not.toEqual(s.segments);
  });
});

describe("walidacja", () => {
  const s = game.setup([A, B], createRng(1));
  const ok = mids(s);
  const last = (p: unknown) => [p as Point, ...ok.slice(1)];
  const line0 = first(s);
  test.each([
    ["za mało", ok.slice(0, 9)],
    ["za dużo", [...ok, ok[0]]],
    ["tuż za strefą w bok", last(at(line0, 0, ACCEPT_PX + 1))],
    ["tuż za strefą za końcem", last(at(line0, halfPx(line0) + ACCEPT_PX + 1))],
    ["NaN", last({ x: Number.NaN, y: 0.5 })],
    ["nieskończoność", last({ x: 0.5, y: Number.POSITIVE_INFINITY })],
  ])("odrzucone: %s", (_, taps) => expect(game.validateMove(s, A, result(taps))).toBe(false));
  test("tuż w strefie przechodzi: w bok i za końcem odcinka", () => {
    expect(game.validateMove(s, A, result(last(at(line0, 0, ACCEPT_PX - 1))))).toBe(true);
    expect(game.validateMove(s, A, result(last(at(line0, -halfPx(line0) - ACCEPT_PX + 1))))).toBe(true);
  });
  test("obcy gracz", () => expect(game.validateMove(s, C, result(ok))).toBe(false));
  test("drugi wynik", () => expect(game.validateMove(send(s, A, result(ok)), A, result(ok))).toBe(false));
  test("pusta odpowiedź", () => expect(game.validateMove(s, A, result([]))).toBe(true));

  test("schemat odrzuca śmieci z sieci", () => {
    const parses = (m: unknown) => game.moveSchema.safeParse(m).success;
    expect(parses(result(ok))).toBe(true);
    expect(parses(result([]))).toBe(true);
    expect(parses({ type: "result" })).toBe(false);
    expect(parses({ type: "result", taps: [{ x: "0.5", y: 0.5 }] })).toBe(false);
    expect(parses({ type: "result", taps: [{ x: 0.5 }] })).toBe(false);
    expect(parses({ type: "result", taps: Array(ROUNDS + 1).fill({ x: 0.5, y: 0.5 }) })).toBe(false);
    expect(parses({ type: "skok" })).toBe(false);
  });
});

describe("błąd rundy", () => {
  const segment = { a: { x: 0.2, y: 0.2 }, b: { x: 0.6, y: 0.8 } };
  const err = (tap: Point) => error(line(segment), tap);
  test("w środku = 0", () => expect(err({ x: 0.4, y: 0.5 })).toBeCloseTo(0));
  test("w procentach długości, w obie strony tak samo", () => {
    expect(FIELD).toBe(300);
    expect(err(at(segment, 0.1 * 2 * halfPx(segment)))).toBeCloseTo(10);
    expect(err(at(segment, -0.1 * 2 * halfPx(segment)))).toBeCloseTo(10);
    expect(err(segment.a)).toBeCloseTo(50);
    expect(err(segment.b)).toBeCloseTo(50);
  });
  test("ta sama względna pomyłka kosztuje tyle samo na krótkiej i długiej linii", () => {
    expect(error([{ x: 0.2, y: 0.5 }, { x: 0.7, y: 0.5 }], { x: 0.2 + 0.5 * 0.53, y: 0.5 })).toBeCloseTo(3);
    expect(error([{ x: 0.05, y: 0.5 }, { x: 0.95, y: 0.5 }], { x: 0.05 + 0.9 * 0.53, y: 0.5 })).toBeCloseTo(3);
  });
  test("odchylenie w bok nic nie kosztuje", () => {
    expect(err(at(segment, 0, 25))).toBeCloseTo(0);
    expect(err(at(segment, 12, -25))).toBeCloseTo((12 / (2 * halfPx(segment))) * 100);
  });
  test("liczy się punkt linii najbliższy dotknięciu", () => {
    const p = project(line(segment), at(segment, 12, 25));
    const on = at(segment, 12);
    expect(p.x).toBeCloseTo(on.x);
    expect(p.y).toBeCloseTo(on.y);
  });
  test("za końcem liczy się koniec: najwyżej 50", () => expect(err(at(segment, halfPx(segment) + 20))).toBeCloseTo(50));
  test("na łamanej połowę mierzy się po linii, nie między końcami", () => {
    // Ramiona 0,6 i 0,2: połowa wypada 0,4 od początku, na pierwszym ramieniu.
    const l = [{ x: 0.1, y: 0.2 }, { x: 0.7, y: 0.2 }, { x: 0.7, y: 0.4 }];
    expect(pointAt(l, 0.5)).toEqual({ x: expect.closeTo(0.5), y: expect.closeTo(0.2) });
    expect(error(l, { x: 0.5, y: 0.2 })).toBeCloseTo(0);
    expect(error(l, { x: 0.7, y: 0.2 })).toBeCloseTo(25);
    expect(error(l, { x: 0.7, y: 0.4 })).toBeCloseTo(50);
  });
});

describe("najgorsza runda odpada", () => {
  test("suma 9 najmniejszych z 10, w dziesiątych procenta", () => {
    expect(COUNTED).toBe(9);
    expect(total([1, 2, 3, 35, 1, 1, 1, 1, 1, 1])).toBe(120);
    expect(dropped([1, 2, 3, 35, 1, 1, 1, 1, 1, 1])).toBe(3);
  });
  test("przy równych odpada tylko jedna, wcześniejsza", () => {
    expect(total([5, 1, 5, 1, 1, 1, 1, 1, 1, 1])).toBe(130);
    expect(dropped([5, 1, 5])).toBe(0);
  });
  test("wpadka w jednej rundzie nie psuje partii", () => {
    const s = game.setup([A], createRng(3));
    const taps = mids(s);
    taps[8] = s.segments[8][0];
    expect(send(s, A, result(taps)).results[A]).toBe(0);
  });
});

describe("rekordowe partie sprzed łuków", () => {
  test("`lines` czyta też zapisane odcinki { a, b }", () => {
    const a = { x: 0.1, y: 0.2 };
    const b = { x: 0.7, y: 0.4 };
    expect(lines({ segments: [{ a, b }] })).toEqual([[a, b]]);
    const s = game.setup([A], createRng(1));
    expect(lines(s)).toEqual(s.segments);
  });
  test("zmiana kształtu stanu podbija wersję", () => expect(game.stateVersion).toBe(1));
});

describe("strefa akceptacji", () => {
  const segment = { a: { x: 0.2, y: 0.2 }, b: { x: 0.6, y: 0.8 } };
  test("odległość od odcinka: w bok prostopadle, za końcem od końca", () => {
    expect(ACCEPT_PX).toBe(60);
    expect(offset(line(segment), at(segment, 40))).toBeCloseTo(0);
    expect(offset(line(segment), at(segment, 40, 18))).toBeCloseTo(18);
    expect(offset(line(segment), at(segment, halfPx(segment) + 20))).toBeCloseTo(20);
    expect(offset(line(segment), at(segment, halfPx(segment) + 30, 40))).toBeCloseTo(50);
  });
  test("najgorsza uczciwa runda kosztuje mniej niż runda po limicie czasu", () => {
    expect(MAX_ERROR).toBe(100);
  });
});

describe("koniec", () => {
  test("bezbłędnie = 0, pusta = 9 × MAX_ERROR, dotknięcia zostają w stanie", () => {
    let s = game.setup([A, B], createRng(1));
    const before = JSON.stringify(s);
    const next = send(s, A, result(mids(s)));
    expect(JSON.stringify(s), "applyMove nie zmienia poprzedniego stanu").toBe(before);
    s = send(next, B, result([]));
    expect(s.results).toEqual({ [A]: 0, [B]: COUNTED * MAX_ERROR * 10 });
    expect(s.taps[A]).toEqual(mids(s));
    expect(game.isOver(s)).toEqual({ winner: A, ranking: [A, B] });
    expect(game.waitingFor(s)).toEqual([]);
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });

  test("błędy się sumują w dziesiątych procenta, mniejsza suma wygrywa (także gdy to nie pierwszy gracz)", () => {
    let s = game.setup([A, B, C], createRng(1));
    expect(game.isOver(s)).toBeNull();
    s = send(s, A, result(off(s, 3)));
    expect(game.waitingFor(s)).toEqual([B, C]);
    s = send(s, B, result(off(s, 1.2)));
    s = send(s, C, result(off(s, 2)));
    expect(s.results).toEqual({ [A]: 270, [B]: 108, [C]: 180 });
    expect(game.isOver(s)).toEqual({ winner: B, ranking: [B, C, A] });
  });

  test("remis: bez zwycięzcy", () => {
    let s = game.setup([A, B], createRng(1));
    s = send(s, A, result(off(s, 2)));
    s = send(s, B, result(off(s, 2)));
    expect(game.isOver(s)).toEqual({ ranking: [A, B] });
  });

  test("gra solo kończy się rankingiem bez zwycięzcy", () => {
    const s = game.setup([A], createRng(1));
    expect(game.isOver(send(s, A, result(mids(s))))).toEqual({ ranking: [A] });
  });

  test("po limicie czasu pusta odpowiedź, czyli najgorszy możliwy wynik", () => {
    const s = game.setup([A, B], createRng(1));
    const move = game.timeoutMove!(s, A, createRng(1));
    expect(move).toEqual(result([]));
    // Rywal trafia w każdej rundzie najgorzej, jak się da: w koniec linii.
    const far = send(s, B, result(s.segments.map((l) => l[0])));
    expect(send(far, A, move).results[A]).toBe(COUNTED * MAX_ERROR * 10);
    expect(far.results[B]).toBeLessThan(COUNTED * MAX_ERROR * 10);
  });
});


test("P4-032/F4-006: po końcu każdy typ ruchu jest odrzucony dla graczy i obcego", () => {
  let s = game.setup([A, B], createRng(1));
  for (const p of [A, B]) s = send(s, p, result(mids(s)));
  expect(game.isOver(s)).not.toBeNull();
  for (const p of [A, B, "obcy"]) for (const move of [result(mids(s))]) expect(game.validateMove(s, p, move)).toBe(false);
});

test.each([C])("P4-032/F4-009: wygrywa także %s", (winner) => {
  let s = game.setup([A, B, C], createRng(1));
  for (const p of [A, B, C]) {
    s = send(s, p, result(p === winner ? mids(s) : []));
  }
  expect(game.isOver(s)?.winner).toBe(winner);
  expect(game.waitingFor(s)).toEqual([]);
});

// Zmiana zasad 2026-12-27: po limicie liczy się to, co gracz zdążył zrobić (ruch progress niesie dotychczasowe odpowiedzi). Najgorsza runda dalej odpada, więc jedna brakująca nic nie kosztuje.
describe("limit czasu po rozegranych rundach", () => {
  const s = game.setup([A, B], createRng(1));
  const part = off(s, 4).slice(0, 7);
  const sofar = (taps: typeof part): Move => ({ type: "progress", taps });
  const timeout = (state: State) => {
    const move = game.timeoutMove!(state, A, createRng(1));
    expect(game.moveSchema.safeParse(move).success).toBe(true);
    expect(game.validateMove(state, A, move, { source: "timeout" })).toBe(true);
    return game.applyMove(state, A, move, createRng(1));
  };

  test("błędy z oddanych rund i najgorszy błąd za każdą brakującą", () => {
    const after = timeout(send(s, A, sofar(part)));
    expect(after.results[A]).toBe((7 * 4 + 2 * MAX_ERROR) * 10);
    expect(after.taps[A]).toEqual(part);
  });

  test("limit w odsłonie ostatniej rundy daje pełny wynik", () => {
    expect(timeout(send(s, A, sofar(mids(s)))).results[A]).toBe(0);
  });

  test("niepełny wynik przyjmuje tylko zegar serwera", () => {
    expect(game.validateMove(s, A, result(part))).toBe(false);
    expect(game.validateMove(s, A, result(part), { source: "client" })).toBe(false);
    expect(game.validateMove(s, A, result(part), { source: "timeout" })).toBe(true);
  });

  test("postęp: te same reguły odpowiedzi co w wyniku, tylko od grającego bez wyniku", () => {
    const bad: unknown[] = [[], [{ x: 5, y: 5 }], [...mids(s), mids(s)[0]]];
    for (const taps of bad) {
      const move = { type: "progress", taps };
      const parsed = game.moveSchema.safeParse(move);
      expect(parsed.success && game.validateMove(s, A, parsed.data), JSON.stringify(taps).slice(0, 80)).toBe(false);
    }
    expect(game.validateMove(s, C, sofar(part))).toBe(false);
    expect(game.validateMove(timeout(s), A, sofar(part))).toBe(false);
  });

  test("liczy się ostatni postęp; nie odnawia on limitu ani nie kończy gry", () => {
    const after = send(send(send(s, A, sofar(part)), B, sofar(mids(s))), A, sofar(part.slice(0, 1)));
    expect(game.turn!(after)).toEqual({ key: "run", seconds: game.turnSeconds });
    expect(game.turn!(s)).toEqual(game.turn!(after));
    expect(game.waitingFor(after)).toEqual([A, B]);
    expect(timeout(after).taps[A]).toEqual(part.slice(0, 1));
  });

  test("partia zapisana przed tą zmianą nie ma postępu, limit daje najgorszy wynik", () => {
    const { partial: _, ...old } = s;
    expect(timeout(old).taps[A]).toEqual([]);
  });
});

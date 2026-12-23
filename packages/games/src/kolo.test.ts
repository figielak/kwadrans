import { describe, expect, test } from "vitest";
import { createRng } from "./core.ts";
import { ATTEMPTS, COUNTED, drawings, kolo as game, judge, type Move, type Point, type State } from "./kolo.ts";

// Testy napisane przed implementacją. Ustalają zasady:
// - 1-6 graczy naraz, każdy ma 10 prób, oddaje punkty (współrzędne 0-1 względem płótna), liczy się średnia z trzech najlepszych (brakująca próba to 0),
// - wynik liczy serwer: 0-1000 (dziesiąte części procenta), więcej wyżej,
// - zakładka ponad pełny obrót jest obcinana, niedokończone (< 0,9 obrotu) i za małe (R < 0,15) koło = 0,
// - pusty rysunek kończy pozostałe próby (zostaje średnia z dotychczasowych trzech najlepszych, bez żadnej 0 pkt), to też ruch po limicie czasu,
// - stan trzyma trzy najlepsze rysunki i oceny wszystkich prób po kolei (do rzędu prób na ekranie).

const A = "ania";
const B = "bartek";
const C = "celina";

/** n punktów co 1/n obrotu, bez domknięcia; `wobble` zmienia promień punktu. */
function circle({ n = 100, turns = 1, r = 0.3, cx = 0.5, cy = 0.5, wobble = (_i: number): number => 0 } = {}): Point[] {
  return Array.from({ length: Math.round(n * turns) }, (_, i) => {
    const a = (2 * Math.PI * i) / n;
    const rr = r * (1 + wobble(i));
    return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)];
  });
}

function square(side = 0.6, perSide = 25): Point[] {
  const lo = 0.5 - side / 2;
  const t = (i: number) => lo + (side * i) / perSide;
  return [
    ...Array.from({ length: perSide }, (_, i): Point => [t(i), lo]),
    ...Array.from({ length: perSide }, (_, i): Point => [lo + side, t(i)]),
    ...Array.from({ length: perSide }, (_, i): Point => [lo + side - (side * i) / perSide, lo + side]),
    ...Array.from({ length: perSide }, (_, i): Point => [lo, lo + side - (side * i) / perSide]),
  ];
}

const score = (points: Point[]) => judge(points).score;
const final = (s: State, player: string) => game.record!.score(s, player);
const result = (points: Point[]): Move => ({ type: "result", points });

function send(s: State, player: string, move: Move): State {
  expect(game.validateMove(s, player, move), `${player} oddaje rysunek`).toBe(true);
  return game.applyMove(s, player, move, createRng(1));
}

describe("ocena", () => {
  test("idealny okrąg bez domknięcia", () => expect(score(circle())).toBeGreaterThanOrEqual(990));
  test("zakładka 1,3 obrotu jest obcinana", () => expect(score(circle({ turns: 1.3 }))).toBeGreaterThanOrEqual(990));
  test("dwa kółka jedno na drugim jak jedno", () => expect(Math.abs(score(circle({ turns: 2 })) - score(circle()))).toBeLessThanOrEqual(1));
  test("obcięte punkty trafiają do wyniku", () => expect(judge(circle({ turns: 2 })).points.length).toBeLessThan(105));

  test("lekko krzywa ręka: 70-95%", () => {
    const rng = createRng(7);
    const s = score(circle({ wobble: () => 0.02 * (rng() * 2 - 1) }));
    expect(s).toBeGreaterThanOrEqual(700);
    expect(s).toBeLessThanOrEqual(950);
  });

  test("zwraca dopasowany okrąg (klient pokazuje go po próbie)", () => {
    const { circle: c } = judge(circle({ cx: 0.4, cy: 0.6, r: 0.25 }));
    expect(c!.cx).toBeCloseTo(0.4);
    expect(c!.cy).toBeCloseTo(0.6);
    expect(c!.r).toBeCloseTo(0.25);
  });

  test("lekki owal 1,2:1 > 50%", () => {
    const oval = circle().map(([x, y]): Point => [x, 0.5 + (y - 0.5) / 1.2]);
    expect(score(oval)).toBeGreaterThan(500);
  });

  test("kwadrat < 60%", () => expect(score(square())).toBeLessThan(600));

  test("elipsa 2:1 < 40%", () => {
    const ellipse = circle().map(([x, y]): Point => [0.5 + (x - 0.5) * 1.3, 0.5 + (y - 0.5) * 0.65]);
    expect(score(ellipse)).toBeLessThan(400);
  });

  test("0,8 obrotu: niedokończone", () => {
    expect(judge(circle({ turns: 0.8 }))).toMatchObject({ status: "unfinished", score: 0 });
  });

  test("prosta kreska: niedokończone", () => {
    const line = Array.from({ length: 50 }, (_, i): Point => [0.1 + i * 0.015, 0.5]);
    expect(judge(line)).toMatchObject({ status: "unfinished", score: 0 });
  });

  test("palec w miejscu (same te same punkty): niedokończone, bez NaN", () => {
    expect(judge(Array.from({ length: 30 }, (): Point => [0.5, 0.5]))).toMatchObject({ status: "unfinished", score: 0 });
  });

  test("R = 0,1: za małe", () => expect(judge(circle({ r: 0.1 }))).toMatchObject({ status: "small", score: 0 }));

  test("luka 8% obwodu kosztuje", () => expect(score(circle({ turns: 0.92 }))).toBeLessThan(score(circle()) - 30));

  test("położenie nie zmienia wyniku", () => {
    expect(Math.abs(score(circle({ cx: 0.4, cy: 0.6 })) - score(circle()))).toBeLessThanOrEqual(1);
  });
});

describe("walidacja", () => {
  const s = game.setup([A, B], createRng(1));
  test("wszyscy grają naraz, rewanż to nowa partia", () => {
    expect(ATTEMPTS).toBe(10);
    expect(game.waitingFor(s)).toEqual([A, B]);
    expect(game.setup([A, B], createRng(2)).nonce).not.toBe(s.nonce);
  });
  test("obcy gracz", () => expect(game.validateMove(s, C, result(circle()))).toBe(false));
  test("kolejne próby do dziesiątej", () => {
    let t = s;
    for (let i = 0; i < ATTEMPTS; i++) t = send(t, A, result(circle()));
    expect(t.attempts[A]).toBe(ATTEMPTS);
    expect(game.validateMove(t, A, result(circle()))).toBe(false);
    expect(game.validateMove(t, A, result([]))).toBe(false);
  });
  test("5 punktów", () => expect(game.validateMove(s, A, result(circle().slice(0, 5)))).toBe(false));
  test("ponad 1000 punktów", () => expect(game.validateMove(s, A, result(circle({ n: 1001 })))).toBe(false));
  test("współrzędna poza płótnem", () => expect(game.validateMove(s, A, result([...circle(), [1.5, 0.5]]))).toBe(false));
  test("NaN", () => expect(game.validateMove(s, A, result([...circle(), [Number.NaN, 0.5]]))).toBe(false));
  test("pusty rysunek bez prób = 0", () => {
    const t = send(s, A, result([]));
    expect(t.top[A]).toEqual([]);
    expect(t.scores[A]).toEqual([]);
    expect(final(t, A)).toBe(0);
    expect(game.waitingFor(t)).toEqual([B]);
  });
});

describe("próby", () => {
  /** Rysunki od najlepszego: koło, lekki owal, mocniejszy owal, kwadrat. */
  const oval = (k: number) => circle().map(([x, y]): Point => [x, 0.5 + (y - 0.5) * k]);
  const [good, fair, poor] = [circle(), oval(0.95), oval(0.85)];

  test("liczy się średnia z trzech najlepszych, w dowolnej kolejności, gracz gra do dziesiątej", () => {
    expect(COUNTED).toBe(3);
    let s = game.setup([A, B], createRng(1));
    for (const points of [square(), fair, good, square(), poor]) s = send(s, A, result(points));
    expect(s.attempts[A]).toBe(5);
    expect(s.top[A].map((r) => r.score)).toEqual([score(good), score(fair), score(poor)]);
    expect(final(s, A)).toBe(Math.round((score(good) + score(fair) + score(poor)) / 3));
    expect(game.waitingFor(s)).toEqual([A, B]);
  });

  test("gorsza próba niczego nie psuje, lepsza wypycha najsłabszą z trójki", () => {
    let s = game.setup([A], createRng(1));
    for (const points of [good, fair, poor]) s = send(s, A, result(points));
    const before = final(s, A);
    s = send(s, A, result(square()));
    expect(final(s, A)).toBe(before);
    s = send(s, A, result(good));
    expect(s.top[A].map((r) => r.score)).toEqual([score(good), score(good), score(fair)]);
    expect(final(s, A)).toBeGreaterThan(before);
  });

  test("oceny wszystkich prób zostają po kolei", () => {
    let s = game.setup([A], createRng(1));
    for (const points of [square(), good, poor]) s = send(s, A, result(points));
    expect(s.scores[A]).toEqual([score(square()), score(good), score(poor)]);
  });

  test("pusty rysunek kończy próby, brakująca do trzech liczy się jak 0", () => {
    let s = game.setup([A], createRng(1));
    s = send(s, A, result(good));
    s = send(s, A, result(fair));
    s = send(s, A, result([]));
    expect(final(s, A)).toBe(Math.round((score(good) + score(fair)) / 3));
    expect(s.scores[A]).toHaveLength(2);
    expect(game.waitingFor(s)).toEqual([]);
  });

  test("trzy najlepsze rysunki do pokazania; rekordowa partia sprzed tej zasady pokazuje swoją najlepszą", () => {
    let s = game.setup([A], createRng(1));
    for (const points of [square(), good, fair, poor]) s = send(s, A, result(points));
    expect(drawings(s, A)).toEqual(s.top[A]);
    const old = { players: [A], nonce: 1, attempts: { [A]: 10 }, best: { [A]: judge(good) }, worst: { [A]: judge(square()) } } as unknown as State;
    expect(drawings(old, A).map((r) => r.score)).toEqual([score(good)]);
    expect(final(old, A)).toBe(score(good));
    expect(drawings(old, B)).toEqual([]);
  });

  test("partia sprzed tej zasady nie toczy się dalej po wdrożeniu", () => expect(game.stateVersion).toBe(1));
});

describe("koniec", () => {
  test("lepsze koło wygrywa, dopiero gdy wszyscy skończą", () => {
    let s = game.setup([A, B, C], createRng(1));
    s = send(s, A, result(square()));
    s = send(s, A, result([]));
    for (let i = 0; i < COUNTED; i++) s = send(s, B, result(circle()));
    s = send(s, C, result([]));
    expect(game.isOver(s)).toBeNull();
    s = send(s, B, result([]));
    expect(game.isOver(s)).toEqual({ winner: B, ranking: [B, A, C] });
  });

  test("remis: bez zwycięzcy", () => {
    let s = game.setup([A, B], createRng(1));
    for (const p of [A, B]) s = send(send(s, p, result(circle())), p, result([]));
    expect(game.isOver(s)).toEqual({ ranking: [A, B] });
  });

  test("same nieudane rysunki: 0 pkt u obu, remis", () => {
    let s = game.setup([A, B], createRng(1));
    for (let i = 0; i < ATTEMPTS; i++) s = send(s, A, result(circle({ turns: 0.5 })));
    expect(final(s, A)).toBe(0);
    expect(game.validateMove(s, A, result(circle())), "jedenasta próba").toBe(false);
    expect(game.isOver(s)).toBeNull();
    s = send(s, B, result([]));
    expect(game.isOver(s)).toEqual({ ranking: [A, B] });
  });

  test("po limicie czasu pusty rysunek", () => {
    const s = game.setup([A, B], createRng(1));
    expect(game.timeoutMove!(s, A, createRng(1))).toEqual(result([]));
  });
});


// P4-032: nazwane luki istniejących zasad z F4.
test("P4-032/F4-004: definicja 1-6 graczy, świeża gra trwa", () => {
  expect([game.minPlayers, game.maxPlayers, game.turnSeconds]).toEqual([1, 6, 120]);
  for (const players of [[A], [A, B, C, "darek", "ela", "filip"]]) expect(game.isOver(game.setup(players, createRng(1)))).toBeNull();
});

test("P4-032/F4-005: ten sam seed daje ten sam setup", () => {
  const s = game.setup([A, B], createRng(7));
  expect(game.setup([A, B], createRng(7))).toEqual(s);
});


test("P4-032/F4-006: po końcu każdy typ ruchu jest odrzucony dla graczy i obcego", () => {
  let s = game.setup([A, B], createRng(1));
  for (const p of [A, B]) s = send(s, p, result([]));
  expect(game.isOver(s)).not.toBeNull();
  for (const p of [A, B, "obcy"]) for (const move of [result(circle()), result([])]) expect(game.validateMove(s, p, move)).toBe(false);
});

test.each([null, {}, { type: "nieznany", points: [] }, { type: "result" }, { type: "result", points: "koło" }, { type: "result", points: [[0]] }, { type: "result", points: [["0", 0]] }])("P4-032/F4-008: schemat odrzuca %j", (move) => {
  expect(game.moveSchema.safeParse(move).success).toBe(false);
});

test.each([A, C])("P4-032/F4-009: wygrywa także %s", (winner) => {
  let s = game.setup([A, B, C], createRng(1));
  for (const p of [A, B, C]) {
    s = send(s, p, result(p === winner ? circle() : square()));
    s = send(s, p, { type: "result", points: [] });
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
  const moves: Move[] = [result(square()), result(circle()), result([])];
  for (const move of moves) {
    const before = structuredClone(s);
    freeze(s);
    const after = send(s, A, move);
    expect(s).toEqual(before);
    expect(JSON.parse(JSON.stringify(after))).toEqual(after);
    s = after;
  }
});

test.each([[19, false], [20, true], [1000, true]])("P4-032/F4-007: %i punktów, walidacja=%s", (n, valid) => {
  const s = game.setup([A, B], createRng(1));
  expect(game.validateMove(s, A, result(circle({ n })))).toBe(valid);
});

test.each([[0, true], [1, true], [-0.0001, false], [1.0001, false]])("P4-032/F4-007: współrzędna %s, walidacja=%s", (coordinate, valid) => {
  const s = game.setup([A, B], createRng(1));
  for (const point of [[coordinate, 0.5], [0.5, coordinate]] as Point[]) {
    expect(game.validateMove(s, A, result([...circle(), point]))).toBe(valid);
  }
});

test("P4-032/F4-047: przerwa 2% nie kosztuje punktów", () => {
  // 99 punktów co 1/100 obrotu: od pierwszego do ostatniego 98%, przerwa 2%.
  expect(score(circle({ n: 100, turns: 0.99 }))).toBe(score(circle()));
  expect(score(circle({ n: 100, turns: 0.99 }))).toBe(1000);
});

test("P4-032/F4-047: judge przy 19 punktach zwraca unfinished", () => {
  expect(judge(circle({ n: 19 }))).toMatchObject({ status: "unfinished", score: 0 });
});

test("P4-035/F4-019: koniec dopiero po próbach wszystkich, nie po pierwszym wyniku (Koło bez ranked)", () => {
  let s = game.setup([A, B], createRng(1));
  s = send(s, A, result(circle()));
  s = send(s, A, result([]));
  expect(game.waitingFor(s)).toEqual([B]);
  expect(game.isOver(s)).toBeNull();
  s = send(s, B, result([]));
  expect(game.waitingFor(s)).toEqual([]);
  expect(game.isOver(s)).toEqual({ winner: A, ranking: [A, B] });
});

import { describe, expect, test } from "vitest";
import { createRng } from "./core.ts";
import { dziesiatki as game, hasPair, isFair, MAX_PAIRS, MAX_SAME, MIN_PAIRS, type Move, SIDE, type State, take, TARGET, type View } from "./dziesiatki.ts";
import { DURATION_MS } from "./quiz.ts";

// Testy napisane przed implementacją. Ustalają zasady:
// - wszyscy dostają tę samą planszę 4×4 z liczbami 1-9 i te same dostawy nowych liczb,
// - para to dwa pola dające razem 10; w ich miejsce wchodzą dwie kolejne liczby z dostaw,
// - dwie liczby jednej dostawy nigdy nie dają razem 10,
// - na planszy jest zawsze 4-8 par i najwyżej cztery takie same liczby; dostawa, która by to zepsuła, zmienia się na najbliższą pasującą,
// - klient oddaje czasy par (całkowite 0-30000 ms, razem max 30 s) i liczbę pomyłek,
// - ranking: więcej par wyżej, remis rozstrzyga niższa średnia.

const A = "ania";
const B = "bartek";
const C = "celina";

const result = (times: number[], errors = 0): Move => ({ type: "result", times, errors });

function send(s: State, player: string, move: Move): State {
  expect(game.validateMove(s, player, move), `${player} oddaje wynik`).toBe(true);
  return game.applyMove(s, player, move, createRng(1));
}

const viewOf = (seed: number) => game.playerView(game.setup([A, B], createRng(seed)), A) as View;
const SEEDS = Array.from({ length: 200 }, (_, k) => k + 1);
const digit = (n: number) => Number.isInteger(n) && n >= 1 && n <= 9;
/** Liczba par liczona wprost, niezależnie od kodu gry. */
const pairCount = (board: number[]) => board.reduce((n, x, i) => n + board.slice(i + 1).filter((y) => x + y === TARGET).length, 0);
const same = (board: number[]) => Math.max(...board.map((x) => board.filter((y) => y === x).length));
function expectFair(board: number[], note: string) {
  expect(pairCount(board), `${note}: ${board}`).toBeGreaterThanOrEqual(4);
  expect(pairCount(board), `${note}: ${board}`).toBeLessThanOrEqual(8);
  expect(same(board), `${note}: ${board}`).toBeLessThanOrEqual(4);
}
/** Pierwsza para na planszy: [a, b]. */
function findPair(board: number[]): [number, number] {
  for (let a = 0; a < board.length; a++) for (let b = a + 1; b < board.length; b++) if (board[a] + board[b] === TARGET) return [a, b];
  throw new Error("brak pary");
}

test("definicja: 1-6 graczy, limit 90 s, świeża gra trwa", () => {
  expect([game.id, game.minPlayers, game.maxPlayers, game.turnSeconds]).toEqual(["dziesiatki", 1, 6, 90]);
  expect([SIDE, TARGET]).toEqual([4, 10]);
  const s = game.setup([A, B], createRng(1));
  expect(game.isOver(s)).toBeNull();
  expect(game.waitingFor(s)).toEqual([A, B]);
});

describe("plansza i dostawy", () => {
  test("plansza 4×4 z liczbami 1-9, dostawy też 1-9", () => {
    const { board, refills } = viewOf(1);
    expect(board).toHaveLength(SIDE * SIDE);
    expect(board.every(digit)).toBe(true);
    expect(refills.every(digit)).toBe(true);
  });

  test("dostaw wystarczy na 30 s", () => expect((viewOf(1).refills.length / 2) * 150).toBeGreaterThanOrEqual(DURATION_MS));

  test("ten sam seed daje tę samą planszę i dostawy, inny seed (rewanż) inne", () => {
    expect(viewOf(1)).toEqual(viewOf(1));
    expect(viewOf(1).board).not.toEqual(viewOf(2).board);
    expect(viewOf(1).refills).not.toEqual(viewOf(2).refills);
  });

  test("plansza startowa ma 4-8 par i najwyżej cztery takie same liczby", () => {
    expect([MIN_PAIRS, MAX_PAIRS, MAX_SAME]).toEqual([4, 8, 4]);
    for (const seed of SEEDS) expectFair(viewOf(seed).board, `seed ${seed}`);
  });

  test("dwie liczby jednej dostawy nigdy nie dają razem 10", () => {
    for (const seed of SEEDS.slice(0, 20)) {
      const { refills } = viewOf(seed);
      for (let n = 0; n < refills.length; n += 2) expect(refills[n] + refills[n + 1], `seed ${seed}, dostawa ${n / 2}`).not.toBe(TARGET);
    }
  });

  test("wszystkie liczby 1-9 się zdarzają", () => expect(new Set(viewOf(1).refills).size).toBe(9));
});

describe("para", () => {
  test("hasPair: para to dwa różne pola dające razem 10", () => {
    expect(hasPair([1, 9])).toBe(true);
    expect(hasPair([5, 5])).toBe(true);
    expect(hasPair([5, 1, 2, 3])).toBe(false);
    expect(hasPair([1, 2, 3, 4, 1, 2, 3, 4])).toBe(false);
  });

  test("isFair: granice liczby par i powtórzeń", () => {
    expect(isFair([1, 9, 2, 8, 3, 7, 4, 6, 1, 1, 2, 3, 4, 4, 5, 2])).toBe(false); // 11 par
    expect(isFair([1, 1, 1, 9, 2, 2, 2, 8, 3, 3, 3, 3, 4, 4, 4, 5])).toBe(true); // 6 par
    expect(isFair([1, 1, 1, 1, 9, 2, 2, 2, 2, 8, 3, 3, 3, 4, 4, 5])).toBe(true); // 8 par
    expect(isFair([1, 1, 1, 9, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5])).toBe(false); // 3 pary
    expect(isFair([1, 1, 1, 1, 1, 9, 2, 2, 2, 3, 3, 3, 4, 4, 5, 4])).toBe(false); // pięć jedynek
  });

  test("dobra dostawa wchodzi bez zmian, reszta planszy zostaje, wejście też", () => {
    const board = [1, 1, 1, 9, 2, 2, 2, 8, 3, 3, 3, 3, 4, 4, 4, 5];
    const before = [...board];
    // Zostaje 2+8 (3 pary); 6 w pierwszym polu daje z trzema czwórkami jeszcze 3.
    expect(take(board, 0, 3, 6, 5)).toEqual([6, 1, 1, 5, 2, 2, 2, 8, 3, 3, 3, 3, 4, 4, 4, 5]);
    expect(take(board, 3, 0, 6, 5)).toEqual([5, 1, 1, 6, 2, 2, 2, 8, 3, 3, 3, 3, 4, 4, 4, 5]);
    expect(board).toEqual(before);
  });

  test("dostawa, która psuje planszę, zmienia najpierw tylko drugą liczbę", () => {
    const board = [1, 1, 1, 9, 2, 2, 2, 8, 3, 3, 3, 3, 4, 4, 4, 5];
    // Z dwójką w drugim polu byłoby pięć dwójek, z trójką pięć trójek; czwórka jest pierwszą pasującą.
    expect(take(board, 0, 3, 2, 2)).toEqual([2, 1, 1, 4, 2, 2, 2, 8, 3, 3, 3, 3, 4, 4, 4, 5]);
  });

  test("każda dozwolona plansza po każdej parze zostaje dozwolona, bez wyjątków", () => {
    const failed: string[] = [];
    let checked = 0;
    const visit = (board: number[], digit: number) => {
      if (digit === 10) {
        if (board.length !== 16 || !isFair(board)) return;
        for (let x = 1; x <= 5; x++) {
          const a = board.indexOf(x);
          const b = board.lastIndexOf(TARGET - x);
          if (a < 0 || b < 0 || a === b) continue;
          checked++;
          const next = take(board, a, b, 1 + (checked % 9), 1 + (checked % 9));
          if (!isFair(next) || next[a] + next[b] === TARGET) failed.push(`${board} po ${x}`);
        }
        return;
      }
      for (let k = 0; k <= 4 && board.length + k <= 16; k++) visit([...board, ...Array<number>(k).fill(digit)], digit + 1);
    };
    visit([], 1);
    expect(checked).toBeGreaterThan(30_000);
    expect(failed).toEqual([]);
  });

  test("cała partia: 4-8 par, jakkolwiek gracz wybiera", () => {
    for (const seed of SEEDS.slice(0, 60)) {
      const { board: start, refills } = viewOf(seed);
      const rng = createRng(seed);
      let board = start;
      for (let n = 0; n < 100; n++) {
        const pairs: [number, number][] = [];
        for (let a = 0; a < board.length; a++) for (let b = 0; b < board.length; b++) if (a !== b && board[a] + board[b] === TARGET) pairs.push([a, b]);
        const [a, b] = pairs[Math.floor(rng() * pairs.length)];
        board = take(board, a, b, refills[2 * n], refills[2 * n + 1]);
        expect(board.every(digit)).toBe(true);
        expect(board[a] + board[b]).not.toBe(TARGET);
        expectFair(board, `seed ${seed}, para ${n}`);
      }
    }
  });

  test("plansza sprzed zmiany zasad dalej ma parę po każdym ruchu", () => {
    // Partia odtworzona po wdrożeniu: jedenaście jedynek nie da się od razu doprowadzić do normy.
    const old = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 9, 2, 2, 3, 3];
    expect(hasPair(take(old, 0, 11, 1, 1))).toBe(true);
  });
});

describe("walidacja", () => {
  const s = game.setup([A, B], createRng(1));
  test.each([
    ["ujemny czas", result([-1])],
    ["czas ponad długość rundy", result([30001])],
    ["ponad 30 s", result(Array(11).fill(3000))],
    ["ujemne pomyłki", result([500], -1)],
    ["niecałkowite pomyłki", result([500], 1.5)],
  ])("%s", (_, move) => expect(game.validateMove(s, A, move)).toBe(false));
  test("wartości brzegowe przechodzą", () => expect(game.validateMove(s, A, result([150, 5000]))).toBe(true));
  test("obcy gracz", () => expect(game.validateMove(s, C, result([500]))).toBe(false));
  test("drugi wynik", () => expect(game.validateMove(send(s, A, result([500])), A, result([400]))).toBe(false));
  test("po końcu gry", () => expect(game.validateMove(send(send(s, A, result([500])), B, result([400])), A, result([400]))).toBe(false));
  test("pusty wynik", () => expect(game.validateMove(s, A, result([], 4))).toBe(true));
});

describe("schemat", () => {
  test.each([
    ["zły typ ruchu", { type: "tap", times: [], errors: 0 }],
    ["brak czasów", { type: "result", errors: 0 }],
    ["czas tekstem", { type: "result", times: ["500"], errors: 0 }],
    ["suma czasów ponad 30 s", { type: "result", times: Array(201).fill(150), errors: 0 }],
    ["niecałkowite pomyłki", { type: "result", times: [], errors: 0.5 }],
  ])("%s", (_, move) => expect(game.moveSchema.safeParse(move).success).toBe(false));
  test("poprawny ruch", () => expect(game.moveSchema.safeParse(result([500], 2)).success).toBe(true));
});

describe("koniec", () => {
  test.each([
    [A, [A, C, B]],
    [B, [B, A, C]],
    [C, [C, A, B]],
  ])("więcej par wygrywa (%s), remis rozstrzyga średnia", (winner, ranking) => {
    let s = game.setup([A, B, C], createRng(1));
    for (const p of [A, B, C]) {
      expect(game.isOver(s)).toBeNull();
      // Zwycięzca ma 3 pary, pozostali po 2; z nich wyżej ten z niższą średnią.
      s = send(s, p, p === winner ? result([700, 700, 700], 5) : result(p === ranking[1] ? [500, 500] : [600, 600]));
    }
    expect(game.isOver(s)).toEqual({ winner, ranking });
    expect(game.places!(s)).toEqual({ [ranking[0]]: 1, [ranking[1]]: 2, [ranking[2]]: 3 });
    expect(game.waitingFor(s)).toEqual([]);
  });

  test("remis na górze i dwa puste wyniki: bez zwycięzcy", () => {
    let s = game.setup([A, B], createRng(1));
    s = send(s, A, result([600, 400]));
    expect(game.waitingFor(s)).toEqual([B]);
    s = send(s, B, result([500, 500], 3));
    expect(game.isOver(s)).toEqual({ ranking: [A, B] });
    expect(game.places!(s)).toEqual({ [A]: 1, [B]: 1 });

    let t = game.setup([A, B], createRng(1));
    t = send(t, A, result([]));
    t = send(t, B, result([], 7));
    expect(game.isOver(t)).toEqual({ ranking: [A, B] });
  });

  test("gra solo kończy się rankingiem bez zwycięzcy", () => {
    expect(game.isOver(send(game.setup([A], createRng(1)), A, result([500])))).toEqual({ ranking: [A] });
  });

  test("po limicie czasu pusty wynik, który przechodzi walidację", () => {
    const s = game.setup([A], createRng(1));
    const move = game.timeoutMove!(s, A, createRng(1));
    expect(move).toEqual(result([]));
    expect(game.validateMove(s, A, move)).toBe(true);
  });
});

test("applyMove nie zmienia poprzedniego stanu, stan przeżywa JSON", () => {
  const s = game.setup([A, B], createRng(1));
  const before = JSON.stringify(s);
  const next = send(s, A, result([500]));
  expect(JSON.stringify(s)).toBe(before);
  expect(JSON.parse(JSON.stringify(next))).toEqual(next);
});

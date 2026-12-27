import { describe, expect, test } from "vitest";
import { createRng } from "./core.ts";
import { GAP, kropki as game, MAX, MIN, type Move, ROUNDS, type State, TOTAL, type View } from "./kropki.ts";

// Testy napisane przed implementacją. Ustalają zasady:
// - 1-6 graczy naraz, każdy liczy te same 10 układów kropek (MIN-MAX kropek, razem zawsze 240, pozycje 0-1 z odstępem),
// - rundy idą od najmniejszej liczby kropek do największej,
// - odpowiedź to 10 liczb całkowitych 0-99; wynik = suma błędów |odpowiedź − liczba|,
// - mniejsza suma wyżej; pusta odpowiedź (limit czasu) dostaje w każdej rundzie max(n, 99-n),
// - ruch progress niesie dotychczasowe odpowiedzi (1-10): do podglądu u rywali i do wyniku po limicie; nie odnawia limitu.

const A = "ania";
const B = "bartek";
const C = "celina";

const result = (answers: number[]): Move => ({ type: "result", answers });
/** Postęp po `done` rundach; same liczby są tu bez znaczenia. */
const progress = (done: number): Move => ({ type: "progress", answers: Array<number>(done).fill(3) });
const counts = (s: State) => s.rounds.map((r) => r.length);

function send(s: State, player: string, move: Move): State {
  expect(game.validateMove(s, player, move), `${player} oddaje odpowiedzi`).toBe(true);
  return game.applyMove(s, player, move, createRng(1));
}

test("10 rund, liczby w zakresie, kropki w polu i bez nakładania, rewanż ma inne wyzwanie", () => {
  expect(ROUNDS).toBe(10);
  for (let seed = 1; seed <= 20; seed++) {
    const s = game.setup([A, B], createRng(seed));
    expect(s.rounds).toHaveLength(ROUNDS);
    for (const dots of s.rounds) {
      expect(dots.length).toBeGreaterThanOrEqual(MIN);
      expect(dots.length).toBeLessThanOrEqual(MAX);
      for (const [i, d] of dots.entries()) {
        expect(d.x).toBeGreaterThan(0);
        expect(d.x).toBeLessThan(1);
        expect(d.y).toBeGreaterThan(0);
        expect(d.y).toBeLessThan(1);
        for (const e of dots.slice(i + 1)) expect(Math.hypot(d.x - e.x, d.y - e.y)).toBeGreaterThanOrEqual(GAP);
      }
    }
  }
  const s = game.setup([A, B], createRng(1));
  expect(game.waitingFor(s)).toEqual([A, B]);
  expect(game.setup([A, B], createRng(2)).rounds).not.toEqual(s.rounds);
});

test("razem zawsze 240 kropek: każda partia jest równie trudna", () => {
  expect(TOTAL).toBe(240);
  for (let seed = 1; seed <= 100; seed++) expect(counts(game.setup([A], createRng(seed))).reduce((a, b) => a + b, 0)).toBe(TOTAL);
});

test("rundy idą od najmniejszej liczby kropek do największej, a sama kolejność nie zmienia sumy", () => {
  for (let seed = 1; seed <= 100; seed++) {
    const list = counts(game.setup([A], createRng(seed)));
    expect(list, `seed ${seed}`).toEqual([...list].sort((a, b) => a - b));
    expect(list[0]).toBeLessThan(list[ROUNDS - 1]);
  }
});

describe("walidacja", () => {
  const s = game.setup([A, B], createRng(1));
  const ok = counts(s);
  test.each([
    ["za mało", ok.slice(0, 9)],
    ["za dużo", [...ok, 5]],
    ["ujemne", [...ok.slice(0, 9), -1]],
    ["100", [...ok.slice(0, 9), 100]],
    ["ułamek", [...ok.slice(0, 9), 12.5]],
  ])("%s", (_, answers) => expect(game.validateMove(s, A, result(answers))).toBe(false));
  test("obcy gracz", () => expect(game.validateMove(s, C, result(ok))).toBe(false));
  test("drugi wynik", () => expect(game.validateMove(send(s, A, result(ok)), A, result(ok))).toBe(false));
  test("pusta odpowiedź", () => expect(game.validateMove(s, A, result([]))).toBe(true));
});

describe("koniec", () => {
  test("bezbłędnie = 0, pusta = najgorszy błąd, odpowiedzi zostają w stanie", () => {
    let s = game.setup([A, B], createRng(1));
    s = send(s, A, result(counts(s)));
    s = send(s, B, result([]));
    expect(s.results).toEqual({ [A]: 0, [B]: counts(s).reduce((sum, n) => sum + Math.max(n, 99 - n), 0) });
    expect(s.answers[A]).toEqual(counts(s));
    expect(game.isOver(s)).toEqual({ winner: A, ranking: [A, B] });
  });

  test("błędy w obie strony się sumują, mniejsza suma wygrywa", () => {
    let s = game.setup([A, B, C], createRng(1));
    const off = (d: number) => counts(s).map((n, i) => (i % 2 ? n + d : n - d));
    expect(game.isOver(s)).toBeNull();
    s = send(s, A, result(off(3)));
    s = send(s, B, result(off(1)));
    s = send(s, C, result(off(2)));
    expect(s.results).toEqual({ [A]: 30, [B]: 10, [C]: 20 });
    expect(game.isOver(s)).toEqual({ winner: B, ranking: [B, C, A] });
  });

  test("remis: bez zwycięzcy", () => {
    let s = game.setup([A, B], createRng(1));
    s = send(s, A, result(counts(s)));
    s = send(s, B, result(counts(s)));
    expect(game.isOver(s)).toEqual({ ranking: [A, B] });
  });

  test("po limicie czasu pusta odpowiedź", () => {
    const s = game.setup([A, B], createRng(1));
    expect(game.timeoutMove!(s, A, createRng(1))).toEqual(result([]));
  });
});

describe("postęp", () => {
  const s = game.setup([A, B], createRng(1));

  test("na starcie pusty, po zgłoszeniu widzą go wszyscy", () => {
    expect((game.playerView(s, B) as View).progress).toEqual({});
    const after = send(s, A, progress(3));
    expect((game.playerView(after, B) as View).progress).toEqual({ [A]: 3 });
    expect((game.playerView(after, "") as View).progress).toEqual({ [A]: 3 });
    expect(s.progress).toEqual({});
  });

  test("nie kończy gry i nie zmienia, na kogo czekamy", () => {
    const after = send(s, A, progress(ROUNDS - 1));
    expect(game.isOver(after)).toBeNull();
    expect(game.waitingFor(after)).toEqual([A, B]);
    expect(game.validateMove(after, A, result(counts(s)))).toBe(true);
  });

  test("może spaść (gracz odświeżył stronę i zaczyna od nowa)", () => {
    expect(send(send(s, A, progress(5)), A, progress(1)).progress[A]).toBe(1);
  });

  test.each([
    ["zero", progress(0)],
    ["za dużo", progress(ROUNDS + 1)],
    ["ułamek", { type: "progress", answers: [1.5] } as Move],
  ])("odrzucony: %s", (_, move) => expect(game.validateMove(s, A, move)).toBe(false));
  test("obcy gracz", () => expect(game.validateMove(s, C, progress(3))).toBe(false));
  test("po oddaniu wyniku", () => expect(game.validateMove(send(s, A, result(counts(s))), A, progress(3))).toBe(false));

  test("limit tury ma stały klucz, więc postęp go nie odnawia", () => {
    expect(game.turn!(s)).toEqual({ key: "run", seconds: game.turnSeconds });
    expect(game.turn!(send(s, A, progress(5)))).toEqual(game.turn!(s));
  });

  test("schemat odrzuca śmieci z sieci", () => {
    const ok = (m: unknown) => game.moveSchema.safeParse(m).success;
    expect(ok(progress(3))).toBe(true);
    expect(ok(result([]))).toBe(true);
    expect(ok({ type: "progress" })).toBe(false);
    expect(ok({ type: "progress", answers: ["3"] })).toBe(false);
    expect(ok({ type: "result", answers: Array(ROUNDS + 1).fill(1) })).toBe(false);
    expect(ok({ type: "skok" })).toBe(false);
  });
});

// P4-002: timeout nie może być lepszy od żadnej dozwolonej odpowiedzi.
describe("najgorszy błąd po limicie", () => {
  test.each([1, 2, 7, 42])("seed %i: każda odpowiedź 0-99 ma błąd nie większy od timeoutu", (seed) => {
    const initial = game.setup([A], createRng(seed));
    const timeout = send(initial, A, game.timeoutMove!(initial, A, createRng(1)));
    const worst = counts(initial).reduce((sum, n) => sum + Math.max(n, 99 - n), 0);
    expect(timeout.results[A]).toBe(worst);
    expect(game.record!.score(timeout, A)).toBe(worst);
    expect(timeout.answers[A]).toEqual([]);
    for (let answer = 0; answer <= 99; answer++) {
      const s = send(initial, A, result(Array(ROUNDS).fill(answer)));
      expect(s.results[A]).toBeLessThanOrEqual(worst);
    }
    const extremes = counts(initial).map((n) => n >= 99 - n ? 0 : 99);
    expect(send(initial, A, result(extremes)).results[A]).toBe(worst);
    expect(JSON.parse(JSON.stringify(timeout))).toEqual(timeout);
    expect(initial.results).toEqual({});
  });

  test("same 99 remisują z timeoutem, a same zera go pokonują", () => {
    let s = game.setup([A, B, C], createRng(1));
    s = send(s, A, game.timeoutMove!(s, A, createRng(1)));
    s = send(s, B, result(Array(ROUNDS).fill(99)));
    s = send(s, C, result(Array(ROUNDS).fill(0)));
    expect(game.isOver(s)).toEqual({ winner: C, ranking: [C, A, B] });
    expect(game.places!(s)).toEqual({ [A]: 2, [B]: 2, [C]: 1 });
  });
});


// P4-032: nazwane luki istniejących zasad z F4.
test("P4-032/F4-004: definicja 1-6 graczy", () => {
  expect([game.minPlayers, game.maxPlayers, game.turnSeconds]).toEqual([1, 6, 120]);
});

test("P4-032/F4-005: ten sam seed daje ten sam setup", () => {
  const s = game.setup([A, B], createRng(7));
  expect(game.setup([A, B], createRng(7))).toEqual(s);
});


test("P4-032/F4-006: po końcu każdy typ ruchu jest odrzucony dla graczy i obcego", () => {
  let s = game.setup([A, B], createRng(1));
  for (const p of [A, B]) s = send(s, p, result(counts(s)));
  expect(game.isOver(s)).not.toBeNull();
  for (const p of [A, B, "obcy"]) for (const move of [result(counts(s)), progress(1)]) expect(game.validateMove(s, p, move)).toBe(false);
});

test("P4-032/F4-010: każdy typ ruchu bez mutacji zamrożonego wejścia i z JSON round-trip", () => {
  function freeze(value: unknown): void {
    if (value && typeof value === "object") {
      Object.values(value).forEach(freeze);
      Object.freeze(value);
    }
  }
  let s = game.setup([A, B], createRng(1));
  const moves: Move[] = [progress(3), result(counts(s))];
  for (const move of moves) {
    const before = structuredClone(s);
    freeze(s);
    const after = send(s, A, move);
    expect(s).toEqual(before);
    expect(JSON.parse(JSON.stringify(after))).toEqual(after);
    s = after;
  }
});

// Zmiana zasad 2026-12-27: po limicie liczy się to, co gracz zdążył zrobić (ruch progress niesie dotychczasowe odpowiedzi).
describe("limit czasu po rozegranych rundach", () => {
  const s = game.setup([A, B], createRng(1));
  const part = counts(s).slice(0, 7).map((n) => n + 2);
  const timeout = (state: State) => {
    const move = game.timeoutMove!(state, A, createRng(1));
    expect(game.moveSchema.safeParse(move).success).toBe(true);
    expect(game.validateMove(state, A, move, { source: "timeout" })).toBe(true);
    return game.applyMove(state, A, move, createRng(1));
  };

  test("pomyłki z oddanych rund i najgorszy błąd za każdą brakującą", () => {
    const after = timeout(send(s, A, { type: "progress", answers: part }));
    expect(after.results[A]).toEqual(part.reduce((sum, a, i) => sum + Math.abs(a - counts(s)[i]), 0) + counts(s).slice(7).reduce((sum, n) => sum + Math.max(n, 99 - n), 0));
    expect(after.answers[A]).toEqual(part);
  });

  test("limit w odsłonie ostatniej rundy daje pełny wynik", () => {
    expect(timeout(send(s, A, { type: "progress", answers: counts(s) })).results[A]).toEqual(0);
  });

  test("niepełny wynik przyjmuje tylko zegar serwera", () => {
    expect(game.validateMove(s, A, result(part))).toBe(false);
    expect(game.validateMove(s, A, result(part), { source: "client" })).toBe(false);
    expect(game.validateMove(s, A, result(part), { source: "timeout" })).toBe(true);
  });

  test("liczy się ostatni postęp, a postęp rywala nic nie zmienia", () => {
    const after = send(send(send(s, A, progress(8)), B, progress(9)), A, { type: "progress", answers: part.slice(0, 2) });
    expect(timeout(after).answers[A]).toEqual(part.slice(0, 2));
  });

  test("partia zapisana przed tą zmianą nie ma postępu, limit daje najgorszy wynik", () => {
    const { partial: _, ...old } = s;
    expect(timeout(old).answers[A]).toEqual([]);
  });
});

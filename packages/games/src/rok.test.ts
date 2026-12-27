import { describe, expect, test } from "vitest";
import { createRng } from "./core.ts";
import { EPOCHS, EVENTS, MIN_YEAR, MAX_YEAR, rok as game, type Move, REVEAL_MS, ROUND_MS, ROUNDS, type State, type View } from "./rok.ts";

// Ustalają zasady:
// - 1-6 graczy naraz, każdy dostaje te same 10 wydarzeń z puli (rok 1900-2025, tekst bez roku),
// - w każdej partii 3 wydarzenia sprzed 1950, 2 z lat 1950-1979, 2 z lat 1980-1999 i 3 od 2000, w losowej kolejności,
// - odpowiedź to 10 lat całkowitych z zakresu; wynik = suma |odpowiedź − rok|, mniejsza suma wyżej,
// - pusta odpowiedź (limit czasu) liczy się w każdej rundzie jak najgorszy możliwy błąd,
// - ruch progress niesie dotychczasowe odpowiedzi (1-10): do podglądu u rywali i do wyniku po limicie; nie odnawia limitu,
// - limit 270 s: 10 rund po 20 s i 2,5 s odsłony oraz 3 s sieci = 228 s, zapas 42 s (wyjątek progu 20%).

const A = "ania";
const B = "bartek";
const C = "celina";

const result = (answers: number[]): Move => ({ type: "result", answers });
/** Postęp po `done` rundach; same lata są tu bez znaczenia. */
const progress = (done: number): Move => ({ type: "progress", answers: Array<number>(done).fill(1962) });
const years = (s: State) => s.events.map((e) => e.year);

function send(s: State, player: string, move: Move): State {
  expect(game.validateMove(s, player, move), `${player} oddaje ruch`).toBe(true);
  return game.applyMove(s, player, move, createRng(1));
}

test("definicja: 1-6 graczy, limit 270 s, świeża gra trwa", () => {
  const s = game.setup([A, B], createRng(1));
  expect([game.minPlayers, game.maxPlayers, game.turnSeconds]).toEqual([1, 6, 270]);
  expect(game.turn!(s)).toEqual({ key: "run", seconds: 270 });
  expect(game.isOver(s)).toBeNull();
});

test("10 rund z odsłonami i siecią ma 42 s zapasu, zgodnie z wyjątkiem progu 20%", () => {
  // Model z audytu 03-07 i zatwierdzonego D4-011:A, ZASADY §3.
  // Runda i odsłona kończą się automatycznie, bez dodatkowego czasu na kliknięcie.
  // 3 s na dostarczenie wyniku to założenie, nie pomiar sieci.
  const networkMs = 3000;
  const clientMs = ROUNDS * (ROUND_MS + REVEAL_MS);
  const fullGameMs = clientMs + networkMs;
  const limitMs = game.turnSeconds! * 1000;
  const reserveMs = limitMs - fullGameMs;

  expect([ROUNDS, ROUND_MS, REVEAL_MS]).toEqual([10, 20000, 2500]);
  expect(clientMs).toBe(225000);
  expect(fullGameMs).toBe(228000);
  expect(reserveMs).toBe(42000);
  expect(reserveMs).toBeGreaterThanOrEqual(10000);
  expect(reserveMs / fullGameMs).toBeCloseTo(0.18421, 5);
  // Pełne 20% wymaga 273,6 s; świadomie zatwierdzono 270 s, nie spełnienie tej normy.
  expect(fullGameMs * 1.2).toBe(273600);
  expect(limitMs).toBeLessThan(fullGameMs * 1.2);
});

test("10 rund, zakres lat, unikatowe teksty, ten sam seed i inne seedy", () => {
  expect(ROUNDS).toBe(10);
  expect(EVENTS.length).toBeGreaterThanOrEqual(100);
  for (let seed = 1; seed <= 20; seed++) {
    const s = game.setup([A, B], createRng(seed));
    expect(s.events).toHaveLength(ROUNDS);
    expect(new Set(s.events.map((e) => e.text)).size).toBe(ROUNDS);
    expect(s.events.every((e) => e.text.length > 0)).toBe(true);
    expect(s.events.every((e) => e.year >= MIN_YEAR && e.year <= MAX_YEAR)).toBe(true);
    expect(s.events.every((e) => !/\d{4}/.test(e.text))).toBe(true);
    for (const event of s.events) {
      expect(Number.isInteger(event.year)).toBe(true);
    }
  }
  const one = game.setup([A, B], createRng(7));
  const same = game.setup([A, B], createRng(7));
  expect(one).toEqual(same);
  expect(game.setup([A, B], createRng(8))).not.toEqual(one);
  expect(game.waitingFor(one)).toEqual([A, B]);
});

test("pula: każdy rok w zakresie, teksty bez powtórek i bez czterocyfrowej liczby", () => {
  expect(new Set(EVENTS.map((e) => e.text)).size).toBe(EVENTS.length);
  for (const e of EVENTS) {
    expect(Number.isInteger(e.year) && e.year >= MIN_YEAR && e.year <= MAX_YEAR, e.text).toBe(true);
    expect(e.text, e.text).not.toMatch(/\d{4}/);
    expect(e.text.trim()).toBe(e.text);
    expect(e.text.length).toBeGreaterThan(0);
  }
});

describe("walidacja", () => {
  const s = game.setup([A, B], createRng(1));
  const ok = years(s);

  test.each([
    ["za mało", ok.slice(0, 9)],
    ["za dużo", [...ok, 1900]],
    ["1899", [...ok.slice(0, 9), 1899]],
    ["2026", [...ok.slice(0, 9), 2026]],
    ["ułamek", [...ok.slice(0, 9), 1962.5]],
  ])("%s", (_, answers) => expect(game.validateMove(s, A, result(answers))).toBe(false));

  test("obcy gracz", () => expect(game.validateMove(s, C, result(ok))).toBe(false));
  test("drugi wynik", () => expect(game.validateMove(send(s, A, result(ok)), A, result(ok))).toBe(false));
  test("pusta odpowiedź", () => expect(game.validateMove(s, A, result([]))).toBe(true));
  test("krańce zakresu przechodzą", () => {
    expect(game.validateMove(s, A, result([...ok.slice(0, 9), MIN_YEAR]))).toBe(true);
    expect(game.validateMove(s, A, result([...ok.slice(0, 9), MAX_YEAR]))).toBe(true);
  });
  test("po końcu gry", () => {
    const over = send(send(s, A, result(ok)), B, result(ok));
    expect(game.validateMove(over, A, result(ok))).toBe(false);
    expect(game.validateMove(over, A, progress(3))).toBe(false);
  });
});

describe("liczenie i koniec", () => {
  test("bezbłędnie = 0, błędy w obie strony sumują się, pusta lista = najgorszy możliwy wynik, odpowiedzi zostają w stanie", () => {
    let s = game.setup([A, B, C], createRng(1));
    const exact = years(s);
    const worst = exact.map((year) => Math.max(year - MIN_YEAR, MAX_YEAR - year));
    s = send(s, A, result(exact));
    s = send(s, B, result([]));
    // Rok obok prawdziwego, na przemian w obie strony (bez wychodzenia poza zakres).
    const near = exact.map((year, i) => (i % 2 && year < MAX_YEAR ? year + 1 : year - 1));
    s = send(s, C, result(near));
    expect(s.results).toEqual({ [A]: 0, [B]: worst.reduce((a, b) => a + b, 0), [C]: ROUNDS });
    expect(s.answers).toEqual({ [A]: exact, [B]: [], [C]: near });
    expect(game.isOver(s)).toEqual({ winner: A, ranking: [A, C, B] });
  });

  test("mniejsza suma wygrywa, niezależnie od miejsca; waitingFor kurczy się do pustego", () => {
    let s = game.setup([A, B, C], createRng(1));
    // Przesunięcie w stronę środka zakresu, żeby odpowiedź została w 1900-2025.
    const off = (d: number) => years(s).map((y) => (y < 1960 ? y + d : y - d));
    s = send(s, A, result(off(3)));
    expect(game.waitingFor(s)).toEqual([B, C]);
    expect(game.isOver(s)).toBeNull();
    s = send(s, B, result(off(1)));
    s = send(s, C, result(off(2)));
    expect(s.results).toEqual({ [A]: 30, [B]: 10, [C]: 20 });
    expect(game.isOver(s)).toEqual({ winner: B, ranking: [B, C, A] });
    expect(game.waitingFor(s)).toEqual([]);
  });

  test("remis i solo bez zwycięzcy", () => {
    let s = game.setup([A, B], createRng(1));
    s = send(s, A, result(years(s)));
    s = send(s, B, result(years(s)));
    expect(game.isOver(s)).toEqual({ ranking: [A, B] });
    const solo = game.setup([A], createRng(1));
    const alone = send(solo, A, result(years(solo)));
    expect(game.isOver(alone)).toEqual({ ranking: [A] });
    expect(game.waitingFor(alone)).toEqual([]);
  });

  test("timeoutMove przechodzi validateMove, applyMove nie zmienia poprzedniego stanu, stan przeżywa JSON", () => {
    const s = game.setup([A, B], createRng(1));
    const before = JSON.stringify(s);
    const t = game.timeoutMove!(s, A, createRng(1));
    expect(game.validateMove(s, A, t)).toBe(true);
    const next = game.applyMove(s, A, t, createRng(1));
    game.applyMove(s, A, progress(3), createRng(1));
    expect(JSON.stringify(s)).toBe(before);
    expect(JSON.parse(JSON.stringify(next))).toEqual(next);
  });
});

describe("progress i schemat", () => {
  const s = game.setup([A, B], createRng(1));

  test("0, 10 i ułamek odrzucają, widzą go wszyscy, nie zmienia waitingFor, może spaść", () => {
    expect((game.playerView(s, B) as View).progress).toEqual({});
    const after = send(s, A, progress(3));
    expect((game.playerView(after, B) as View).progress).toEqual({ [A]: 3 });
    expect((game.playerView(after, "") as View).progress).toEqual({ [A]: 3 });
    expect(game.waitingFor(after)).toEqual([A, B]);
    expect(send(send(s, A, progress(5)), A, progress(1)).progress[A]).toBe(1);
    expect(game.validateMove(after, A, result(years(s)))).toBe(true);
  });

  test.each([
    ["zero", progress(0)],
    ["jedenaście", progress(11)],
    ["ułamek", { type: "progress", answers: [1962.5] } as Move],
  ])("odrzucony: %s", (_, move) => expect(game.validateMove(s, A, move)).toBe(false));

  test("obcy gracz i po wyniku", () => {
    expect(game.validateMove(s, C, progress(3))).toBe(false);
    expect(game.validateMove(send(s, A, result(years(s))), A, progress(3))).toBe(false);
  });

  test("turn ma stały klucz i nie odnawia limitu", () => {
    expect(game.turn!(s)).toEqual({ key: "run", seconds: game.turnSeconds });
    expect(game.turn!(send(s, A, progress(5)))).toEqual(game.turn!(s));
  });

  test("schemat odrzuca śmieci z sieci", () => {
    const ok = (m: unknown) => game.moveSchema.safeParse(m).success;
    expect(ok(progress(3))).toBe(true);
    expect(ok(result([]))).toBe(true);
    expect(ok({ type: "progress" })).toBe(false);
    expect(ok({ type: "progress", answers: ["1962"] })).toBe(false);
    expect(ok({ type: "result", answers: Array(ROUNDS + 1).fill(1) })).toBe(false);
    expect(ok({ type: "skok" })).toBe(false);
  });
});

test.each([C])("P4-032/F4-009: wygrywa także %s", (winner) => {
  let s = game.setup([A, B, C], createRng(1));
  for (const p of [A, B, C]) {
    s = send(s, p, result(p === winner ? years(s) : []));
  }
  expect(game.isOver(s)?.winner).toBe(winner);
  expect(game.waitingFor(s)).toEqual([]);
});

// Zmiana zasad 2026-12-23: każda partia ma tyle samo wydarzeń z każdej epoki, więc wynik mniej zależy od losowania.
describe("równy zestaw epok", () => {
  const epoch = (year: number) => EPOCHS.findIndex((e) => year <= e.to);

  test("3 sprzed 1950, 2 z lat 1950-1979, 2 z lat 1980-1999 i 3 od 2000", () => {
    expect(EPOCHS).toEqual([{ to: 1949, rounds: 3 }, { to: 1979, rounds: 2 }, { to: 1999, rounds: 2 }, { to: MAX_YEAR, rounds: 3 }]);
    expect(EPOCHS.reduce((n, e) => n + e.rounds, 0)).toBe(ROUNDS);
    for (let seed = 1; seed <= 200; seed++) {
      const drawn = years(game.setup([A], createRng(seed))).map(epoch);
      expect(EPOCHS.map((_, i) => drawn.filter((e) => e === i).length), `seed ${seed}`).toEqual([3, 2, 2, 3]);
    }
  });

  test("epoki wypadają w losowej kolejności: każda bywa w każdej rundzie", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 300; seed++) years(game.setup([A], createRng(seed))).forEach((y, round) => seen.add(`${round}:${epoch(y)}`));
    expect(seen.size).toBe(ROUNDS * EPOCHS.length);
  });

  test("każde wydarzenie z puli może wypaść", () => {
    const drawn = new Set(Array.from({ length: 800 }, (_, seed) => game.setup([A], createRng(seed + 1)).events.map((e) => e.text)).flat());
    expect(drawn.size).toBe(EVENTS.length);
  });
});

// Zmiana zasad 2026-12-27: po limicie liczy się to, co gracz zdążył zrobić (ruch progress niesie dotychczasowe odpowiedzi).
describe("limit czasu po rozegranych rundach", () => {
  const s = game.setup([A, B], createRng(1));
  const part = years(s).map((y) => (y > 1962 ? y - 5 : y + 5)).slice(0, 7);
  const sofar = (answers: typeof part): Move => ({ type: "progress", answers });
  const timeout = (state: State) => {
    const move = game.timeoutMove!(state, A, createRng(1));
    expect(game.moveSchema.safeParse(move).success).toBe(true);
    expect(game.validateMove(state, A, move, { source: "timeout" })).toBe(true);
    return game.applyMove(state, A, move, createRng(1));
  };

  test("błędy z oddanych rund i najgorszy błąd za każdą brakującą", () => {
    const after = timeout(send(s, A, sofar(part)));
    expect(after.results[A]).toBe(7 * 5 + years(s).slice(7).reduce((sum, y) => sum + Math.max(y - MIN_YEAR, MAX_YEAR - y), 0));
    expect(after.answers[A]).toEqual(part);
  });

  test("limit w odsłonie ostatniej rundy daje pełny wynik", () => {
    expect(timeout(send(s, A, sofar(years(s)))).results[A]).toBe(0);
  });

  test("niepełny wynik przyjmuje tylko zegar serwera", () => {
    expect(game.validateMove(s, A, result(part))).toBe(false);
    expect(game.validateMove(s, A, result(part), { source: "client" })).toBe(false);
    expect(game.validateMove(s, A, result(part), { source: "timeout" })).toBe(true);
  });

  test("postęp: te same reguły odpowiedzi co w wyniku, tylko od grającego bez wyniku", () => {
    const bad: unknown[] = [[], [1899], [...years(s), years(s)[0]]];
    for (const answers of bad) {
      const move = { type: "progress", answers };
      const parsed = game.moveSchema.safeParse(move);
      expect(parsed.success && game.validateMove(s, A, parsed.data), JSON.stringify(answers).slice(0, 80)).toBe(false);
    }
    expect(game.validateMove(s, C, sofar(part))).toBe(false);
    expect(game.validateMove(timeout(s), A, sofar(part))).toBe(false);
  });

  test("liczy się ostatni postęp; nie odnawia on limitu ani nie kończy gry", () => {
    const after = send(send(send(s, A, sofar(part)), B, sofar(years(s))), A, sofar(part.slice(0, 1)));
    expect(game.turn!(after)).toEqual({ key: "run", seconds: game.turnSeconds });
    expect(game.turn!(s)).toEqual(game.turn!(after));
    expect(game.waitingFor(after)).toEqual([A, B]);
    expect(timeout(after).answers[A]).toEqual(part.slice(0, 1));
  });

  test("partia zapisana przed tą zmianą nie ma postępu, limit daje najgorszy wynik", () => {
    const { partial: _, ...old } = s;
    expect(timeout(old).answers[A]).toEqual([]);
  });
});

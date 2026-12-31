// Rotacja mówiącego i sędziego, pełne pięć sekund, ukryte zadanie, wynik.
import { expect, test } from "vitest";
import { createRng } from "./core.ts";
import { piecSekund as g } from "./piec-sekund.ts";

for (const n of [2, 6])
  test("trzy kolejki bez powtórek dla " + n + " osób", () => {
    const rng = createRng(42);
    let s = g.setup(["A", "B", "C", "D", "E", "F"].slice(0, n), rng);
    const seen = new Set();
    for (let round = 1; round <= 3 * n; round++) {
      const speaker = s.players[(round - 1) % n],
        judge = s.players[round % n];
      expect(g.waitingFor(s)).toEqual([speaker]);
      expect(g.playerView(s, "")).toMatchObject({ prompt: null });
      const start = { type: "start" as const, round };
      expect(g.validateMove(s, speaker, start)).toBe(true);
      expect(g.validateMove(s, judge, start)).toBe(false);
      s = g.applyMove(s, speaker, start, rng);
      // Dwie sekundy na przeczytanie: zadanie już widać, a odliczanie rusza samo, nie dotknięciem.
      expect(g.turn!(s).seconds).toBe(2);
      expect(g.playerView(s, "")).toMatchObject({ phase: "read", prompt: expect.any(String) });
      const go = g.timeoutMove!(s, speaker, rng);
      expect(g.validateMove(s, speaker, go)).toBe(false);
      expect(g.validateMove(s, speaker, go, { source: "timeout" })).toBe(true);
      expect(g.validateMove(s, speaker, { type: "stop", round }, { source: "timeout" })).toBe(false);
      s = g.applyMove(s, speaker, go, rng);
      expect(g.turn!(s).seconds).toBe(5);
      seen.add((g.playerView(s, "") as { prompt: string }).prompt);
      const stop = g.timeoutMove!(s, speaker, rng);
      expect(g.validateMove(s, speaker, stop)).toBe(false);
      expect(g.validateMove(s, speaker, stop, { source: "timeout" })).toBe(true);
      s = g.applyMove(s, speaker, stop, rng);
      const mark = { type: "mark" as const, round, ok: speaker === "B" };
      expect(g.validateMove(s, speaker, mark)).toBe(false);
      expect(g.validateMove(s, judge, mark)).toBe(true);
      s = g.applyMove(s, judge, mark, rng);
      expect(g.validateMove(s, judge, mark)).toBe(false);
    }
    expect(seen.size).toBe(3 * n);
    expect(g.isOver(s)?.winner).toBe("B");
    expect(s.scores.B).toBe(3);
    expect(g.waitingFor(s)).toEqual([]);
  });

test("po wyjściu sędziego ocenia kolejna osoba, nieobecny nie dostaje tury", () => {
  const rng = createRng(7);
  let s = g.setup(["A", "B", "C"], rng);
  const [a, b, c] = s.players;
  s = g.applyMove(s, a, { type: "start", round: 1 }, rng);
  s = g.applyMove(s, a, { type: "go", round: 1 }, rng);
  s = g.applyMove(s, a, { type: "stop", round: 1 }, rng);
  s = g.leave!(s, b, rng);
  expect(g.waitingFor(s)).toEqual([c]);
  expect(g.validateMove(s, b, { type: "mark", round: 1, ok: true })).toBe(false);
  s = g.applyMove(s, c, { type: "mark", round: 1, ok: true }, rng);
  expect(s.scores[a]).toBe(1);
  expect(g.waitingFor(s)).toEqual([c]);
  expect(g.playerView(s, c)).toMatchObject({ judge: a, round: 3 });
});

/** Tura do podanej fazy; oceny i starty wysyła osoba, na którą czeka gra. */
type S = ReturnType<typeof g.setup>;
const rng = createRng(3);
const step = (s: S, ok = true) => {
  const id = g.waitingFor(s)[0];
  return g.applyMove(s, id, s.phase === "check" ? { type: "mark", round: s.round, ok } : g.timeoutMove!(s, id, rng), rng);
};
const start = (n: number) => g.setup(["A", "B", "C", "D", "E", "F"].slice(0, n), createRng(5));
const view = (s: S) => g.playerView(s, "") as { judge: string; queue: string[]; prompt: string | null; previous: string | null; last: boolean | null };

test("kto wróci w trakcie tury, nie odbiera oceny osobie, która słuchała, i gra w swojej kolejności", () => {
  let s = start(3);
  const [a, b, c] = s.players;
  s = g.leave!(step(s), b, rng);
  expect(view(s).judge).toBe(c);
  s = step(step(g.rejoin!(s, b)));
  expect(g.waitingFor(s)).toEqual([c]);
  const { key } = g.turn!(s);
  s = g.rejoin!(g.leave!(s, b, rng), b);
  expect(g.turn!(s).key).toBe(key);
  expect(view(s).queue[0]).toBe(b);
  s = step(s);
  expect(s.scores[a]).toBe(1);
  expect(g.waitingFor(s)).toEqual([b]);
  // Przed startem nikt jeszcze nie słuchał, więc ocenia najbliższa obecna osoba.
  s = g.leave!(s, c, rng);
  expect(view(s).judge).toBe(a);
  expect(view(g.rejoin!(s, c)).judge).toBe(c);
});

test("kolejka mówi, kto naprawdę odpowiada potem, a w ostatniej turze jest pusta", () => {
  let s = start(3);
  const [a, b, c] = s.players;
  expect(view(s).queue).toEqual([b, c, a, b, c, a, b, c]);
  s = g.leave!(s, c, rng);
  expect(view(s).queue).toEqual([b, a, b, a, b]);
  while (s.round < 8) s = step(s);
  // Ostatnia tura: ocenia ktoś, kto już nie odpowiada.
  expect(view(s)).toMatchObject({ judge: a, queue: [] });
  while (s.phase !== "over") s = step(s);
  expect(s.round).toBe(8);
});

test.each(["ready", "read", "play", "check"])("wyjście mówiącego w fazie %s: bez punktu i werdyktu, gra następna osoba", (phase) => {
  let s = start(3);
  const [a, b, c] = s.players;
  // Limit kroków: brakująca faza ma oblać test, a nie zawiesić cały przebieg.
  for (let i = 0; i < 4 && s.phase !== phase; i++) s = step(s);
  expect(s.phase).toBe(phase);
  s = g.leave!(s, a, rng);
  expect(g.waitingFor(s)).toEqual([b]);
  expect(view(s)).toMatchObject({ judge: c, prompt: null, last: null });
  expect(s.scores[a]).toBe(0);
});

test("wyjście mówiącego w ostatniej turze kończy grę bez pokazania zadania", () => {
  let s = start(3);
  while (s.round < 9) s = step(s);
  s = g.leave!(s, s.players[2], rng);
  expect(g.isOver(s)).not.toBeNull();
  expect(view(s).prompt).toBeNull();
});

test("brak oceny w limicie to zero, a równe sumy dzielą pierwsze miejsce", () => {
  let s = step(step(step(start(2))));
  s = g.applyMove(s, g.waitingFor(s)[0], g.timeoutMove!(s, g.waitingFor(s)[0], rng), rng);
  expect(s.last).toBe(false);
  while (s.phase !== "over") s = step(s, false);
  expect(g.isOver(s)?.winner).toBeUndefined();
  expect(g.places!(s)).toEqual({ A: 1, B: 1 });
});

/** Wszystkie zadania, jakie wypadają w danym trybie w wielu partiach. */
const drawn = (mode?: string) =>
  new Set(Array.from({ length: 300 }, (_, seed) => g.setup(["A", "B", "C", "D", "E", "F"], createRng(seed), mode).prompts).flat());

test("tryby Normalne (domyślny) i 18+ mają osobne pule zadań", () => {
  expect(g.modes?.map((m) => m.id)).toEqual(["normalne", "dorosli"]);
  expect(g.modes?.filter((m) => m.default).map((m) => m.id)).toEqual(["normalne"]);
  const normal = drawn("normalne");
  const adult = drawn("dorosli");
  expect(normal.size).toBe(48);
  expect(adult.size).toBe(60);
  expect([...normal].filter((p) => adult.has(p))).toEqual([]);
  for (const mode of [undefined, "nieznany"]) expect(drawn(mode)).toEqual(normal);
});

test("partia 18+ dla sześciu osób ma 18 różnych zadań, a każde da się przeczytać jednym spojrzeniem", () => {
  for (let seed = 0; seed < 50; seed++) expect(new Set(g.setup(["A", "B", "C", "D", "E", "F"], createRng(seed), "dorosli").prompts).size).toBe(18);
  for (const p of [...drawn("normalne"), ...drawn("dorosli")]) expect(p.length, p).toBeLessThanOrEqual(32);
});

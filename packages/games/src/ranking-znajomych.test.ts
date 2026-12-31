// Tajne podium, kolejność, remisy i walidacja uczestników.
import { expect, test } from "vitest";
import { createRng } from "./core.ts";
import { rankingZnajomych as g } from "./ranking-znajomych.ts";

const rng = createRng(12);
const players = ["A", "B", "C"];
const vote = (...order: string[]) => ({ type: "vote" as const, round: 1, order });

test("tylko trzy różne osoby ze stołu, w tym można siebie", () => {
  const s = g.setup(players, rng);
  for (const order of [
    ["A", "A", "B"],
    ["A", "B", "X"],
    ["A", "B"],
  ])
    expect(g.validateMove(s, "A", vote(...order))).toBe(false);
  expect(g.moveSchema.safeParse(vote("A")).success).toBe(false);
  expect(g.validateMove(s, "", vote(...players))).toBe(false);
  expect(g.validateMove(s, "A", vote(...players))).toBe(true);
});

test("głosy 3, 2, 1 dają miejsca 1, 1, 3 i dwa trafienia", () => {
  let s = g.setup(players, rng);
  for (const id of ["A", "B"]) {
    const m = id === "A" ? vote(...players) : vote("B", "A", "C");
    expect(g.validateMove(s, id, m)).toBe(true);
    s = g.applyMove(s, id, m, rng);
    expect(g.validateMove(s, id, m)).toBe(false);
    expect(g.playerView(s, "")).toMatchObject({ mine: null, result: null });
    expect(g.playerView(s, id)).toMatchObject({ mine: m.order });
  }
  s = g.applyMove(s, "C", g.timeoutMove!(s, "C", rng), rng);
  expect(s.result).toEqual({ totals: { A: 5, B: 5, C: 2 }, places: { A: 1, B: 1, C: 3 } });
  expect(s.scores).toEqual({ A: 2, B: 2, C: 0 });
  expect(g.playerView(s, "")).not.toHaveProperty("votes");
});

const round = (s: ReturnType<typeof g.setup>, orders: (string[] | null)[]) =>
  orders.reduce((next, order, i) => g.applyMove(next, s.players[i], order ? { ...vote(...order), round: s.round } : { type: "pass", round: s.round }, rng), s);

test("jedno podium to za mało: bez zestawienia i bez punktów", () => {
  const s = round(g.setup(players, rng), [players, null, null]);
  expect(s).toMatchObject({ phase: "reveal", result: null, scores: { A: 0, B: 0, C: 0 } });
  expect(g.playerView(s, "B")).toMatchObject({ mine: null, result: null });
});

test("wszyscy na pierwszym miejscu: trafia tylko pierwsza osoba z podium", () => {
  const s = round(g.setup(players, rng), [["A", "B", "C"], ["B", "C", "A"], ["C", "A", "B"]]);
  expect(s.result).toEqual({ totals: { A: 6, B: 6, C: 6 }, places: { A: 1, B: 1, C: 1 } });
  expect(s.scores).toEqual({ A: 1, B: 1, C: 1 });
});

test("odsłona nie mówi, kto ułożył które podium", () => {
  const orders = [["A", "B", "C"], ["A", "C", "B"], ["B", "A", "C"]];
  const views = [orders, [...orders].reverse()].map((o) => {
    const s = round(g.setup(players, createRng(4)), o);
    expect(s.votes).toEqual({});
    return { ...(g.playerView(s, "") as object), scores: null };
  });
  expect(views[0]).toEqual(views[1]);
  expect(views[0]).not.toHaveProperty("predictions");
});

test("pełna partia: sześć różnych pytań i wspólne pierwsze miejsce", () => {
  let s = g.setup(players, rng);
  const seen = new Set<string>();
  for (let i = 1; i <= 6; i++) {
    expect(s).toMatchObject({ round: i, phase: "vote", result: null, predictions: {} });
    seen.add((g.playerView(s, "A") as { prompt: string }).prompt);
    s = round(s, [players, players, ["C", "B", "A"]]);
    for (const id of players) s = g.applyMove(s, id, { type: "next", round: i }, rng);
  }
  expect(seen.size).toBe(6);
  expect(s.scores).toEqual({ A: 18, B: 18, C: 6 });
  expect(g.isOver(s)).toMatchObject({ places: { A: 1, B: 1, C: 3 } });
  expect(g.isOver(s)?.winner).toBeUndefined();
  expect(g.waitingFor(s)).toEqual([]);
});

/** Wszystkie pytania, jakie wypadają w danym trybie w wielu partiach. */
const drawn = (mode?: string) =>
  new Set(Array.from({ length: 300 }, (_, seed) => g.setup(players, createRng(seed), mode).prompts).flat());

test("tryby Normalne (domyślny) i 18+ mają osobne pule po 60 pytań", () => {
  expect(g.modes?.map((m) => m.id)).toEqual(["normalne", "dorosli"]);
  expect(g.modes?.filter((m) => m.default).map((m) => m.id)).toEqual(["normalne"]);
  const normal = drawn("normalne");
  const adult = drawn("dorosli");
  expect(normal.size).toBe(60);
  expect(adult.size).toBe(60);
  expect([...normal].filter((p) => adult.has(p))).toEqual([]);
});

test("bez trybu i z nieznanym trybem grają pytania normalne", () => {
  const normal = drawn("normalne");
  for (const mode of [undefined, "nieznany"]) expect(drawn(mode)).toEqual(normal);
});

test("każde pytanie jest o osobę i mieści się w trzech liniach na telefonie", () => {
  for (const p of [...drawn("normalne"), ...drawn("dorosli")]) {
    expect(p).toMatch(/^(Kto|Komu|Kogo|Czyj|Z kim|U kogo|Do kogo|Na kogo) .+\?$/);
    expect(p.length, p).toBeLessThanOrEqual(80);
  }
});

test("partia 18+ ma sześć różnych pytań", () => {
  for (let seed = 0; seed < 50; seed++) expect(new Set(g.setup(players, createRng(seed), "dorosli").prompts).size).toBe(6);
});

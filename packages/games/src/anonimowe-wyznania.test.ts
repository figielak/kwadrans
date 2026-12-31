// Prywatność odpowiedzi, próg trzech głosów, pas, punktacja i wspólny zegar.
import { expect, test } from "vitest";
import { createRng } from "./core.ts";
import { wyznania as g } from "./anonimowe-wyznania.ts";

const rng = createRng(7);
const start = () => g.setup(["A", "B", "C"], createRng(1));
const vote = (yes: boolean, guess: number) => ({ type: "vote" as const, round: 1, yes, guess });

test("tylko własny typ, odsłona bez odpowiedzi, punkty za trafienie i różnicę jednego", () => {
  let s = start();
  for (const [i, id] of s.players.entries()) {
    const m = vote(i === 0, [1, 2, 3][i]);
    expect(g.validateMove(s, id, m)).toBe(true);
    s = g.applyMove(s, id, m, rng);
    expect(g.validateMove(s, id, m)).toBe(false);
    expect(g.playerView(s, "")).toMatchObject({ mine: null, result: i === 2 ? { yes: 1, count: 3 } : null });
    expect(g.playerView(s, id)).toMatchObject({ mine: m.guess });
    expect(g.playerView(s, "")).not.toHaveProperty("votes");
  }
  expect(s.votes).toEqual({});
  expect(s.scores).toEqual({ A: 2, B: 1, C: 0 });
});

test("dwa głosy i pas nie ujawniają sumy", () => {
  let s = start();
  for (const id of ["A", "B"]) s = g.applyMove(s, id, vote(true, 2), rng);
  s = g.applyMove(s, "C", { type: "pass", round: 1 }, rng);
  expect(s.phase).toBe("reveal");
  expect(s.result).toBeNull();
  expect(s.scores.A).toBe(0);
});

test("typ od zera do liczby graczy i tylko w bieżącej rundzie", () => {
  for (const n of [-1, 0, 3, 4, 1.5]) expect(g.validateMove(start(), "A", vote(false, n))).toBe([0, 3].includes(n));
  expect(g.validateMove(start(), "", { ...vote(false, 0) })).toBe(false);
  expect(g.validateMove(start(), "A", { ...vote(false, 0), round: 2 })).toBe(false);
  expect(g.moveSchema.safeParse(vote(true, 1.1)).success).toBe(false);
});

/** Cała runda: `yes` osób z początku listy odpowiada „Tak”, `null` w typach to pas. */
const play = (ids: string[], yes: string[], guesses: (number | null)[]) =>
  ids.reduce((s, id, i) => {
    const guess = guesses[i];
    return g.applyMove(s, id, guess === null ? { type: "pass", round: s.round } : { type: "vote", round: s.round, yes: yes.includes(id), guess }, rng);
  }, g.setup(ids, createRng(1)));

test("odsłona i stan po podliczeniu są takie same bez względu na to, kto odpowiedział „Tak”", () => {
  const ids = ["A", "B", "C", "D"];
  const [first, ...rest] = [["A", "B"], ["C", "D"], ["D", "A"]].map((yes) => play(ids, yes, [2, 2, 1, 0]));
  for (const s of rest) {
    expect(s).toEqual(first);
    for (const id of [...ids, ""]) expect(JSON.stringify(g.playerView(s, id))).toBe(JSON.stringify(g.playerView(first, id)));
  }
});

test("typ za niski i za wysoki o jeden dają po punkcie, pas daje zero także przy odsłonie", () => {
  const s = play(["A", "B", "C", "D", "E"], ["A", "B"], [1, 3, 2, null, 4]);
  expect(s.result).toEqual({ yes: 2, count: 4 });
  expect(s.scores).toEqual({ A: 1, B: 1, C: 2, D: 0, E: 0 });
  expect(g.playerView(s, "D")).toMatchObject({ mine: null, earned: 0 });
});

test("sześć rund bez powtórek, każda czysta, a remis na szczycie daje wspólne miejsce bez zwycięzcy", () => {
  let s = start();
  const seen = new Set<string>();
  for (let round = 1; round <= 6; round++) {
    expect(g.playerView(s, "A")).toMatchObject({ round, mine: null, result: null });
    seen.add((g.playerView(s, "") as { prompt: string }).prompt);
    for (const id of ["A", "B", "C"]) s = g.applyMove(s, id, { type: "vote", round, yes: false, guess: id === "C" ? 3 : 0 }, rng);
    expect(g.isOver(s)).toBeNull();
    for (const id of ["A", "B", "C"]) {
      expect(g.validateMove(s, id, { type: "pass", round })).toBe(false);
      s = g.applyMove(s, id, g.timeoutMove!(s, id, rng), rng);
    }
  }
  expect(seen.size).toBe(6);
  expect(g.waitingFor(s)).toEqual([]);
  expect(s.scores).toEqual({ A: 12, B: 12, C: 0 });
  expect(g.isOver(s)).toMatchObject({ places: { A: 1, B: 1, C: 3 } });
  expect(g.isOver(s)?.winner).toBeUndefined();
});

/** Wszystkie pytania, jakie wypadają w danym trybie w wielu partiach. */
const drawn = (mode?: string) =>
  new Set(Array.from({ length: 300 }, (_, seed) => g.setup(["A", "B", "C"], createRng(seed), mode).prompts).flat());

test("tryby Normalne (domyślny) i 18+ mają osobne pule bez wspólnych pytań", () => {
  expect(g.modes?.map((m) => m.id)).toEqual(["normalne", "dorosli"]);
  expect(g.modes?.filter((m) => m.default).map((m) => m.id)).toEqual(["normalne"]);
  const normal = drawn("normalne");
  const adult = drawn("dorosli");
  expect(normal.size).toBe(24);
  expect(adult.size).toBe(60);
  expect([...normal].filter((p) => adult.has(p))).toEqual([]);
});

test("bez trybu i z nieznanym trybem grają pytania normalne", () => {
  const normal = drawn("normalne");
  for (const mode of [undefined, "nieznany"]) expect(drawn(mode)).toEqual(normal);
});

test("partia 18+ ma sześć różnych pytań", () => {
  for (let seed = 0; seed < 50; seed++) {
    const { prompts } = g.setup(["A", "B", "C"], createRng(seed), "dorosli");
    expect(new Set(prompts).size).toBe(6);
  }
});

test("po wyjściu trzeciej osoby partia kończy się z dotychczasowymi punktami, a niedokończona runda przepada", () => {
  let s = start();
  for (const id of ["A", "B", "C"]) s = g.applyMove(s, id, vote(true, 3), rng);
  for (const id of ["A", "B", "C"]) s = g.applyMove(s, id, { type: "next", round: 1 }, rng);
  s = g.applyMove(s, "A", { ...vote(true, 1), round: 2 }, rng);
  s = g.leave!(s, "C", rng);
  expect(s).toMatchObject({ phase: "over", result: null, votes: {}, scores: { A: 2, B: 2, C: 2 } });
  expect(g.waitingFor(s)).toEqual([]);
  expect(g.isOver(s)?.ranking).toHaveLength(3);
});

test("trzecia osoba wychodzi po oddaniu głosu: runda się odsłania, a po niej jest koniec", () => {
  let s = start();
  for (const id of ["A", "C"]) s = g.applyMove(s, id, vote(true, 3), rng);
  s = g.leave!(s, "C", rng);
  expect(g.waitingFor(s)).toEqual(["B"]);
  s = g.applyMove(s, "B", vote(true, 2), rng);
  expect(s).toMatchObject({ phase: "reveal", result: { yes: 3, count: 3 } });
  expect(g.waitingFor(s)).toEqual(["A", "B"]);
  for (const id of ["A", "B"]) s = g.applyMove(s, id, { type: "next", round: 1 }, rng);
  expect(s).toMatchObject({ phase: "over", round: 1, result: { yes: 3 } });
});

test("we czworo jedno wyjście nic nie kończy, a kto wrócił, gra od następnej rundy", () => {
  let s = g.setup(["A", "B", "C", "D"], createRng(1));
  for (const id of ["A", "B", "C"]) s = g.applyMove(s, id, vote(false, 0), rng);
  s = g.leave!(s, "D", rng);
  expect(s).toMatchObject({ phase: "reveal", result: { yes: 0, count: 3 } });
  s = g.rejoin!(s, "D");
  expect(g.waitingFor(s)).toEqual(["A", "B", "C"]);
  for (const id of ["A", "B", "C"]) s = g.applyMove(s, id, { type: "next", round: 1 }, rng);
  expect(s).toMatchObject({ phase: "vote", round: 2 });
  expect(g.waitingFor(s)).toEqual(["A", "B", "C", "D"]);
});

// Zasady przed implementacją (§23):
// - 3-6 osób, po 6 kart, 2 obiegi losowej kolejności, bez powtórzeń,
// - 40 s na równoczesne odpowiedzi, potem losowe karty z rąk spóźnionych,
// - sędzia odkrywa odpowiedzi po jednej, najwyżej 20 s na krok, po czasie robi to serwer,
// - teksty widzi tylko sędzia i tylko odkryte, reszta słucha i zna sam numer karty,
// - 30 s na jedną anonimową decyzję sędziego, po czasie nikt nie punktuje,
// - 8 s odsłony także w finale, dobór po odsłonie, remis bez zwycięzcy,
// - tylko własna ręka i wybór, publicznie tylko autor wygranej odpowiedzi,
// - ruchy dotyczą bieżącej rundy, zegar nie ufa danym klienta,
// - dwie osobne talie do wyboru: Oryginalna (domyślna) i Talia AI, karty się nie mieszają,
// - w Talii AI część pytań to zdania z jedną luką, w którą wchodzi odpowiedź.
import { describe, expect, test } from "vitest";
import { createRng, resultWinners, type MoveContext } from "./core.ts";
import { bezFiltra as game, type State, type Move } from "./bez-filtra.ts";
import { ANSWERS, DECKS, fillGap, GAP, PROMPTS } from "./bez-filtra-deck.ts";

const A = "Ala", B = "Bartek", C = "Celina";
const seats = [A, B, C, "Darek", "Ela", "Filip"];
const clock = { source: "timeout" } as const;
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const setup = (n = 3, seed = 41): State => game.setup(seats.slice(0, n), createRng(seed));
const judge = (s: State): string => s.players[(s.round - 1) % s.players.length];
const submit = (s: State, p: string, index = 0): Move =>
  ({ type: "submit", round: s.round, cardId: s.hands[p][index] });
const pick = (s: State, slot = 1): Move => ({ type: "pick", round: s.round, slot });
const next = (s: State, step = s.opened): Move => ({ type: "next", round: s.round, step });
const advance = (s: State): Move => ({ type: "advance", round: s.round });

function send(s: State, p: string, move: Move, context?: MoveContext): State {
  expect(game.validateMove(s, p, move, context)).toBe(true);
  const old = copy(s);
  const seed = s.round * 100 + game.waitingFor(s).length;
  const after = game.applyMove(s, p, move, createRng(seed));
  expect(s).toStrictEqual(old);
  expect(after).not.toBe(s);
  expect(copy(after)).toStrictEqual(after);
  expect(game.applyMove(copy(old), p, move, createRng(seed))).toStrictEqual(after);
  return after;
}

function submitAll(s: State): State {
  for (const p of game.waitingFor(s)) s = send(s, p, submit(s, p));
  return s;
}

/** Wszystkie odpowiedzi odkryte i przeczytane, sędzia może wybierać. */
function ballot(s: State): State {
  s = submitAll(s);
  while (s.phase === "read") s = send(s, judge(s), next(s));
  return s;
}

function verdict(s: State, winner: string): State {
  const b = ballot(s);
  const slot = b.ballot.findIndex(({ player }: { player: string }) => player === winner) + 1;
  return send(b, judge(b), pick(b, slot));
}

function expire(s: State): State {
  const [p] = game.waitingFor(s);
  return send(s, p, game.timeoutMove!(s, p, createRng(17)), clock);
}

test("Bez filtra dla 3-6 osób, zwykłe wyjście kończy grę w pokoju", () => {
  expect(game).toMatchObject({ id: "bez-filtra", name: "Bez filtra", minPlayers: 3, maxPlayers: 6 });
  for (const key of ["record", "live", "leave", "rejoin"]) expect(game[key as keyof typeof game]).toBeUndefined();
  expect(game.isOver(setup())).toBeNull();
});

test("seed odtwarza miejsca, pytanie i ręce, inne seedy zmieniają losowanie", () => {
  expect(setup()).toStrictEqual(setup());
  const games = Array.from({ length: 10 }, (_, i) => setup(6, i));
  for (const key of ["players", "promptId", "hands"] as const)
    expect(new Set(games.map(s => JSON.stringify(s[key]))).size).toBeGreaterThan(1);
});

test.each([3, 6])("%i miejsc: dwa obiegi, wspólny zegar, dobór bez powtórzeń także po finale", n => {
  let s = setup(n);
  const order: string[] = [...s.players];
  expect([...order].sort()).toEqual(seats.slice(0, n).sort());
  expect(s.scores).toEqual(Object.fromEntries(order.map(p => [p, 0])));
  const prompts = new Set<string>(), cards = new Set<string>(), keys = new Set<string>();
  function phase(name: string, seconds: number) {
    expect(game.isOver(s)).toBeNull();
    expect(s.phase).toBe(name);
    const turn = game.turn!(s);
    expect(turn.seconds).toBe(seconds);
    expect(keys.has(turn.key)).toBe(false);
    keys.add(turn.key);
    return turn;
  }
  for (const p of order) {
    expect(s.hands[p]).toHaveLength(6);
    for (const id of s.hands[p]) cards.add(id);
  }
  expect(cards.size).toBe(6 * n);
  for (let r = 1; r <= 2 * n; r++) {
    const j = order[(r - 1) % n];
    expect(s.round).toBe(r);
    expect(s.players).toEqual(order);
    prompts.add(s.promptId);
    const turn = phase("submit", 40);
    const waiting = order.filter(p => p !== j);
    const hands = copy(s.hands);
    while (waiting.length) {
      expect(game.waitingFor(s)).toEqual(waiting);
      expect(game.turn!(s)).toEqual(turn);
      const p = waiting.pop()!;
      s = send(s, p, submit(s, p));
      expect(s.hands[p]).toEqual(hands[p].slice(1));
    }
    for (let step = 0; step < n; step++) {
      phase("read", 20);
      expect(s.opened).toBe(step);
      expect(game.waitingFor(s)).toEqual([j]);
      s = send(s, j, next(s));
    }
    phase("pick", 30);
    expect(game.waitingFor(s)).toEqual([j]);
    expect(s.ballot).toHaveLength(n - 1);
    for (const p of order.filter(p => p !== j))
      expect(s.ballot).toContainEqual({ player: p, cardId: hands[p][0] });
    const first = s.ballot[0].player;
    const scores = { ...s.scores, [first]: s.scores[first] + 1 };
    s = send(s, j, pick(s));
    phase("reveal", 8);
    expect(s.scores).toEqual(scores);
    expect(game.waitingFor(s)).toEqual([j]);
    s = send(s, j, advance(s));
    expect(s.hands[j]).toEqual(hands[j]);
    for (const p of order) {
      expect(s.hands[p]).toHaveLength(6);
      expect(s.hands[p]).toEqual(expect.arrayContaining(hands[p].slice(1)));
      for (const id of s.hands[p]) cards.add(id);
    }
    expect(cards.size).toBe(6 * n + r * (n - 1));
  }
  expect(prompts.size).toBe(2 * n);
  for (const id of prompts) expect(Object.hasOwn(PROMPTS, id)).toBe(true);
  for (const id of cards) expect(Object.hasOwn(ANSWERS, id)).toBe(true);
  expect(game.isOver(s)).not.toBeNull();
  expect(game.waitingFor(s)).toEqual([]);
  expect(game.validateMove(s, order.at(-1)!, advance(s))).toBe(false);
});

test.each(seats)("każdy może wygrać: %s, dalsze miejsca są wspólne", winner => {
  let s = setup(6);
  for (let i = 0; i < 12; i++) {
    const j = judge(s);
    s = j === winner ? expire(ballot(s)) : verdict(s, winner);
    s = send(s, j, advance(s));
  }
  expect(s.scores[winner]).toBe(10);
  const result = game.isOver(s)!;
  expect(result.winner).toBe(winner);
  expect(result.ranking![0]).toBe(winner);
  expect([...result.ranking!].sort()).toEqual(seats);
  expect(result.places).toEqual(Object.fromEntries(seats.map(p => [p, p === winner ? 1 : 2])));
});

test("2:2:1 po braku ostatniego werdyktu daje miejsca 1, 1, 3 bez wygranej", () => {
  let s = setup();
  const [a, b, c] = s.players;
  for (const winner of [b, a, b, c, a]) s = expire(verdict(s, winner));
  s = expire(ballot(s));
  expect(game.isOver(s)).toBeNull();
  const result = game.isOver(expire(s))!;
  expect(resultWinners(result)).toEqual([]);
  expect(result.places).toEqual({ [a]: 1, [b]: 1, [c]: 3 });
  expect(result.ranking![2]).toBe(c);
});

test("zegar losuje z całej własnej ręki i zachowuje wcześniejsze zgłoszenie", () => {
  let s = setup();
  const [a, b] = game.waitingFor(s);
  const cardId = s.hands[a][0];
  s = send(s, a, submit(s, a));
  const moves = Array.from({ length: 100 }, (_, seed) => game.timeoutMove!(s, b, createRng(seed)));
  expect(moves).toEqual(expect.arrayContaining(Array.from({ length: 6 }, (_, i) => submit(s, b, i))));
  expect(expire(s).ballot).toContainEqual({ player: a, cardId });
});

test.each([3, 6])("%i osób: same limity kończą partię bez punktów", n => {
  let s = setup(n);
  for (let r = 1; r <= 2 * n; r++) {
    for (let i = 1; i < n; i++) s = expire(s);
    for (let step = 0; step < n; step++) {
      expect(s).toMatchObject({ phase: "read", opened: step });
      s = expire(s);
    }
    expect(s.phase).toBe("pick");
    s = expire(s);
    expect(s.phase).toBe("reveal");
    expect(Object.values(s.scores)).toEqual(Array(n).fill(0));
    s = expire(s);
  }
  expect(game.waitingFor(s)).toEqual([]);
  expect(game.isOver(s)?.ranking).toHaveLength(n);
  expect(resultWinners(game.isOver(s))).toEqual([]);
});

describe("walidacja", () => {
  const s = setup();
  const [a, b] = game.waitingFor(s);
  const j = judge(s);
  const first = send(s, a, submit(s, a));
  const read = submitAll(s);
  const half = send(read, j, next(read));
  const vote = ballot(s);
  const reveal = send(vote, j, pick(vote));
  const later = expire(reveal);

  test.each([
    null, {}, "submit", { type: "submit", cardId: "a001" },
    { type: "submit", round: 1, cardId: 1 }, { type: "submit", round: 1, cardId: "a".repeat(1000) },
    { type: "pick", round: 1 }, { type: "pick", round: 1, slot: 1.5 },
    { type: "pick", round: "1", slot: 1 }, { type: "advance", round: 0 },
    { type: "next", round: 1 }, { type: "next", round: 1, step: -1 }, { type: "next", round: 1, step: 6 },
    { type: "next", round: 1, step: 0.5 }, { type: "advance", round: 1.2 }, { type: "advance", round: 13 }, { type: "pass", round: 1 },
  ])("schemat odrzuca %j", raw => expect(game.moveSchema.safeParse(raw).success).toBe(false));

  test.each<[string, State, string, Move]>([
    ["obcy", s, "Gość", submit(s, a)],
    ["sędzia nie odpowiada", s, j, submit(s, j)],
    ["cudza karta", s, a, submit(s, b)],
    ["karta spoza talii", s, a, { type: "submit", round: 1, cardId: "a999" }],
    ["druga odpowiedź", first, a, submit(first, a)],
    ["za wczesny werdykt", first, j, pick(first)],
    ["odkrycie przed kompletem", first, j, next(first)],
    ["odpowiedź w trakcie czytania", read, a, submit(read, a)],
    ["tylko sędzia odkrywa", read, a, next(read)],
    ["odkrycie z wyprzedzeniem", read, j, next(read, 1)],
    ["podwójne dotknięcie nie odkrywa drugiej", half, j, next(read)],
    ["werdykt przed przeczytaniem", half, j, pick(half)],
    ["pominięcie czytania", read, j, advance(read)],
    ["odkrycie po przeczytaniu", vote, j, next(vote)],
    ["odkrycie ze starej rundy", submitAll(later), a, next(read)],
    ["odpowiedź po zamknięciu", vote, a, submit(vote, a)],
    ["tylko sędzia wybiera", vote, a, pick(vote)],
    ["przed pierwszą", vote, j, pick(vote, 0)],
    ["za ostatnią", vote, j, pick(vote, 3)],
    ["pominięcie wyboru", vote, j, advance(vote)],
    ["ponowny wybór", reveal, j, pick(reveal)],
    ["tylko sędzia przechodzi dalej", reveal, a, advance(reveal)],
    ["stare zgłoszenie", later, j, submit(s, j)],
    ["stary werdykt", ballot(later), a, pick(vote)],
    ["stara odsłona", expire(ballot(later)), a, advance(reveal)],
  ])("%s", (_, state, p, move) => expect(game.validateMove(state, p, move)).toBe(false));

  test("obie skrajne karty i numery przechodzą schemat i walidację", () => {
    for (const i of [0, 5]) expect(game.validateMove(s, a, game.moveSchema.parse(submit(s, a, i)))).toBe(true);
    for (const slot of [1, 2]) expect(game.validateMove(vote, j, game.moveSchema.parse(pick(vote, slot)))).toBe(true);
  });

  test("krok czytania przechodzi schemat i walidację, zegar odkrywa następną kartę", () => {
    expect(game.validateMove(read, j, game.moveSchema.parse(next(read)))).toBe(true);
    expect(game.timeoutMove!(half, j, createRng(1))).toEqual({ type: "next", round: 1, step: 1 });
    expect(half.ballot).toEqual(read.ballot);
  });

  test("brak werdyktu tylko z zegara sędziego, source w JSON nie daje uprawnień", () => {
    const miss = game.timeoutMove!(vote, j, createRng(1));
    expect(miss).toEqual({ type: "miss", round: 1 });
    expect(game.validateMove(vote, j, miss)).toBe(false);
    const forged = { ...miss, ...clock };
    expect(game.validateMove(vote, j, forged, { source: "client" })).toBe(false);
    expect(game.validateMove(vote, a, miss, clock)).toBe(false);
    expect(game.validateMove(reveal, j, miss, clock)).toBe(false);
    expect(game.validateMove(half, j, miss, clock)).toBe(false);
    expect(game.validateMove(ballot(later), a, miss, clock)).toBe(false);
  });
});

test("kolejność odpowiedzi zależy od rng i pozostaje zapisana", () => {
  const s = setup(6);
  const [last, ...rest] = game.waitingFor(s);
  const partial = rest.reduce((state: State, p: string) => send(state, p, submit(state, p)), s);
  const orders = Array.from({ length: 10 }, (_, i) =>
    game.applyMove(partial, last, submit(partial, last), createRng(i)).ballot);
  expect(new Set(orders.map(order => JSON.stringify(order))).size).toBeGreaterThan(1);
});

test("widoki po zapisie: teksty odkrywa tylko sędzia, reszta widzi dopiero zwycięską parę i jej autora", () => {
  let s = setup(6);
  const viewers = ["", "Gość", ...s.players];
  const wire = (state: State, p: string) => copy(game.playerView(state, p));
  function check(count: number, answers: string[] = [], winner: string | null = null, slot: number | null = null) {
    // Do werdyktu teksty dostaje wyłącznie sędzia.
    const secret = s.phase === "read" || s.phase === "pick";
    expect(s.submitted[""]).toBeUndefined();
    const publicView = {
      players: s.players, judge: judge(s), scores: s.scores, round: s.round, phase: s.phase,
      prompt: PROMPTS[s.promptId], count, opened: s.opened, winner, slot,
    };
    for (const p of viewers) {
      const expected = { ...publicView, answers: secret && p !== judge(s) ? [] : answers, hand: s.hands[p] ?? [], submitted: s.submitted[p] ?? null };
      expect(wire(s, p)).toStrictEqual(expected);
      expect(wire(copy(s), p)).toStrictEqual(expected);
    }
  }
  check(0);
  const waiting = game.waitingFor(s);
  for (const [i, p] of waiting.entries()) {
    const id = s.hands[p][0];
    s = send(s, p, submit(s, p));
    expect(s.submitted[p]).toBe(id);
    if (i < 4) check(i + 1);
  }
  const texts = s.ballot.map(({ cardId }: { cardId: string }) => ANSWERS[cardId]);
  for (let step = 0; step < 6; step++) {
    expect(s).toMatchObject({ phase: "read", opened: step });
    check(5, texts.slice(0, step));
    for (const p of viewers) {
      const seen = JSON.stringify(game.playerView(s, p));
      const open = p === judge(s) ? step : 0;
      for (const { cardId } of s.ballot.slice(open)) {
        expect(seen).not.toContain(ANSWERS[cardId]);
        if (s.submitted[p] !== cardId) expect(seen).not.toContain(`"${cardId}"`);
      }
    }
    s = expire(s);
  }
  expect(s.phase).toBe("pick");
  check(5, texts);
  const vote = s;
  s = expire(vote);
  check(5);
  const { player, cardId } = vote.ballot[4];
  s = send(vote, judge(vote), pick(vote, 5));
  check(5, [ANSWERS[cardId]], player, 5);
  s = expire(s);
  check(0);
  for (let r = 2; r < 12; r++) s = expire(expire(ballot(s)));
  s = ballot(s);
  const last = s.ballot[0];
  s = expire(send(s, judge(s), pick(s)));
  expect(game.isOver(s)).not.toBeNull();
  check(5, [ANSWERS[last.cardId]], last.player, 1);
});

test("dwie talie do wyboru: Oryginalna domyślna i Talia AI", () => {
  expect(game.modes?.map(m => [m.id, m.name])).toEqual([["oryginalna", "Oryginalna"], ["ai", "Talia AI"]]);
  expect(game.modes?.filter(m => m.default).map(m => m.id)).toEqual(["oryginalna"]);
});

test.each([[undefined, "oryginalna"], ["nieznana", "oryginalna"], ["oryginalna", "oryginalna"], ["ai", "ai"]] as const)(
  "tryb %s rozdaje całą talię %s i ani jednej karty z drugiej", (mode, deck) => {
    const s = game.setup(seats, createRng(5), mode);
    expect([s.promptId, ...s.prompts].sort()).toEqual(Object.keys(DECKS[deck].prompts).sort());
    expect([...Object.values(s.hands).flat(), ...s.answers].sort()).toEqual(Object.keys(DECKS[deck].answers).sort());
  });

test("talie mają trwałe, rozłączne klucze i unikalne teksty bez luk", () => {
  const ids = (prefix: string, from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => prefix + String(from + i).padStart(3, "0"));
  expect(Object.keys(DECKS.oryginalna.prompts).sort()).toEqual(ids("p", 1, 40));
  expect(Object.keys(DECKS.oryginalna.answers).sort()).toEqual(ids("a", 1, 120));
  expect(Object.keys(DECKS.ai.prompts).sort()).toEqual(ids("p", 41, 120));
  expect(Object.keys(DECKS.ai.answers).sort()).toEqual(ids("a", 121, 270));
  const seen = new Set<string>();
  for (const deck of [PROMPTS, ANSWERS]) {
    for (const [id, text] of Object.entries(deck)) {
      expect(text.split(GAP).length - 1, text).toBe(deck === PROMPTS && id >= "p091" ? 1 : 0);
      expect(text.replace(GAP, "")).not.toMatch(/_|\.{3}|…|—/);
      // Dłuższa odpowiedź nie zmieści się na karcie przy 360 px.
      expect(text.length, text).toBeLessThanOrEqual(deck === ANSWERS ? 69 : 76);
      const key = text.normalize("NFKC").toLocaleLowerCase("pl").replace(/[^\p{L}\p{N}]/gu, "");
      expect(key).not.toBe("");
      expect(seen.has(key), text).toBe(false);
      seen.add(key);
    }
  }
});

test.each([
  ["Polak, Niemiec i ____ wchodzą do baru.", "Goły wujek.", "Polak, Niemiec i goły wujek wchodzą do baru."],
  ["Halo, 112? ____. Tak, znowu.", "Goły wujek.", "Halo, 112? Goły wujek. Tak, znowu."],
  ["Napis: „____. Było warto”.", "Kiła.", "Napis: „Kiła. Było warto”."],
  ["____. Tylko to.", "Święty spokój.", "Święty spokój. Tylko to."],
  ["Ja i ____.", "Cisza po pytaniu „doszłaś?”.", "Ja i cisza po pytaniu „doszłaś?”."],
])("luka: %s + %s", (prompt, answer, full) => expect(fillGap(prompt, answer)!.join("")).toBe(full));

test("pytanie bez luki zostaje pytaniem", () => expect(fillGap(PROMPTS.p001, ANSWERS.a001)).toBeNull());

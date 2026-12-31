import { describe, expect, test } from "vitest";
import { createRng, type MoveContext, type PlayerId, renameId } from "./core.ts";
import { czolko as game, KIM, KIM_ROUNDS, KIM_SECONDS, type Move, type State, type View } from "./czolko.ts";
import { DECKS } from "./czolko-dane.ts";

// Testy napisane przed implementacją. Tryb „Kim jestem?” (ZASADY-GIER §21).

const NAMES = ["ania", "bartek", "celina", "darek", "ewa", "filip"];
const TIMEOUT: MoveContext = { source: "timeout" };
type Unstamped<M> = M extends Move ? Omit<M, "nonce" | "turn"> : never;
type Plain = Unstamped<Move>;

const start = (n = 4, seed = 1) => game.setup(NAMES.slice(0, n), createRng(seed), KIM);
const view = (s: State, p = "") => game.playerView(s, p) as View;
const asker = (s: State) => view(s).guesser;
const clicker = (s: State) => view(s).clicker!;
const stamp = (s: State, move: Plain) => ({ nonce: s.nonce, turn: s.turn, ...move }) as Move;
const can = (s: State, p: PlayerId, move: Plain, context?: MoveContext) => game.validateMove(s, p, stamp(s, move), context);
function send(s: State, p: PlayerId, move: Plain, context?: MoveContext): State {
  expect(can(s, p, move, context), `${p}: ${JSON.stringify(move)}`).toBe(true);
  const before = JSON.stringify(s);
  const next = game.applyMove(s, p, stamp(s, move), createRng(7));
  expect(JSON.stringify(s)).toBe(before);
  return next;
}
const pass = (s: State) => send(s, clicker(s), { type: "pass" });
const hit = (s: State) => send(s, clicker(s), { type: "hit" });
const quit = (s: State) => send(s, asker(s), { type: "quit" });
const clock = (s: State) => send(s, asker(s), { type: "end" }, TIMEOUT);
/** Osoby od `from` w kolejności miejsc. */
const from = (s: State, p: PlayerId) => [...s.players.slice(s.players.indexOf(p)), ...s.players.slice(0, s.players.indexOf(p))];

describe("start", () => {
  test("każdy ma inne hasło z talii ogólnej, a zaczyna losowa osoba", () => {
    const s = start(6);
    const words = Object.values(view(hit(s), "").kim!.words);
    expect(words).toHaveLength(6);
    const all = NAMES.map((p) => view(s, p === NAMES[0] ? NAMES[1] : NAMES[0]).kim!.words[p]);
    expect(new Set(all).size).toBe(6);
    for (const word of all) expect(DECKS.ogolne).toContain(word);
    expect(new Set(Array.from({ length: 40 }, (_, seed) => asker(start(4, seed)))).size).toBe(4);
  });
  test("czekamy na pytającego, limit to 60 s", () => {
    const s = start();
    expect(game.waitingFor(s)).toEqual([asker(s)]);
    expect([KIM_SECONDS, game.turn!(s).seconds]).toEqual([60, 60]);
    expect(game.isOver(s)).toBeNull();
  });
});

test("piętnaście osób: każdy ma inne hasło, widzi czternaście cudzych i nie widzi swojego", () => {
  const people = Array.from({ length: 15 }, (_, i) => `osoba${i}`);
  let s = game.setup(people, createRng(3), KIM);
  for (const p of people) {
    const { words } = view(s, p).kim!;
    expect(words[p]).toBeNull();
    expect(new Set(Object.values(words).filter(Boolean)).size).toBe(14);
  }
  const order = from(s, asker(s));
  for (const p of order) {
    expect(asker(s)).toBe(p);
    s = pass(s);
  }
  expect(asker(s)).toBe(order[0]);
  for (let i = 0; i < 15; i++) s = hit(s);
  expect(game.isOver(s)?.winner).toBe(order[0]);
  expect(order.map((p) => view(s).totals[p])).toEqual(Array.from({ length: 15 }, (_, i) => 15 - i));
});

describe("kolejka", () => {
  test("po „Dalej” i po czasie pyta następna osoba", () => {
    let s = start();
    const order = from(s, asker(s));
    for (let i = 1; i <= 8; i++) {
      s = i % 2 ? pass(s) : clock(s);
      expect(asker(s)).toBe(order[i % 4]);
    }
  });
  test("klika tylko osoba po pytającym, a poddać się może tylko pytający", () => {
    const s = start();
    const [a, b, c, d] = from(s, asker(s));
    for (const type of ["pass", "hit"] as const) expect([a, b, c, d, "", "obcy"].map((p) => can(s, p, { type }))).toEqual([false, true, false, false, false, false]);
    expect([a, b, c, "", "obcy"].map((p) => can(s, p, { type: "quit" }))).toEqual([true, false, false, false, false]);
    expect(can(s, a, { type: "end" })).toBe(false);
  });
  test("przyciski przejmie inna osoba, ale nigdy pytający", () => {
    const s = start();
    const [a, b, c] = from(s, asker(s));
    expect([a, b, c, ""].map((p) => can(s, p, { type: "take" }))).toEqual([false, false, true, false]);
    expect(clicker(send(s, c, { type: "take" }))).toBe(c);
  });
  test("ruchy innych trybów i spóźnione odpadają", () => {
    const s = start();
    const old = stamp(s, { type: "pass" });
    const other: Plain[] = [{ type: "start" }, { type: "mark", index: 0, hit: true }, { type: "undo", index: 0 }, { type: "next" }, { type: "fix", index: 0, hit: true }, { type: "best", player: NAMES[0] }];
    for (const p of NAMES) for (const move of other) expect(can(s, p, move, TIMEOUT)).toBe(false);
    const next = pass(s);
    for (const p of NAMES) expect(game.validateMove(next, p, old)).toBe(false);
  });
  test("w zwykłym trybie nie ma ruchów „Kim jestem?”", () => {
    let s = game.setup(NAMES.slice(0, 3), createRng(1));
    s = send(s, NAMES[0], { type: "start" });
    for (const p of NAMES) for (const type of ["pass", "hit", "quit", "back"] as const) expect(can(s, p, { type }, TIMEOUT)).toBe(false);
  });
});

describe("zgadywanie i punkty", () => {
  test("gra trwa, aż zgadną wszyscy: 4, 3, 2, 1", () => {
    let s = start();
    const order = from(s, asker(s));
    for (let i = 0; i < 4; i++) {
      expect(game.isOver(s)).toBeNull();
      expect(asker(s)).toBe(order[i]);
      s = hit(s);
    }
    expect(view(s).phase).toBe("over");
    expect(order.map((p) => view(s).totals[p])).toEqual([4, 3, 2, 1]);
    expect(game.isOver(s)).toMatchObject({ winner: order[0], ranking: order });
    expect(order.map((p) => game.places!(s)[p])).toEqual([1, 2, 3, 4]);
    expect(game.waitingFor(s)).toEqual([]);
  });
  test("kto zgadł, nie ma już kolejek, ale dalej klika", () => {
    let s = start(3);
    const [a, b, c] = from(s, asker(s));
    s = hit(s);
    s = pass(s);
    expect([asker(s), clicker(s)]).toEqual([c, a]);
    s = pass(s);
    expect(asker(s)).toBe(b);
  });
  test("ostatnia osoba pyta dalej, aż zgadnie", () => {
    let s = hit(hit(start(3)));
    const last = asker(s);
    for (let i = 0; i < 5; i++) s = pass(s);
    expect(asker(s)).toBe(last);
    expect(view(hit(s)).totals[last]).toBe(1);
  });
  test("poddanie się: 0 pkt, a kolejność punktów reszty się nie zmienia", () => {
    let s = start(3);
    const [a, b, c] = from(s, asker(s));
    s = hit(hit(quit(s)));
    expect([a, b, c].map((p) => view(s).totals[p])).toEqual([0, 3, 2]);
    expect(game.isOver(s)!.winner).toBe(b);
  });
  test("wszyscy się poddali: remis bez zwycięzcy", () => {
    const s = quit(quit(quit(start(3))));
    expect(game.isOver(s)!.winner).toBeUndefined();
    expect(Object.values(game.places!(s))).toEqual([1, 1, 1]);
  });
  test("sam zegar kończy partię po limicie kolejek", () => {
    let s = start(3);
    let steps = 0;
    for (; !game.isOver(s); steps++) s = clock(s);
    expect(steps).toBe(3 * KIM_ROUNDS);
  });
});

describe("cofanie", () => {
  test.each(["pass", "hit"] as const)("%s cofa tylko ten, kto kliknął, i tylko raz", (type) => {
    const s = start();
    const [a, b, c] = from(s, asker(s));
    const done = send(s, b, { type });
    expect([a, b, c, ""].map((p) => can(done, p, { type: "back" }))).toEqual([false, true, false, false]);
    const back = send(done, b, { type: "back" });
    expect([asker(back), clicker(back), view(back).totals[a]]).toEqual([a, b, 0]);
    expect(can(back, b, { type: "back" })).toBe(false);
    expect(game.turn!(back).key).not.toBe(game.turn!(s).key);
  });
  test("czas, poddanie się i wyjście zamykają możliwość cofnięcia", () => {
    const s = hit(start());
    const by = NAMES.find((p) => can(s, p, { type: "back" }))!;
    const other = s.players.find((p) => p !== by && p !== asker(s))!;
    expect(can(clock(s), by, { type: "back" })).toBe(false);
    expect(can(quit(s), by, { type: "back" })).toBe(false);
    expect(can(game.leave!(s, other, createRng(1)), by, { type: "back" })).toBe(false);
  });
});

describe("widoki", () => {
  const own = (s: State, p: PlayerId) => view(s, p).kim!.words[p];
  const secret = (s: State, p: PlayerId) => view(s, s.players.find((q) => q !== p)!).kim!.words[p]!;
  test("nikt nie dostaje własnego hasła, a cudze widzi", () => {
    const s = start();
    for (const p of s.players) {
      expect(own(s, p)).toBeNull();
      expect(JSON.stringify(view(s, p))).not.toContain(JSON.stringify(secret(s, p)));
      expect(Object.values(view(s, p).kim!.words).filter(Boolean)).toHaveLength(3);
    }
  });
  test("obserwator nie widzi haseł osób, które zgadują", () => {
    expect(Object.values(view(start()).kim!.words)).toEqual([null, null, null, null]);
  });
  test("zgadnięte hasło właściciel widzi dopiero, gdy nie da się go cofnąć", () => {
    const s = start();
    const a = asker(s);
    const done = hit(s);
    expect(view(done, a).kim!.solved).toEqual([a]);
    for (const p of [a, ""]) expect(view(done, p).kim!.words[a]).toBeNull();
    for (const p of [a, ""]) expect(view(pass(done), p).kim!.words[a]).toBe(secret(s, a));
  });
  test("po poddaniu się hasło widać od razu, a po końcu widać wszystkie", () => {
    const s = start(3);
    const a = asker(s);
    expect(own(quit(s), a)).toBe(secret(s, a));
    expect(Object.values(view(hit(hit(hit(s)))).kim!.words)).not.toContain(null);
  });
  test("widok mówi, kto może cofnąć, tylko tej osobie", () => {
    const s = start();
    const by = clicker(s);
    const done = pass(s);
    for (const p of [...s.players, ""]) expect(view(done, p).kim!.canBack).toBe(p === by);
  });
});

describe("wyjście i powrót", () => {
  const leave = (s: State, p: PlayerId) => game.leave!(s, p, createRng(3));
  test("wychodzi pytający: pyta następna osoba, a klika kolejna", () => {
    const s = start();
    const [a, b, c] = from(s, asker(s));
    const left = leave(s, a);
    expect([asker(left), clicker(left)]).toEqual([b, c]);
  });
  test("wychodzi klikający: pytanie trwa, zegar też", () => {
    const s = start();
    const [a, b, c] = from(s, asker(s));
    const left = leave(s, b);
    expect([asker(left), clicker(left)]).toEqual([a, c]);
    expect(game.turn!(left)).toEqual(game.turn!(s));
  });
  test("wychodzi ostatni zgadujący: koniec, bez niego w wynikach", () => {
    const s = hit(hit(start(3)));
    const last = asker(s);
    const left = leave(s, last);
    expect(view(left).phase).toBe("over");
    expect(game.isOver(left)!.ranking).toHaveLength(2);
    expect(game.places!(left)).not.toHaveProperty(last);
  });
  test("powrót oddaje kolejki i dalej ukrywa własne hasło, także pod nowym id", () => {
    const s = start();
    const [a, b, c, d] = from(s, asker(s));
    let back = game.rejoin!(renameId(leave(s, a), a, "nowe"), "nowe");
    expect(view(back, "nowe").kim!.words.nowe).toBeNull();
    for (const p of [b, c, d]) {
      expect(asker(back)).toBe(p);
      back = pass(back);
    }
    expect(asker(back)).toBe("nowe");
  });
});

test("stan przeżywa zapis, a po końcu żaden ruch nie przechodzi", () => {
  const s = hit(start(3));
  expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  const over = hit(hit(s));
  for (const p of over.players) for (const type of ["pass", "hit", "quit", "back", "take", "end"] as const) expect(can(over, p, { type }, TIMEOUT)).toBe(false);
});

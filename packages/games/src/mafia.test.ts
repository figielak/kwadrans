// Role i tajność, równoczesna noc, ochrona i sprawdzenie, głosowanie z dogrywką, oba zakończenia, bezczynność, wyjścia i powroty.
import { describe, expect, test } from "vitest";
import { createRng, type GameResult, renameId } from "./core.ts";
import { type Action, ACTIONS, bestNose, cardCount, mafia as game, mafiaCount, type Move, type Role, type State } from "./mafia.ts";

const NICKS = ["Ala", "Bartek", "Celina", "Daniel", "Ewa", "Filip", "Gosia", "Hubert", "Iga", "Jan", "Kasia", "Leon", "Magda", "Norbert", "Ola"];
const start = (n = 7, seed = 1) => game.setup(NICKS.slice(0, n), createRng(seed));
const move = (s: State, data: object) => ({ nonce: s.nonce, rev: s.rev, ...data }) as Move;
const pick = (target: string) => ({ type: "pick", target });
const ready = { type: "ready" };
const valid = (s: State, p: string, data: object) => game.validateMove(s, p, move(s, data));
function send(s: State, p: string, data: object, seed = 1) {
  const m = move(s, data);
  expect(game.moveSchema.safeParse(m).success).toBe(true);
  expect(game.validateMove(s, p, m), `${s.phase}: ${p} ${JSON.stringify(data)}`).toBe(true);
  const old = JSON.stringify(s);
  const next = game.applyMove(s, p, m, createRng(seed));
  expect(JSON.stringify(s)).toBe(old);
  expect(JSON.parse(JSON.stringify(next))).toEqual(next);
  return next;
}
function expire(s: State, seed = 1) {
  const p = game.waitingFor(s)[0];
  const m = game.timeoutMove!(s, p, createRng(seed));
  expect(game.validateMove(s, p, m)).toBe(false);
  expect(game.validateMove(s, p, m, { source: "timeout" })).toBe(true);
  return game.applyMove(s, p, m, createRng(seed));
}
const allReady = (s: State) => game.waitingFor(s).reduce((t, p) => send(t, p, ready), s);
const deal = (n = 7, seed = 1) => allReady(start(n, seed));
const who = (s: State, role: Role) => s.players.filter((p) => s.roles[p] === role);
const alive = (s: State, role: Role) => who(s, role).filter((p) => s.alive.includes(p));
const boss = (s: State) => who(s, "mafia")[0];
const medic = (s: State) => who(s, "doctor")[0];
const cop = (s: State) => who(s, "detective")[0];
const folk = (s: State, i = 0) => alive(s, "citizen")[i];
const someoneElse = (s: State, p: string) => s.alive.find((q) => q !== p && !(s.roles[p] === "mafia" && s.roles[q] === "mafia") && s.guarded !== q)!;

/** Cała noc: wskazane wybory, a reszta ktokolwiek dozwolony. `null` to brak wyboru, więc noc kończy zegar. */
function night(s: State, plan: { kill?: string | null; guard?: string | null; check?: string }, order = (ids: string[]) => ids) {
  expect(s.phase).toBe("night");
  const choice = (p: string) => {
    const role = s.roles[p];
    const wanted = role === "mafia" ? plan.kill : role === "doctor" ? plan.guard : role === "detective" ? plan.check : undefined;
    return wanted === undefined ? someoneElse(s, p) : wanted;
  };
  // Lekarz bez planu pilnuje siebie albo kogoś innego niż cel, żeby test o czym innym nie zależał od przypadku.
  let t = s;
  for (const p of order(game.waitingFor(s))) {
    let target = choice(p);
    if (s.roles[p] === "doctor" && plan.guard === undefined) target = s.alive.find((q) => q !== plan.kill && q !== s.guarded)!;
    if (target !== null) t = send(t, p, pick(target));
  }
  return t.rev === s.rev ? expire(t) : t;
}
/** Od rana do werdyktu: wszyscy głosują na jedną osobę, a ona na kogoś innego. */
function lynch(s: State, target: string) {
  let t = allReady(s);
  expect(t.phase).toBe("vote");
  for (const p of [...t.alive]) t = send(t, p, pick(p === target ? t.alive.find((q) => q !== p)! : target));
  return t;
}
/** Głosy według planu, brak wpisu to wstrzymanie się. */
function ballot(s: State, votes: Record<string, string>) {
  const { rev } = s;
  let t = s;
  for (const [p, target] of Object.entries(votes)) t = send(t, p, pick(target));
  return t.rev === rev ? expire(t) : t;
}

describe("karty", () => {
  test("7-15 osób, mafii 2, 3 albo 4, jeden detektyw i jeden lekarz, reszta to mieszkańcy", () => {
    expect([game.id, game.name, game.minPlayers, game.maxPlayers]).toEqual(["mafia", "Mafia", 7, 15]);
    for (let n = 7; n <= 15; n++) {
      const s = start(n);
      const m = n < 10 ? 2 : n < 13 ? 3 : 4;
      expect(mafiaCount(n)).toBe(m);
      expect([who(s, "mafia"), who(s, "detective"), who(s, "doctor"), who(s, "citizen")].map((x) => x.length)).toEqual([m, 1, 1, n - m - 2]);
      expect(game.isOver(s)).toBeNull();
      expect(game.waitingFor(s)).toEqual(s.players);
      expect(s.players).toEqual(NICKS.slice(0, n));
    }
  });
  test("to samo ziarno daje te same role, inne ziarna różne, a każde miejsce bywa w mafii", () => {
    expect(start(9, 5)).toEqual(start(9, 5));
    const seen = new Set<string>();
    for (let seed = 1; seed < 60; seed++) who(start(7, seed), "mafia").forEach((p) => seen.add(p));
    expect(seen.size).toBe(7);
  });
  test("noc zaczyna się po komplecie potwierdzeń, a każdy potwierdza raz", () => {
    let s = start();
    expect(game.turn!(s).seconds).toBe(30);
    s = send(s, "Ala", ready);
    expect(valid(s, "Ala", ready)).toBe(false);
    expect(valid(s, "Bartek", pick("Ala"))).toBe(false);
    expect(game.waitingFor(s)).toHaveLength(6);
    s = allReady(s);
    expect([s.phase, s.day]).toEqual(["night", 1]);
    expect(game.waitingFor(s)).toEqual(s.players);
  });
  test("niepełne potwierdzenie po czasie i wyjście przed nocą kończą partię bez punktów", () => {
    expect(game.isOver(expire(send(start(), "Ala", ready)))).toEqual({ stopped: true });
    expect(game.isOver(game.leave!(start(), "Ala", createRng(1)))).toEqual({ stopped: true });
  });
});

describe("walidacja", () => {
  test("śmieci z sieci, obcy, stara faza, inna partia i udawany zegar odpadają", () => {
    const s = deal();
    for (const m of [null, {}, { type: "pick" }, move(s, { type: "pick", target: 3 }), move(s, { type: "pick", target: "x".repeat(200) }), move(s, { type: "kill", target: "Ala" }), { ...move(s, ready), rev: 0.5 }]) {
      expect(game.moveSchema.safeParse(m).success).toBe(false);
    }
    const target = someoneElse(s, "Ala");
    expect(valid(s, "Ala", pick(target))).toBe(true);
    for (const p of ["", "obcy"]) expect(valid(s, p, pick(target))).toBe(false);
    for (const bad of [{ rev: s.rev - 1 }, { rev: s.rev + 1 }, { nonce: s.nonce + 1 }]) expect(valid(s, "Ala", { ...pick(target), ...bad })).toBe(false);
    for (const t of ["", "obcy", "__proto__"]) expect(valid(s, "Ala", pick(t))).toBe(false);
    expect(valid(s, "Ala", ready)).toBe(false);
    expect(valid(s, "Ala", { type: "timeout" })).toBe(false);
    expect(valid(send(s, "Ala", pick(target)), "Ala", pick(target))).toBe(false);
  });
  test("w nocy tylko lekarz może wskazać siebie, a mafia nie wskaże wspólnika", () => {
    const s = deal(10);
    for (const p of s.players) expect(valid(s, p, pick(p)), s.roles[p]).toBe(p === medic(s));
    const [a, b] = who(s, "mafia");
    expect(valid(s, a, pick(b))).toBe(false);
    expect(valid(s, cop(s), pick(b))).toBe(true);
    expect(valid(s, folk(s), pick(b))).toBe(true);
  });
  test("osoba, która odpadła, nie wybiera i nie można jej wskazać", () => {
    const s = deal(9);
    const out = folk(s);
    const d = night(s, { kill: out });
    expect(d.alive).not.toContain(out);
    expect(game.waitingFor(d)).not.toContain(out);
    expect(valid(d, out, ready)).toBe(false);
    const v = allReady(d);
    expect(valid(v, out, pick(boss(s)))).toBe(false);
    expect(valid(v, boss(s), pick(out))).toBe(false);
  });
});

describe("noc", () => {
  test("mafia usuwa wskazaną osobę, a rano wiadomo tylko kto odpadł", () => {
    const s = deal(9);
    const d = night(s, { kill: folk(s) });
    expect([d.phase, d.day]).toEqual(["day", 1]);
    expect(d.log).toEqual([{ type: "night", day: 1, out: folk(s) }]);
    expect(d.alive).toHaveLength(8);
  });
  test("lekarz ratuje cel, także siebie, a rano nikt nie odpada", () => {
    const s = deal(9);
    for (const target of [folk(s), medic(s)]) {
      const d = night(s, { kill: target, guard: target });
      expect(d.alive).toEqual(s.players);
      expect(d.log).toEqual([{ type: "night", day: 1, out: null }]);
    }
  });
  test("lekarz nie chroni tej samej osoby dwie noce z rzędu, ale po przerwie może", () => {
    const s = deal(12);
    const [a, b] = [folk(s, 0), folk(s, 1)];
    const next = (t: State) => allReady(ballot(allReady(t), {}));
    let t = next(night(s, { kill: b, guard: a }));
    expect(valid(t, medic(s), pick(a))).toBe(false);
    t = next(night(t, { kill: folk(t, 2), guard: medic(s) }));
    expect(valid(t, medic(s), pick(a))).toBe(true);
    expect(valid(t, medic(s), pick(medic(s)))).toBe(false);
  });
  test("po nocy bez wyboru lekarz może chronić każdego", () => {
    const s = deal(12);
    const target = folk(s);
    let t = allReady(ballot(allReady(night(s, { kill: null, guard: target })), {}));
    t = allReady(ballot(allReady(night(t, { kill: null, guard: null })), {}));
    expect(valid(t, medic(s), pick(target))).toBe(true);
  });
  test("bez wskazania mafii nikt nie odpada", () => {
    const d = night(deal(9), { kill: null });
    expect(d.log).toEqual([{ type: "night", day: 1, out: null }]);
  });
  test("mieszkaniec i detektyw nie zmieniają ofiary, choćby wskazali kogoś razem", () => {
    const s = deal(9);
    const [victim, decoy] = [folk(s, 0), folk(s, 1)];
    let t = s;
    for (const p of s.players) {
      const role = s.roles[p];
      t = send(t, p, pick(role === "mafia" ? victim : role === "doctor" ? p : p === decoy ? victim : decoy));
    }
    expect(t.log.at(-1)!.out).toBe(victim);
  });
  test("remis mafii losuje serwer spośród remisujących, a kolejność wysyłania nic nie zmienia", () => {
    const s = deal(7);
    const [a, b] = who(s, "mafia");
    const [x, y] = [folk(s, 0), folk(s, 1)];
    const out = (seed: number, order: string[]) => {
      let t = s;
      for (const p of order) t = send(t, p, pick(p === a ? x : p === b ? y : p === medic(s) ? p : someoneElse(s, p)), seed);
      return t.log.at(-1)!.out;
    };
    const results = new Set<string | null>();
    for (let seed = 1; seed < 30; seed++) {
      expect(out(seed, [...s.players].reverse())).toBe(out(seed, s.players));
      results.add(out(seed, s.players));
    }
    expect([...results].sort()).toEqual([x, y].sort());
  });
  test("większość mafii wygrywa z pojedynczym wskazaniem", () => {
    const s = deal(10);
    const [a] = who(s, "mafia");
    const [x, y] = [folk(s, 0), folk(s, 1)];
    let t = s;
    for (const p of s.players) t = send(t, p, pick(p === a ? x : s.roles[p] === "mafia" ? y : p === medic(s) ? p : someoneElse(s, p)));
    expect(t.log.at(-1)!.out).toBe(y);
  });
  test("detektyw poznaje stronę wskazanej osoby, tylko on i tylko gdy przeżył", () => {
    const s = deal(9);
    const d = night(s, { kill: folk(s), check: boss(s) });
    expect(game.playerView(d, cop(s)).checks).toEqual([{ day: 1, target: boss(s), mafia: true }]);
    expect(night(s, { kill: folk(s), check: medic(s) }).checks).toEqual([{ day: 1, target: medic(s), mafia: false }]);
    expect(night(s, { kill: cop(s), check: boss(s) }).checks).toEqual([]);
  });
  test("zegar rozstrzyga noc raz z tym, co już wybrano", () => {
    const s = deal(9);
    let t = s;
    for (const p of who(s, "mafia")) t = send(t, p, pick(folk(s)));
    expect(game.turn!(t)).toEqual(game.turn!(s));
    const d = expire(t);
    expect(d.log).toEqual([{ type: "night", day: 1, out: folk(s) }]);
    expect(d.rev).toBe(s.rev + 1);
    expect(game.validateMove(d, folk(s, 1), move(s, { type: "timeout" }), { source: "timeout" })).toBe(false);
  });
});

describe("dzień", () => {
  test("rozmowa trwa minutę i 10 s na każdą żywą osobę, a zgoda wszystkich ją kończy", () => {
    const s = deal(15);
    const d = night(s, { kill: folk(s) });
    expect(game.turn!(d).seconds).toBe(60 + 14 * 10);
    expect(game.turn!(night(deal(7), { kill: null })).seconds).toBe(130);
    const one = send(d, d.alive[0], ready);
    expect(game.turn!(one)).toEqual(game.turn!(d));
    expect(one.phase).toBe("day");
    expect(allReady(one).phase).toBe("vote");
    expect(expire(one).phase).toBe("vote");
  });
  test("najwięcej głosów usuwa osobę, jawne są tylko liczby", () => {
    const s = night(deal(9), { kill: null });
    const target = folk(s);
    const v = lynch(s, target);
    expect(v.phase).toBe("verdict");
    const last = v.log.at(-1)!;
    expect(last).toMatchObject({ type: "vote", day: 1, out: target, runoff: false });
    expect(last.type === "vote" && last.tally[target]).toBe(8);
    expect(last.type === "vote" && Object.values(last.tally).reduce((a, b) => a + b)).toBe(9);
    expect(game.turn!(v).seconds).toBe(10);
    const n = allReady(v);
    expect([n.phase, n.day]).toEqual(["night", 2]);
  });
  test("na siebie głosować nie można, a bez głosów nikt nie odpada", () => {
    const v = allReady(night(deal(9), { kill: null }));
    expect(game.turn!(v).seconds).toBe(30);
    for (const p of v.alive) expect(valid(v, p, pick(p))).toBe(false);
    const t = expire(v);
    expect(t.phase).toBe("verdict");
    expect(t.log.at(-1)).toEqual({ type: "vote", day: 1, out: null, tally: {}, runoff: false });
  });
  test("remis przy 15 osobach daje jedną dogrywkę tylko na remisujących, a po niej odpada wskazany", () => {
    const v = allReady(night(deal(15), { kill: null }));
    const [a, b, c, ...rest] = v.alive;
    const votes = Object.fromEntries(rest.slice(0, 10).map((p, i) => [p, i % 2 ? a : b]));
    const r = ballot(v, { ...votes, [a]: c });
    expect(r.phase).toBe("runoff");
    expect(r.tied).toEqual([a, b]);
    expect(game.turn!(r).seconds).toBe(20);
    expect(game.waitingFor(r)).toEqual(r.alive);
    expect(valid(r, c, pick(rest[0]))).toBe(false);
    expect(valid(r, a, pick(a))).toBe(false);
    expect(valid(r, a, pick(b))).toBe(true);
    const done = ballot(r, { [a]: b, [c]: b, [b]: a });
    expect(done.log.at(-1)).toMatchObject({ out: b, runoff: true, tally: { [a]: 1, [b]: 2 } });
    expect(done.alive).not.toContain(b);
    for (const again of [ballot(r, { [a]: b, [b]: a }), ballot(r, {})]) {
      expect(again.phase).toBe("verdict");
      expect(again.log.at(-1)).toMatchObject({ out: null, runoff: true });
      expect(again.alive).toHaveLength(15);
    }
  });
});

describe("koniec", () => {
  const places = (s: State, r: GameResult) => s.players.filter((p) => !s.gone.includes(p)).map((p) => r.places![p]);
  test("miasto wygrywa po usunięciu całej mafii, razem z osobami, które odpadły", () => {
    let s = deal(9);
    const first = folk(s);
    s = allReady(lynch(night(s, { kill: first }), boss(s)));
    s = lynch(night(s, { kill: null }), who(s, "mafia")[1]);
    expect([s.phase, s.won]).toEqual(["over", "town"]);
    const r = game.isOver(s)!;
    expect(r.winner).toBeUndefined();
    expect(r.winners).toHaveLength(7);
    expect(r.winners).toContain(first);
    expect(r.ranking!.slice(7).sort()).toEqual(who(s, "mafia").sort());
    expect(places(s, r).sort()).toEqual([1, 1, 1, 1, 1, 1, 1, 8, 8]);
    expect(game.waitingFor(s)).toEqual([]);
    for (const p of s.players) for (const m of [ready, pick(first), pick(boss(s))]) expect(valid(s, p, m)).toBe(false);
  });
  test("mafia wygrywa, gdy jest jej tylu co reszty żywych, w nocy i po głosowaniu", () => {
    let s = deal(7);
    s = allReady(lynch(night(s, { kill: folk(s) }), folk(s, 1)));
    expect(s.alive).toHaveLength(5);
    s = night(s, { kill: cop(s) });
    expect([s.phase, s.won]).toEqual(["over", "mafia"]);
    expect(game.isOver(s)!.winners!.sort()).toEqual(who(s, "mafia").sort());
    let d = deal(8);
    d = allReady(lynch(night(d, { kill: folk(d) }), folk(d, 1)));
    d = lynch(night(d, { kill: folk(d) }), medic(d));
    expect([d.phase, d.won, d.log.at(-1)!.type]).toEqual(["over", "mafia", "vote"]);
  });
  test("dwie doby bez żadnego wyboru przerywają partię, a uratowania i remisy nigdy", () => {
    let s = deal(9);
    let steps = 0;
    while (!game.isOver(s)) {
      s = expire(s);
      expect(++steps).toBeLessThan(20);
    }
    expect(game.isOver(s)).toEqual({ stopped: true });
    expect(s.day).toBe(2);

    let t = deal(9);
    for (let day = 0; day < 6; day++) {
      const target = day % 2 ? folk(t, 0) : folk(t, 1);
      t = night(t, { kill: target, guard: target });
      const v = allReady(t);
      t = expire(ballot(ballot(v, { [v.alive[0]]: v.alive[1], [v.alive[1]]: v.alive[0] }), {}));
    }
    expect([t.phase, t.day, t.alive.length]).toEqual(["night", 7, 9]);
  });
  test("jeden wybór w dobie zeruje licznik bezczynności", () => {
    const quiet = (s: State) => expire(expire(expire(s)));
    let s = expire(quiet(deal(9)));
    expect([s.phase, s.day]).toEqual(["night", 2]);
    s = expire(quiet(send(s, folk(s), pick(boss(s)))));
    s = expire(quiet(s));
    expect([s.phase, s.day]).toEqual(["night", 4]);
    expect(game.isOver(quiet(s))).toEqual({ stopped: true });
  });
});

describe("typowanie mafii przez mieszkańców", () => {
  /** Mieszkaniec `sharp` trafia w mafię, reszta mieszkańców typuje lekarza; w nocy nikt nie odpada. */
  const guessing = (s: State, sharp: string[]) => {
    let t = s;
    for (const p of s.alive) {
      const role = s.roles[p];
      if (role === "citizen") t = send(t, p, pick(sharp.includes(p) ? alive(s, "mafia")[0] : medic(s)));
    }
    return expire(t);
  };
  const finish = (s: State) => {
    let t = lynch(s, alive(s, "mafia")[0]);
    while (!game.isOver(t)) t = lynch(guessing(allReady(t), []), alive(t, "mafia")[0]);
    return t;
  };
  test("liczą się typy mieszkańców, także przy końcu nocy po czasie, a innych ról nie", () => {
    const s = deal(9);
    const d = guessing(s, [folk(s)]);
    expect(d.guesses[folk(s)]).toEqual({ hits: 1, total: 1 });
    expect(d.guesses[folk(s, 1)]).toEqual({ hits: 0, total: 1 });
    expect(Object.keys(night(s, { kill: null }).guesses).sort()).toEqual(who(s, "citizen").sort());
    expect(expire(s).guesses).toEqual({});
  });
  test("głosy w dzień nie są typami", () => {
    const d = guessing(deal(9), []);
    expect(lynch(d, boss(d)).guesses).toEqual(d.guesses);
  });
  test("trafień nie widzi nikt aż do końca partii, widz nigdy", () => {
    const s = deal(9);
    const d = guessing(s, [folk(s)]);
    for (const p of [...s.players, ""]) expect(game.playerView(d, p)).not.toHaveProperty("guesses");
    const end = finish(d);
    expect(game.playerView(end, folk(s)).guesses).toEqual(end.guesses);
    expect(game.playerView(end, "")).not.toHaveProperty("guesses");
  });
  test("najlepszy nos: najwięcej trafień, potem mniej typów, a dalszy remis jest wspólny", () => {
    const g = (hits: number, total: number) => ({ hits, total });
    expect(bestNose({ Ala: g(2, 3), Ola: g(1, 1) }, [])).toEqual({ ids: ["Ala"], hits: 2, total: 3 });
    expect(bestNose({ Ala: g(2, 3), Ola: g(2, 2) }, [])).toEqual({ ids: ["Ola"], hits: 2, total: 2 });
    expect(bestNose({ Ala: g(1, 2), Ola: g(1, 2) }, [])).toEqual({ ids: ["Ala", "Ola"], hits: 1, total: 2 });
    expect(bestNose({ Ala: g(2, 2), Ola: g(1, 2) }, ["Ala"])!.ids).toEqual(["Ola"]);
    expect(bestNose({ Ala: g(0, 2) }, [])).toBeNull();
    expect(bestNose({}, [])).toBeNull();
  });
});

describe("karty akcji", () => {
  /** Rano pierwszego dnia; wskazane osoby mają wskazane karty, reszta żadnej. */
  const morning = (cards: (s: State) => Record<string, Action>, plan: Parameters<typeof night>[1] = { kill: null }, n = 9) => {
    const s = deal(n);
    return night({ ...s, cards: cards(s) }, plan);
  };
  const play = (card: Action, ...targets: string[]) => ({ type: "play", card, targets });
  const known = (s: State, p: string) => game.playerView(s, p).known!.at(-1);

  test("4, 6 albo 8 różnych kart, po jednej, u losowych osób z obu stron", () => {
    expect(ACTIONS).toHaveLength(10);
    const sides = new Set<boolean>();
    const kinds = new Set<string>();
    for (let n = 7; n <= 15; n++) for (let seed = 1; seed < 20; seed++) {
      const s = start(n, seed);
      const dealt = Object.values(s.cards);
      expect(cardCount(n)).toBe(n < 10 ? 4 : n < 13 ? 6 : 8);
      expect(dealt).toHaveLength(cardCount(n));
      expect(new Set(dealt).size).toBe(dealt.length);
      for (const [p, card] of Object.entries(s.cards)) {
        sides.add(s.roles[p] === "mafia");
        kinds.add(card);
        expect(game.playerView(s, p).card).toBe(card);
      }
    }
    expect([sides.size, kinds.size]).toEqual([2, 10]);
  });
  test("gra się raz, swoją kartą, tylko w rozmowie i za życia", () => {
    const d = morning((s) => ({ [boss(s)]: "peek", [folk(s)]: "double" }), { kill: null });
    const [p, q] = [boss(d), folk(d)];
    expect(valid(d, medic(d), play("peek", q))).toBe(false);
    expect(valid(d, p, play("double"))).toBe(false);
    const v = allReady(d);
    expect(valid(v, p, play("peek", q))).toBe(false);
    const ok = send(send(d, p, ready), p, play("peek", q));
    expect(ok.rev).toBe(d.rev);
    expect(valid(ok, p, play("peek", q))).toBe(false);
    expect(ok.plays).toEqual([{ day: 1, by: p, card: "peek", targets: [q] }]);
    expect(valid(game.leave!(d, p, createRng(1)), p, play("peek", q))).toBe(false);
    const dead = morning((s) => ({ [folk(s)]: "double" }), { kill: folk(deal(9)) });
    expect(valid(dead, dead.log[0].out!, play("double"))).toBe(false);
  });
  test("złe cele odpadają", () => {
    for (const card of ACTIONS) {
      const d = morning((s) => ({ [boss(s)]: card }), { kill: folk(deal(9)) });
      const p = boss(d);
      const [a, b, c] = d.alive.filter((q) => q !== p);
      const none = card === "immunity" || card === "double" || card === "amnesty";
      expect(valid(d, p, play(card)), card).toBe(none);
      expect(valid(d, p, play(card, a)), card).toBe(!none && card !== "compare" && card !== "revive");
      expect(valid(d, p, play(card, p)), card).toBe(card === "barricade");
      expect(valid(d, p, play(card, a, b)), card).toBe(card === "compare");
      expect(valid(d, p, play(card, a, a)), card).toBe(false);
      expect(valid(d, p, play(card, a, p)), card).toBe(false);
      expect(valid(d, p, play(card, a, b, c)), card).toBe(false);
      expect(valid(d, p, play(card, d.log[0].out!)), card).toBe(card === "revive" || card === "trace");
      expect(valid(d, p, play(card, "obcy")), card).toBe(false);
    }
    expect(game.moveSchema.safeParse({ nonce: 1, rev: 1, type: "play", card: "bomb", targets: [] }).success).toBe(false);
    expect(game.moveSchema.safeParse({ nonce: 1, rev: 1, type: "play", card: "peek" }).success).toBe(false);
  });
  test("Wskrzeszenie przywraca osobę z rolą i kartą, ale nie nieobecną", () => {
    const out = folk(deal(9));
    const d = morning((s) => ({ [medic(s)]: "revive", [out]: "double" }), { kill: out });
    expect(valid(game.leave!(d, out, createRng(1)), medic(d), play("revive", out))).toBe(false);
    const back = send(d, medic(d), play("revive", out));
    expect(back.alive).toEqual(back.players);
    expect(back.phase).toBe("day");
    expect(game.waitingFor(back)).toContain(out);
    expect(valid(back, out, play("double"))).toBe(true);
    expect(game.playerView(back, out).role).toBe("citizen");
  });
  test("wskrzeszenie kogoś z mafii może od razu dać jej wygraną", () => {
    let s = deal(7);
    s = { ...s, cards: { [medic(s)]: "revive" } };
    s = allReady(lynch(night(s, { kill: folk(s) }), boss(s)));
    s = allReady(lynch(night(s, { kill: folk(s) }), folk(s, 1)));
    s = night(s, { kill: null });
    expect(s.alive).toHaveLength(3);
    s = send(s, medic(s), play("revive", boss(s)));
    expect([s.phase, s.won]).toEqual(["over", "mafia"]);
  });
  test("Podgląd, Porównanie i Ślad dają wynik tylko grającemu", () => {
    const s = deal(9);
    const p = folk(s);
    const cases: [Action, string[], object][] = [
      ["peek", [cop(s)], { role: "detective" }],
      ["compare", who(s, "mafia"), { same: true }],
      ["compare", [boss(s), medic(s)], { same: false }],
      ["trace", [cop(s)], { pointed: boss(s) }],
      ["trace", [medic(s)], { pointed: null }],
    ];
    for (const [card, targets, result] of cases) {
      const d = morning(() => ({ [p]: card }), { kill: folk(s, 1), guard: null, check: boss(s) });
      const t = send(d, p, play(card, ...targets));
      expect(known(t, p)).toEqual({ card, day: 1, targets, ...result });
      for (const q of t.players.filter((x) => x !== p)) expect(game.playerView(t, q).known).toEqual([]);
      expect(game.playerView(t, "")).not.toHaveProperty("known");
    }
  });
  test("Kradzież zabiera niezagraną kartę, a jej wynik zna tylko złodziej", () => {
    const d = morning((s) => ({ [boss(s)]: "steal", [folk(s)]: "double" }));
    const [p, q] = [boss(d), folk(d)];
    const t = send(d, p, play("steal", q));
    expect([game.playerView(t, p).card, game.playerView(t, q).card]).toEqual(["double", null]);
    expect(known(t, p)).toEqual({ card: "steal", day: 1, targets: [q], got: "double" });
    expect(valid(t, p, play("double"))).toBe(true);
    const miss = send(d, p, play("steal", medic(d)));
    expect(known(miss, p)).toMatchObject({ got: null });
    expect(game.playerView(miss, p).card).toBeNull();
    expect(game.playerView(miss, "").plays).toEqual(game.playerView({ ...miss, known: {} }, "").plays);
  });
  test("Immunitet chroni przed głosami tylko tego dnia", () => {
    const d = morning((s) => ({ [boss(s)]: "immunity" }));
    const v = allReady(send(d, boss(d), play("immunity")));
    for (const p of v.alive) expect(valid(v, p, pick(boss(v)))).toBe(false);
    const next = allReady(night(allReady(ballot(v, {})), { kill: null }));
    expect(valid(next, medic(next), pick(boss(next)))).toBe(true);
  });
  test("Podwójny głos liczy się za dwa, także w dogrywce, ale nie w nocy ani jutro", () => {
    const d = morning((s) => ({ [boss(s)]: "double" }));
    const p = boss(d);
    const [a, b, c] = d.alive.filter((q) => q !== p);
    const v = allReady(send(d, p, play("double")));
    expect(ballot(v, { [p]: a, [c]: b }).log.at(-1)).toMatchObject({ out: a, tally: { [a]: 2, [b]: 1 } });
    const r = ballot(v, { [p]: a, [c]: b, [a]: b });
    expect(r.phase).toBe("runoff");
    expect(ballot(r, { [p]: a, [c]: b }).log.at(-1)).toMatchObject({ out: a, runoff: true });
    const next = allReady(night(allReady(ballot(v, {})), { kill: null }));
    expect(ballot(next, { [p]: a, [c]: b }).phase).toBe("runoff");
  });
  test("Uciszony nie głosuje i nikt na niego nie czeka, ale można na niego głosować", () => {
    const d = morning((s) => ({ [boss(s)]: "silence" }));
    const q = folk(d);
    const v = allReady(send(d, boss(d), play("silence", q)));
    expect(game.waitingFor(v)).not.toContain(q);
    expect(valid(v, q, pick(boss(v)))).toBe(false);
    expect(valid(v, boss(v), pick(q))).toBe(true);
    let t = v;
    for (const p of game.waitingFor(v)) t = send(t, p, pick(p === medic(v) ? boss(v) : medic(v)));
    expect(t.phase).toBe("verdict");
    expect(game.waitingFor(t)).toContain(q);
  });
  test("Barykada zatrzymuje mafię tylko najbliższej nocy", () => {
    const d = morning((s) => ({ [boss(s)]: "barricade" }));
    const q = folk(d);
    const n = allReady(ballot(allReady(send(d, boss(d), play("barricade", q))), {}));
    const safe = night(n, { kill: q });
    expect(safe.log.at(-1)!.out).toBeNull();
    expect(night(allReady(ballot(allReady(safe), {})), { kill: q }).log.at(-1)!.out).toBe(q);
  });
  test("Amnestia od razu zaczyna noc bez głosowania", () => {
    const d = morning((s) => ({ [boss(s)]: "amnesty" }));
    const n = send(d, boss(d), play("amnesty"));
    expect([n.phase, n.day, n.rev]).toEqual(["night", 2, d.rev + 1]);
    expect(n.log).toEqual(d.log);
    expect(game.waitingFor(n)).toEqual(n.alive);
  });
  test("zagrana karta zeruje licznik bezczynności", () => {
    let s = deal(9);
    s = expire(expire(expire(expire({ ...s, cards: { [boss(s)]: "double" } }))));
    s = send(expire(s), boss(s), play("double"));
    expect(game.isOver(expire(expire(s)))).toBeNull();
  });
});

describe("tajność", () => {
  /** Kilka partii przez wszystkie fazy, każdy stan po drodze. */
  function states(seed: number) {
    const all: State[] = [];
    const rng = createRng(seed);
    let s = start(9, seed);
    all.push(s);
    while (!game.isOver(s) && all.length < 400) {
      const p = game.waitingFor(s)[0];
      const options = [ready, ...[...s.alive].sort(() => rng() - 0.5).map(pick)];
      s = game.applyMove(s, p, move(s, options.find((m) => valid(s, p, m))!), rng);
      all.push(s);
    }
    return all;
  }
  const PUBLIC = ["alive", "day", "done", "gone", "log", "nonce", "phase", "players", "plays", "rev", "tied", "won"];

  test("widz i osoba, która wyszła, dostają tylko pola jawne, a gracz oprócz nich własną rolę", () => {
    for (const seed of [1, 2, 3]) {
      for (const s of states(seed)) {
        for (const id of ["", "obcy"]) expect(Object.keys(game.playerView(s, id)).sort()).toEqual(PUBLIC);
        for (const p of s.players) {
          const v = game.playerView(s, p);
          const role = s.roles[p];
          const own = { mafia: ["partners"], detective: ["checks"], doctor: ["guarded"], citizen: [] }[role];
          expect(v.role).toBe(role);
          expect(Object.keys(v).sort(), role).toEqual([...PUBLIC, "card", "known", "role", ...own, ...(s.phase === "over" && s.won ? ["guesses", "roles"] : [])].sort());
          if (role === "mafia") expect(v.partners).toEqual(who(s, "mafia").filter((q) => q !== p));
        }
      }
    }
  });
  test("cudze role, wybory i ochrona nie zmieniają mojego widoku ani listy, na kogo czekamy", () => {
    for (const s of states(4).filter((x) => x.phase !== "over")) {
      const me = folk(s) ?? who(s, "citizen")[0];
      const others = s.players.filter((p) => p !== me);
      const swapped: State = {
        ...s, roles: Object.fromEntries(s.players.map((p) => [p, p === me ? s.roles[me] : s.roles[others[(others.indexOf(p) + 1) % others.length]]])) as State["roles"],
        picks: Object.fromEntries(Object.keys(s.picks).map((p) => [p, others[0]])), guarded: others[1], checks: [{ day: 1, target: others[2], mafia: true }],
        cards: { [others[0]]: "peek", [me]: s.cards[me] }, trail: { [others[0]]: others[1] }, known: { ...s.known, [others[0]]: [{ card: "peek", day: 1, targets: [others[1]], role: "mafia" }] },
      };
      for (const id of [me, ""]) expect(game.playerView(swapped, id)).toEqual(game.playerView(s, id));
      expect(game.waitingFor(swapped)).toEqual(game.waitingFor(s));
      expect(game.turn!(swapped)).toEqual(game.turn!(s));
    }
  });
  test("role wszystkich widać dopiero po zwykłym końcu i tylko uczestnikom", () => {
    const s = states(1).at(-1)!;
    expect(s.won).not.toBeNull();
    expect(game.playerView(s, s.players[0]).roles).toEqual(s.roles);
    expect(game.playerView(s, "")).not.toHaveProperty("roles");
    const stopped = expire(start());
    expect(game.playerView(stopped, "Ala")).not.toHaveProperty("roles");
  });
});

describe("wyjścia i powroty", () => {
  const rng = () => createRng(1);
  test("potwierdzony wybór zostaje, a na resztę nikt już nie czeka", () => {
    const s = deal(9);
    let t = s;
    for (const p of who(s, "mafia")) t = send(t, p, pick(folk(s)));
    t = game.leave!(t, boss(s), rng());
    expect(t.phase).toBe("night");
    t = game.leave!(t, medic(s), rng());
    expect(game.waitingFor(t)).not.toContain(medic(s));
    expect(t.alive).toContain(medic(s));
    for (const p of game.waitingFor(t)) t = send(t, p, pick(someoneElse(t, p)));
    expect(t.log).toEqual([{ type: "night", day: 1, out: folk(s) }]);
  });
  test("wyjście ostatniej osoby, na którą czekamy, rozstrzyga fazę", () => {
    const d = night(deal(9), { kill: null });
    const [last, ...rest] = d.alive;
    const t = rest.reduce((x, p) => send(x, p, ready), d);
    expect(game.leave!(t, last, rng()).phase).toBe("vote");
    expect(t.phase).toBe("day");
  });
  test("nieobecny dalej żyje, można go wskazać i liczy się do przewagi", () => {
    let s = deal(7);
    for (const p of [folk(s, 0), folk(s, 1), cop(s)]) s = game.leave!(s, p, rng());
    expect(game.isOver(s)).toBeNull();
    expect(s.alive).toHaveLength(7);
    expect(valid(s, boss(s), pick(cop(s)))).toBe(true);
    expect(valid(s, cop(s), pick(boss(s)))).toBe(false);
  });
  test("gdy przy stole nie ma nikogo żywego, partię prowadzi zegar", () => {
    let s = night(deal(9), { kill: null });
    for (const p of s.alive) s = game.leave!(s, p, rng());
    expect(game.waitingFor(s)).toHaveLength(1);
    let steps = 0;
    while (!game.isOver(s)) {
      s = expire(s);
      expect(++steps).toBeLessThan(20);
    }
    expect(game.isOver(s)).toEqual({ stopped: true });
  });
  test("powrót oddaje tę samą rolę, nie wskrzesza i nie daje drugiego głosu", () => {
    const s = deal(9);
    const out = folk(s);
    const d = night(s, { kill: out });
    const dead = game.rejoin!(game.leave!(d, out, rng()), out);
    expect(dead).toEqual(d);
    const v = allReady(d);
    const p = v.alive[0];
    const voted = send(v, p, pick(v.alive[1]));
    const back = game.rejoin!(game.leave!(voted, p, rng()), p);
    expect(valid(back, p, pick(v.alive[1]))).toBe(false);
    expect(game.turn!(back)).toEqual(game.turn!(v));
    expect(game.playerView(back, p).role).toBe(s.roles[p]);
    expect(Object.keys(game.playerView(game.leave!(voted, p, rng()), p))).not.toContain("role");
  });
  test("wychodzący bez powrotu nie ma miejsca, a bez jednej ze stron partia nie daje punktów", () => {
    const end = (gone: (s: State) => string[]) => {
      let s = deal(9);
      s = allReady(lynch(night(s, { kill: null }), boss(s)));
      s = night(s, { kill: null });
      for (const p of gone(s)) s = game.leave!(s, p, rng());
      s = allReady(s);
      const target = who(s, "mafia")[1];
      for (const p of game.waitingFor(s)) if (s.phase === "vote") s = send(s, p, pick(p === target ? s.alive.find((q) => q !== p)! : target));
      expect(s.won).toBe("town");
      return { s, r: game.isOver(s)! };
    };
    const { s, r } = end((x) => [folk(x)]);
    expect(r.winners).toHaveLength(6);
    expect(r.ranking).toHaveLength(8);
    expect(r.places).not.toHaveProperty(s.gone[0]);
    expect(end((x) => who(x, "mafia")).r).toEqual({ stopped: true });
  });
  test("nowe id gracza przechodzi przez role, wybory, historię i sprawdzenia", () => {
    const s = deal(9);
    const d = night(s, { kill: folk(s), check: boss(s) });
    const t = renameId(d, boss(s), "nowa-sesja");
    expect(JSON.stringify(t)).not.toContain(`"${boss(s)}"`);
    expect(game.playerView(t, "nowa-sesja").role).toBe("mafia");
    expect(game.playerView(t, cop(s)).checks![0].target).toBe("nowa-sesja");
    expect(game.playerView(t, who(s, "mafia")[1]).partners).toEqual(["nowa-sesja"]);
  });
});

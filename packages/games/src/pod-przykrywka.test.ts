// Składy i tryb z Pustym, własna rola i tajność cudzych, kolejka skojarzeń, głosowanie z dogrywką, strzał agenta i Pustego,
// wygrana większości, mniejszości (parytet albo 5 rund) i samego strzelca, bezczynność, wyjścia i powroty.
import { describe, expect, test } from "vitest";
import { createRng, normalize, renameId } from "./core.ts";
import { PAIRS } from "./pod-przykrywka-dane.ts";
import { agentCount, podPrzykrywka as game, type Move, type Role, type State } from "./pod-przykrywka.ts";

const NICKS = ["Ala", "Bartek", "Celina", "Daniel", "Ewa", "Filip", "Gosia", "Hubert", "Iga", "Jan", "Kasia", "Leon", "Magda", "Norbert", "Ola"];
const start = (n = 7, mode?: string, seed = 1) => game.setup(NICKS.slice(0, n), createRng(seed), mode);
const move = (s: State, data: object) => ({ nonce: s.nonce, rev: s.rev, ...data }) as Move;
const pick = (target: string) => ({ type: "pick", target });
const guess = (word: string) => ({ type: "guess", word });
const ready = { type: "ready" };
const valid = (s: State, p: string, data: object) => game.validateMove(s, p, move(s, data));
function send(s: State, p: string, data: object) {
  const m = move(s, data);
  expect(game.moveSchema.safeParse(m).success).toBe(true);
  expect(game.validateMove(s, p, m), `${s.phase}: ${p} ${JSON.stringify(data)}`).toBe(true);
  const old = JSON.stringify(s);
  const next = game.applyMove(s, p, m, createRng(1));
  expect(JSON.stringify(s)).toBe(old);
  expect(JSON.parse(JSON.stringify(next))).toEqual(next);
  return next;
}
function expire(s: State) {
  const p = game.waitingFor(s)[0];
  const m = game.timeoutMove(s, p, createRng(1));
  expect(game.moveSchema.safeParse(m).success).toBe(true);
  expect(game.validateMove(s, p, m)).toBe(false);
  expect(game.validateMove(s, p, m, { source: "timeout" })).toBe(true);
  return game.applyMove(s, p, m, createRng(1));
}
const allReady = (s: State) => game.waitingFor(s).reduce((t, p) => send(t, p, ready), s);
/** Wszyscy po kolei mówią swoje skojarzenie. */
function speak(s: State) {
  let t = s;
  while (t.phase === "clues") t = send(t, game.waitingFor(t)[0], ready);
  return t;
}
/** Prosto do głosowania z dowolnej fazy przed nim. */
function toVote(s: State) {
  let t = s;
  if (t.phase === "deal" || t.phase === "verdict") t = allReady(t);
  t = speak(t);
  if (t.phase === "talk") t = allReady(t);
  expect(t.phase).toBe("vote");
  return t;
}
/** Głosy według planu, brak wpisu to wstrzymanie się. */
function ballot(s: State, votes: Record<string, string>) {
  let t = s;
  for (const [p, target] of Object.entries(votes)) t = send(t, p, pick(target));
  return t.rev === s.rev ? expire(t) : t;
}
/** Wszyscy głosują na jedną osobę, a ona na kogoś innego. Agent i Pusty mają potem strzał. */
function fall(s: State, target: string) {
  const t = toVote(s);
  return ballot(t, Object.fromEntries(t.alive.map((p) => [p, p === target ? t.alive.find((q) => q !== p)! : target])));
}
/** Jak `fall`, a kto ma strzał, pudłuje. */
function voteOut(s: State, target: string) {
  const t = fall(s, target);
  return t.phase === "guess" ? send(t, target, guess("Pudło")) : t;
}
const skipVote = (s: State) => expire(toVote(s));
const who = (s: State, role: Role) => s.players.filter((p) => s.roles[p] === role);
const living = (s: State, role: Role) => who(s, role).filter((p) => s.alive.includes(p));
const view = (s: State, p: string) => game.playerView(s, p);

describe("pary słów", () => {
  test("co najmniej 60 par, a żadne słowo nie powtarza się, także bez polskich znaków", () => {
    expect(PAIRS.length).toBeGreaterThanOrEqual(60);
    const words = PAIRS.flat().map(normalize);
    expect(new Set(words).size).toBe(words.length);
  });
  test("słowo jest jedno, krótkie, wielką literą, i nie zawiera drugiego z pary", () => {
    for (const [a, b] of PAIRS) {
      for (const word of [a, b]) expect(word, word).toMatch(/^\p{Lu}\p{Ll}{1,14}$/u);
      expect(normalize(a).includes(normalize(b)) || normalize(b).includes(normalize(a)), `${a}/${b}`).toBe(false);
    }
  });
});

describe("rozdanie", () => {
  test("4-15 osób: 4-6 jeden agent, 7-10 dwóch, 11-15 trzech", () => {
    expect([game.id, game.name, game.minPlayers, game.maxPlayers]).toEqual(["pod-przykrywka", "Pod przykrywką", 4, 15]);
    for (let n = 4; n <= 15; n++) {
      const s = start(n);
      const agents = n < 7 ? 1 : n < 11 ? 2 : 3;
      expect(agentCount(n)).toBe(agents);
      expect([who(s, "majority"), who(s, "agent"), who(s, "blank")].map((x) => x.length), String(n)).toEqual([n - agents, agents, 0]);
      expect([s.agents, s.blank]).toEqual([agents, false]);
      expect(game.isOver(s)).toBeNull();
      expect(game.waitingFor(s)).toEqual(s.players);
    }
  });
  test("w trybie z Pustym od 7 osób zastępuje on jednego agenta, a przy mniejszej liczbie go nie ma", () => {
    expect(game.modes.map((m) => m.id)).toEqual(["klasyczny", "swiadomy", "pusty"]);
    expect(game.modes.find((m) => "default" in m && m.default)?.id).toBe("klasyczny");
    for (let n = 4; n <= 15; n++) {
      const s = start(n, "pusty");
      const blank = n >= 7 ? 1 : 0;
      expect([who(s, "agent").length, who(s, "blank").length], String(n)).toEqual([agentCount(n) - blank, blank]);
      expect([s.agents, s.blank]).toEqual([agentCount(n) - blank, blank === 1]);
    }
    expect(who(start(9, "nie-ma-takiego"), "blank")).toEqual([]);
  });
  test("w trybie „Agent wie” skład jest klasyczny, bez Pustego, a tylko on ma jawne `aware`", () => {
    for (let n = 4; n <= 15; n++) {
      const s = start(n, "swiadomy");
      expect([who(s, "agent").length, who(s, "blank").length, s.agents, s.blank, s.aware], String(n)).toEqual([agentCount(n), 0, agentCount(n), false, true]);
    }
    for (const mode of [undefined, "klasyczny", "pusty"]) expect(start(9, mode).aware).toBe(false);
  });
  test("większość ma jedno słowo z pary, agenci drugie, Pusty żadnego", () => {
    const s = start(12, "pusty");
    const words = (role: Role) => [...new Set(who(s, role).map((p) => view(s, p).word))];
    expect(words("majority")).toHaveLength(1);
    expect(words("agent")).toHaveLength(1);
    expect(words("blank")).toEqual([null]);
    expect(PAIRS.some((pair) => [...pair].sort().join() === [words("majority")[0], words("agent")[0]].sort().join())).toBe(true);
  });
  test("to samo ziarno daje to samo, a inne różne pary, strony pary, agentów i Pustego", () => {
    expect(start(9, "pusty", 5)).toEqual(start(9, "pusty", 5));
    const many = Array.from({ length: 300 }, (_, seed) => start(7, "pusty", seed));
    expect(new Set(many.map((s) => s.words.majority)).size).toBeGreaterThan(60);
    const sides = new Set(many.map((s) => PAIRS.findIndex(([a]) => a === s.words.majority) >= 0));
    expect(sides.size).toBe(2);
    for (const role of ["agent", "blank"] as const) expect(new Set(many.flatMap((s) => who(s, role))).size).toBe(7);
  });
  test("skojarzenia zaczynają się po komplecie potwierdzeń, każdy potwierdza raz", () => {
    let s = start(5);
    expect(game.turn(s).seconds).toBe(30);
    s = send(s, "Ala", ready);
    expect(valid(s, "Ala", ready)).toBe(false);
    expect(game.waitingFor(s)).toHaveLength(4);
    s = allReady(s);
    expect([s.phase, s.round]).toEqual(["clues", 1]);
  });
  test("po czasie gra rusza, gdy potwierdził choć jeden, a bez nikogo kończy się bez punktów", () => {
    expect(expire(send(start(5), "Ala", ready)).phase).toBe("clues");
    expect(game.isOver(expire(start(5)))).toEqual({ stopped: true });
  });
  test("wyjście przed pierwszym skojarzeniem kończy partię bez punktów", () => {
    expect(game.isOver(game.leave(start(5), "Ala", createRng(1)))).toEqual({ stopped: true });
  });
});

describe("tajność", () => {
  const PUBLIC = ["agents", "alive", "at", "aware", "blank", "done", "gone", "log", "nonce", "order", "phase", "players", "rev", "round", "tied", "won"];
  /** Stany w każdej fazie partii: w obu trybach ktoś ma strzał. */
  const journey = () => [...play("pusty", "blank"), ...play("swiadomy", "agent")];
  function play(mode: string, role: Role) {
    const s = start(9, mode);
    const states = [s, allReady(s), speak(allReady(s)), toVote(s)];
    const vote = states[3];
    const [a, b] = vote.alive;
    states.push(ballot(vote, { [a]: b, [b]: a }));
    const g = fall(s, who(s, role)[0]);
    states.push(g, send(g, who(s, role)[0], guess("Nietrafione")));
    expect(states.map((x) => x.phase)).toEqual(["deal", "clues", "talk", "vote", "runoff", "guess", "verdict"]);
    return states;
  }
  test("gracz dostaje w każdej fazie tylko własne słowo i dane jawne, a w trybie „Agent wie” też swoją stronę", () => {
    for (const s of journey()) {
      for (const p of s.players) {
        const v = view(s, p);
        expect(Object.keys(v).sort(), s.phase).toEqual([...PUBLIC, ...(s.aware ? ["role"] : []), "word"].sort());
        if (s.aware) expect(v.role).toBe(s.roles[p]);
        const foreign = [s.words.majority, s.words.agent].filter((w) => w !== v.word);
        for (const word of foreign) expect(JSON.stringify(v)).not.toContain(word);
      }
    }
  });
  test("widoki agenta i osoby z większości różnią się samym słowem, a w trybie „Agent wie” jeszcze stroną", () => {
    for (const s of journey()) {
      const { word: a, role: _a, ...agent } = view(s, who(s, "agent")[0]);
      const { word: b, role: _b, ...normal } = view(s, who(s, "majority")[0]);
      expect(a).not.toBe(b);
      expect([_a, _b]).toEqual(s.aware ? ["agent", "majority"] : [undefined, undefined]);
      expect(agent).toEqual(normal);
    }
  });
  test("widz i obcy widzą same dane jawne, bez słów i głosów", () => {
    for (const s of journey()) {
      for (const p of ["", "obcy", "__proto__"]) {
        expect(Object.keys(view(s, p)).sort()).toEqual(PUBLIC);
        expect(JSON.stringify(view(s, p))).not.toMatch(new RegExp(`${s.words.majority}|${s.words.agent}|Nietrafione`));
      }
    }
  });
  test("cudze role i głosy niczego nie zmieniają w moim widoku", () => {
    let s = toVote(start(9));
    const [me, x, y, z] = who(s, "majority");
    const before = JSON.stringify(view(send(s, x, pick(y)), me));
    expect(JSON.stringify(view(send(s, x, pick(z)), me))).toBe(before);
    const [agent] = who(s, "agent");
    s = { ...s, roles: { ...s.roles, [x]: "agent", [agent]: "majority" } };
    expect(JSON.stringify(view(send(s, x, pick(y)), me))).toBe(before);
  });
  test("agenci nie wiedzą o sobie nawzajem", () => {
    const s = start(15, "swiadomy");
    const [a, b, c] = who(s, "agent");
    const swapped = { ...s, roles: { ...s.roles, [b]: "majority", [who(s, "majority")[0]]: "agent" } } as State;
    expect(view(swapped, a)).toEqual(view(s, a));
    expect(view(s, a)).toMatchObject({ role: "agent", word: view(s, c).word });
  });
  test("chybiony strzał nie trafia do nikogo przed końcem", () => {
    for (const [mode, role] of [["swiadomy", "agent"], ["pusty", "blank"]] as const) {
      const s = start(12, mode);
      const [p] = who(s, role);
      const t = send(fall(s, p), p, guess("Hipopotam"));
      expect(t.phase).toBe("verdict");
      for (const id of [...t.players, ""]) expect(JSON.stringify(view(t, id))).not.toContain("Hipopotam");
    }
  });
  test("po końcu uczestnicy poznają słowa, role i strzały, a widz nie", () => {
    const s = start(9, "swiadomy");
    const [a, b] = who(s, "agent");
    let t = send(fall(s, a), a, guess("Rower"));
    t = send(fall(t, b), b, guess(" Hulajnoga "));
    expect(t.phase).toBe("over");
    for (const p of t.players) expect(view(t, p)).toMatchObject({ roles: s.roles, words: s.words, guesses: { [a]: "Rower", [b]: "Hulajnoga" } });
    expect(Object.keys(view(t, "")).sort()).toEqual(PUBLIC);
  });
  test("po przerwanej partii role i słowa zostają tajne", () => {
    const t = skipVote(skipVote(start(6)));
    expect(game.isOver(t)).toEqual({ stopped: true });
    for (const p of t.players) expect(view(t, p)).not.toHaveProperty("roles");
  });
});

describe("walidacja", () => {
  test("śmieci z sieci odpadają na schemacie", () => {
    const s = start();
    for (const m of [null, {}, { type: "ready" }, move(s, { type: "pick" }), move(s, { type: "pick", target: 3 }), move(s, pick("x".repeat(65))), move(s, { type: "guess" }), move(s, guess("x".repeat(41))), move(s, guess("   ")), move(s, { type: "kill" }), { ...move(s, ready), rev: 0.5 }]) {
      expect(game.moveSchema.safeParse(m).success, JSON.stringify(m)).toBe(false);
    }
    for (const word of ["x", "x".repeat(40)]) expect(game.moveSchema.safeParse(move(s, guess(word))).success).toBe(true);
  });
  test("obcy, stara faza, inna partia i udawany zegar odpadają", () => {
    const s = toVote(start());
    expect(valid(s, "Ala", pick("Bartek"))).toBe(true);
    for (const p of ["", "obcy"]) expect(valid(s, p, pick("Ala"))).toBe(false);
    for (const bad of [{ rev: s.rev - 1 }, { rev: s.rev + 1 }, { nonce: s.nonce + 1 }]) expect(valid(s, "Ala", { ...pick("Bartek"), ...bad })).toBe(false);
    for (const t of ["", "obcy", "__proto__", "Ala"]) expect(valid(s, "Ala", pick(t))).toBe(false);
    for (const m of [ready, guess("Kawa"), { type: "timeout" }]) expect(valid(s, "Ala", m)).toBe(false);
    expect(valid(send(s, "Ala", pick("Bartek")), "Ala", pick("Celina"))).toBe(false);
  });
  test("głos i strzał poza swoją fazą odpadają", () => {
    const s = start(9, "pusty");
    for (const t of [s, allReady(s), speak(allReady(s))]) {
      for (const p of t.players) expect([valid(t, p, pick(t.players.find((q) => q !== p)!)), valid(t, p, guess("Kawa"))]).toEqual([false, false]);
    }
  });
  test("kto odpadł, nie mówi, nie głosuje i nie można na niego głosować", () => {
    const s = start(9);
    const [out, other] = who(s, "majority");
    const t = voteOut(s, out);
    expect(t.phase).toBe("verdict");
    expect(game.waitingFor(t)).not.toContain(out);
    expect(valid(t, out, ready)).toBe(false);
    expect(allReady(t).order).not.toContain(out);
    const v = toVote(t);
    expect(valid(v, out, pick(other))).toBe(false);
    expect(valid(v, other, pick(out))).toBe(false);
  });
});

describe("skojarzenia", () => {
  test("żywi mówią po kolei, potwierdza tylko mówiący, a na każdego jest 30 s", () => {
    let s = allReady(start(6));
    expect([...s.order].sort()).toEqual([...s.players].sort());
    const spoken: string[] = [];
    const keys = new Set<string>();
    while (s.phase === "clues") {
      const waiting = game.waitingFor(s);
      expect(waiting).toEqual([s.order[s.at]]);
      for (const p of s.players) expect(valid(s, p, ready)).toBe(p === waiting[0]);
      expect(game.turn(s).seconds).toBe(30);
      keys.add(game.turn(s).key);
      spoken.push(waiting[0]);
      s = send(s, waiting[0], ready);
    }
    expect(spoken).toEqual(allReady(start(6)).order);
    expect(keys.size).toBe(6);
    expect(s.phase).toBe("talk");
  });
  test("po czasie mówi następna osoba", () => {
    const s = allReady(start(5));
    expect(game.waitingFor(expire(s))).toEqual([s.order[1]]);
  });
  test("pierwszą osobę losuje serwer, ale nigdy Pustego", () => {
    const firsts = new Set<string>();
    for (let seed = 0; seed < 300; seed++) {
      const s = allReady(start(7, "pusty", seed));
      expect(s.roles[s.order[0]]).not.toBe("blank");
      firsts.add(s.order[0]);
    }
    expect(firsts.size).toBe(7);
  });
  test("kolejność idzie po miejscach, a następną rundę zaczyna następna żywa osoba", () => {
    const s = start(9);
    const first = allReady(s);
    const at = s.players.indexOf(first.order[0]);
    const seats = [...s.players.slice(at), ...s.players.slice(0, at)];
    expect(first.order).toEqual(seats);
    expect(allReady(skipVote(first)).order).toEqual([...seats.slice(1), seats[0]]);
    const next = seats[1];
    if (s.roles[next] === "majority") expect(allReady(voteOut(first, next)).order[0]).toBe(seats[2]);
  });
});

describe("rozmowa i głosowanie", () => {
  test("rozmowa trwa 60 s i 5 s na żywą osobę, a komplet gotowych ją kończy", () => {
    for (const n of [4, 15]) expect(game.turn(speak(allReady(start(n)))).seconds).toBe(60 + 5 * n);
    const s = speak(allReady(start(5)));
    expect(expire(s).phase).toBe("vote");
    expect(allReady(s).phase).toBe("vote");
  });
  test("odpada osoba z największą liczbą głosów; jawne są liczby głosów i jej strona", () => {
    const s = toVote(start(9));
    const [a, b, c, d] = who(s, "majority");
    const t = ballot(s, { [a]: b, [c]: b, [d]: a });
    expect(t.phase).toBe("verdict");
    expect(t.alive).toHaveLength(8);
    expect(t.log).toEqual([{ round: 1, out: b, side: "majority", tally: { [b]: 2, [a]: 1 }, runoff: false }]);
    expect(t).not.toHaveProperty("votes");
    expect(voteOut(start(9), who(start(9), "agent")[0]).log[0].side).toBe("agent");
  });
  test("remis daje dogrywkę tylko na remisujących i nie na siebie", () => {
    const s = toVote(start(9));
    const [a, b, c, d, e] = s.players;
    const t = ballot(s, { [c]: a, [d]: b });
    expect([t.phase, t.tied, game.turn(t).seconds]).toEqual(["runoff", [a, b], 20]);
    expect(game.waitingFor(t)).toEqual(s.players);
    expect([valid(t, a, pick(a)), valid(t, a, pick(b)), valid(t, c, pick(d)), valid(t, c, pick(a))]).toEqual([false, true, false, true]);
    const out = ballot(t, { [c]: a, [d]: a, [e]: b });
    expect(out.log[0]).toMatchObject({ out: a, runoff: true, tally: { [a]: 2, [b]: 1 } });
  });
  test("remis w dogrywce i dogrywka bez głosów nikogo nie usuwają", () => {
    const s = toVote(start(9));
    const [a, b] = s.players;
    const t = ballot(s, { [a]: b, [b]: a });
    for (const votes of [{ [a]: b, [b]: a }, {}]) {
      const r = ballot(t, votes);
      expect([r.phase, r.alive.length]).toEqual(["verdict", 9]);
      expect(r.log[0]).toMatchObject({ out: null, side: null, runoff: true });
    }
  });
  test("głosowanie bez głosów nikogo nie usuwa i nie ma dogrywki", () => {
    const t = skipVote(start(9));
    expect(t.phase).toBe("verdict");
    expect(t.log).toEqual([{ round: 1, out: null, side: null, tally: {}, runoff: false }]);
  });
  test("po werdykcie zaczyna się następna runda", () => {
    const t = skipVote(start(9));
    expect(game.turn(t).seconds).toBe(10);
    for (const next of [allReady(t), expire(t)]) expect([next.phase, next.round]).toEqual(["clues", 2]);
  });
});

describe.each([["swiadomy", "agent"], ["pusty", "blank"]] as const)("strzał po odpadnięciu, tryb %s: %s", (mode, role) => {
  const fallen = (n = 9, seed = 1) => {
    const s = start(n, mode, seed);
    const [shooter] = who(s, role);
    return { s, shooter, t: fall(s, shooter) };
  };
  test("tylko odpadająca osoba ma jeden strzał i 45 s", () => {
    const { s, shooter, t } = fallen();
    expect([t.phase, t.log[0].side, game.turn(t).seconds]).toEqual(["guess", role, 45]);
    expect(game.waitingFor(t)).toEqual([shooter]);
    for (const p of s.players) expect(valid(t, p, guess("Kawa"))).toBe(p === shooter);
    const miss = send(t, shooter, guess("Pudło"));
    expect(miss.phase).toBe("verdict");
    expect(valid(miss, shooter, guess(s.words.majority))).toBe(false);
  });
  test("trafienie daje samodzielną wygraną, bez względu na wielkość liter, spacje i polskie znaki", () => {
    for (let seed = 1; seed < 20; seed++) {
      const { s, shooter, t } = fallen(9, seed);
      for (const word of [s.words.majority, ` ${s.words.majority.toUpperCase()} `, normalize(s.words.majority)]) {
        const end = send(t, shooter, guess(word));
        const rest = s.players.filter((p) => p !== shooter);
        expect(end.won).toBe("guess");
        expect(game.isOver(end)).toEqual({ winners: [shooter], ranking: [shooter, ...rest], places: { ...Object.fromEntries(rest.map((p) => [p, 2])), [shooter]: 1 } });
        expect(game.waitingFor(end)).toEqual([]);
      }
    }
  });
  test("słowo agentów, pudło i brak strzału po czasie nic nie dają", () => {
    const { s, shooter, t } = fallen();
    for (const next of [send(t, shooter, guess(s.words.agent)), send(t, shooter, guess("Pudło")), expire(t)]) expect([next.phase, next.won]).toEqual(["verdict", null]);
  });
  test("strzela także jako ostatni z mniejszości; pudło daje wygraną większości", () => {
    const { s, shooter } = fallen(7);
    const t = fall(voteOut(s, s.players.find((p) => p !== shooter && s.roles[p] !== "majority")!), shooter);
    expect(t.phase).toBe("guess");
    expect(send(t, shooter, guess(s.words.majority)).won).toBe("guess");
    expect(send(t, shooter, guess("Pudło")).won).toBe("majority");
    expect(expire(t).won).toBe("majority");
  });
  test("żywy nie może strzelać", () => {
    const s = start(9, mode);
    expect(valid(toVote(s), who(s, role)[0], guess(s.words.majority))).toBe(false);
  });
  test("poza stołem nie strzela, a wyjście w trakcie strzału kończy go", () => {
    const { s, shooter, t } = fallen();
    expect(game.leave(t, shooter, createRng(1)).phase).toBe("verdict");
    let v = game.leave(toVote(s), shooter, createRng(1));
    v = ballot(v, Object.fromEntries(game.waitingFor(v).map((p) => [p, shooter])));
    expect([v.phase, v.log[0].side]).toEqual(["verdict", role]);
  });
});

describe("strzały kilku osób", () => {
  test("osoba z większości nie strzela nigdy, a agent tylko w trybie „Agent wie”", () => {
    for (const mode of ["klasyczny", "swiadomy", "pusty"]) {
      const s = start(9, mode);
      expect(fall(s, who(s, "majority")[0]).phase, mode).toBe("verdict");
      expect(fall(s, who(s, "agent")[0]).phase, mode).toBe(mode === "swiadomy" ? "guess" : "verdict");
    }
  });
  test("każdy agent ma własny strzał, a trafienie drugiego daje wygraną tylko jemu", () => {
    const s = start(11, "swiadomy");
    const [a, b] = who(s, "agent");
    const t = fall(voteOut(s, a), b);
    expect(game.waitingFor(t)).toEqual([b]);
    const end = send(t, b, guess(s.words.majority));
    expect(game.isOver(end)!.winners).toEqual([b]);
    expect(view(end, a).guesses).toEqual({ [a]: "Pudło", [b]: s.words.majority });
  });
  test("partia sprzed tej zasady nie toczy się dalej po wdrożeniu", () => expect(game.stateVersion).toBe(1));
});

describe("koniec", () => {
  test("większość wygrywa po usunięciu wszystkich agentów, także osoby, które odpadły", () => {
    for (const n of [4, 6, 7, 10, 11, 15]) {
      const s = start(n);
      let t = n > 6 ? voteOut(s, who(s, "majority")[0]) : s;
      for (const agent of who(s, "agent")) {
        expect(game.isOver(t)).toBeNull();
        t = voteOut(t, agent);
      }
      const winners = who(s, "majority");
      expect(t.won).toBe("majority");
      expect(game.isOver(t)).toEqual({
        winners, ranking: [...winners, ...who(s, "agent")],
        places: Object.fromEntries(s.players.map((p) => [p, winners.includes(p) ? 1 : winners.length + 1])),
      });
      for (const p of s.players) expect(valid(t, p, ready)).toBe(false);
    }
  });
  test("sam Pusty wystarczy, żeby gra toczyła się dalej", () => {
    const s = start(9, "pusty");
    const t = voteOut(s, who(s, "agent")[0]);
    expect([t.phase, t.won]).toEqual(["verdict", null]);
  });
  test("mniejszość wygrywa, gdy jest jej tylu co reszty żywych", () => {
    for (const mode of ["klasyczny", "pusty"]) {
      for (const n of [4, 6, 7, 8]) {
        const s = start(n, mode);
        let t = s;
        while (!game.isOver(t)) t = voteOut(t, living(t, "majority")[0]);
        const few = [...living(t, "agent"), ...living(t, "blank")];
        expect(few.length * 2).toBeGreaterThanOrEqual(t.alive.length);
        expect((few.length * 2 - t.alive.length)).toBeLessThan(2);
        expect(t.won).toBe("minority");
        expect(game.isOver(t)!.winners!.sort()).toEqual(s.players.filter((p) => s.roles[p] !== "majority").sort());
      }
    }
  });
  test("mniejszość wygrywa po przetrwaniu piątej rundy, nie wcześniej", () => {
    let t: State = start(15);
    for (let round = 1; round <= 5; round++) {
      expect(game.isOver(t)).toBeNull();
      t = toVote(t);
      expect(t.round).toBe(round);
      const [a, b] = t.alive;
      // Remis także w dogrywce: głosy padły, więc to nie bezczynność, a nikt nie odpada.
      t = ballot(ballot(t, { [a]: b, [b]: a }), { [a]: b, [b]: a });
    }
    expect([t.phase, t.won, t.alive.length]).toEqual(["over", "minority", 15]);
  });
  test("usunięcie ostatniego agenta w piątej rundzie to wygrana większości", () => {
    const s = start(6);
    let t: State = s;
    for (let i = 0; i < 4; i++) {
      t = toVote(t);
      const [a, b] = t.alive;
      t = ballot(ballot(t, { [a]: b, [b]: a }), { [a]: b, [b]: a });
    }
    expect(voteOut(t, who(s, "agent")[0]).won).toBe("majority");
  });
  test("Pusty, który chybił, wygrywa razem z agentami", () => {
    const s = start(11, "pusty");
    const [blank] = who(s, "blank");
    let t = voteOut(s, blank);
    while (!game.isOver(t)) t = voteOut(t, living(t, "majority")[0]);
    expect(t.won).toBe("minority");
    expect(game.isOver(t)!.winners).toContain(blank);
  });
  test("dwie kolejne rundy bez żadnego głosu przerywają partię, także na końcu", () => {
    const once = skipVote(start(9));
    expect(game.isOver(once)).toBeNull();
    expect(game.isOver(skipVote(once))).toEqual({ stopped: true });
    const [a, b] = once.alive;
    const draw = (s: State) => { const v = toVote(s); return ballot(ballot(v, { [a]: b, [b]: a }), {}); };
    expect(game.isOver(skipVote(draw(once)))).toBeNull();
    let t = draw(draw(draw(start(9))));
    t = skipVote(skipVote(t));
    expect([t.round, game.isOver(t)]).toEqual([5, { stopped: true }]);
  });
});

describe("wyjście i powrót", () => {
  const leave = (s: State, p: string) => game.leave(s, p, createRng(1));
  test("kto wyszedł, dalej jest w grze i można go usunąć, a po powrocie ma to samo słowo", () => {
    const s = toVote(start(9));
    const [p, q] = who(s, "majority");
    const word = view(s, p).word;
    const t = leave(s, p);
    expect([t.gone, t.alive.includes(p), game.waitingFor(t).includes(p)]).toEqual([[p], true, false]);
    expect(valid(t, q, pick(p))).toBe(true);
    expect(valid(t, p, pick(q))).toBe(false);
    expect(view(t, p)).not.toHaveProperty("word");
    const back = game.rejoin(renameId(t, p, "nowa-sesja") as State, "nowa-sesja");
    expect(back.gone).toEqual([]);
    expect(view(back, "nowa-sesja").word).toBe(word);
    expect(game.waitingFor(back)).toContain("nowa-sesja");
  });
  test("wyjście mówiącego oddaje głos następnej osobie, a kolejka omija nieobecnych", () => {
    const s = allReady(start(6));
    const t = leave(s, s.order[0]);
    expect(game.waitingFor(t)).toEqual([s.order[1]]);
    expect(game.turn(t).key).not.toBe(game.turn(s).key);
    const skipping = leave(t, s.order[2]);
    expect(game.turn(skipping).key).toBe(game.turn(t).key);
    expect(game.waitingFor(send(skipping, s.order[1], ready))).toEqual([s.order[3]]);
  });
  test("wyjście ostatniej osoby, na którą czekamy, kończy fazę", () => {
    let s = speak(allReady(start(5)));
    for (const p of s.players.slice(1)) s = send(s, p, ready);
    expect(leave(s, s.players[0]).phase).toBe("vote");
  });
  test("kto nie wrócił, nie ma miejsca, a gdy brakuje całej strony, punktów nie ma", () => {
    const s = start(7);
    const [a, b] = who(s, "agent");
    const [p] = who(s, "majority");
    const end = (gone: string[]) => {
      let t = toVote(s);
      for (const id of gone) t = leave(t, id);
      const out = (x: State, target: string) => {
        const v = x.phase === "vote" ? x : toVote(x);
        const after = ballot(v, Object.fromEntries(game.waitingFor(v).filter((id) => id !== target).map((id) => [id, target])));
        return after.phase === "guess" ? expire(after) : after;
      };
      return game.isOver(out(out(t, a), b));
    };
    expect(end([p])!.ranking).not.toContain(p);
    expect(end([p])!.winners).toHaveLength(4);
    expect(end([a, b])).toEqual({ stopped: true });
  });
  test("przy pustym stole fazy kończy sam zegar, a partia przerywa się po dwóch rundach", () => {
    let s = toVote(start(5));
    for (const p of s.players) s = leave(s, p);
    for (let i = 0; i < 30 && !game.isOver(s); i++) {
      expect(game.waitingFor(s)).toHaveLength(1);
      s = expire(s);
    }
    expect(game.isOver(s)).toEqual({ stopped: true });
  });
  test("wyjście obcego, drugie wyjście i wyjście po końcu nic nie zmieniają", () => {
    const s = toVote(start(5));
    expect(leave(s, "obcy")).toEqual(s);
    const t = leave(s, "Ala");
    expect(leave(t, "Ala")).toEqual(t);
    const over = skipVote(skipVote(start(5)));
    expect(leave(over, "Ala")).toEqual(over);
  });
});

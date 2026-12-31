import { describe, expect, test } from "vitest";
import { createRng, renameId } from "./core.ts";
import { CATEGORIES, LETTERS, type Move, panstwaMiasta as game, ROUNDS, type State, type View } from "./panstwa-miasta.ts";

// Testy napisane przed implementacją. Ustalają zasady:
// - 6 kategorii, 5 rund, każda na inną literę,
// - wszyscy piszą naraz; kto pierwszy odda kartkę, daje STOP (reszta ma 7 s),
// - potem głosowanie: odpowiedź odpada, gdy odrzuci ją ponad połowa pozostałych; zła litera odpada sama,
// - punkty: 15 jedyna ważna w kategorii, 10 unikalna, 5 powtórzona, 0 brak/odrzucona,
// - ranking po sumie punktów.

const A = "ania";
const B = "bartek";
const C = "celina";

const write = (answers: string[], done = true): Move => ({ type: "write", answers, done });
const vote = (...rejected: [string, number][]): Move => ({ type: "vote", rejected: rejected.map(([player, category]) => ({ player, category })) });
const next: Move = { type: "next" };

function send(s: State, player: string, move: Move): State {
  expect(game.validateMove(s, player, move), `${player}: ${JSON.stringify(move)}`).toBe(true);
  return game.applyMove(s, player, move, createRng(1));
}

/** Sześć odpowiedzi na literę: każda zaczyna się od niej, puste tam, gdzie ""; reszta słowa z `words`. */
const on = (letter: string, ...words: string[]) => CATEGORIES.map((_, i) => (words[i] === "" ? "" : letter + (words[i] ?? `x${i}`)));

/** Setup z ustaloną pierwszą literą. */
function start(players: string[], letter = "K"): State {
  const s = game.setup(players, createRng(1));
  return { ...s, letters: [letter, ...s.letters.slice(1)] };
}

/** Wszyscy oddają odpowiedzi, potem wszyscy głosują bez odrzuceń. */
function round(s: State, answers: Record<string, string[]>, votes: Record<string, Move> = {}): State {
  for (const p of s.players) s = send(s, p, write(answers[p]));
  for (const p of s.players) s = send(s, p, votes[p] ?? vote());
  return s;
}

const roundScores = (s: State, p: string) => (game.playerView(s, p) as View).roundScores[p];

test("setup: 6 kategorii, 5 różnych liter z puli, wszyscy piszą", () => {
  const s = game.setup([A, B], createRng(7));
  expect(CATEGORIES).toHaveLength(6);
  expect(s.letters).toHaveLength(ROUNDS);
  expect(ROUNDS).toBe(5);
  expect(new Set(s.letters).size).toBe(ROUNDS);
  expect(s.letters.every((l) => LETTERS.includes(l))).toBe(true);
  expect(game.waitingFor(s)).toEqual([A, B]);
  expect(game.turn!(s)).toEqual({ key: "write:0:", seconds: 90 });
});

describe("pisanie", () => {
  test("szkic nie kończy pisania, ale serwer go pamięta", () => {
    let s = start([A, B]);
    s = send(s, A, write(on("K"), false));
    expect(game.waitingFor(s)).toEqual([A, B]);
    expect((game.playerView(s, A) as View).answers[A]).toEqual(on("K"));
    expect(s.stop).toBeNull();
  });

  test("Gotowe daje STOP i skraca czas do 7 s", () => {
    let s = start([A, B, C]);
    s = send(s, A, write(on("K")));
    expect(s.stop).toBe(A);
    expect(game.waitingFor(s)).toEqual([B, C]);
    expect(game.turn!(s)).toEqual({ key: "write:0:stop", seconds: 7 });
    // drugie oddanie nie przejmuje STOP-u
    s = send(s, B, write(on("K")));
    expect(s.stop).toBe(A);
  });

  test("Gotowe bez kompletu też daje STOP", () => {
    let s = start([A, B, C]);
    s = send(s, A, write(on("K", "", "a")));
    expect(s.stop).toBe(A);
  });

  test("po Gotowe nie można już pisać; obcy i zła faza odpadają", () => {
    let s = start([A, B]);
    s = send(s, A, write(on("K")));
    expect(game.validateMove(s, A, write(on("K"), false))).toBe(false);
    expect(game.validateMove(s, C, write(on("K")))).toBe(false);
    expect(game.validateMove(s, B, vote())).toBe(false);
    expect(game.validateMove(s, B, next)).toBe(false);
  });

  test("schemat: 6 odpowiedzi po max 30 znaków", () => {
    expect(game.moveSchema.safeParse(write(on("K"))).success).toBe(true);
    expect(game.moveSchema.safeParse(write(on("K").slice(1))).success).toBe(false);
    expect(game.moveSchema.safeParse(write([..."abcde", "x".repeat(31)])).success).toBe(false);
  });

  test("ukrywanie: w trakcie pisania widać tylko swój szkic", () => {
    let s = start([A, B]);
    s = send(s, A, write(on("K", "omar"), false));
    s = send(s, B, write(on("K", "rokodyl")));
    const forA = game.playerView(s, A) as View;
    expect(forA.answers[A]).toEqual(on("K", "omar"));
    expect(forA.answers[B]).toBeUndefined();
    expect(forA.done).toEqual([B]);
    const forObserver = JSON.stringify(game.playerView(s, ""));
    expect(forObserver).not.toContain("omar");
    expect(forObserver).not.toContain("rokodyl");
  });

  test("ukrywanie: litery przyszłych rund są puste dla gracza i obserwatora, odsłaniają się z rundą", () => {
    let s = game.setup([A, B], createRng(3));
    for (const viewer of [A, ""]) {
      expect((game.playerView(s, viewer) as View).letters).toEqual([s.letters[0], "", "", "", ""]);
    }
    for (const phase of ["write", "vote", "summary"] as const) {
      const { letters } = game.playerView({ ...s, phase, votes: {}, round: 1 }, A) as View;
      expect(letters, phase).toEqual([s.letters[0], s.letters[1], "", "", ""]);
    }
    for (let r = 0; r < ROUNDS; r++) {
      s = round(s, { [A]: on(s.letters[r]), [B]: on(s.letters[r]) });
      if (s.phase === "summary") s = send(send(s, A, next), B, next);
    }
    expect((game.playerView(s, A) as View).letters).toEqual(s.letters);
    expect(game.setup([A, B], createRng(4)).nonce).not.toBe(s.nonce);
  });

  test("timeout: zapisany szkic jako Gotowe, a bez szkicu puste pola", () => {
    let s = start([A, B]);
    s = send(s, A, write(on("K"), false));
    expect(game.timeoutMove!(s, A, createRng(1))).toEqual(write(on("K")));
    expect(game.timeoutMove!(s, B, createRng(1))).toEqual(write(["", "", "", "", "", ""]));
  });
});

describe("głosowanie", () => {
  function voting(players: string[]) {
    let s = start(players);
    for (const p of players) s = send(s, p, write(on("K", `a${p}`, `b${p}`, `c${p}`, `d${p}`, `e${p}`, `f${p}`)));
    return s;
  }

  test("po pisaniu wszystkie odpowiedzi są jawne", () => {
    const s = voting([A, B]);
    expect(s.phase).toBe("vote");
    expect(game.turn!(s)).toEqual({ key: "vote:0:", seconds: 45 });
    expect((game.playerView(s, "") as View).answers[B]).toEqual(on("K", `a${B}`, `b${B}`, `c${B}`, `d${B}`, `e${B}`, `f${B}`));
  });

  test("nie można odrzucić własnej ani nieistniejącej odpowiedzi, głos tylko raz", () => {
    let s = voting([A, B]);
    expect(game.validateMove(s, A, vote([A, 0]))).toBe(false);
    expect(game.validateMove(s, A, vote([C, 0]))).toBe(false);
    expect(game.validateMove(s, A, vote([B, 6]))).toBe(false);
    s = send(s, A, vote([B, 0]));
    expect(game.validateMove(s, A, vote())).toBe(false);
    expect(game.waitingFor(s)).toEqual([B]);
  });

  test("2 graczy: jeden głos przeciw wystarcza", () => {
    let s = voting([A, B]);
    s = send(s, A, vote([B, 0]));
    s = send(s, B, vote());
    expect(roundScores(s, B)).toEqual([0, 10, 10, 10, 10, 10]);
  });

  test("3 graczy: trzeba 2 głosów", () => {
    let s = voting([A, B, C]);
    s = send(s, A, vote([C, 0], [C, 1]));
    s = send(s, B, vote([C, 1]));
    s = send(s, C, vote());
    expect(roundScores(s, C)).toEqual([10, 0, 10, 10, 10, 10]);
  });

  test("6 graczy: 2 z 5 to za mało, 3 wystarcza", () => {
    const six = ["p1", "p2", "p3", "p4", "p5", "p6"];
    let s = voting(six);
    s = send(s, "p1", vote(["p6", 0], ["p6", 1]));
    s = send(s, "p2", vote(["p6", 0], ["p6", 1]));
    s = send(s, "p3", vote(["p6", 1]));
    for (const p of ["p4", "p5", "p6"]) s = send(s, p, vote());
    expect(roundScores(s, "p6")).toEqual([10, 0, 10, 10, 10, 10]);
  });

  test("timeout: głos bez odrzuceń", () => {
    expect(game.timeoutMove!(voting([A, B]), A, createRng(1))).toEqual(vote());
  });
});

describe("punkty", () => {
  test("15 jedyna ważna, 10 unikalna, 5 powtórzona (bez polskich znaków i wielkości), 0 pusta lub zła litera", () => {
    let s = start([A, B, C], "Ł");
    s = round(s, {
      [A]: ["Łotwa", "Łódź", "Łoś", "Łubin", "Łyżka", ""],
      [B]: ["", " lodz ", "Łasica", "Łubin", "Kubek", ""],
      [C]: ["", "ŁÓDŹ", "Łabędź", "łubin", "", "Łucja"],
    });
    // Państwo: tylko A; Miasto: Łódź u A i C (B pisze " lodz ", czyli na L, nie Ł); Zwierzę: wszystkie różne; Roślina: Łubin x3;
    // Rzecz: Kubek na złą literę, więc Łyżka jedyna; Imię: tylko C.
    expect(roundScores(s, A)).toEqual([15, 5, 10, 5, 15, 0]);
    expect(roundScores(s, B)).toEqual([0, 0, 10, 5, 0, 0]);
    expect(roundScores(s, C)).toEqual([0, 5, 10, 5, 0, 15]);
    expect(s.totals).toEqual({ [A]: 50, [B]: 15, [C]: 35 });
  });

  test("odrzucona odpowiedź nie robi duplikatu", () => {
    let s = start([A, B, C]);
    s = round(s, { [A]: on("K", "ot"), [B]: on("K", "ot", "q"), [C]: on("K", "", "q") }, { [A]: vote([B, 0]), [C]: vote([B, 0]) });
    expect(roundScores(s, A)[0]).toBe(15);
  });
});

describe("rundy i koniec", () => {
  test.each([
    { totals: { [A]: 20, [B]: 20, [C]: 10 }, places: { [A]: 1, [B]: 1, [C]: 3 } },
    { totals: { [A]: 20, [B]: 10, [C]: 10 }, places: { [A]: 1, [B]: 2, [C]: 2 } },
  ])("miejsca uwzględniają remis: $totals", ({ totals, places }) => {
    const state: State = { ...game.setup([C, B, A], createRng(1)), phase: "over", totals };
    const expectedPlaces: Record<string, number> = places;
    expect(game.places?.(state)).toEqual(places);
    expect(game.isOver(state)?.ranking?.map((p) => expectedPlaces[p])).toEqual(Object.values(places));
  });

  test("podsumowanie, Dalej, kolejna litera; po 5 rundach ranking", () => {
    let s = game.setup([A, B], createRng(3));
    for (let r = 0; r < ROUNDS; r++) {
      const letter = s.letters[r];
      expect(s.round).toBe(r);
      // A zawsze pisze komplet, B tylko jedną odpowiedź taką samą jak A
      s = round(s, { [A]: on(letter), [B]: on(letter, "x0", "", "", "", "", "") });
      if (r < ROUNDS - 1) {
        expect(s.phase).toBe("summary");
        expect(game.isOver(s)).toBeNull();
        expect(game.turn!(s)).toEqual({ key: `summary:${r}:`, seconds: 20 });
        expect(game.timeoutMove!(s, A, createRng(1))).toEqual(next);
        s = send(s, A, next);
        expect(game.waitingFor(s)).toEqual([B]);
        s = send(s, B, next);
        expect(s.phase).toBe("write");
        expect(s.stop).toBeNull();
        expect((game.playerView(s, A) as View).answers[A]).toBeUndefined();
      }
    }
    expect(s.phase).toBe("over");
    expect(game.waitingFor(s)).toEqual([]);
    expect(s.totals).toEqual({ [A]: 5 * (5 + 5 * 15), [B]: 5 * 5 });
    expect(game.isOver(s)).toEqual({ winner: A, ranking: [A, B] });
  });

  test("remis: bez zwycięzcy", () => {
    let s = game.setup([A, B], createRng(3));
    for (let r = 0; r < ROUNDS; r++) {
      s = round(s, { [A]: on(s.letters[r]), [B]: on(s.letters[r]) });
      if (s.phase === "summary") s = send(send(s, A, next), B, next);
    }
    expect(game.isOver(s)).toEqual({ ranking: [A, B] });
  });
});

describe("P4-030: luki F4 Państw-miast", () => {
  test.each([[A, B], [A, B, C, "darek", "ela", "filip"]])("F4-004: świeża gra dla %j", (...players) => {
    expect(game.minPlayers).toBe(2);
    expect(game.maxPlayers).toBe(6);
    expect(game.isOver(game.setup(players, createRng(1)))).toBeNull();
  });

  test("F4-005: ten sam seed odtwarza stan, inny zmienia litery", () => {
    const s = game.setup([A, B], createRng(1));
    expect(game.setup([A, B], createRng(1))).toEqual(s);
    expect(game.setup([A, B], createRng(2)).letters).not.toEqual(s.letters);
  });

  test("F4-007: odpowiedź o długości 30 znaków przechodzi", () => {
    const s = game.setup([A, B], createRng(1));
    const move = write(Array<string>(6).fill(s.letters[0] + "a".repeat(29)), false);
    expect(game.moveSchema.safeParse(move).success).toBe(true);
    expect(send(s, A, move).answers[A][0]).toHaveLength(30);
    expect(game.moveSchema.safeParse(write(Array<string>(6).fill("a".repeat(31)))).success).toBe(false);
  });

  test("F4-007: ostatnia kategoria 5 przechodzi, -1 i 6 odpadają", () => {
    let s = game.setup([A, B], createRng(1));
    for (const p of [A, B]) s = send(s, p, write(on(s.letters[0])));
    for (const category of [-1, 0, 5, 6]) expect(game.validateMove(s, A, vote([B, category]))).toBe(category >= 0 && category <= 5);
  });

  test.each([
    { type: "write", answers: Array(6).fill("A"), done: "true" },
    { type: "write", answers: Array(6).fill("A") },
    { type: "vote", rejected: [{ player: B, category: 1.5 }] },
    { type: "nieznany" },
  ])("F4-008: schemat odrzuca %j", (move) => {
    expect(game.moveSchema.safeParse(move).success).toBe(false);
  });

  test("F4-006/F4-009: wygrywa B, po końcu każdy typ ruchu jest odrzucony", () => {
    let s = game.setup([A, B], createRng(3));
    for (let r = 0; r < ROUNDS; r++) {
      s = round(s, { [A]: Array<string>(6).fill(""), [B]: on(s.letters[r]) });
      if (s.phase === "summary") s = send(send(s, A, next), B, next);
    }
    expect(game.isOver(s)).toEqual({ winner: B, ranking: [B, A] });
    expect(game.waitingFor(s)).toEqual([]);
    for (const p of [A, B, "obcy"]) for (const move of [write(on("A")), vote(), next]) expect(game.validateMove(s, p, move)).toBe(false);
  });

  test("F4-010: write, vote i next nie mutują zamrożonego wejścia i zachowują JSON", () => {
    function freeze(value: unknown): void {
      if (value && typeof value === "object") {
        Object.values(value).forEach(freeze);
        Object.freeze(value);
      }
    }
    function checked(s: State, p: string, move: Move): State {
      const before = structuredClone(s);
      freeze(s);
      const result = send(s, p, move);
      expect(s).toEqual(before);
      expect(JSON.parse(JSON.stringify(result))).toEqual(result);
      return result;
    }
    let s = game.setup([A, B], createRng(1));
    const answers = on(s.letters[0]);
    s = checked(s, A, write(answers, false));
    for (const p of [A, B]) s = checked(s, p, write(answers));
    s = checked(s, A, vote([B, 5]));
    s = checked(s, B, vote());
    for (const p of [A, B]) s = checked(s, p, next);
    expect(s.round).toBe(1);
  });

  test("F4-011: szkic, kolejne oddanie, głos i gotowość nie zmieniają klucza w fazie", () => {
    let s = game.setup([A, B, C], createRng(1));
    let key = game.turn!(s).key;
    const answers = on(s.letters[0]);
    s = send(s, A, write(answers, false));
    expect(game.turn!(s).key).toBe(key);
    s = send(s, A, write(answers));
    expect(game.turn!(s).key).not.toBe(key); // pierwszy STOP zmienia termin
    key = game.turn!(s).key;
    s = send(s, B, write(answers));
    expect(game.turn!(s).key).toBe(key);
    s = send(s, C, write(answers));
    key = game.turn!(s).key;
    s = send(s, A, vote());
    expect(game.turn!(s).key).toBe(key);
    for (const p of [B, C]) s = send(s, p, vote());
    key = game.turn!(s).key;
    s = send(s, A, next);
    expect(game.turn!(s).key).toBe(key);
  });

  test("F4-054: głos A niewidoczny dla B i obserwatora aż do podsumowania", () => {
    let s = game.setup([A, B], createRng(1));
    for (const p of [A, B]) s = send(s, p, write(on(s.letters[0])));
    const rejected = [{ player: B, category: 5 }];
    s = send(s, A, vote([B, 5]));
    expect((game.playerView(s, A) as View).votes[A]).toEqual(rejected);
    for (const viewer of [B, ""]) expect((game.playerView(s, viewer) as View).votes).toEqual({});
    s = send(s, B, vote());
    expect(s.phase).toBe("summary");
    for (const viewer of [A, B, ""]) expect((game.playerView(s, viewer) as View).votes).toEqual({ [A]: rejected, [B]: [] });
  });
});

test("P4-062: Ł nie losuje się w rundach (kategoria Państwo jest na nią systemowo słabsza)", () => {
  expect(LETTERS).toBe("ABCDEFGHIJKLMNOPRSTUWZ");
  for (let seed = 1; seed <= 1000; seed++) {
    const { letters } = game.setup([A, B], createRng(seed));
    expect(letters, `seed ${seed}`).toHaveLength(ROUNDS);
    expect(new Set(letters).size, `seed ${seed}`).toBe(ROUNDS);
    expect(letters.every((l) => LETTERS.includes(l) && l !== "Ł"), `seed ${seed}: ${letters}`).toBe(true);
  }
  expect(game.setup([A, B], createRng(7)).letters).toEqual(game.setup([A, B], createRng(7)).letters);
});

describe("40-09: ktoś wychodzi i wraca", () => {
  const D = "darek";
  const quit = (s: State, ...ids: string[]) => ids.reduce((t, p) => game.leave!(t, p, createRng(1)), s);
  /** Powrót pod nowym id sesji, jak na serwerze. */
  const back = (s: State, from: string, id = `${from}2`) => game.rejoin!(renameId(s, from, id), id);
  const all = (s: State, players: string[], move: (p: string) => Move) => players.reduce((t, p) => send(t, p, move(p)), s);
  const own = (p: string) => on("K", ...CATEGORIES.map((_, i) => `${p}${i}`));
  const voting = (players: string[]) => all(start(players), players, (p) => write(own(p)));
  const key = (s: State) => game.turn!(s).key;

  test("pisanie: wyjście nie daje STOP ani nie zmienia klucza, nikt na tę osobę nie czeka", () => {
    let s = start([A, B, C, D]);
    s = send(s, D, write(own(D), false));
    const before = structuredClone(s);
    const left = quit(s, D);
    expect(s).toEqual(before);
    expect(left).toMatchObject({ phase: "write", stop: null, done: [] });
    expect(key(left)).toBe(key(s));
    expect(game.waitingFor(left)).toEqual([A, B, C]);
    expect(game.validateMove(left, D, write(own(D)))).toBe(false);
    expect(JSON.parse(JSON.stringify(left))).toEqual(left);
  });

  test("pisanie: wychodzi ostatnia pisząca osoba, zaczyna się głosowanie z jej szkicem", () => {
    let s = start([A, B, C]);
    s = send(s, C, write(own(C), false));
    s = all(s, [A, B], (p) => write(own(p)));
    s = quit(s, C);
    expect(s).toMatchObject({ phase: "vote", stop: null });
    expect(game.waitingFor(s)).toEqual([A, B]);
    expect((game.playerView(s, A) as View).answers[C]).toEqual(own(C));
  });

  test("STOP dany przed wyjściem zostaje, a powrót nie zmienia klucza", () => {
    let s = send(start([A, B, C]), A, write(own(A)));
    const stop = key(s);
    s = quit(s, A);
    expect(key(s)).toBe(stop);
    expect(game.turn!(s).seconds).toBe(7);
    s = back(s, A);
    expect(key(s)).toBe(stop);
    expect(game.waitingFor(s)).toEqual([B, C]);
  });

  test("odpowiedzi z bieżącej rundy liczą się do powtórzeń, a w następnej już ich nie ma", () => {
    let s = start([A, B, C]);
    s = send(s, C, write(on("K", "ot", "", "", "", "", ""), false));
    s = quit(s, C);
    s = all(s, [A, B], (p) => write(p === A ? on("K", "ot", "a") : on("K", "ura", "b")));
    s = all(s, [A, B], () => vote());
    expect(roundScores(s, A)[0]).toBe(5);
    expect(roundScores(s, B)[0]).toBe(10);
    expect(roundScores(s, C)[0]).toBe(5);
    s = all(s, [A, B], () => next);
    expect(s).toMatchObject({ phase: "write", round: 1 });
    const letter = s.letters[1];
    s = all(s, [A, B], (p) => write(p === A ? on(letter) : Array<string>(6).fill("")));
    s = all(s, [A, B], () => vote());
    // Bez wpisu w answers: zero, a nie wyjątek.
    expect(roundScores(s, C)).toEqual([0, 0, 0, 0, 0, 0]);
    expect(roundScores(s, A)[0]).toBe(15);
  });

  test("głosowanie: kto wyszedł bez głosu, nie podnosi progu", () => {
    let s = quit(voting([A, B, C]), C);
    expect(s.phase).toBe("vote");
    s = send(s, A, vote([B, 0]));
    s = send(s, B, vote());
    expect(roundScores(s, B)[0]).toBe(0);
    // Połowa to dalej za mało.
    s = quit(voting([A, B, C, D]), D);
    s = send(s, A, vote([C, 0]));
    s = all(s, [B, C], () => vote());
    expect(roundScores(s, C)[0]).toBe(10);
  });

  test("głosowanie: głos oddany przed wyjściem liczy się dalej, za i przeciw", () => {
    const base = quit(send(voting([A, B, C, D]), D, vote([C, 0])), D);
    expect(game.waitingFor(base)).toEqual([A, B, C]);
    let s = send(base, A, vote([C, 0]));
    s = all(s, [B, C], () => vote());
    expect(roundScores(s, C)[0]).toBe(0);
    // Jeden głos z trzech (A, B i D, który wyszedł) to za mało.
    s = all(base, [A, B, C], () => vote());
    expect(roundScores(s, C)[0]).toBe(10);
  });

  test("głosowanie: odpowiedzi osoby, która wyszła, można odrzucić; wyjście ostatniej bez głosu liczy rundę", () => {
    let s = all(voting([A, B, C]), [A, B], () => vote([C, 0]));
    const vk = key(s);
    s = quit(s, C);
    expect(s.phase).toBe("summary");
    expect(key(s)).not.toBe(vk);
    expect(roundScores(s, C)).toEqual([0, 10, 10, 10, 10, 10]);
    expect(s.totals[C]).toBe(50);
  });

  test("podsumowanie: nie czekamy na „Dalej” nieobecnego, a jego wyjście może zacząć rundę", () => {
    let s = all(voting([A, B, C]), [A, B, C], () => vote());
    expect(game.waitingFor(quit(s, C))).toEqual([A, B]);
    s = all(s, [A, B], () => next);
    s = quit(s, C);
    expect(s).toMatchObject({ phase: "write", round: 1 });
    expect(game.waitingFor(s)).toEqual([A, B]);
  });

  test("powrót w pisaniu oddaje szkic i punkty, w głosowaniu głos, bez zmiany klucza", () => {
    let s = send(start([A, B, C]), C, write(own(C), false));
    s = quit({ ...s, totals: { [A]: 1, [B]: 2, [C]: 30 } }, C);
    s = back(s, C);
    expect(key(s)).toBe("write:0:");
    expect(game.waitingFor(s)).toEqual([A, B, "celina2"]);
    expect((game.playerView(s, "celina2") as View).answers).toEqual({ celina2: own(C) });
    expect(s.totals.celina2).toBe(30);

    s = quit(voting([A, B, C]), C);
    expect(game.waitingFor(back(s, C))).toEqual([A, B, "celina2"]);
    s = back(quit(send(voting([A, B, C]), C, vote([A, 0])), C), C);
    expect(game.waitingFor(s)).toEqual([A, B]);
    expect(game.validateMove(s, "celina2", vote())).toBe(false);
  });

  test("dwie osoby wychodzą, dwie grają do końca, jeden głos przeciw wystarcza", () => {
    let s = quit(game.setup([A, B, C, D], createRng(3)), D);
    s = send(s, A, write(on(s.letters[0])));
    s = quit(s, C);
    s = send(s, B, write(on(s.letters[0], "inne")));
    s = send(s, A, vote([B, 0]));
    s = send(s, B, vote());
    expect(roundScores(s, B)[0]).toBe(0);
    while (s.phase !== "over") {
      const [p] = game.waitingFor(s);
      expect([A, B]).toContain(p);
      s = send(s, p, game.timeoutMove!(s, p, createRng(1)));
    }
    expect(s.round).toBe(ROUNDS - 1);
  });
});

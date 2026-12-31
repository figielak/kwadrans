import { describe, expect, it } from "vitest";
import { createRng, normalize } from "./core.ts";
import { QUESTIONS } from "./kto-z-nas-dane.ts";
import {
  ABANDON_MS, actionSchema, CATEGORIES, choose, draw, isExpired, join, leave, LOBBY_MS, MAX_PLAYERS, MIN_PLAYERS, open, OVER_MS, QUESTION_SECONDS,
  type Refusal, REVEAL_SECONDS, ROUNDS, start, type State, stop, tick, tvView, TV_FINAL_MS, view, vote,
} from "./kto-z-nas.ts";

/*
 * Zasady „Kto z nas?”, gry całej sali imprezy:
 * - 4-30 osób, każda dołącza sama; wskazać można tylko kogoś, kto jest w grze, także siebie,
 * - 8 pytań z wybranej kategorii, 30 s na każde; pytanie kończy się wcześniej, gdy odpowiedzą wszyscy,
 * - każdy oddaje naraz głos (kto pasuje) i typ (kto dostanie najwięcej głosów); do końca pytania może je zmienić,
 * - trafiony typ to 1 pkt; przy remisie 2-3 osób na czele trafny jest typ na każdą z nich, przy większym na nikogo,
 * - poniżej 3 ważnych głosów wyniku nie ma, bo zdradzałby, kto jak głosował,
 * - wychodzi tylko wynik zbiorczy: kto prowadzi i ile ma głosów; w trakcie widzę wyłącznie własne punkty,
 * - TV pokazuje tylko wyniki, nigdy trwającego pytania,
 * - wyjście w trakcie: osoba znika z listy, a głosy na nią się nie liczą; poniżej 4 osób gra się przerywa bez wyniku.
 */

const T0 = 1_000_000;
const NICKS = ["Ala", "Bartek", "Celina", "Darek", "Ela", "Franek"];
const [A, B, C, D, E, F] = [1, 2, 3, 4, 5, 6];
const person = (id: number) => ({ id, nick: NICKS[id - 1] ?? `Osoba ${id}` });

const ok = (result: State | Refusal): State => {
  if (typeof result === "string") throw new Error(`odmowa: ${result}`);
  return result;
};
function lobby(n: number, category = "rozgrzewka"): State {
  let state = open("partia", person(A), category, T0);
  for (let id = 2; id <= n; id++) state = ok(join(state, person(id), T0));
  return state;
}
const game = (n: number, seed = 1) => ok(start(lobby(n), A, [], createRng(seed), T0));
/** Głosy wszystkich naraz: [głos, typ] kolejnych osób; null to brak odpowiedzi. */
function round(state: State, ballots: ([number, number] | null)[], now = state.deadline! - 1000): State {
  ballots.forEach((b, i) => {
    if (b) state = ok(vote(state, i + 1, { round: state.round, vote: b[0], guess: b[1] }, now));
  });
  return state.phase === "question" ? tick(state, state.deadline!) : state;
}
const next = (state: State) => tick(state, state.deadline!);
/** Cała partia z tymi samymi głosami w każdym pytaniu. */
function whole(state: State, ballots: ([number, number] | null)[]): State {
  while (state.phase !== "over") state = state.phase === "question" ? round(state, ballots) : next(state);
  return state;
}

describe("pytania", () => {
  it("każda z pięciu kategorii ma co najmniej cztery partie bez powtórki", () => {
    expect(Object.keys(QUESTIONS)).toEqual(CATEGORIES.map((c) => c.id).filter((id) => id !== "mieszane"));
    for (const list of Object.values(QUESTIONS)) expect(list.length).toBeGreaterThanOrEqual(4 * ROUNDS);
  });
  it("kategorie nazywają się tak, jak ustalono", () => {
    expect(CATEGORIES.map((c) => c.name)).toEqual(["Na rozgrzewkę", "Absurdalne", "Imprezowe", "Bez cenzury", "Sylwestrowe", "Mieszane"]);
  });
  it("są krótkie, zaczynają się od „Kto z nas” i nie powtarzają się w żadnej kategorii", () => {
    const all = Object.values(QUESTIONS).flat();
    for (const q of all) {
      expect(q).toMatch(/^Kto z nas [^—–]+\?$/);
      expect(q.length, q).toBeLessThanOrEqual(85);
    }
    expect(new Set(all.map(normalize)).size).toBe(all.length);
  });
  it("partia ma osiem różnych pytań z wybranej kategorii, a inne ziarno daje inne", () => {
    const list = draw("sylwestrowe", [], createRng(1));
    expect(new Set(list).size).toBe(ROUNDS);
    for (const q of list) expect(QUESTIONS.sylwestrowe).toContain(q);
    expect(draw("sylwestrowe", [], createRng(1))).toEqual(list);
    expect(draw("sylwestrowe", [], createRng(2))).not.toEqual(list);
  });
  it("„Mieszane” bierze z każdej z pięciu kategorii", () => {
    const list = draw("mieszane", [], createRng(3));
    for (const pool of Object.values(QUESTIONS)) expect(list.some((q) => pool.includes(q))).toBe(true);
    expect(new Set(list).size).toBe(ROUNDS);
  });
  it("najpierw idą pytania, których ta impreza nie widziała, a potem najdawniejsze", () => {
    const pool = QUESTIONS.absurdalne;
    const used = pool.slice(0, pool.length - 3);
    const list = draw("absurdalne", used, createRng(4));
    for (const q of pool.slice(-3)) expect(list).toContain(q);
    expect([...list].filter((q) => used.includes(q)).sort()).toEqual(used.slice(0, ROUNDS - 3).sort());
  });
});

describe("zbiórka", () => {
  it("zakładający jest w grze i ją prowadzi, reszta dołącza sama", () => {
    const state = lobby(1);
    expect(state).toMatchObject({ phase: "lobby", host: A, players: [person(A)] });
    expect(ok(join(state, person(B), T0)).players).toEqual([person(A), person(B)]);
  });
  it("drugie dołączenie tej samej osoby niczego nie zmienia", () => {
    const state = lobby(2);
    expect(ok(join(state, person(B), T0)).players).toHaveLength(2);
  });
  it("mieści trzydzieści osób, trzydziesta pierwsza dostaje odmowę", () => {
    const state = lobby(MAX_PLAYERS);
    expect(MAX_PLAYERS).toBe(30);
    expect(state.players).toHaveLength(30);
    expect(join(state, person(31), T0)).toBe("full");
  });
  it("rusza od czterech osób i tylko na znak prowadzącego", () => {
    expect(MIN_PLAYERS).toBe(4);
    expect(start(lobby(3), A, [], createRng(1), T0)).toBe("few");
    expect(start(lobby(4), B, [], createRng(1), T0)).toBe("forbidden");
    expect(ok(start(lobby(4), A, [], createRng(1), T0))).toMatchObject({ phase: "question", round: 0 });
  });
  it("kategorię zmienia tylko prowadzący i tylko na istniejącą", () => {
    expect(ok(choose(lobby(4), A, "absurdalne", T0)).category).toBe("absurdalne");
    expect(choose(lobby(4), B, "absurdalne", T0)).toBe("forbidden");
    expect(choose(game(4), A, "absurdalne", T0)).toBe("phase");
    expect(actionSchema.safeParse({ type: "category", category: "constructor" }).success).toBe(false);
  });
  it("po starcie nie da się dołączyć ani wystartować drugi raz", () => {
    expect(join(game(4), person(E), T0)).toBe("phase");
    expect(start(game(4), A, [], createRng(1), T0)).toBe("phase");
  });
  it("gdy prowadzący wyjdzie, rolę przejmuje następna osoba", () => {
    expect(leave(lobby(3), A, T0)).toMatchObject({ host: B, players: [person(B), person(C)] });
  });
  it("zbiórka bez ruchu wygasa, a dołączenie ją przedłuża", () => {
    expect(isExpired(lobby(2), T0 + LOBBY_MS)).toBe(false);
    expect(isExpired(lobby(2), T0 + LOBBY_MS + 1)).toBe(true);
    expect(isExpired(ok(join(lobby(2), person(C), T0 + LOBBY_MS)), T0 + LOBBY_MS + 1)).toBe(false);
    expect(isExpired(leave(lobby(1), A, T0), T0)).toBe(true);
  });
});

describe("odpowiedź", () => {
  const ballot = (vote: number, guess: number, round = 0) => ({ round, vote, guess });
  it("głos i typ mogą paść na siebie i na dwie różne osoby", () => {
    expect(view(ok(vote(game(4), A, ballot(A, B), T0)), A, T0).mine).toEqual({ vote: A, guess: B });
  });
  it("odrzuca osobę spoza gry, głos na kogoś spoza gry i zły numer pytania", () => {
    expect(vote(game(4), E, ballot(A, A), T0)).toBe("unknown");
    expect(vote(game(4), A, ballot(E, A), T0)).toBe("unknown");
    expect(vote(game(4), A, ballot(A, E), T0)).toBe("unknown");
    expect(vote(game(4), A, ballot(A, B, 1), T0)).toBe("late");
  });
  it("przyjmuje odpowiedź do końca czasu i ani chwili dłużej", () => {
    const state = game(4);
    expect(typeof vote(state, A, ballot(A, B), state.deadline! - 1)).toBe("object");
    expect(vote(state, A, ballot(A, B), state.deadline!)).toBe("late");
  });
  it("odrzuca głos w zbiórce, odsłonie i po końcu", () => {
    expect(vote(lobby(4), A, ballot(A, B), T0)).toBe("late");
    expect(vote(next(game(4)), A, ballot(A, B), T0)).toBe("late");
    expect(vote(whole(game(4), [[A, A], [A, A], [A, A], [A, A]]), A, ballot(A, B, ROUNDS - 1), T0)).toBe("late");
  });
  it("odpowiedź można zmienić, a liczy się ostatnia", () => {
    let state = ok(vote(game(4), A, ballot(B, B), T0));
    state = ok(vote(state, A, ballot(C, C), T0));
    expect(view(state, A, T0)).toMatchObject({ answered: 1, mine: { vote: C, guess: C } });
  });
  it("ma 30 sekund, a komplet odpowiedzi kończy pytanie od razu", () => {
    expect(QUESTION_SECONDS).toBe(30);
    const state = game(4);
    expect(state.deadline).toBe(T0 + 30_000);
    expect(tick(state, T0 + 29_999)).toBe(state);
    expect(tick(state, T0 + 30_000).phase).toBe("reveal");
    let full = state;
    for (const id of [A, B, C]) full = ok(vote(full, id, ballot(A, A), T0 + 5000));
    expect(full.phase).toBe("question");
    full = ok(vote(full, D, ballot(A, A), T0 + 5000));
    expect(full).toMatchObject({ phase: "reveal", deadline: T0 + 5000 + REVEAL_SECONDS * 1000 });
  });
  it("schemat odrzuca śmieci z sieci", () => {
    const good = { type: "vote", id: "x", round: 0, vote: 1, guess: 2 };
    expect(actionSchema.safeParse(good).success).toBe(true);
    for (const bad of [null, "vote", { type: "vote" }, { ...good, vote: "1" }, { ...good, guess: 1.5 }, { ...good, round: -1 }, { ...good, round: ROUNDS }, { type: "hack" }, { type: "open", category: "inna" }]) {
      expect(actionSchema.safeParse(bad).success, JSON.stringify(bad)).toBe(false);
    }
  });
});

describe("punkty", () => {
  const hits = (state: State) => state.players.map((p) => view(state, p.id, state.deadline!).hit);
  it("trafiony typ to jeden punkt, bez względu na własny głos", () => {
    const state = round(game(4), [[A, B], [B, A], [B, B], [B, C]]);
    expect(state.reveal).toMatchObject({ leaders: [person(B)], count: 3, votes: 4, tied: 1 });
    expect(hits(state)).toEqual([true, false, true, false]);
    expect(view(state, A, T0).score).toBe(1);
    expect(view(state, B, T0).score).toBe(0);
  });
  it("przy remisie dwóch osób trafny jest typ na każdą z nich", () => {
    const state = round(game(4), [[A, A], [A, B], [B, C], [B, D]]);
    expect(state.reveal).toMatchObject({ leaders: [person(A), person(B)], count: 2, tied: 2 });
    expect(hits(state)).toEqual([true, true, false, false]);
  });
  it("przy remisie trzech osób też", () => {
    const state = round(game(6), [[A, A], [A, B], [B, C], [B, D], [C, E], [C, F]]);
    expect(state.reveal).toMatchObject({ leaders: [person(A), person(B), person(C)], count: 2, tied: 3 });
    expect(hits(state)).toEqual([true, true, true, false, false, false]);
  });
  it("przy remisie czterech osób nikt nie dostaje punktu, a nazwisk nie ma", () => {
    const state = round(game(4), [[A, A], [B, B], [C, C], [D, D]]);
    expect(state.reveal).toMatchObject({ leaders: [], count: 1, votes: 4, tied: 4 });
    expect(hits(state)).toEqual([false, false, false, false]);
  });
  it("kto nie odpowiedział, nie ma punktu i nie widzi pudła", () => {
    const state = round(game(4), [[A, A], [A, A], [A, A], null]);
    expect(hits(state)).toEqual([true, true, true, null]);
  });
  it("poniżej trzech głosów wyniku nie ma", () => {
    for (const ballots of [[], [[A, A]], [[A, A], [B, A]]] as [number, number][][]) {
      const state = round(game(5), ballots);
      expect(state.reveal).toEqual({ question: state.questions[0], leaders: [], count: 0, votes: ballots.length, tied: 0 });
      expect(hits(state).some(Boolean)).toBe(false);
    }
    expect(round(game(5), [[A, A], [A, A], [A, A]]).reveal!.leaders).toEqual([person(A)]);
  });
});

describe("przebieg i koniec", () => {
  it("ma osiem pytań, a po ostatniej odsłonie koniec", () => {
    let state = game(4);
    for (let i = 0; i < ROUNDS; i++) {
      expect(state).toMatchObject({ phase: "question", round: i });
      state = round(state, [[A, A], [A, A], [A, A], [A, A]]);
      expect(state.phase).toBe("reveal");
      state = next(state);
    }
    expect(ROUNDS).toBe(8);
    expect(state).toMatchObject({ phase: "over", stopped: null });
  });
  it("tabela idzie od najlepszych, remis dzieli miejsce", () => {
    const { rows } = whole(game(4), [[C, A], [C, C], [C, C], [C, B]]);
    expect(rows.map(({ id, score, place }) => [id, score, place])).toEqual([[B, 8, 1], [C, 8, 1], [A, 0, 3], [D, 0, 3]]);
  });
  it("kto ani razu nie odpowiedział, nie wchodzi do wyniku", () => {
    expect(whole(game(5), [[A, A], [A, A], [A, B], [A, B], null]).rows.map((r) => r.id)).toEqual([A, B, C, D]);
  });
  it("gra bez odpowiedzi kończy się bez wyniku", () => {
    expect(whole(game(4), [])).toMatchObject({ phase: "over", stopped: "idle", rows: [] });
  });
  it("prowadzący albo administrator może przerwać grę, inni nie", () => {
    expect(stop(game(4), B, false, T0)).toBe("forbidden");
    expect(ok(stop(game(4), B, true, T0))).toMatchObject({ phase: "over", stopped: "host", rows: [] });
    expect(ok(stop(game(4), A, false, T0)).stopped).toBe("host");
    expect(stop(whole(game(4), []), A, false, T0)).toBe("phase");
  });
  it("gra porzucona na długo przerywa się zamiast toczyć dalej", () => {
    const state = game(4);
    expect(tick(state, state.deadline! + ABANDON_MS).phase).toBe("reveal");
    expect(tick(state, state.deadline! + ABANDON_MS + 1)).toMatchObject({ phase: "over", stopped: "idle" });
  });
  it("cisza po ostatniej odsłonie nie zabiera gotowego wyniku", () => {
    let state = game(4);
    while (state.phase !== "reveal" || state.round < ROUNDS - 1) state = state.phase === "question" ? round(state, [[A, A], [A, A], [A, A], [A, A]]) : next(state);
    expect(tick(state, state.deadline! + 5 * ABANDON_MS)).toMatchObject({ phase: "over", stopped: null });
  });
  it("po przestoju serwera następne pytanie ma pełny czas", () => {
    const state = next(game(4));
    expect(tick(state, state.deadline! + 60_000)).toMatchObject({ phase: "question", round: 1, deadline: state.deadline! + 90_000 });
  });
  it("wynik znika po pół godzinie", () => {
    const state = whole(game(4), [[A, A], [A, A], [A, A], [A, A]]);
    expect(isExpired(state, state.changedAt + OVER_MS)).toBe(false);
    expect(isExpired(state, state.changedAt + OVER_MS + 1)).toBe(true);
  });
});

describe("wyjście w trakcie", () => {
  it("głosy na osobę, która wyszła, przepadają, ale nie wychodzi na jaw, ile ich było", () => {
    let state = game(6);
    for (const id of [A, B, C]) state = ok(vote(state, id, { round: 0, vote: F, guess: F }, T0));
    for (const id of [D, E]) state = ok(vote(state, id, { round: 0, vote: A, guess: F }, T0));
    const after = leave(state, F, T0);
    // Wszyscy, którzy zostali, już odpowiedzieli, więc pytanie się kończy; dwa ważne głosy to za mało na wynik.
    expect(after).toMatchObject({ phase: "reveal", reveal: { leaders: [], votes: 2 } });
  });
  it("odpowiedź osoby, która wyszła, znika, a gra toczy się dalej", () => {
    let state = ok(vote(game(5), E, { round: 0, vote: A, guess: A }, T0));
    state = leave(state, E, T0);
    expect(state.phase).toBe("question");
    expect(view(state, A, T0)).toMatchObject({ answered: 0, total: 4 });
    expect(vote(state, A, { round: 0, vote: E, guess: A }, T0)).toBe("unknown");
  });
  it("poniżej czterech osób gra się przerywa bez wyniku", () => {
    expect(leave(game(4), D, T0)).toMatchObject({ phase: "over", stopped: "few", rows: [] });
  });
  it("prowadzenie przechodzi dalej, a obca osoba niczego nie zmienia", () => {
    expect(leave(game(5), A, T0).host).toBe(B);
    const state = game(5);
    expect(leave(state, 99, T0)).toBe(state);
  });
  it("po końcu osoba znika z tabeli, a miejsca zostają", () => {
    const state = leave(whole(game(4), [[A, A], [A, A], [A, B], [A, B]]), A, T0);
    expect(state.rows.map(({ id, place }) => [id, place])).toEqual([[B, 1], [C, 3], [D, 3]]);
  });
});

describe("tajność", () => {
  const secret = [[B, C], [B, C], [B, D], [C, B], [C, D]] as [number, number][];
  const asked = () => {
    let state = game(6);
    secret.forEach(([v, g], i) => (state = ok(vote(state, i + 1, { round: 0, vote: v, guess: g }, T0))));
    return state;
  };
  it("w trakcie pytania widzę tylko własną odpowiedź i liczbę oddanych", () => {
    const state = asked();
    const mine = view(state, A, T0);
    expect(mine).toMatchObject({ question: state.questions[0], mine: { vote: B, guess: C }, answered: 5, total: 6, reveal: null, rows: [] });
    expect(view(state, F, T0).mine).toBeNull();
    for (const key of ["ballots", "hits", "scores", "questions", "active"]) expect(mine).not.toHaveProperty(key);
  });
  it("kto nie jest w grze, nie widzi pytania, odpowiedzi ani odsłony", () => {
    expect(view(asked(), 99, T0)).toMatchObject({ me: 99, joined: false, question: null, mine: null, reveal: null, hit: null });
    expect(view(tick(asked(), T0 + 30_000), 99, T0 + 30_000)).toMatchObject({ question: null, reveal: null, hit: null });
  });
  it("odsłona to tylko czoło i liczba głosów, a stan nie trzyma już, kto jak głosował", () => {
    const state = tick(asked(), T0 + 30_000);
    expect(state.reveal).toEqual({ question: state.questions[0], leaders: [person(B)], count: 3, votes: 5, tied: 1 });
    expect(state.ballots).toEqual({});
    expect(view(state, A, T0).mine).toBeNull();
  });
  it("w trakcie gry cudzych punktów nie widać, bo zdradzałyby typ", () => {
    const state = tick(asked(), T0 + 30_000);
    const seen = view(state, A, T0);
    expect(seen).toMatchObject({ score: 0, hit: false, rows: [] });
    expect(seen.players).toEqual(state.players);
  });
  it("koniec gry kasuje także ostatnie trafienia", () => {
    const state = whole(game(4), [[A, A], [A, A], [A, B], [A, B]]);
    expect(state).toMatchObject({ ballots: {}, hits: {}, reveal: null });
  });
});

describe("telewizor", () => {
  it("milczy w zbiórce, w trakcie pytania i po przerwanej grze", () => {
    expect(tvView(lobby(4), T0)).toBeNull();
    expect(tvView(game(4), T0)).toBeNull();
    expect(tvView(ok(stop(game(4), A, false, T0)), T0)).toBeNull();
  });
  it("pokazuje odsłonę bez trafień i punktów osób", () => {
    const state = round(game(4), [[A, B], [B, A], [B, B], [B, C]]);
    expect(tvView(state, T0)).toEqual({ kind: "reveal", id: "partia", round: 0, rounds: ROUNDS, reveal: state.reveal });
  });
  it("na końcu pokazuje tabelę przez chwilę, a potem oddaje ekran imprezie", () => {
    const state = whole(game(4), [[A, A], [A, A], [A, B], [A, B]]);
    expect(tvView(state, state.changedAt + TV_FINAL_MS)).toEqual({ kind: "final", id: "partia", rows: state.rows });
    expect(tvView(state, state.changedAt + TV_FINAL_MS + 1)).toBeNull();
  });
});

describe("stan", () => {
  it("ruchy nie zmieniają poprzedniego obiektu, a partia zapisywana po każdym toczy się tak samo", () => {
    const freeze = <T>(value: T): T => {
      if (value && typeof value === "object") Object.values(Object.freeze(value)).forEach(freeze);
      return value;
    };
    const saved = (state: State): State => freeze(JSON.parse(JSON.stringify(state)));
    const plan = [[A, A], [A, B], [B, C], [B, D]] as [number, number][];
    let state = saved(game(4));
    while (state.phase !== "over") {
      if (state.phase === "question") plan.forEach(([v, g], i) => (state = saved(ok(vote(state, i + 1, { round: state.round, vote: v, guess: g }, state.deadline! - 1000)))));
      state = saved(tick(state, state.deadline!));
    }
    expect(state).toEqual(whole(game(4), plan));
  });
  it("widok podaje, ile czasu zostało", () => {
    expect(view(game(4), A, T0 + 12_000).msLeft).toBe(18_000);
    expect(view(game(4), A, T0 + 99_000).msLeft).toBe(0);
    expect(view(lobby(4), A, T0).msLeft).toBeNull();
  });
});

import { describe, expect, test } from "vitest";
import { createRng, type MoveContext, type PlayerId } from "./core.ts";
import { CHECK_SECONDS, COUNTDOWN_SECONDS, czolko as game, KIM, LOCAL_MAX, MAX_WORDS, MODES, type Move, PLAY_SECONDS, READY_SECONDS, scoreTurns, type State, type View } from "./czolko.ts";
import { DECKS } from "./czolko-dane.ts";

// Testy napisane przed implementacją. Ustalają zasady (ZASADY-GIER §21):
// - 3-6 graczy, tryby to talie: ogolne (domyślna), pokaz, dorosli; setup przyjmuje do 10 osób,
// - zgaduje się po kolei od players[0]; 3-5 osób po dwa razy, 6 i więcej raz,
// - tura: ready (45 s) → play (3 + 60 s) → check (30 s), potem następna osoba albo over,
// - hasła oznacza jeden klikający: osoba, która zgaduje następna,
// - klikający cofa ostatnie oznaczenie, a inny podpowiadający może przejąć przyciski,
// - mark ma numer hasła, więc powtórka niczego nie zmienia; w turze najwyżej MAX_WORDS haseł,
// - turę kończy tylko zegar (end); hasło przerwane przez czas zostaje na liście jako niezgadnięte, pokazane nigdy nie wraca do talii,
// - w check zgadujący zmienia dowolne hasło tury i wskazuje najlepszą podpowiedź (nie siebie); next bez zgadniętych albo z zegara,
// - 1 pkt za hasło, najlepiej podpowiadający połowę w górę; największa suma wygrywa, remis na górze bez zwycięzcy,
// - w ready nikt nie widzi haseł, w play następnego hasła nie dostaje nikt, talii nie widzi nikt.

const NAMES = ["ania", "bartek", "celina", "darek", "ewa", "filip", "gosia", "hubert", "iza", "jan"];
const [A, B, C] = NAMES;
const seats = (n: number) => NAMES.slice(0, n);
const TIMEOUT: MoveContext = { source: "timeout" };

function freeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(freeze);
  }
  return value;
}
const start = (n = 3, seed = 1, mode?: string) => freeze(game.setup(seats(n), createRng(seed), mode));
const view = (s: State, p = "") => game.playerView(s, p) as View;
type Unstamped<M> = M extends Move ? Omit<M, "nonce" | "turn"> : never;
type Plain = Unstamped<Move>;
const stamp = (s: State, move: Plain) => ({ nonce: view(s).nonce, turn: view(s).turn, ...move }) as Move;
const can = (s: State, p: PlayerId, move: Plain, context?: MoveContext): boolean => game.validateMove(s, p, stamp(s, move), context);
function send(s: State, p: PlayerId, move: Plain, context?: MoveContext): State {
  expect(can(s, p, move, context), `${p}: ${JSON.stringify(move)}`).toBe(true);
  return freeze(game.applyMove(s, p, stamp(s, move), createRng(7)));
}
function clock(s: State): State {
  const [p] = game.waitingFor(s);
  const move = game.timeoutMove!(s, p, createRng(1));
  expect(game.validateMove(s, p, move, TIMEOUT)).toBe(true);
  return freeze(game.applyMove(s, p, move, createRng(7)));
}
const guesser = (s: State) => view(s).guesser;
const go = (s: State) => send(s, guesser(s), { type: "start" });
const hits = (s: State, marks: boolean[]) => marks.reduce((acc, hit) => send(acc, view(acc).clicker!, { type: "mark", index: view(acc).marks.length, hit }), s);
/** Cała tura: `count` zgadniętych i wskazanie najlepszej podpowiedzi. */
function round(s: State, count: number, best?: PlayerId): State {
  const checked = clock(hits(go(s), Array(count).fill(true)));
  return count ? send(checked, guesser(checked), { type: "best", player: best! }) : send(checked, guesser(checked), { type: "next" });
}
const play = (n: number, count: (turn: number) => number, best: (s: State) => PlayerId) => {
  let s = start(n);
  while (!game.isOver(s)) s = round(s, count(view(s).turn), best(s));
  return s;
};

describe("definicja i start", () => {
  test("3-15 graczy, trzy talie i „Kim jestem?”, domyślna ogólna, bez rekordu", () => {
    expect([game.id, game.name, game.minPlayers, game.maxPlayers]).toEqual(["czolko", "Czółko", 3, 15]);
    expect(MODES.map((m) => m.id)).toEqual(["ogolne", "pokaz", "dorosli", "kim"]);
    expect(MODES.filter((m) => m.default).map((m) => m.id)).toEqual(["ogolne"]);
    expect([...Object.keys(DECKS), KIM]).toEqual(MODES.map((m) => m.id));
    expect(game.record).toBeUndefined();
    expect([READY_SECONDS, COUNTDOWN_SECONDS, PLAY_SECONDS, CHECK_SECONDS, MAX_WORDS, LOCAL_MAX]).toEqual([45, 3, 60, 30, 60, 10]);
  });

  test("świeża gra czeka na pierwszego gracza i nie jest skończona", () => {
    const s = start();
    expect(view(s).phase).toBe("ready");
    expect(game.waitingFor(s)).toEqual([A]);
    expect(game.isOver(s)).toBeNull();
  });

  test("tryb wybiera talię, nieznany daje ogólną", () => {
    for (const [mode, deck] of [["ogolne", "ogolne"], ["pokaz", "pokaz"], ["dorosli", "dorosli"], ["nie-ma", "ogolne"], [undefined, "ogolne"]] as const) {
      const s = go(start(3, 1, mode));
      expect(view(s).deck).toBe(deck);
      expect(DECKS[deck]).toContain(view(s, A).words[0]);
    }
  });

  test("ten sam seed daje te same hasła, inny inne", () => {
    const words = (seed: number) => view(go(start(3, seed)), A).words;
    expect(words(1)).toEqual(words(1));
    expect(words(1)).not.toEqual(words(2));
  });

  test.each([[3, 6], [4, 8], [5, 10], [6, 6], [10, 10]])("%i osób: %i tur po kolei", (n, turns) => {
    let s = start(n);
    const order: string[] = [];
    while (!game.isOver(s)) {
      order.push(guesser(s));
      s = clock(s);
    }
    expect(view(s).turns).toBe(turns);
    expect(order).toEqual(Array.from({ length: turns }, (_, i) => seats(n)[i % n]));
    expect(game.waitingFor(s)).toEqual([]);
  });
});

describe("tura", () => {
  test("limit zależy od fazy, a klucz zmienia się tylko z fazą i turą", () => {
    const ready = start();
    const playing = go(ready);
    const checked = clock(hits(playing, [true]));
    expect([ready, playing, checked].map((s) => game.turn!(s).seconds)).toEqual([45, 63, 30]);
    expect(game.turn!(hits(playing, [true, false])).key).toBe(game.turn!(playing).key);
    expect(game.turn!(send(checked, A, { type: "fix", index: 0, hit: false })).key).toBe(game.turn!(checked).key);
    expect(new Set([ready, playing, checked, clock(checked)].map((s) => game.turn!(s).key)).size).toBe(4);
  });

  test("zaczyna tylko zgadujący i tylko raz", () => {
    const s = start();
    expect(can(s, B, { type: "start" })).toBe(false);
    expect(can(s, "obcy", { type: "start" })).toBe(false);
    expect(can(go(s), A, { type: "start" })).toBe(false);
  });

  test("bez startu w limicie tura przepada z zerem", () => {
    const s = clock(start());
    expect(guesser(s)).toBe(B);
    expect(view(s).history).toEqual([{ guesser: A, words: [], count: 0, best: null, bonus: 0 }]);
  });

  test("hasła oznacza tylko klikający", () => {
    const s = go(start());
    expect([A, B, C, "", "obcy"].map((p) => can(s, p, { type: "mark", index: 0, hit: true }))).toEqual([false, true, false, false, false]);
  });

  test("klika osoba, która zgaduje następna, także na przejściu do początku kolejki", () => {
    expect(view(start()).clicker).toBeNull();
    let s = start();
    for (const clicker of [B, C, A]) {
      expect(view(go(s)).clicker).toBe(clicker);
      s = clock(s);
    }
  });

  test("cofnięcie przywraca ostatnie hasło, tylko klikającemu i tylko ostatnie", () => {
    const first = go(start());
    expect(can(first, B, { type: "undo", index: 0 })).toBe(false);
    const s = send(send(first, B, { type: "mark", index: 0, hit: true }), B, { type: "mark", index: 1, hit: false });
    for (const p of [A, C, ""]) expect(can(s, p, { type: "undo", index: 1 })).toBe(false);
    expect(can(s, B, { type: "undo", index: 0 })).toBe(false);
    const back = send(s, B, { type: "undo", index: 1 });
    expect(view(back).marks).toEqual([true]);
    expect(view(back, C).words).toEqual(view(s, C).words.slice(0, 2));
    expect(can(back, B, { type: "undo", index: 1 })).toBe(false);
    const checked = clock(send(back, B, { type: "mark", index: 1, hit: true }));
    expect(view(checked).marks).toEqual([true, true, false]);
    expect(can(checked, B, { type: "undo", index: 2 })).toBe(false);
  });

  test("przyciski przejmuje inny podpowiadający, nie zgadujący ani obserwator", () => {
    const s = go(start());
    expect([A, B, C, "", "obcy"].map((p) => can(s, p, { type: "take" }))).toEqual([false, false, true, false, false]);
    const taken = send(s, C, { type: "take" });
    expect(view(taken).clicker).toBe(C);
    expect([B, C].map((p) => can(taken, p, { type: "mark", index: 0, hit: true }))).toEqual([false, true]);
  });

  test("powtórzone oznaczenie tego samego hasła odpada, liczy się pierwsze", () => {
    const s = send(go(start()), B, { type: "mark", index: 0, hit: true });
    expect(can(s, B, { type: "mark", index: 0, hit: false })).toBe(false);
    expect(can(s, B, { type: "mark", index: 2, hit: true })).toBe(false);
    expect(can(s, B, { type: "mark", index: 1, hit: false })).toBe(true);
    expect(view(s).marks).toEqual([true]);
  });

  test("w turze jest najwyżej MAX_WORDS haseł", () => {
    const s = hits(go(start()), Array(MAX_WORDS).fill(false));
    expect(can(s, B, { type: "mark", index: MAX_WORDS, hit: true })).toBe(false);
    expect(view(clock(s)).words).toHaveLength(MAX_WORDS);
  });

  test("turę kończy tylko zegar", () => {
    const s = go(start());
    for (const p of [A, B]) expect(can(s, p, { type: "end" })).toBe(false);
    expect(game.validateMove(s, A, Object.assign(stamp(s, { type: "end" }), { source: "timeout" }))).toBe(false);
    expect(view(clock(s)).phase).toBe("check");
  });

  test("hasło przerwane przez czas zostaje na liście jako niezgadnięte", () => {
    const s = hits(go(start()), [true, false]);
    const cut = view(s).words[2];
    const checked = clock(s);
    expect(view(checked).marks).toEqual([true, false, false]);
    expect(view(checked).words[2]).toBe(cut);
  });

  test("hasło pokazane i schowane przez cofnięcie nie wraca w następnej turze", () => {
    const s = hits(go(start()), [true]);
    const peeked = view(s).words[1];
    const checked = clock(send(s, B, { type: "undo", index: 0 }));
    expect(view(checked).words).toHaveLength(1);
    const next = go(send(checked, A, { type: "next" }));
    expect(view(next).words[0]).not.toBe(peeked);
  });

  test("zgadnięte ani pominięte hasło nie wraca w partii", () => {
    let s = start(3);
    const seen: string[] = [];
    while (!game.isOver(s)) {
      s = clock(hits(go(s), Array(20).fill(false)));
      seen.push(...view(s).words);
      s = send(s, guesser(s), { type: "next" });
    }
    expect(new Set(seen).size).toBe(seen.length);
  });

  test("wyczerpana talia tasuje się od nowa bez haseł z bieżącej tury", () => {
    let s = start(5, 1, "pokaz");
    let total = 0;
    while (!game.isOver(s)) {
      s = clock(hits(go(s), Array(MAX_WORDS).fill(false)));
      const { words } = view(s);
      expect(new Set(words).size).toBe(MAX_WORDS);
      total += words.length;
      s = send(s, guesser(s), { type: "next" });
    }
    expect(total).toBeGreaterThan(DECKS.pokaz.length);
  });

  test("spóźniony ruch z poprzedniej tury i z innej partii odpada", () => {
    const old = go(start());
    const now = go(round(start(), 1, B));
    const move = stamp(old, { type: "mark", index: 0, hit: true });
    expect(game.validateMove(now, guesser(now), move)).toBe(false);
    expect(game.validateMove(old, A, { ...move, nonce: move.nonce + 1 })).toBe(false);
  });
});

describe("poprawki i punkty", () => {
  const checked = () => clock(hits(go(start()), [true, false]));

  test("zgadujący zmienia dowolne pokazane hasło, także przerwane", () => {
    let s = checked();
    s = send(s, A, { type: "fix", index: 0, hit: false });
    s = send(s, A, { type: "fix", index: 2, hit: true });
    expect(view(s).marks).toEqual([false, false, true]);
  });

  test("poprawka cudza, spoza listy, bez zmiany albo poza fazą odpada", () => {
    const s = checked();
    expect(can(s, B, { type: "fix", index: 0, hit: false })).toBe(false);
    expect(can(s, A, { type: "fix", index: 3, hit: true })).toBe(false);
    expect(can(s, A, { type: "fix", index: -1, hit: true })).toBe(false);
    expect(can(s, A, { type: "fix", index: 0, hit: true })).toBe(false);
    expect(can(go(start()), A, { type: "fix", index: 0, hit: true })).toBe(false);
  });

  test("najlepszą podpowiedź wskazuje zgadujący, nie siebie i nie obcego", () => {
    const s = checked();
    expect(can(s, A, { type: "best", player: A })).toBe(false);
    expect(can(s, A, { type: "best", player: "obcy" })).toBe(false);
    expect(can(s, B, { type: "best", player: C })).toBe(false);
    expect(can(s, A, { type: "best", player: C })).toBe(true);
  });

  test("next tylko bez zgadniętych haseł albo z zegara", () => {
    const s = checked();
    expect(can(s, A, { type: "next" })).toBe(false);
    expect(can(s, A, { type: "next" }, TIMEOUT)).toBe(true);
    const none = send(s, A, { type: "fix", index: 0, hit: false });
    expect(can(none, A, { type: "next" })).toBe(true);
    expect(can(none, A, { type: "best", player: B })).toBe(false);
  });

  test.each([[0, 0], [1, 1], [7, 4], [8, 4]])("%i haseł: premia za podpowiedzi %i", (count, bonus) => {
    const s = round(start(), count, B);
    expect(view(s).totals).toEqual({ [A]: count, [B]: bonus, [C]: 0 });
    expect(view(s).history[0]).toMatchObject({ guesser: A, count, bonus, best: count ? B : null });
  });

  test("po limicie poprawek hasła się liczą, premii nie ma", () => {
    expect(view(clock(checked())).totals).toEqual({ [A]: 1, [B]: 0, [C]: 0 });
  });

  test("scoreTurns liczy te same sumy z samych liczb", () => {
    expect(scoreTurns(seats(3), [{ guesser: A, count: 7, best: B }, { guesser: B, count: 2, best: null }])).toEqual({ [A]: 7, [B]: 6, [C]: 0 });
  });
});

describe("koniec", () => {
  test.each([0, 1, 2])("wygrywa osoba z największą sumą (miejsce %i)", (seat) => {
    const s = play(3, (turn) => (turn % 3 === seat ? 6 : 0), (st) => seats(3).find((p) => p !== guesser(st))!);
    expect(game.isOver(s)?.winner).toBe(seats(3)[seat]);
    expect(game.places!(s)[seats(3)[seat]]).toBe(1);
    expect(view(s).phase).toBe("over");
  });

  test("remis na szczycie nie ma zwycięzcy, a miejsca są wspólne", () => {
    const s = play(3, () => 0, () => B);
    expect(game.isOver(s)?.winner).toBeUndefined();
    expect(game.places!(s)).toEqual({ [A]: 1, [B]: 1, [C]: 1 });
  });

  test("po końcu żaden ruch nie przechodzi", () => {
    const s = play(3, () => 0, () => B);
    const moves: Plain[] = [{ type: "start" }, { type: "mark", index: 0, hit: true }, { type: "next" }, { type: "end" }];
    for (const p of seats(3)) for (const move of moves) expect(can(s, p, move, TIMEOUT)).toBe(false);
  });
});

describe("widoki", () => {
  test("w przygotowaniu nikt nie dostaje hasła", () => {
    const s = start();
    for (const p of [A, B, ""]) {
      expect(view(s, p).words).toEqual([]);
      for (const word of DECKS.ogolne) expect(JSON.stringify(view(s, p))).not.toContain(`"${word}"`);
    }
  });

  test("w zgadywaniu nikt nie dostaje następnego hasła", () => {
    const s = hits(go(start()), [true]);
    for (const p of [A, B, C, "", "obcy"]) expect(view(s, p).words).toHaveLength(2);
    const back = send(s, B, { type: "undo", index: 0 });
    for (const p of [A, B, C, "", "obcy"]) expect(view(back, p).words).toHaveLength(1);
  });

  test("talia nie wychodzi w żadnej fazie", () => {
    const playing = go(start());
    for (const s of [start(), playing, clock(playing)]) for (const p of [A, B, ""]) expect(view(s, p)).not.toHaveProperty("pile");
  });
});

describe("schemat i stan", () => {
  test("moveSchema odrzuca śmieci", () => {
    const ok = { type: "mark", nonce: 1, turn: 0, index: 0, hit: true };
    expect(game.moveSchema.safeParse(ok).success).toBe(true);
    for (const bad of [null, {}, { ...ok, type: "x" }, { ...ok, index: 0.5 }, { ...ok, index: "0" }, { ...ok, hit: 1 }, { ...ok, nonce: undefined }, { ...ok, turn: -1 }, { type: "best", nonce: 1, turn: 0 }]) {
      expect(game.moveSchema.safeParse(bad).success, JSON.stringify(bad)).toBe(false);
    }
  });

  test("stan przeżywa zapis do JSON w każdej fazie", () => {
    const playing = hits(go(start()), [true]);
    for (const s of [start(), playing, clock(playing), clock(clock(playing))]) expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });
});

// Wyjście jednej osoby nie kończy partii reszcie (ustalenie z 2026-12-29).
describe("ktoś wychodzi z partii", () => {
  const leave = (s: State, p: PlayerId) => freeze(game.leave!(s, p, createRng(3)));
  const D = NAMES[3];

  test("wychodzi podpowiadający: tura trwa, a jego kolej znika", () => {
    let s = leave(hits(go(start(4)), [true]), C);
    expect(view(s)).toMatchObject({ phase: "play", guesser: A, marks: [true], clicker: B });
    s = clock(s);
    expect(can(s, A, { type: "best", player: C })).toBe(false);
    s = send(s, A, { type: "best", player: B });
    s = round(s, 1, A);
    expect(guesser(s)).toBe(D);
    expect(can(s, C, { type: "start" })).toBe(false);
  });
  test.each(["ready", "play", "check"] as const)("wychodzi zgadujący w fazie %s: zaczyna się tura następnej osoby", (phase) => {
    let s = start(4);
    if (phase !== "ready") s = hits(go(s), [true, false]);
    if (phase === "check") s = clock(s);
    const seen = view(s).words;
    s = leave(s, A);
    expect(view(s)).toMatchObject({ phase: "ready", guesser: B, clicker: null, words: [], marks: [] });
    const shown = view(go(s)).words;
    for (const word of shown) expect(seen).not.toContain(word);
  });
  test("wychodzi klikający: przyciski dostaje następna obecna osoba, a widok mówi, kto będzie klikał", () => {
    let s = leave(go(start(4)), B);
    expect(view(s).clicker).toBe(C);
    s = leave(start(4), B);
    expect(view(s).next).toBe(C);
    expect(view(go(s)).clicker).toBe(C);
  });
  test("ostatnie tury należały do nieobecnych: partia się kończy, a w wynikach są tylko obecni", () => {
    let s = start(3);
    for (let i = 0; i < 5; i++) s = round(s, 2, guesser(s) === A ? B : A);
    expect(guesser(s)).toBe(C);
    s = leave(s, C);
    expect(view(s).phase).toBe("over");
    expect(game.waitingFor(s)).toEqual([]);
    expect([...game.isOver(s)!.ranking!].sort()).toEqual([A, B]);
    expect(Object.keys(game.places!(s)).sort()).toEqual([A, B]);
  });
  test("dwie osoby grają dalej do końca, a premia od nieobecnego zostaje", () => {
    let s = round(start(3), 4, B);
    s = leave(s, A);
    while (!game.isOver(s)) s = round(s, 1, guesser(s) === B ? C : B);
    expect(view(s).totals[B]).toBe(2 + 2 + 2);
    expect(game.isOver(s)!.winner).toBe(B);
  });
  test("obcy i drugie wyjście niczego nie zmieniają", () => {
    const s = start(4);
    expect(leave(s, "obcy")).toEqual(s);
    expect(leave(leave(s, C), C)).toEqual(leave(s, C));
  });

  const rejoin = (s: State, p: PlayerId) => freeze(game.rejoin!(s, p));

  test("powrót oddaje punkty i przyszłe tury, ale nie opuszczone", () => {
    let s = round(start(4), 4, B);
    const points = view(s).totals[A];
    s = leave(s, A);
    for (const best of [C, B, B]) s = round(s, 1, best);
    // Kolejka minęła miejsce A i stoi u B, bo A nie było.
    expect(guesser(s)).toBe(B);
    s = rejoin(s, A);
    expect(guesser(s)).toBe(B);
    expect(view(s).totals[A]).toBe(points);
    while (!game.isOver(s)) s = round(s, 1, guesser(s) === B ? C : B);
    expect(s.history.filter((t) => t.guesser === A)).toHaveLength(1);
    expect(game.isOver(s)!.ranking).toHaveLength(4);
    expect(game.places!(s)[A]).toBeGreaterThan(0);
  });
  test("zgadujący wychodzi i wraca od razu: trwa tura następnej osoby, a on czeka na swoją kolejną", () => {
    let s = rejoin(leave(start(3), A), A);
    expect(view(s)).toMatchObject({ phase: "ready", turn: 1, guesser: B });
    expect(can(s, A, { type: "start" })).toBe(false);
    s = round(s, 1, A);
    s = round(s, 1, A);
    expect(guesser(s)).toBe(A);
    expect(can(s, A, { type: "start" })).toBe(true);
  });
  test("powrót w trakcie tury: hasła, klikający i klucz zegara bez zmian, a wskazać można znowu wszystkich", () => {
    let s = leave(hits(go(start(4)), [true]), B);
    const before = s;
    s = rejoin(s, B);
    expect(view(s)).toMatchObject({ phase: "play", marks: [true], clicker: C, words: view(before).words });
    expect(game.turn!(s)).toEqual(game.turn!(before));
    expect(can(s, B, { type: "take" })).toBe(true);
    expect(can(clock(s), A, { type: "best", player: B })).toBe(true);
  });
  test("wraca tylko ta osoba, a obcy, obecny i skończona partia niczego nie zmieniają", () => {
    const s = leave(leave(start(4), B), C);
    expect(rejoin(s, C).gone).toEqual([B]);
    expect(rejoin(s, D)).toEqual(s);
    expect(rejoin(s, "obcy")).toEqual(s);
    let over = start(3);
    for (let i = 0; i < 5; i++) over = round(over, 2, guesser(over) === A ? B : A);
    over = leave(over, C);
    expect(rejoin(over, C)).toEqual(over);
  });
});

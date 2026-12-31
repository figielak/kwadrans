import { describe, expect, test } from "vitest";
import { createRng, renameId, type Rng, withoutLeft } from "./core.ts";
import {
  arrange,
  CARDS,
  fits,
  GRADES,
  HAND_BIG,
  HAND_SMALL,
  handSize,
  KOLOKWIUM_DRAW,
  MAX_HAND,
  MIN_TURNS,
  type Move,
  poprawka as game,
  type State,
  type Subject,
  SUBJECTS,
  type Symbol,
  TURN_SECONDS,
  turnLimit,
  type View,
} from "./poprawka.ts";

// Testy napisane przed implementacją. Ustalają zasady (ZASADY-GIER.md §16):
// - 2-6 graczy, talia 78 kart o stałych id, ręka 7 przy 2-3 osobach i 5 przy 4-6, stos zaczyna pierwsza ocena, zaczyna pierwszy gracz,
// - karta pasuje przedmiotem, symbolem albo gdy nie ma przedmiotu; po karcie bez przedmiotu liczy się wybrany przedmiot,
// - tura: jedna pasująca karta albo dobranie jednej; dobraną wolno zagrać od razu (tylko ją) albo zostawić, wybór jest zawsze,
// - Kolokwium: następny dobiera 2 i gra; Dziekanka: następny traci turę; Zmiana planu: kierunek się odwraca, w duecie rywal traci turę,
// - Termin zerowy: druga pasująca karta w tej samej turze; gdy żadna nie pasuje, tura kończy się sama, bez dobierania,
// - Warunek: przedmiot i dobranie 1, więc nigdy nie jest ostatnią kartą; Sesja: przedmiot i po 1 karcie dla pozostałych,
// - Przepisywanie: przedmiot i zamiana rąk z osobą, która ma mniej kart niż zostało grającemu; gdy nikt nie ma mniej, sam przedmiot,
// - pusta ręka kończy grę przed efektami karty (poza dobraniem z Warunku), kary się nie sumują,
// - ręka ma najwyżej 18 kart, dobrania ponad limit przepadają; pusta talia to przetasowany stos bez wierzchniej karty,
// - koniec: pusta ręka albo limit tur (wielokrotność liczby graczy, co najmniej 90); mniej kart to lepsze miejsce, remis na górze bez zwycięzcy,
// - każdy ruch ma nonce i turę, timeout przechodzi tylko z zegara serwera, zawsze kończy turę i zmienia klucz czasu,
// - widok nie ma cudzych kart, kolejności talii ani cudzej dobranej karty; po końcu widać wszystkie ręce.

const A = "ania";
const B = "bartek";
const C = "celina";
const D = "darek";
const E = "ewa";
const F = "filip";
const ALL = [A, B, C, D, E, F];
const TWO = ALL.slice(0, 2);
const THREE = ALL.slice(0, 3);
const FOUR = ALL.slice(0, 4);
const COUNTS = [2, 3, 4, 5, 6];
const OBSERVER = "";
const STRANGER = "ktos-obcy";

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

const start = (players: string[], seed = 1) => deepFreeze(game.setup(players, createRng(seed)));

/** Id karty o danym symbolu i przedmiocie; `copy` wybiera drugi egzemplarz. */
function card(symbol: Symbol, subject: Subject | null = null, copy = 0): number {
  const ids = CARDS.flatMap((c, id) => (c.symbol === symbol && c.subject === subject ? [id] : []));
  expect(ids.length, `${symbol} ${subject}`).toBeGreaterThan(copy);
  return ids[copy];
}

/** Oceny jako wypełnienie rąk i talii; żadna nie jest z Matmy ani piątką. */
const FILL = CARDS.flatMap((c, id) => (c.subject !== null && c.subject !== "matma" && (GRADES as readonly string[]).includes(c.symbol) && c.symbol !== "5" ? [id] : []));
const fill = (n: number, from = 0) => FILL.slice(from, from + n);

const MATMA_5 = card("5", "matma");

/** Stół z podanymi rękami; na wierzchu piątka z Matmy, resztę kart rozkłada `arrange`. */
const table = (hands: Record<string, number[]>, over: Omit<Parameters<typeof arrange>[1], "hands"> = {}, seed = 1) =>
  deepFreeze(arrange(start(Object.keys(hands), seed), { hands, top: MATMA_5, ...over }));

type Bare<M> = M extends unknown ? Omit<M, "nonce" | "turn"> : never;
const at = (s: State, move: Bare<Move>) => ({ ...move, nonce: s.nonce, turn: s.turn }) as Move;
const play = (s: State, id: number, more: { subject?: Subject; target?: string } = {}) => at(s, { type: "play", card: id, ...more });

function send(s: State, player: string, move: Move, rng: Rng = createRng(1), source: "client" | "timeout" = "client"): State {
  expect(game.validateMove(s, player, move, { source }), `${player}: ${JSON.stringify(move)}`).toBe(true);
  return deepFreeze(game.applyMove(s, player, move, rng));
}
const rejects = (s: State, player: string, move: unknown) => expect(game.validateMove(s, player, move as Move), JSON.stringify(move)).toBe(false);

const view = (s: State, player: string) => game.playerView(s, player) as View;
const counts = (s: State) => Object.fromEntries(s.players.map((p) => [p, s.hands[p].length]));
const turnOf = (s: State) => game.waitingFor(s)[0];
const sorted = (ids: readonly number[]) => [...ids].sort((a, b) => a - b);
/** Każda karta jest zawsze dokładnie w jednym miejscu. */
const expectWhole = (s: State) => expect(sorted([...s.deck, ...s.pile, ...Object.values(s.hands).flat()])).toEqual(CARDS.map((_, id) => id));

describe("definicja", () => {
  test("2-6 graczy, bez trybów, rekordu i podglądu", () => {
    expect(game.id).toBe("poprawka");
    expect(game.name).toBe("Poprawka");
    expect(game.minPlayers).toBe(2);
    expect(game.maxPlayers).toBe(6);
    expect(game.modes).toBeUndefined();
    expect(game.record).toBeUndefined();
    expect(game.live).toBeUndefined();
  });

  test("stałe zgodne z zasadami", () => {
    expect([MAX_HAND, TURN_SECONDS, MIN_TURNS, KOLOKWIUM_DRAW, HAND_SMALL, HAND_BIG]).toEqual([18, 25, 90, 2, 7, 5]);
    expect(COUNTS.map(handSize)).toEqual([7, 7, 5, 5, 5]);
    expect(COUNTS.map(turnLimit)).toEqual([90, 90, 92, 90, 90]);
  });
});

describe("talia i rozdanie", () => {
  test("78 kart: oceny dwa razy na przedmiot, karty z efektem według tabeli", () => {
    expect(CARDS).toHaveLength(78);
    expect([...SUBJECTS]).toEqual(["matma", "fizyka", "chemia", "polski"]);
    expect([...GRADES]).toEqual(["2", "3", "3.5", "4", "4.5", "5"]);
    const count = (symbol: string, subject: Subject | null) => CARDS.filter((c) => c.symbol === symbol && c.subject === subject).length;
    for (const subject of SUBJECTS) {
      for (const grade of GRADES) expect(count(grade, subject), `${grade} ${subject}`).toBe(2);
      expect(count("kolokwium", subject)).toBe(2);
      for (const symbol of ["dziekanka", "zmiana", "termin"]) expect(count(symbol, subject), `${symbol} ${subject}`).toBe(1);
    }
    expect(count("warunek", null)).toBe(4);
    expect(count("przepisywanie", null)).toBe(3);
    expect(count("sesja", null)).toBe(3);
  });

  test.each(COUNTS)("%i graczy: pełne ręce, żadna karta się nie powtarza, zaczyna pierwszy", (n) => {
    for (let seed = 1; seed <= 20; seed++) {
      const players = ALL.slice(0, n);
      const s = start(players, seed);
      for (const p of players) expect(s.hands[p]).toHaveLength(handSize(n));
      expectWhole(s);
      expect(s.pile).toHaveLength(1);
      expect(s.phase).toBe("play");
      expect(s.turn).toBe(1);
      expect(game.waitingFor(s)).toEqual([A]);
      expect(game.isOver(s)).toBeNull();
    }
  });

  test("stos zaczyna ocena, a jej przedmiot obowiązuje", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const s = start(TWO, seed);
      const top = CARDS[s.pile[0]];
      expect(GRADES as readonly string[]).toContain(top.symbol);
      expect(s.subject).toBe(top.subject);
    }
  });

  test("ziarno wyznacza rozdanie i nonce", () => {
    expect(start(THREE, 5)).toEqual(start(THREE, 5));
    expect(new Set(Array.from({ length: 10 }, (_, i) => JSON.stringify(start(THREE, i + 1).hands))).size).toBe(10);
    expect(new Set(Array.from({ length: 10 }, (_, i) => start(THREE, i + 1).nonce)).size).toBeGreaterThan(1);
  });
});

describe("pasowanie", () => {
  test("ten sam przedmiot, ten sam symbol albo karta bez przedmiotu", () => {
    expect(fits(card("2", "matma"), MATMA_5, "matma")).toBe(true);
    expect(fits(card("5", "fizyka"), MATMA_5, "matma")).toBe(true);
    expect(fits(card("5", "matma", 1), MATMA_5, "matma")).toBe(true);
    expect(fits(card("4.5", "fizyka"), MATMA_5, "matma")).toBe(false);
    expect(fits(card("kolokwium", "matma"), MATMA_5, "matma")).toBe(true);
    expect(fits(card("kolokwium", "chemia"), MATMA_5, "matma")).toBe(false);
    for (const wild of ["warunek", "przepisywanie", "sesja"] as const) expect(fits(card(wild), MATMA_5, "matma")).toBe(true);
  });

  test.each(["kolokwium", "dziekanka", "zmiana", "termin"] as const)("%s pasuje do tego samego symbolu z innego przedmiotu", (symbol) => {
    expect(fits(card(symbol, "chemia"), card(symbol, "matma"), "matma")).toBe(true);
  });

  test("po karcie bez przedmiotu pasuje tylko wybrany przedmiot albo inna karta bez przedmiotu", () => {
    const top = card("sesja");
    expect(fits(card("2", "polski"), top, "polski")).toBe(true);
    expect(fits(card("2", "matma"), top, "polski")).toBe(false);
    expect(fits(card("warunek"), top, "polski")).toBe(true);
    expect(fits(card("sesja", null, 1), top, "polski")).toBe(true);
  });
});

describe("zagranie i dobranie", () => {
  test("ocena schodzi z ręki na stos, ustala przedmiot i oddaje turę", () => {
    const five = card("5", "fizyka");
    const s = table({ [A]: [five, ...fill(2)], [B]: fill(3, 2) });
    const next = send(s, A, play(s, five));
    expect(next.hands[A]).toEqual(fill(2));
    expect(next.pile.at(-1)).toBe(five);
    expect(next.subject).toBe("fizyka");
    expect(next.turn).toBe(s.turn + 1);
    expect(turnOf(next)).toBe(B);
    expect(counts(next)).toEqual({ [A]: 2, [B]: 3 });
    expectWhole(next);
  });

  test("dobrać wolno także z pasującą kartą, tura czeka na decyzję", () => {
    const s = table({ [A]: [card("2", "matma"), ...fill(2)], [B]: fill(3, 2) });
    const next = send(s, A, at(s, { type: "draw" }));
    expect(next.phase).toBe("drawn");
    expect(next.drawn).toBe(s.deck[0]);
    expect(next.hands[A]).toContain(s.deck[0]);
    expect(next.turn).toBe(s.turn);
    expect(turnOf(next)).toBe(A);
    expectWhole(next);
  });

  test("dobraną kartę wolno zagrać od razu, ale tylko ją", () => {
    const own = card("2", "matma");
    const drawn = card("3", "matma");
    const s = table({ [A]: [own, ...fill(2)], [B]: fill(3, 2) }, { deck: [drawn, ...fill(4, 10)] });
    const d = send(s, A, at(s, { type: "draw" }));
    rejects(d, A, play(d, own));
    const next = send(d, A, play(d, drawn));
    expect(next.pile.at(-1)).toBe(drawn);
    expect(turnOf(next)).toBe(B);
    expect(next.drawn).toBeNull();
    expect(next.phase).toBe("play");
  });

  test("dobraną kartę wolno zostawić; drugi raz dobrać nie wolno", () => {
    const s = table({ [A]: fill(2), [B]: fill(3, 2) });
    const d = send(s, A, at(s, { type: "draw" }));
    rejects(d, A, at(d, { type: "draw" }));
    const next = send(d, A, at(d, { type: "pass" }));
    expect(counts(next)).toEqual({ [A]: 3, [B]: 3 });
    expect(turnOf(next)).toBe(B);
    expect(next.drawn).toBeNull();
  });

  test("wybór po dobraniu jest także wtedy, gdy karta nie pasuje", () => {
    const misfit = FILL[29];
    const s = table({ [A]: fill(2, 5), [B]: fill(3, 10) }, { deck: [misfit, ...fill(4, 20)] });
    const d = send(s, A, at(s, { type: "draw" }));
    expect(d.phase).toBe("drawn");
    rejects(d, A, play(d, misfit));
    expect(turnOf(send(d, A, at(d, { type: "pass" })))).toBe(B);
  });
});

// Każdy wiersz tabeli kart przy 2 i 4 osobach: kto rusza po zagraniu pierwszego gracza i ile kart ma każdy (przed: po 4).
describe.each([2, 4])("efekty kart, %i graczy", (n) => {
  const players = ALL.slice(0, n);
  const last = players[n - 1];
  const deal = (id: number) => table(Object.fromEntries(players.map((p, i) => [p, i === 0 ? [id, ...fill(3)] : fill(4, 3 + i * 4)])));
  const expected = (own: number, others: Record<string, number> = {}) => ({ ...Object.fromEntries(players.map((p) => [p, 4])), [A]: own, ...others });

  test("ocena nie ma efektu", () => {
    const s = deal(card("2", "matma"));
    const next = send(s, A, play(s, card("2", "matma")));
    expect(counts(next)).toEqual(expected(3));
    expect(turnOf(next)).toBe(B);
  });

  test("Kolokwium: następna osoba dobiera 2 i gra", () => {
    const id = card("kolokwium", "matma");
    const s = deal(id);
    const next = send(s, A, play(s, id));
    expect(counts(next)).toEqual(expected(3, { [B]: 6 }));
    expect(turnOf(next)).toBe(B);
    expect(next.phase).toBe("play");
  });

  test("Dziekanka: następna osoba traci turę", () => {
    const id = card("dziekanka", "matma");
    const s = deal(id);
    const next = send(s, A, play(s, id));
    expect(counts(next)).toEqual(expected(3));
    expect(turnOf(next)).toBe(n === 2 ? A : C);
    expect(next.turn).toBe(s.turn + 1);
  });

  test("Zmiana planu: kierunek się odwraca, w duecie rywal traci turę", () => {
    const id = card("zmiana", "matma");
    const s = deal(id);
    const next = send(s, A, play(s, id));
    expect(next.dir).toBe(-1);
    expect(turnOf(next)).toBe(n === 2 ? A : last);
    expect(next.turn).toBe(s.turn + 1);
    expect(counts(next)).toEqual(expected(3));
  });

  test("Warunek: wybrany przedmiot i dobranie jednej", () => {
    const id = card("warunek");
    const s = deal(id);
    const next = send(s, A, play(s, id, { subject: "polski" }));
    expect(next.subject).toBe("polski");
    expect(counts(next)).toEqual(expected(4));
    expect(turnOf(next)).toBe(B);
  });

  test("Sesja: wybrany przedmiot, pozostali dobierają po jednej", () => {
    const id = card("sesja");
    const s = deal(id);
    const next = send(s, A, play(s, id, { subject: "chemia" }));
    expect(next.subject).toBe("chemia");
    expect(counts(next)).toEqual(expected(3, Object.fromEntries(players.slice(1).map((p) => [p, 5]))));
    expect(turnOf(next)).toBe(B);
  });

  test("Termin zerowy: druga pasująca karta w tej samej turze", () => {
    const id = card("termin", "matma");
    const second = card("2", "matma");
    const s = table(Object.fromEntries(players.map((p, i) => [p, i === 0 ? [id, second, ...fill(2)] : fill(4, 3 + i * 4)])));
    const extra = send(s, A, play(s, id));
    expect(extra.phase).toBe("extra");
    expect(extra.turn).toBe(s.turn);
    expect(turnOf(extra)).toBe(A);
    rejects(extra, A, play(extra, fill(1)[0]));
    rejects(extra, A, at(extra, { type: "draw" }));
    const next = send(extra, A, play(extra, second));
    expect(counts(next)).toEqual(expected(2));
    expect(turnOf(next)).toBe(B);
    expect(next.turn).toBe(s.turn + 1);
  });

  test("Przepisywanie: zamiana rąk z osobą, która ma mniej kart", () => {
    const id = card("przepisywanie");
    const own = fill(3);
    const short = fill(2, 3);
    const s = table(Object.fromEntries(players.map((p, i) => [p, i === 0 ? [id, ...own] : p === last ? short : fill(4, 5 + i * 4)])));
    const next = send(s, A, play(s, id, { subject: "fizyka", target: last }));
    expect(sorted(next.hands[A])).toEqual(sorted(short));
    expect(sorted(next.hands[last])).toEqual(sorted(own));
    expect(next.subject).toBe("fizyka");
    expect(turnOf(next)).toBe(B);
    expectWhole(next);
  });
});

describe("szczegóły efektów", () => {
  test("Dziekanka i Kolokwium działają w bieżącym kierunku", () => {
    const zmiana = card("zmiana", "matma");
    const kolokwium = card("kolokwium", "matma");
    const s = table({ [A]: [zmiana, ...fill(2)], [B]: fill(3, 2), [C]: fill(3, 5), [D]: [kolokwium, ...fill(2, 8)] });
    const back = send(s, A, play(s, zmiana));
    const next = send(back, D, play(back, kolokwium));
    expect(counts(next)).toEqual({ [A]: 2, [B]: 3, [C]: 5, [D]: 2 });
    expect(turnOf(next)).toBe(C);
  });

  test("Termin zerowy bez drugiej pasującej karty kończy turę bez dobierania", () => {
    const id = card("termin", "matma");
    const s = table({ [A]: [id, ...fill(2)], [B]: fill(3, 2) });
    const next = send(s, A, play(s, id));
    expect(next.phase).toBe("play");
    expect(turnOf(next)).toBe(B);
    expect(counts(next)).toEqual({ [A]: 2, [B]: 3 });
  });

  test("po Terminie zerowym wolno zrezygnować z drugiej karty, bez dobierania", () => {
    const id = card("termin", "matma");
    const s = table({ [A]: [id, card("2", "matma"), ...fill(2)], [B]: fill(3, 2) });
    const extra = send(s, A, play(s, id));
    const next = send(extra, A, at(extra, { type: "pass" }));
    expect(turnOf(next)).toBe(B);
    expect(counts(next)).toEqual({ [A]: 3, [B]: 3 });
  });

  test("dwa Terminy zerowe dają trzy zagrania w jednej turze", () => {
    const [one, two, end] = [card("termin", "matma"), card("termin", "fizyka"), card("2", "fizyka")];
    const s = table({ [A]: [one, two, end, ...fill(2, 20)], [B]: fill(3, 10) });
    const first = send(s, A, play(s, one));
    const second = send(first, A, play(first, two));
    expect(second.phase).toBe("extra");
    expect(second.turn).toBe(s.turn);
    expect(turnOf(send(second, A, play(second, end)))).toBe(B);
  });

  test("dobrany Termin zerowy zagrany od razu pozwala zagrać dowolną pasującą kartę z ręki", () => {
    const id = card("termin", "matma");
    const own = card("2", "matma");
    const s = table({ [A]: [own, ...fill(2)], [B]: fill(3, 2) }, { deck: [id, ...fill(3, 10)] });
    const d = send(s, A, at(s, { type: "draw" }));
    const extra = send(d, A, play(d, id));
    expect(extra.phase).toBe("extra");
    expect(extra.drawn).toBeNull();
    expect(turnOf(send(extra, A, play(extra, own)))).toBe(B);
  });

  test("Kolokwium po Terminie zerowym trafia w następną osobę", () => {
    const [termin, kolokwium] = [card("termin", "matma"), card("kolokwium", "matma")];
    const s = table({ [A]: [termin, kolokwium, ...fill(2)], [B]: fill(3, 2) });
    const extra = send(s, A, play(s, termin));
    expect(counts(send(extra, A, play(extra, kolokwium)))).toEqual({ [A]: 2, [B]: 5 });
  });

  test("kary się nie sumują: Kolokwium na Kolokwium to tylko dwie karty dla kolejnej osoby", () => {
    const [one, two] = [card("kolokwium", "matma"), card("kolokwium", "fizyka")];
    const s = table({ [A]: [one, ...fill(2)], [B]: [two, ...fill(2, 2)], [C]: fill(3, 4) });
    const hit = send(s, A, play(s, one));
    expect(counts(hit)).toEqual({ [A]: 2, [B]: 5, [C]: 3 });
    expect(counts(send(hit, B, play(hit, two)))).toEqual({ [A]: 2, [B]: 4, [C]: 5 });
  });

  test("Przepisywanie: liczy się ręka po zejściu karty, tyle samo to nie mniej", () => {
    const id = card("przepisywanie");
    const s = table({ [A]: [id, ...fill(2)], [B]: fill(2, 2) });
    rejects(s, A, play(s, id, { subject: "fizyka", target: B }));
    const next = send(s, A, play(s, id, { subject: "fizyka" }));
    expect(sorted(next.hands[A])).toEqual(sorted(fill(2)));
    expect(next.subject).toBe("fizyka");
    expect(turnOf(next)).toBe(B);
  });

  test("Przepisywanie: gdy ktoś ma mniej, trzeba wskazać właśnie taką osobę", () => {
    const id = card("przepisywanie");
    const s = table({ [A]: [id, ...fill(3)], [B]: fill(3, 3), [C]: fill(2, 6), [D]: fill(1, 8) });
    rejects(s, A, play(s, id, { subject: "fizyka" }));
    for (const target of [A, B, STRANGER, OBSERVER]) rejects(s, A, play(s, id, { subject: "fizyka", target }));
    expect(counts(send(s, A, play(s, id, { subject: "fizyka", target: C })))).toEqual({ [A]: 2, [B]: 3, [C]: 3, [D]: 1 });
    expect(counts(send(s, A, play(s, id, { subject: "fizyka", target: D })))).toEqual({ [A]: 1, [B]: 3, [C]: 2, [D]: 3 });
  });
});

describe("kolejność efektów przy ostatniej karcie", () => {
  test("Warunek najpierw dobiera, więc nie kończy gry", () => {
    const id = card("warunek");
    const s = table({ [A]: [id], [B]: fill(3) });
    const next = send(s, A, play(s, id, { subject: "chemia" }));
    expect(next.phase).toBe("play");
    expect(counts(next)).toEqual({ [A]: 1, [B]: 3 });
    expect(game.isOver(next)).toBeNull();
  });

  test("Warunek dobiera także przy pustej talii i jednej karcie na stosie", () => {
    const id = card("warunek");
    const rest = CARDS.map((_, i) => i).filter((i) => i !== id && i !== MATMA_5);
    const s = deepFreeze({ ...table({ [A]: [id], [B]: fill(3) }), hands: { [A]: [id], [B]: rest }, deck: [], pile: [MATMA_5] });
    const next = send(s, A, play(s, id, { subject: "chemia" }));
    expect(next.hands[A]).toEqual([MATMA_5]);
    expect(next.phase).toBe("play");
  });

  test.each(["kolokwium", "dziekanka", "zmiana", "termin"] as const)("%s jako ostatnia karta kończy grę bez efektu", (symbol) => {
    const id = card(symbol, "matma");
    const s = table({ [A]: [id], [B]: fill(3), [C]: fill(2, 3) });
    const next = send(s, A, play(s, id));
    expect(next.phase).toBe("over");
    expect(counts(next)).toEqual({ [A]: 0, [B]: 3, [C]: 2 });
    expect(next.dir).toBe(s.dir);
  });

  test.each(["przepisywanie", "sesja"] as const)("%s jako ostatnia karta kończy grę bez efektu", (symbol) => {
    const id = card(symbol);
    const s = table({ [A]: [id], [B]: fill(3), [C]: fill(2, 3) });
    if (symbol === "przepisywanie") rejects(s, A, play(s, id, { subject: "polski", target: C }));
    const next = send(s, A, play(s, id, { subject: "polski" }));
    expect(next.phase).toBe("over");
    expect(counts(next)).toEqual({ [A]: 0, [B]: 3, [C]: 2 });
  });
});

describe("limit ręki i pusta talia", () => {
  test("Kolokwium przy 17 kartach daje jedną, przy 18 żadnej", () => {
    const id = card("kolokwium", "matma");
    for (const [before, after] of [[16, 18], [17, 18], [18, 18]]) {
      const s = table({ [A]: [id, ...fill(2)], [B]: fill(before, 2) });
      const next = send(s, A, play(s, id));
      expect(next.hands[B]).toHaveLength(after);
      expect(next.deck).toHaveLength(s.deck.length - (after - before));
      expect(turnOf(next)).toBe(B);
      expectWhole(next);
    }
  });

  test("dobranie z 18 kartami tylko kończy turę", () => {
    const s = table({ [A]: fill(18), [B]: fill(3, 18) });
    const next = send(s, A, at(s, { type: "draw" }));
    expect(next.hands[A]).toEqual(fill(18));
    expect(next.phase).toBe("play");
    expect(turnOf(next)).toBe(B);
  });

  test("dobranie do 18 kart zostawia zwykły wybór", () => {
    const s = table({ [A]: fill(17), [B]: fill(3, 18) });
    const next = send(s, A, at(s, { type: "draw" }));
    expect(next.hands[A]).toHaveLength(MAX_HAND);
    expect(next.phase).toBe("drawn");
  });

  test("pusta talia: stos bez wierzchniej karty tasuje się i staje się talią", () => {
    const s = table({ [A]: fill(3), [B]: fill(3, 3) }, { deck: [] });
    const under = s.pile.slice(0, -1);
    const next = send(s, A, at(s, { type: "draw" }), createRng(7));
    expect(next.pile).toEqual([MATMA_5]);
    expect(sorted([...next.deck, next.drawn!])).toEqual(sorted(under));
    expect(next.deck).toHaveLength(under.length - 1);
    expectWhole(next);
  });

  test("tasowanie stosu bierze losowość z rng", () => {
    const s = table({ [A]: fill(3), [B]: fill(3, 3) }, { deck: [] });
    const shuffled = (seed: number) => send(s, A, at(s, { type: "draw" }), createRng(seed)).deck;
    expect(shuffled(7)).toEqual(shuffled(7));
    expect(shuffled(7)).not.toEqual(shuffled(8));
  });

  test("Kolokwium z jedną kartą w talii: druga idzie z przetasowanego stosu", () => {
    const id = card("kolokwium", "matma");
    const only = card("2", "matma");
    const s = table({ [A]: [id, ...fill(2)], [B]: fill(3, 2) }, { deck: [only] });
    const next = send(s, A, play(s, id));
    expect(next.hands[B]).toHaveLength(5);
    expect(next.hands[B]).toContain(only);
    expect(next.pile).toEqual([id]);
    expectWhole(next);
  });

  test("gdy nie ma czego dobrać, dobranie kończy turę", () => {
    // Wszystkie karty w rękach: przy 5-6 osobach możliwe tylko teoretycznie, ale reguła musi to domykać.
    const s = deepFreeze({ ...table({ [A]: fill(3), [B]: fill(3, 3) }), deck: [], pile: [MATMA_5] });
    const next = send(s, A, at(s, { type: "draw" }));
    expect(next.hands[A]).toHaveLength(3);
    expect(turnOf(next)).toBe(B);
  });
});

describe("walidacja", () => {
  const fit = card("2", "matma");
  const s = table({ [A]: [fit, ...fill(2), card("warunek")], [B]: [card("3", "matma"), ...fill(3, 2)] });

  test("obcy, obserwator i gracz poza turą odpadają", () => {
    for (const player of [STRANGER, OBSERVER]) for (const move of [play(s, fit), at(s, { type: "draw" })]) rejects(s, player, move);
    rejects(s, B, play(s, card("3", "matma")));
    rejects(s, B, at(s, { type: "draw" }));
  });

  test("karta spoza ręki i karta, która nie pasuje, odpadają", () => {
    rejects(s, A, play(s, card("2", "matma", 1)));
    rejects(s, A, play(s, card("3", "matma")));
    rejects(s, A, play(s, fill(1)[0]));
    expect(game.validateMove(s, A, play(s, fit))).toBe(true);
  });

  test("przedmiot jest wymagany przy karcie bez przedmiotu, a przy innych zakazany", () => {
    rejects(s, A, play(s, card("warunek")));
    rejects(s, A, play(s, fit, { subject: "matma" }));
    rejects(s, A, play(s, card("warunek"), { subject: "wf" as Subject }));
    for (const subject of SUBJECTS) expect(game.validateMove(s, A, play(s, card("warunek"), { subject }))).toBe(true);
  });

  test("cel wolno podać tylko przy Przepisywaniu", () => {
    rejects(s, A, play(s, fit, { target: B }));
    rejects(s, A, play(s, card("warunek"), { subject: "matma", target: B }));
  });

  test("stary nonce albo tura odpadają", () => {
    rejects(s, A, { ...play(s, fit), nonce: s.nonce + 1 });
    rejects(s, A, { ...play(s, fit), turn: s.turn + 1 });
    rejects(s, A, { ...play(s, fit), turn: s.turn - 1 });
  });

  test("ruch z innej fazy odpada", () => {
    rejects(s, A, at(s, { type: "pass" }));
    const d = send(s, A, at(s, { type: "draw" }));
    rejects(d, A, at(d, { type: "draw" }));
  });

  test("timeout od klienta odpada, także z polem source w treści", () => {
    rejects(s, A, at(s, { type: "timeout" }));
    rejects(s, A, { ...at(s, { type: "timeout" }), source: "timeout" });
    expect(game.validateMove(s, A, at(s, { type: "timeout" }), { source: "timeout" })).toBe(true);
    expect(game.validateMove(s, B, at(s, { type: "timeout" }), { source: "timeout" })).toBe(false);
  });

  test("schemat odrzuca śmieci z sieci", () => {
    const ok = play(s, fit);
    expect(game.moveSchema.safeParse(ok).success).toBe(true);
    for (const id of [0, 77]) expect(game.moveSchema.safeParse({ ...ok, card: id }).success).toBe(true);
    for (const id of [-1, 78, 1.5, "3", null, undefined]) {
      expect(game.moveSchema.safeParse({ ...ok, card: id }).success).toBe(false);
      rejects(s, A, { ...ok, card: id });
    }
    for (const bad of [null, {}, "draw", { ...ok, type: "steal" }, { ...ok, nonce: "1" }, { ...ok, turn: 0 }, { ...ok, turn: 1.5 }, { ...ok, subject: 3 }, { ...ok, target: 3 }, { ...ok, target: "x".repeat(200) }]) {
      expect(game.moveSchema.safeParse(bad).success, JSON.stringify(bad)).toBe(false);
      rejects(s, A, bad);
    }
  });

  test("po końcu gry nikt nie może nic zrobić", () => {
    const end = table({ [A]: [fit], [B]: [card("3", "matma"), ...fill(3)] });
    const over = send(end, A, play(end, fit));
    expect(game.waitingFor(over)).toEqual([]);
    for (const player of [A, B]) {
      for (const move of [play(over, card("3", "matma")), at(over, { type: "draw" }), at(over, { type: "pass" }), at(over, { type: "timeout" })]) {
        rejects(over, player, move);
        expect(game.validateMove(over, player, move, { source: "timeout" })).toBe(false);
      }
    }
  });
});

const timeoutOf = (s: State, rng: Rng = createRng(1)) => game.timeoutMove!(s, turnOf(s), rng) as Move;
const timeout = (s: State, rng: Rng = createRng(1)) => send(s, turnOf(s), timeoutOf(s, rng), rng, "timeout");

describe("koniec gry", () => {
  test.each(COUNTS)("%i graczy: pusta ręka wygrywa z każdego miejsca, reszta według liczby kart", (n) => {
    const players = ALL.slice(0, n);
    for (const winner of players) {
      const id = card("2", "matma");
      let s = table(Object.fromEntries(players.map((p, i) => [p, p === winner ? [id] : fill(i + 1, i * 5)])));
      while (turnOf(s) !== winner) s = timeout(s);
      const over = send(s, winner, play(s, id));
      expect(over.phase).toBe("over");
      const result = game.isOver(over)!;
      expect(result.winner).toBe(winner);
      expect(result.ranking![0]).toBe(winner);
      const left = result.ranking!.map((p) => over.hands[p].length);
      expect(left).toEqual([...left].sort((x, y) => x - y));
      const places = game.places!(over);
      for (const p of players) expect(places[p]).toBe(1 + players.filter((q) => over.hands[q].length < over.hands[p].length).length);
    }
  });

  test.each(COUNTS)("%i graczy: partia kończy się po ostatniej turze limitu", (n) => {
    const players = ALL.slice(0, n);
    const hands = Object.fromEntries(players.map((p, i) => [p, fill(i + 2, i * 4)]));
    const before = table(hands, { turn: turnLimit(n) - 1 });
    const s = timeout(before);
    expect(s.phase).toBe("play");
    expect(s.turn).toBe(turnLimit(n));
    const over = timeout(s);
    expect(over.phase).toBe("over");
    expect(game.isOver(over)).not.toBeNull();
    expect(over.turn).toBe(turnLimit(n));
  });

  test("przy limicie wygrywa najmniej kart, a równe liczby dzielą miejsce", () => {
    const s = table({ [A]: fill(3), [B]: fill(2, 3), [C]: fill(4, 5), [D]: fill(4, 9) }, { turn: turnLimit(4) });
    const over = timeout(s);
    expect(counts(over)).toEqual({ [A]: 4, [B]: 2, [C]: 4, [D]: 4 });
    expect(game.isOver(over)).toMatchObject({ winner: B });
    expect(game.places!(over)).toEqual({ [A]: 2, [B]: 1, [C]: 2, [D]: 2 });
  });

  test("wspólna najmniejsza liczba kart przy limicie: brak zwycięzcy", () => {
    const s = table({ [A]: fill(1), [B]: fill(2, 1), [C]: fill(5, 3) }, { turn: turnLimit(3) });
    const over = timeout(s);
    expect(counts(over)).toEqual({ [A]: 2, [B]: 2, [C]: 5 });
    expect(game.isOver(over)!.winner).toBeUndefined();
    expect(game.isOver(over)!.ranking).toHaveLength(3);
    expect(game.places!(over)).toEqual({ [A]: 1, [B]: 1, [C]: 3 });
  });

  test("dodatkowe zagranie w ostatniej turze to wciąż ta sama tura", () => {
    const [termin, second] = [card("termin", "matma"), card("2", "matma")];
    const s = table({ [A]: [termin, second, ...fill(1)], [B]: fill(3, 2) }, { turn: turnLimit(2) });
    const extra = send(s, A, play(s, termin));
    expect(extra.phase).toBe("extra");
    expect(send(extra, A, play(extra, second)).phase).toBe("over");
  });

  test("pusta ręka w ostatniej turze wygrywa", () => {
    const id = card("2", "matma");
    const s = table({ [A]: [id], [B]: fill(3) }, { turn: turnLimit(2) });
    expect(game.isOver(send(s, A, play(s, id)))!.winner).toBe(A);
  });
});

/** Wszystkie liczby w widoku spod pól, które mogą nieść id karty. Liczniki i numer tury mają własne pola, więc sprawdzamy je osobno. */
const PUBLIC_NUMBERS = ["nonce", "turn", "dir", "deck", "counts"];
function cardIds(v: View): number[] {
  const found: number[] = [];
  const walk = (value: unknown) => {
    if (typeof value === "number") found.push(value);
    else if (value && typeof value === "object") Object.values(value).forEach(walk);
  };
  const { event, ...rest } = v;
  for (const [key, value] of Object.entries(rest)) if (!PUBLIC_NUMBERS.includes(key)) walk(value);
  if (event) {
    const { seq, drew, ...open } = event;
    expect(typeof seq).toBe("number");
    expect(Object.values(drew).every((n) => n > 0 && n <= MAX_HAND)).toBe(true);
    walk(open);
  }
  return found;
}

/** Widok nikogo nie niesie karty innej niż własna ręka, wierzch stosu i zagrana karta z ostatniego zdarzenia. */
function expectSecret(s: State) {
  for (const viewer of [...s.players, OBSERVER, STRANGER]) {
    const v = view(s, viewer);
    const own = s.players.includes(viewer) ? s.hands[viewer] : [];
    const allowed = new Set([...own, s.pile.at(-1)!]);
    // Jedno porównanie na widok zamiast na kartę: tych kart są setki tysięcy.
    expect(cardIds(v).filter((id) => !allowed.has(id)), `${viewer || "obserwator"} w fazie ${s.phase} widzi cudze karty`).toEqual([]);
    expect(v.hand).toEqual(own);
    expect(v.counts).toEqual(counts(s));
    expect(v.deck).toBe(s.deck.length);
    expect(v.hands).toBeNull();
    for (const key of ["pile", "rng"]) expect(v).not.toHaveProperty(key);
  }
  expect(view(s, OBSERVER)).toEqual(view(s, STRANGER));
}

/** Każdy dozwolony ruch osoby z turą; kolejność losowa. */
function legal(s: State): Move[] {
  const me = turnOf(s);
  const targets = [undefined, ...s.players];
  const plays = s.hands[me].flatMap((id) => (CARDS[id].subject ? [play(s, id)] : SUBJECTS.flatMap((subject) => targets.map((target) => play(s, id, target ? { subject, target } : { subject })))));
  return [...plays, at(s, { type: "draw" }), at(s, { type: "pass" })].filter((m) => game.validateMove(s, me, m));
}

describe("widoki", () => {
  test("w każdej fazie losowych partii nie widać cudzych kart ani talii", () => {
    const phases = new Set<string>();
    for (const n of [2, 4, 6]) {
      for (let seed = 1; seed <= 3; seed++) {
        const rng = createRng(seed);
        let s = start(ALL.slice(0, n), seed);
        for (let steps = 0; s.phase !== "over"; steps++) {
          if (steps > 1000) throw new Error("partia się nie kończy");
          phases.add(s.phase);
          expectSecret(s);
          expectWhole(s);
          const moves = legal(s);
          s = send(s, turnOf(s), moves[Math.floor(rng() * moves.length)], rng);
        }
      }
    }
    expect([...phases].sort()).toEqual(["drawn", "extra", "play"]);
  });

  test("dobraną kartę zna tylko dobierający, reszta widzi samo dobranie", () => {
    const s = table({ [A]: fill(2), [B]: fill(3, 2) });
    const d = send(s, A, at(s, { type: "draw" }));
    expect(view(d, A).drawn).toBe(s.deck[0]);
    expect(view(d, B).drawn).toBeNull();
    expect(view(d, OBSERVER).drawn).toBeNull();
    expect(view(d, B).event).toMatchObject({ player: A, action: "draw", drew: { [A]: 1 } });
    expect(view(d, B).event).not.toHaveProperty("card");
    expectSecret(d);
  });

  test("widok rywala jest taki sam, czy dobrana karta pasuje, czy nie", () => {
    const hands = { [A]: fill(2), [B]: fill(3, 2) };
    const after = (id: number) => {
      const s = table(hands, { deck: [id, ...fill(3, 20)] });
      return send(s, A, at(s, { type: "draw" }));
    };
    expect(view(after(card("2", "matma")), B)).toEqual(view(after(FILL[29]), B));
  });

  test("po zamianie każdy widzi tylko swoją nową rękę, a wszyscy parę zamiany", () => {
    const id = card("przepisywanie");
    const s = table({ [A]: [id, ...fill(3)], [B]: fill(2, 3), [C]: fill(4, 5) });
    const next = send(s, A, play(s, id, { subject: "chemia", target: B }));
    expectSecret(next);
    expect(sorted(view(next, A).hand)).toEqual(sorted(fill(2, 3)));
    expect(sorted(view(next, B).hand)).toEqual(sorted(fill(3)));
    expect(view(next, C).event).toMatchObject({ player: A, action: "play", card: id, subject: "chemia", swap: [A, B] });
  });

  test("zdarzenie mówi, kto ile dobrał i kto stracił turę", () => {
    const zdarzenie = (id: number, more: { subject?: Subject } = {}) => {
      const s = table({ [A]: [id, ...fill(3)], [B]: fill(4, 3), [C]: fill(4, 7) });
      return view(send(s, A, play(s, id, more)), OBSERVER).event;
    };
    expect(zdarzenie(card("kolokwium", "matma"))).toMatchObject({ player: A, action: "play", drew: { [B]: 2 } });
    expect(zdarzenie(card("dziekanka", "matma"))).toMatchObject({ skipped: B, drew: {} });
    expect(zdarzenie(card("sesja"), { subject: "polski" })).toMatchObject({ drew: { [B]: 1, [C]: 1 } });
    expect(zdarzenie(card("warunek"), { subject: "polski" })).toMatchObject({ drew: { [A]: 1 } });
  });

  test("zdarzenie ma rosnący numer, więc ekran odróżnia dwa takie same", () => {
    let s = start(TWO);
    expect(view(s, A).event).toBeNull();
    s = timeout(s);
    const first = view(s, A).event!.seq;
    s = timeout(s);
    expect(view(s, A).event!.seq).toBeGreaterThan(first);
  });

  test("stan publiczny: wierzch, przedmiot, kierunek, faza, tura", () => {
    const s = start(FOUR);
    for (const viewer of [A, D, OBSERVER]) {
      expect(view(s, viewer)).toMatchObject({ players: FOUR, nonce: s.nonce, phase: "play", turn: 1, dir: 1, current: A, top: s.pile[0], subject: s.subject });
    }
  });

  test("po końcu widać wszystkie pozostałe ręce", () => {
    const id = card("2", "matma");
    const s = table({ [A]: [id], [B]: fill(3), [C]: fill(2, 3) });
    const over = send(s, A, play(s, id));
    for (const viewer of [A, B, OBSERVER]) expect(view(over, viewer).hands).toEqual(over.hands);
    expect(view(over, OBSERVER)).not.toHaveProperty("pile");
  });
});

describe("limit czasu", () => {
  test("25 s na całą turę, klucz zmienia tylko tura", () => {
    const [termin, second] = [card("termin", "matma"), card("2", "matma")];
    const s = table({ [A]: [termin, second, ...fill(2)], [B]: fill(3, 2) });
    const key = game.turn!(s);
    expect(key.seconds).toBe(TURN_SECONDS);
    const extra = send(s, A, play(s, termin));
    expect(game.turn!(extra)).toEqual(key);
    expect(game.turn!(send(s, A, at(s, { type: "draw" })))).toEqual(key);
    expect(game.turn!(send(extra, A, play(extra, second))).key).not.toBe(key.key);
    expect(game.turn!(start(TWO, 2)).key).not.toBe(game.turn!(start(TWO, 3)).key);
  });

  test("w play dobiera jedną i kończy turę", () => {
    const s = table({ [A]: [card("2", "matma"), ...fill(2)], [B]: fill(3, 2) });
    const next = timeout(s);
    expect(counts(next)).toEqual({ [A]: 4, [B]: 3 });
    expect(turnOf(next)).toBe(B);
    expect(next.phase).toBe("play");
    expectSecret(next);
  });

  test("w drawn zostawia dobraną kartę, w extra kończy bez dobierania", () => {
    const [termin, second] = [card("termin", "matma"), card("2", "matma")];
    const s = table({ [A]: [termin, second, ...fill(2)], [B]: fill(3, 2) });
    for (const open of [send(s, A, at(s, { type: "draw" })), send(s, A, play(s, termin))]) {
      const next = timeout(open);
      expect(counts(next)).toEqual(counts(open));
      expect(turnOf(next)).toBe(B);
      expect(next.drawn).toBeNull();
      expect(game.turn!(next).key).not.toBe(game.turn!(open).key);
    }
  });

  test("w duecie po Dziekance ta sama osoba ma nową turę i nowy zegar", () => {
    const id = card("dziekanka", "matma");
    const s = table({ [A]: [id, ...fill(2)], [B]: fill(3, 2) });
    const next = send(s, A, play(s, id));
    expect(turnOf(next)).toBe(A);
    expect(game.turn!(next).key).not.toBe(game.turn!(s).key);
  });

  test.each(COUNTS)("%i graczy: same timeouty zawsze zmieniają klucz i dochodzą do końca", (n) => {
    const rng = createRng(n);
    let s = start(ALL.slice(0, n), n);
    let steps = 0;
    while (s.phase !== "over") {
      if (++steps > 200) throw new Error("partia się nie kończy");
      const key = game.turn!(s).key;
      s = timeout(s, rng);
      if (s.phase !== "over") expect(game.turn!(s).key).not.toBe(key);
      expectWhole(s);
      for (const p of s.players) expect(s.hands[p].length).toBeLessThanOrEqual(MAX_HAND);
    }
    expect(steps).toBe(turnLimit(n));
  });
});

// Kolejka i efekty kart widzą tylko obecnych. Ręka osoby, która wyszła, leży poza grą i czeka na nią bez zmian.
describe("wyjście i powrót", () => {
  const leave = (s: State, id: string) => deepFreeze(game.leave!(s, id, createRng(3)));
  /** Powrót pod nowym id sesji, jak robi to serwer. */
  const back = (s: State, id: string) => deepFreeze(game.rejoin!(renameId(s, id, `${id}-nowe`), `${id}-nowe`));
  const pass = (s: State) => send(s, turnOf(s), game.timeoutMove!(s, turnOf(s), createRng(1)), createRng(1), "timeout");
  const four = (mine: number[], over = {}) => table({ [A]: [...mine, ...fill(3)], [B]: fill(3, 3), [C]: fill(3, 6), [D]: fill(3, 9) }, over);
  const reversed = (s: State) => deepFreeze({ ...s, dir: -1 as const });

  test("wyjście w swojej turze oddaje ją następnej osobie z nowym zegarem, w cudzej nic nie zmienia", () => {
    const s = four([]);
    const mine = leave(s, A);
    expect(mine).toMatchObject({ current: B, turn: 2, phase: "play" });
    expect(game.turn!(mine).key).not.toBe(game.turn!(s).key);
    const other = leave(s, C);
    expect(other).toMatchObject({ current: A, turn: 1 });
    expect(game.turn!(other).key).toBe(game.turn!(s).key);
    expect(leave(reversed(s), A).current).toBe(D);
  });

  test("kolejka omija nieobecnych w obu kierunkach, także dwoje obok siebie", () => {
    const order = (s: State) => Array.from({ length: 4 }, () => { const p = turnOf(s); s = pass(s); return p; });
    expect(order(leave(four([]), B))).toEqual([A, C, D, A]);
    expect(order(reversed(leave(four([]), D)))).toEqual([A, C, B, A]);
    expect(order(leave(leave(four([]), B), C))).toEqual([A, D, A, D]);
    expect(order(reversed(leave(leave(four([]), D), C)))).toEqual([A, B, A, B]);
  });

  test.each([1, -1] as const)("Kolokwium, Dziekanka i Sesja trafiają tylko obecnych, kierunek %i", (dir) => {
    const [gone, next, last] = dir === 1 ? [B, C, D] : [D, C, B];
    const setup = (id: number) => leave(deepFreeze({ ...four([id]), dir }), gone);
    const exam = card("kolokwium", "matma");
    let s = send(setup(exam), A, play(setup(exam), exam));
    expect(s.event!.drew).toEqual({ [next]: 2 });
    expect(turnOf(s)).toBe(next);
    const skip = card("dziekanka", "matma");
    s = send(setup(skip), A, play(setup(skip), skip));
    expect(s.event!.skipped).toBe(next);
    expect(turnOf(s)).toBe(last);
    const sesja = card("sesja");
    s = send(setup(sesja), A, play(setup(sesja), sesja, { subject: "matma" }));
    expect(s.event!.drew).toEqual({ [next]: 1, [last]: 1 });
    expect(turnOf(s)).toBe(next);
    expect(s.hands[gone]).toHaveLength(3);
    expectWhole(s);
  });

  test("Zmiana planu przy trojgu obecnych odwraca kolejkę obok osoby poza grą", () => {
    const id = card("zmiana", "matma");
    const s = leave(four([id]), D);
    const next = send(s, A, play(s, id));
    expect(next.event!.skipped).toBeUndefined();
    expect(turnOf(next)).toBe(C);
  });

  test("zostają dwie osoby: Zmiana planu i Dziekanka zabierają rywalowi turę, Kolokwium i Sesja trafiają jego", () => {
    const two = (id: number) => leave(leave(four([id]), B), D);
    for (const symbol of ["zmiana", "dziekanka"] as const) {
      const id = card(symbol, "matma");
      const s = two(id);
      const next = send(s, A, play(s, id));
      expect(next.event!.skipped).toBe(C);
      expect(turnOf(next)).toBe(A);
      expect(game.turn!(next).key).not.toBe(game.turn!(s).key);
    }
    const exam = card("kolokwium", "matma");
    expect(send(two(exam), A, play(two(exam), exam)).event!.drew).toEqual({ [C]: 2 });
    const sesja = card("sesja");
    expect(send(two(sesja), A, play(two(sesja), sesja, { subject: "matma" })).event!.drew).toEqual({ [C]: 1 });
  });

  test("Przepisywanie: ręki osoby poza grą nie można wskazać, a po powrocie znowu można", () => {
    const id = card("przepisywanie");
    const s = table({ [A]: [id, ...fill(4)], [B]: fill(1, 4), [C]: fill(2, 5), [D]: fill(6, 7) });
    const left = leave(s, B);
    rejects(left, A, play(left, id, { subject: "matma", target: B }));
    rejects(left, A, play(left, id, { subject: "matma" }));
    const swapped = send(left, A, play(left, id, { subject: "matma", target: C }));
    expect(swapped.hands[A]).toEqual(s.hands[C]);
    expect(swapped.hands[B]).toEqual(s.hands[B]);
    const again = back(left, B);
    expect(send(again, A, play(again, id, { subject: "matma", target: `${B}-nowe` })).hands[A]).toEqual(s.hands[B]);
  });

  test("Przepisywanie, gdy wyszła jedyna osoba z mniejszą ręką: karta zmienia sam przedmiot", () => {
    const id = card("przepisywanie");
    const s = leave(table({ [A]: [id, ...fill(3)], [B]: fill(1, 3), [C]: fill(5, 4) }), B);
    const next = send(s, A, play(s, id, { subject: "chemia" }));
    expect(next).toMatchObject({ subject: "chemia", current: C });
    expect(next.event!.swap).toBeUndefined();
  });

  test("wyjście w trakcie wyboru po dobraniu i po Terminie zerowym: karta zostaje w ręce, następna osoba gra od początku", () => {
    const termin = card("termin", "matma");
    const s = four([termin, card("2", "matma")]);
    for (const open of [send(s, A, at(s, { type: "draw" })), send(s, A, play(s, termin))]) {
      const next = leave(open, A);
      expect(next).toMatchObject({ phase: "play", drawn: null, current: B, turn: open.turn + 1 });
      expect(next.hands[A]).toEqual(open.hands[A]);
      expectWhole(next);
    }
  });

  test("wyjście celu Kolokwium zostawia mu dobrane karty, a ruch przechodzi dalej", () => {
    const id = card("kolokwium", "matma");
    const s = four([id]);
    const next = leave(send(s, A, play(s, id)), B);
    expect(turnOf(next)).toBe(C);
    expect(next.hands[B]).toHaveLength(5);
  });

  test("ostatnia karta: zagrana wygrywa bez efektu, a ręka z jedną kartą czeka poza grą", () => {
    const id = card("kolokwium", "matma");
    const s = leave(table({ [A]: [id], [B]: fill(1), [C]: fill(4, 1) }), B);
    const over = send(s, A, play(s, id));
    expect(over).toMatchObject({ phase: "over", event: { drew: {} } });
    const cut = withoutLeft(game.isOver(over)!, game.places!(over), [B]);
    expect(cut).toMatchObject({ winner: A, ranking: [A, C], places: { [A]: 1, [C]: 2 } });
  });

  test("pusta talia: tasuje się tylko stos, karty osoby poza grą nie wracają do obiegu", () => {
    const id = card("kolokwium", "matma");
    const s = leave(table({ [A]: [id, ...fill(3)], [B]: fill(3, 3), [C]: fill(3, 6) }, { deck: [FILL[20]] }), B);
    const next = send(s, A, play(s, id));
    expect(next.event!.drew).toEqual({ [C]: 2 });
    expect(next.pile).toEqual([id]);
    expect(next.hands[B]).toEqual(s.hands[B]);
    expect(next.deck.some((c) => s.hands[B].includes(c))).toBe(false);
    expectWhole(next);
  });

  test("nie ma czego dobrać, bo karty leżą w rękach: tura po prostu mija", () => {
    const s = leave(four([]), B);
    const empty = deepFreeze({ ...s, deck: [], pile: s.pile.slice(-1) });
    const next = send(empty, A, at(empty, { type: "draw" }));
    expect(next).toMatchObject({ phase: "play", current: C, event: { drew: {} } });
  });

  test("powrót: ta sama ręka, ta sama tura i zegar, a kolejka znów dochodzi do tej osoby", () => {
    const s = four([]);
    const left = pass(leave(s, C));
    const r = back(left, C);
    const id = `${C}-nowe`;
    expect(r.hands[id]).toEqual(s.hands[C]);
    expect(r.current).toBe(B);
    expect(game.turn!(r).key).toBe(game.turn!(left).key);
    expect(turnOf(pass(r))).toBe(id);
  });

  test("ręki osoby poza grą nie widzi nikt: w trakcie, po powrocie i po końcu", () => {
    const s = leave(four([]), C);
    const ids = (value: unknown) => JSON.stringify(value);
    for (const p of [A, B, D, OBSERVER, STRANGER]) {
      expect(view(s, p).hands).toBeNull();
      expect(ids(view(s, p))).not.toContain(ids(s.hands[C]));
      expect(view(s, p)).toMatchObject({ gone: [C], hand: p in s.hands ? s.hands[p] : [] });
      expect(view(back(s, C), p).hand).toEqual(p in s.hands ? s.hands[p] : []);
    }
    // Stare id po powrocie nie otwiera już żadnej ręki.
    expect(view(back(s, C), C).hand).toEqual([]);
    expect(view(back(s, C), `${C}-nowe`).hand).toEqual(s.hands[C]);
    let end = s;
    while (end.phase !== "over") end = pass(end);
    expect(Object.keys(view(end, A).hands!).sort()).toEqual([A, B, D]);
    expect(view(end, A).counts[C]).toBe(3);
  });

  test("wyjście w ostatniej turze limitu kończy partię", () => {
    expect(leave(four([], { turn: turnLimit(4) }), A).phase).toBe("over");
  });
});

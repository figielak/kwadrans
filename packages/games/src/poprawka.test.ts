import { describe, expect, test } from "vitest";
import { createRng, type Rng } from "./core.ts";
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

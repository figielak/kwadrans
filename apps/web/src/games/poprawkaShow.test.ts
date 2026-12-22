import { createRng, GAMES, POPRAWKA_CARDS, poprawkaArrange, type PoprawkaMove, type PoprawkaState, type PoprawkaSubject, type PoprawkaSymbol, type PoprawkaView } from "@kwadrans/games";
import { describe, expect, test } from "vitest";
import { advance, DECK, HAND, type Memo, PILE, scatter, seatSpots, showOf, strikeKey } from "./poprawkaShow.ts";

// Pokaz liczony z prawdziwych widoków: miejsca zgodne z kierunkiem, loty zgodne z liczbą dobranych kart, seria i combo.

const ALL = ["p1", "p2", "p3", "p4", "p5", "p6"];
const [A, B, C] = ALL;
const game = GAMES.poprawka;
const card = (symbol: PoprawkaSymbol, subject: PoprawkaSubject | null = null) => POPRAWKA_CARDS.findIndex((c) => c.symbol === symbol && c.subject === subject);
const FILL = POPRAWKA_CARDS.flatMap((c, id) => (c.subject === "polski" && /^[234]/.test(c.symbol) ? [id] : []));
const table = (first: number[], n = 3, deck?: number[]) =>
  poprawkaArrange(game.setup(ALL.slice(0, n), createRng(1)) as PoprawkaState, { top: card("5", "matma"), deck, hands: Object.fromEntries(ALL.slice(0, n).map((p, i) => [p, i ? FILL.slice(i * 3 - 1, i * 3 + (i === 1 ? 1 : 2)) : first])) });
const view = (s: PoprawkaState, me = A) => game.playerView(s, me) as PoprawkaView;
type Bare<M> = M extends unknown ? Omit<M, "nonce" | "turn"> : never;
const move = (s: PoprawkaState, m: Bare<PoprawkaMove>): PoprawkaState => {
  const full = { ...m, nonce: s.nonce, turn: s.turn };
  expect(game.validateMove(s, s.current, full)).toBe(true);
  return game.applyMove(s, s.current, full, createRng(1));
};
const play = (s: PoprawkaState, id: number, more = {}) => move(s, { type: "play", card: id, ...more });
const show = (s: PoprawkaState, me = A) => showOf(s.event!, s.players, me);

describe("miejsca", () => {
  test.each([2, 3, 4, 5, 6])("%i osób: ja na dole, rywale od lewej zgodnie z zegarem, bez wspólnych miejsc", (n) => {
    const players = ALL.slice(0, n);
    for (const me of players) {
      const spots = seatSpots(players, me);
      expect(spots[me]).toEqual(HAND);
      const rivals = players.map((_, i) => players[(players.indexOf(me) + i) % n]).slice(1);
      // Kąt od dołu stołu zgodnie z zegarem rośnie z każdą kolejną osobą.
      const angles = rivals.map((id) => (Math.atan2(PILE.x - spots[id].x, spots[id].y - 50) + 2 * Math.PI) % (2 * Math.PI));
      expect(angles).toEqual([...angles].sort((a, b) => a - b));
      expect(new Set(Object.values(spots).map((s) => `${s.x},${s.y}`)).size).toBe(n);
    }
  });

  test("obserwator widzi wszystkich na stole", () => {
    for (const { y } of Object.values(seatSpots(ALL, ""))) expect(y).toBeLessThan(100);
  });
});

describe("co leci po zagraniu", () => {
  test("ocena: karta z miejsca grającego i nic więcej", () => {
    const s = play(table([card("2", "matma"), FILL[0]]), card("2", "matma"));
    expect(show(s, B)).toEqual({ from: seatSpots(s.players, B)[A], flights: [], marks: [], hit: [] });
    expect(strikeKey(view(s), A)).toBeNull();
  });

  test("Kolokwium: dwie karty z talii i „+2” u ofiary, trafiona tylko ona", () => {
    const s = play(table([card("kolokwium", "matma"), FILL[0]]), card("kolokwium", "matma"));
    const { flights, marks, hit } = show(s);
    expect(flights).toHaveLength(2);
    for (const f of flights) expect(f).toMatchObject({ from: DECK, to: seatSpots(s.players, A)[B] });
    expect(marks).toMatchObject([{ mark: "draw", text: "+2" }]);
    expect(hit).toEqual([B]);
    expect(strikeKey(view(s), A)).not.toBeNull();
    expect(strikeKey(view(s, B), B)).toBeNull();
  });

  test("Sesja trafia wszystkich poza grającym, Warunek nikogo", () => {
    const sesja = play(table([card("sesja"), FILL[0]]), card("sesja"), { subject: "polski" });
    expect(show(sesja).hit).toEqual([B, C]);
    expect(show(sesja).flights).toHaveLength(2);
    const warunek = play(table([card("warunek"), FILL[0]]), card("warunek"), { subject: "polski" });
    expect(show(warunek)).toMatchObject({ hit: [], flights: [{ from: DECK, to: HAND }], marks: [{ text: "+1" }] });
    expect(strikeKey(view(warunek), A)).toBeNull();
  });

  test("Dziekanka, Zmiana planu i Przepisywanie mają swoje znaki", () => {
    expect(show(play(table([card("dziekanka", "matma"), FILL[0]]), card("dziekanka", "matma")))).toMatchObject({ hit: [B], marks: [{ mark: "skip" }] });
    expect(show(play(table([card("zmiana", "matma"), FILL[0]]), card("zmiana", "matma")))).toMatchObject({ hit: [], marks: [{ mark: "turn", at: PILE }] });
    const s = play(table([card("przepisywanie"), FILL[0], FILL[1], FILL[9]]), card("przepisywanie"), { subject: "polski", target: B });
    const { flights, hit, marks } = show(s);
    expect(hit).toEqual([B]);
    expect(marks).toMatchObject([{ mark: "swap" }]);
    expect(flights.filter((f) => f.to === flights[0].to)).toHaveLength(3);
    expect(flights).toHaveLength(6);
  });

  test("dobranie leci z talii, ale to nie trafienie; dobranej karty pokaz nie zna", () => {
    const s = move(table([FILL[0], FILL[1]]), { type: "draw" });
    expect(show(s, B)).toMatchObject({ from: null, hit: [], marks: [], flights: [{ from: DECK, delay: 0 }] });
    expect(JSON.stringify(show(s, B))).not.toMatch(/card|id/);
  });
});

describe("pamięć ekranu", () => {
  const follow = (states: PoprawkaState[], me = A) => states.reduce<Memo | null>((memo, s) => advance(memo, view(s, me), me), null)!;

  test("ten sam widok drugi raz nic nie zmienia, rewanż zaczyna od nowa", () => {
    const s = table([card("2", "matma"), FILL[0]]);
    const memo = advance(null, view(s), A);
    expect(advance(memo, view(s), A)).toBe(memo);
    expect(advance({ ...memo, streak: 5, combo: 2 }, { ...view(s), nonce: s.nonce + 1 }, A)).toMatchObject({ streak: 0, combo: 0 });
  });

  test("Termin zerowy: drugie zagranie w turze to ×2, w następnej turze od nowa", () => {
    const s = table([card("termin", "matma"), card("2", "matma"), FILL[0]], 2);
    const extra = play(s, card("termin", "matma"));
    const second = play(extra, card("2", "matma"));
    expect(follow([s, extra]).combo).toBe(1);
    expect(follow([s, extra, second])).toMatchObject({ combo: 2, streak: 2 });
    expect(follow([s, extra, second], B)).toMatchObject({ combo: 2, streak: 0 });
  });

  test("seria: cudzy ruch jej nie rusza, moje dobranie kasuje", () => {
    const s = table([card("2", "matma"), FILL[0], FILL[1]], 2);
    const mine = play(s, card("2", "matma"));
    const his = move(mine, { type: "draw" });
    expect(follow([s, mine, his]).streak).toBe(1);
    const back = move(his, { type: "pass" });
    const drew = move(back, { type: "draw" });
    expect(follow([s, mine, his, back]).streak).toBe(1);
    expect(follow([s, mine, his, back, drew]).streak).toBe(0);
  });

  test("stos pamięta najwyżej cztery karty, a kąt karty jest stały", () => {
    const base = view(table([FILL[0]]));
    let memo: Memo | null = advance(null, base, A);
    for (let seq = 1; seq <= 9; seq++) memo = advance(memo, { ...base, top: seq, event: { seq, player: B, action: "play", card: seq, drew: {} } }, A);
    expect(memo!.pile.map((c) => c.id)).toEqual([6, 7, 8, 9]);
    expect(scatter({ id: 9, seq: 9 })).toEqual(scatter({ id: 9, seq: 9 }));
    for (const c of memo!.pile) expect(Math.abs(scatter(c).angle)).toBeLessThanOrEqual(14);
  });
});

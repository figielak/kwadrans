import { describe, expect, test } from "vitest";
import { createRng, soloState } from "./core.ts";
import { BEATS, deviation, GUARD_MS, INTERVALS, type Move, rytm as game, type State, TAPS, total, type View, windowOf } from "./rytm.ts";

// Testy napisane przed implementacją. Ustalają zasady:
// - 1-6 graczy grają naraz u siebie; trzy rundy w stałej kolejności: 80, 120 i 100 BPM (odstępy 750, 500, 600 ms),
// - w rundzie metronom gra 4 uderzenia i cichnie, a gracz stuka 6 razy dalej w tym samym tempie; okno to 8 odstępów,
// - klient oddaje jeden wynik: dla każdej rundy czasy stuknięć w ms od ostatniego uderzenia metronomu (ściśle rosnące, najwyżej 6);
//   dotknięcia do 0,3 s po ostatnim uderzeniu nie są stuknięciami (to stukanie razem z metronomem),
// - błąd stuknięcia to różnica odstępu od poprzedniego i odstępu metronomu, ucięta do połowy odstępu; brakujące stuknięcie liczy się jak najgorsze,
// - wynik to średnia z 18 błędów, mniej wyżej; zwycięzca tylko przy 2+ graczach i bez remisu; po limicie czasu najgorszy wynik.

const A = "ania";
const B = "bartek";
const C = "celina";
const WORST = 308;

const view = (s: State, player = A) => game.playerView(s, player) as View;
const fresh = (players = [A, B], seed = 1) => game.setup(players, createRng(seed));
/** `n` stuknięć w równych odstępach, każdy o `offset` ms dłuższy niż odstęp metronomu. */
const steady = (interval: number, offset = 0, n = TAPS) => Array.from({ length: n }, (_, i) => (i + 1) * (interval + offset));
const result = (taps: number[][]): Move => ({ type: "result", taps });
const play = (offset = 0) => result(INTERVALS.map((i) => steady(i, offset)));

/** Tak ruch widzi platforma: najpierw kształt, potem reguły. */
const accepts = (s: State, player: string, move: unknown) => {
  const parsed = game.moveSchema.safeParse(move);
  return parsed.success && game.validateMove(s, player, parsed.data);
};

function send(s: State, player: string, move: Move): State {
  expect(accepts(s, player, move), `${player} oddaje wynik`).toBe(true);
  return game.applyMove(s, player, move, createRng(1));
}

describe("definicja i setup", () => {
  test("1-6 graczy, limit 60 s, nowy kształt stanu, świeża gra trwa", () => {
    expect([game.id, game.minPlayers, game.maxPlayers, game.turnSeconds, game.stateVersion]).toEqual(["rytm", 1, 6, 60, 1]);
    expect(game.isOver(fresh())).toBeNull();
  });

  test("trzy stałe tempa, 4 uderzenia i 6 stuknięć, te same w każdej partii", () => {
    expect([BEATS, TAPS, GUARD_MS]).toEqual([4, 6, 300]);
    for (let seed = 0; seed < 20; seed++) expect(fresh([A], seed).intervals).toEqual([750, 500, 600]);
  });

  test("najdłuższa partia mieści się w limicie: 3 s zapasu na rundę poza metronomem i oknem", () => {
    const longest = INTERVALS.reduce((sum, i) => sum + 3000 + (BEATS - 1) * i + windowOf(i), 0);
    expect(longest).toBeLessThan(game.turnSeconds! * 1000);
  });

  test("wszyscy grają naraz i dostają to samo; rewanż ma inny nonce", () => {
    const s = fresh();
    expect(game.waitingFor(s)).toEqual([A, B]);
    expect(view(s, B)).toEqual(view(s, ""));
    expect(fresh([A], 1)).toEqual(fresh([A], 1));
    expect(fresh([A], 2).nonce).not.toBe(fresh([A], 1).nonce);
  });
});

describe("odchyłka rundy", () => {
  test.each(INTERVALS)("idealne stukanie co %i ms to 0", (i) => expect(deviation(i, steady(i))).toBe(0));
  test.each([-20, 20])("odstępy stale o %i ms inne niż metronomu to 20", (offset) => {
    for (const i of INTERVALS) expect(deviation(i, steady(i, offset))).toBe(20);
  });

  test("liczą się odstępy, nie siatka: jedno spóźnione wejście nie psuje reszty", () => {
    expect(deviation(600, steady(600).map((t) => t + 60))).toBe(10);
  });

  test("błąd jest ucięty do połowy odstępu, więc zgubione uderzenie to najwyżej pół uderzenia", () => {
    const skipped = steady(600, 0, 7).filter((_, i) => i !== 2);
    expect(deviation(600, skipped)).toBe(300 / TAPS);
  });

  test("brakujące stuknięcia liczą się jak najgorsze", () => {
    expect(deviation(600, steady(600, 0, 4))).toBe((2 * 300) / TAPS);
    expect(deviation(600, [])).toBe(300);
  });

  test("klepanie na oślep nie jest lepsze niż brak stuknięć", () => {
    for (const i of INTERVALS) expect(deviation(i, Array.from({ length: TAPS }, (_, n) => GUARD_MS + n * 60))).toBeGreaterThan(0.85 * (i / 2));
  });
});

describe("wynik partii", () => {
  test("średnia z 18 stuknięć, zaokrąglona do ms", () => {
    expect(total(INTERVALS, [steady(750, 30), steady(500, -10), steady(600)])).toBe(13);
  });
  test("jedno zgubione uderzenie w całej partii kosztuje 17 ms przy średnim tempie", () => {
    const skipped = steady(600, 0, 7).filter((_, i) => i !== 2);
    expect(total(INTERVALS, [steady(750), steady(500), skipped])).toBe(17);
  });
  test("bez stukania i po limicie czasu ten sam najgorszy wynik", () => {
    expect(total(INTERVALS, [[], [], []])).toBe(WORST);
    expect(total(INTERVALS, [])).toBe(WORST);
  });
});

describe("walidacja", () => {
  const s = fresh();
  const first = (taps: number[]) => result([taps, steady(500), steady(600)]);

  test("obcy gracz, drugi wynik i wynik po końcu", () => {
    expect(accepts(s, C, play())).toBe(false);
    const one = send(s, A, play());
    expect(accepts(one, A, play(5))).toBe(false);
    expect(accepts(send(one, B, play(5)), A, play())).toBe(false);
  });

  test("stuknięcie od 0,3 s po ostatnim uderzeniu do końca okna", () => {
    expect(accepts(s, A, first([GUARD_MS - 1]))).toBe(false);
    expect(accepts(s, A, first([GUARD_MS]))).toBe(true);
    expect(windowOf(750)).toBe(6000);
    expect(accepts(s, A, first([6000]))).toBe(true);
    expect(accepts(s, A, first([6001]))).toBe(false);
    expect(accepts(s, A, result([steady(750), [4001], steady(600)]))).toBe(false);
  });

  test("czasy ściśle rosną, najwyżej 6 na rundę, runda może być pusta", () => {
    expect(accepts(s, A, first([500, 500]))).toBe(false);
    expect(accepts(s, A, first([500, 400]))).toBe(false);
    expect(accepts(s, A, first(steady(750, 0, 7)))).toBe(false);
    expect(accepts(s, A, first([]))).toBe(true);
  });

  test("dokładnie trzy rundy albo pusta lista po limicie czasu", () => {
    expect(accepts(s, A, result([steady(750), steady(500)]))).toBe(false);
    expect(accepts(s, A, result([steady(750), steady(500), steady(600), []]))).toBe(false);
    expect(accepts(s, A, result([]))).toBe(true);
  });

  test.each([
    ["czas niecałkowity", { type: "result", taps: [[500.5], [], []] }],
    ["czas tekstem", { type: "result", taps: [["500"], [], []] }],
    ["dawny płaski kształt", { type: "result", taps: [600, 1200] }],
    ["brak listy", { type: "result" }],
    ["zły typ ruchu", { type: "progress", taps: [] }],
  ])("schemat odrzuca: %s", (_, move) => expect(game.moveSchema.safeParse(move).success).toBe(false));
});

describe("koniec", () => {
  test("wynik liczy serwer, mniejsza odchyłka wygrywa", () => {
    let s = send(fresh([A, B, C]), A, play(-40));
    expect(view(s, B).results[A]).toBe(40);
    expect(game.waitingFor(s)).toEqual([B, C]);
    expect(game.isOver(s)).toBeNull();
    s = send(send(s, B, play(-10)), C, play(-25));
    expect(game.isOver(s)).toEqual({ winner: B, ranking: [B, C, A] });
  });

  test("ta sama odchyłka to remis, także gdy jeden grał za szybko, a drugi za wolno", () => {
    expect(game.isOver(send(send(fresh(), A, play(15)), B, play(-15)))).toEqual({ ranking: [A, B] });
  });

  test("solo: bez zwycięzcy", () => expect(game.isOver(send(fresh([A]), A, play()))).toEqual({ ranking: [A] }));

  test("po limicie czasu najgorszy wynik i pusta lista stuknięć", () => {
    const move = game.timeoutMove!(fresh(), A, createRng(1));
    expect(move).toEqual({ type: "result", taps: [] });
    const s = send(fresh(), A, move);
    expect(s.results[A]).toBe(WORST);
    expect(s.taps[A]).toEqual([]);
    expect(game.isOver(send(s, B, play(-100)))).toEqual({ winner: B, ranking: [B, A] });
  });
});

describe("stan", () => {
  test("wynik nie zmienia poprzedniego stanu, a stuknięcia przeżywają JSON i rekordową partię", () => {
    const s = fresh();
    const before = structuredClone(s);
    const move = play(20);
    const next = send(s, A, move);
    expect(s).toEqual(before);
    expect(JSON.parse(JSON.stringify(next))).toEqual(next);
    expect(game.playerView(JSON.parse(JSON.stringify(soloState(next, A))), "")).toMatchObject({ taps: { "1": move.taps } });
  });
});

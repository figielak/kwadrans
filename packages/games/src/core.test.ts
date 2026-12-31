import { describe, expect, test } from "vitest";
import { withoutLeft, resultWinners, byHitsThenAverage, byScoreThenAverage, compareRecords, createRng, dailyGame, dailySeed, dailyStreak, initials, tableRecord, nextSeat, nickKey, ranked, rankPlaces, rankResults, ROOM_CODE_ALPHABET, roomCode, shuffle, standing, withSum } from "./core.ts";

test("ten sam seed daje ten sam ciąg", () => {
  const a = createRng(42);
  const b = createRng(42);
  expect([a(), a(), a()]).toEqual([b(), b(), b()]);
});

test("rng zwraca liczby z [0, 1)", () => {
  const rng = createRng(1);
  for (let i = 0; i < 1000; i++) {
    const x = rng();
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x).toBeLessThan(1);
  }
});

test("kod pokoju ma 4 znaki z alfabetu bez mylących znaków", () => {
  const rng = createRng(7);
  for (let i = 0; i < 200; i++) {
    const code = roomCode(rng);
    expect(code).toMatch(new RegExp(`^[${ROOM_CODE_ALPHABET}]{4}$`));
  }
  expect(ROOM_CODE_ALPHABET).not.toMatch(/[O0I1L]/);
});

test("withSum: liczby całkowite z zakresu o zadanej sumie, te same dla tego samego seedu", () => {
  for (let seed = 1; seed <= 100; seed++) {
    const list = withSum(createRng(seed), 10, 1, 30, 155);
    expect(list).toHaveLength(10);
    expect(list.every((n) => Number.isInteger(n) && n >= 1 && n <= 30)).toBe(true);
    expect(list.reduce((a, b) => a + b, 0)).toBe(155);
    expect(withSum(createRng(seed), 10, 1, 30, 155)).toEqual(list);
  }
  const all = Array.from({ length: 200 }, (_, seed) => withSum(createRng(seed), 10, 1, 30, 155)).flat();
  expect([Math.min(...all), Math.max(...all)]).toEqual([1, 30]);
});

test("shuffle: permutacja, oryginał bez zmian", () => {
  const items = [1, 2, 3, 4, 5, 6, 7, 8];
  const shuffled = shuffle(items, createRng(3));
  expect(items).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  expect([...shuffled].sort((a, b) => a - b)).toEqual(items);
  expect(shuffle([], createRng(3))).toEqual([]);
});

describe("rankResults", () => {
  const desc = (a: number, b: number) => b - a;

  test("null, dopóki ktoś nie oddał wyniku (także bez żadnego wyniku)", () => {
    expect(rankResults(["a", "b"], {}, desc)).toBeNull();
    expect(rankResults(["a", "b"], { a: 1 }, desc)).toBeNull();
  });

  test("wynik 0 to też oddany wynik", () => {
    expect(rankResults(["a", "b"], { a: 0, b: 1 }, desc)).toEqual({ winner: "b", ranking: ["b", "a"] });
  });

  test("solo: ranking bez zwycięzcy", () => {
    expect(rankResults(["a"], { a: 5 }, desc)).toEqual({ ranking: ["a"] });
  });

  test("remis na górze: bez zwycięzcy, kolejność miejsc, reszta posortowana", () => {
    expect(rankResults(["a", "b", "c"], { a: 1, b: 5, c: 5 }, desc)).toEqual({ ranking: ["b", "c", "a"] });
    expect(rankResults(["a", "b", "c"], { a: 5, b: 5, c: 5 }, desc)).toEqual({ ranking: ["a", "b", "c"] });
  });

  test("remis poniżej pierwszego miejsca nie odbiera wygranej", () => {
    expect(rankResults(["a", "b", "c"], { a: 2, b: 2, c: 9 }, desc)).toEqual({ winner: "c", ranking: ["c", "a", "b"] });
  });

  test("wynik gracza spoza listy jest ignorowany", () => {
    expect(rankResults(["a", "b"], { a: 1, b: 2, x: 99 }, desc)).toEqual({ winner: "b", ranking: ["b", "a"] });
  });
});

describe("byHitsThenAverage", () => {
  const r = (...times: number[]) => ({ times });

  test("więcej trafień wyżej, potem niższa średnia", () => {
    expect(byHitsThenAverage(r(900, 900), r(100))).toBeLessThan(0);
    expect(byHitsThenAverage(r(200), r(100))).toBeGreaterThan(0);
    expect(byHitsThenAverage(r(100, 300), r(200, 200))).toBe(0);
  });

  test("dwa puste wyniki to remis, nie NaN", () => {
    expect(byHitsThenAverage(r(), r())).toBe(0);
    expect(rankResults(["a", "b"], { a: r(), b: r() }, byHitsThenAverage)).toEqual({ ranking: ["a", "b"] });
  });

  test("pusty wynik przegrywa z każdym trafieniem", () => {
    expect(byHitsThenAverage(r(), r(5000))).toBeGreaterThan(0);
  });
});

// P4-024: miejsca i record.tie porównują tę samą średnią zaokrągloną do ms; brak tie zawsze za znanym.
describe("jeden komparator średniego czasu", () => {
  const r = (...times: number[]) => ({ times });

  test("średnie różniące się ułamkiem ms remisują w miejscach", () => {
    expect(byHitsThenAverage(r(100, 100, 101), r(100, 100, 100))).toBe(0);
    expect(byScoreThenAverage(() => 3)(r(100, 100, 101), r(100, 100, 100))).toBe(0);
    expect(rankPlaces(["a", "b"], { a: r(100, 100, 101), b: r(100, 100, 100) }, byHitsThenAverage)).toEqual({ a: 1, b: 1 });
    expect(byHitsThenAverage(r(100, 101), r(100, 100))).toBeGreaterThan(0);
  });

  test("dokładnie równy wynik nie daje zwycięzcy", () => {
    expect(rankResults(["a", "b"], { a: r(250, 251), b: r(251, 250) }, byHitsThenAverage)?.winner).toBeUndefined();
  });

  test("rekordy: znany tie przed null, dwa null równe, null nie jest zerem", () => {
    const compare = compareRecords({ lower: false, tie: { lower: true } });
    expect(compare({ best: 5, tie: 900 }, { best: 5, tie: null })).toBeLessThan(0);
    expect(compare({ best: 5, tie: null }, { best: 5, tie: 900 })).toBeGreaterThan(0);
    expect(compare({ best: 5, tie: null }, { best: 5, tie: null })).toBe(0);
    expect(compare({ best: 5, tie: null }, { best: 5, tie: 0 })).toBeGreaterThan(0);
    const higher = compareRecords({ lower: false, tie: { lower: false } });
    expect(higher({ best: 5, tie: 0 }, { best: 5, tie: null })).toBeLessThan(0);
  });

  test("standing: gracz bez tie stoi za graczem z tie przy tym samym wyniku", () => {
    const order = { lower: false, tie: { lower: true } };
    const rows = [
      { nick: "Ola", best: 5, tie: 900, played: 1 },
      { nick: "Ala", best: 5, tie: null, played: 1 },
    ];
    expect(standing(rows, "Ala", order)?.place).toBe(2);
    expect(standing(rows, "Ola", order)?.place).toBe(1);
  });
});

describe("rankPlaces: miejsca z remisami (potrzebne w turnieju)", () => {
  const desc = (a: number, b: number) => b - a;

  test("miejsce to 1 + liczba graczy ze ściśle lepszym wynikiem", () => {
    expect(rankPlaces(["a", "b", "c"], { a: 1, b: 9, c: 5 }, desc)).toEqual({ a: 3, b: 1, c: 2 });
  });

  test("remis daje to samo miejsce, następne miejsce przeskakuje", () => {
    expect(rankPlaces(["a", "b", "c", "d"], { a: 5, b: 5, c: 9, d: 1 }, desc)).toEqual({ a: 2, b: 2, c: 1, d: 4 });
    expect(rankPlaces(["a", "b", "c"], { a: 5, b: 5, c: 5 }, desc)).toEqual({ a: 1, b: 1, c: 1 });
  });

  test("solo: pierwsze miejsce", () => {
    expect(rankPlaces(["a"], { a: 0 }, desc)).toEqual({ a: 1 });
  });

  test("ranked: isOver i places z jednego komparatora", () => {
    const game = ranked((s: { players: string[]; results: Record<string, number> }) => s.results, desc);
    expect(game.isOver({ players: ["a", "b"], results: { a: 1 } })).toBeNull();
    const over = { players: ["a", "b", "c"], results: { a: 2, b: 2, c: 9 } };
    expect(game.isOver(over)).toEqual({ winner: "c", ranking: ["c", "a", "b"] });
    expect(game.places(over)).toEqual({ a: 2, b: 2, c: 1 });
  });
});

describe("rekordy mini-gier", () => {
  test("nickKey: bez wielkości liter, polskich znaków i nadmiarowych spacji", () => {
    expect(nickKey("Łukasz")).toBe("lukasz");
    expect(nickKey("ŻÓŁW")).toBe(nickKey("zolw"));
    expect(nickKey("  Ala   B ")).toBe("ala b");
    expect(nickKey("Ala")).not.toBe(nickKey("Ola"));
  });

  test("ranked z rekordem: wynik gracza jako liczba, z tego samego źródła co miejsca", () => {
    const game = ranked((s: { players: string[]; results: Record<string, { hits: number }> }) => s.results, (a, b) => b.hits - a.hits, {
      lower: false,
      score: (r) => r.hits,
    });
    expect(game.record.lower).toBe(false);
    expect(game.record.score({ players: ["a", "b"], results: { a: { hits: 4 }, b: { hits: 7 } } }, "b")).toBe(7);
    expect("record" in ranked((s: { players: string[]; results: Record<string, number> }) => s.results, (a, b) => a - b)).toBe(false);
  });

  test("ranked z rekordem i drugim kryterium: remis w głównym wyniku rozstrzyga `tie`", () => {
    const game = ranked((s: { players: string[]; results: Record<string, { hits: number; avg: number }> }) => s.results, (a, b) => b.hits - a.hits || a.avg - b.avg, {
      lower: false,
      score: (r) => r.hits,
      tie: { lower: true, score: (r) => r.avg },
    });
    expect(game.record.tie!.lower).toBe(true);
    expect(game.record.tie!.score({ players: ["a"], results: { a: { hits: 4, avg: 250 } } }, "a")).toBe(250);
  });

  // Wiersze przychodzą z serwera posortowane od najlepszego rekordu.
  const row = (nick: string, best: number, played: number, tie: number | null = null) => ({ nick, best, tie, played });
  const lower = [row("Ola", 20, 3), row("Ala", 35, 1), row("Ela", 35, 2), row("Ula", 90, 5)];
  const LOWER = { lower: true };

  test("standing: miejsce, liczba graczy, sąsiad wyżej i niżej z różnicą", () => {
    expect(standing(lower, "Ula", LOWER)).toEqual({ place: 4, of: 4, best: 90, tie: null, played: 5, ahead: { nick: "Ela", gap: 55, onTie: false } });
    expect(standing(lower, "Ola", LOWER)).toEqual({ place: 1, of: 4, best: 20, tie: null, played: 3, behind: { nick: "Ala", gap: 15, onTie: false } });
  });

  test("standing: remis daje to samo miejsce, a sąsiad to ktoś ze ściśle innym wynikiem", () => {
    expect(standing(lower, "Ala", LOWER)).toMatchObject({ place: 2, ahead: { nick: "Ola", gap: 15 }, behind: { nick: "Ula", gap: 55 } });
    expect(standing(lower, "Ela", LOWER)).toMatchObject({ place: 2, ahead: { nick: "Ola", gap: 15 } });
  });

  test("standing: więcej znaczy lepiej", () => {
    const higher = [row("Ola", 12, 1), row("Ala", 9, 1)];
    expect(standing(higher, "Ala", { lower: false })).toMatchObject({ place: 2, of: 2, best: 9, ahead: { nick: "Ola", gap: 3, onTie: false } });
  });

  test("standing: przy równym głównym wyniku miejsce i różnicę daje drugie kryterium", () => {
    // Trafienia (więcej lepiej), potem średnia reakcji (mniej lepiej).
    const hits = [row("Ola", 13, 1, 240), row("Ala", 13, 1, 256), row("Ela", 13, 1, 256), row("Ula", 12, 1, 200)];
    const order = { lower: false, tie: { lower: true } };
    expect(standing(hits, "Ola", order)).toMatchObject({ place: 1, behind: { nick: "Ala", gap: 16, onTie: true } });
    expect(standing(hits, "Ala", order)).toMatchObject({ place: 2, tie: 256, ahead: { nick: "Ola", gap: 16, onTie: true }, behind: { nick: "Ula", gap: 1, onTie: false } });
    expect(standing(hits, "Ela", order)?.place).toBe(2);
    expect(standing(hits, "Ula", order)).toMatchObject({ place: 4, ahead: { nick: "Ela", gap: 1, onTie: false } });
  });

  test("standing: gracza szuka po kluczu nicku; bez rekordu null", () => {
    expect(standing(lower, "ola", LOWER)?.place).toBe(1);
    expect(standing(lower, "Iga", LOWER)).toBeNull();
    expect(standing([], "Ola", LOWER)).toBeNull();
  });
});

describe("wyzwanie dnia", () => {
  const ids = ["a", "b", "c", "d", "e"];

  test("ten sam dzień daje tę samą grę z listy", () => {
    for (let day = 20_000; day < 20_050; day++) {
      expect(ids).toContain(dailyGame(day, ids));
      expect(dailyGame(day, ids)).toBe(dailyGame(day, ids));
    }
  });

  test("w jednym cyklu każda gra wypada dokładnie raz", () => {
    const start = 20_000 - (20_000 % ids.length);
    for (const cycle of [start, start + ids.length, start + 7 * ids.length]) {
      expect(ids.map((_, i) => dailyGame(cycle + i, ids)).sort()).toEqual(ids);
    }
  });

  test("kolejne cykle mają różną kolejność", () => {
    const order = (cycle: number) => ids.map((_, i) => dailyGame(cycle * ids.length + i, ids)).join();
    expect(new Set(Array.from({ length: 10 }, (_, c) => order(4000 + c))).size).toBeGreaterThan(1);
  });
});

describe("inicjały na kropkach graczy", () => {
  test("unikalna pierwsza litera wystarcza", () => {
    expect(initials(["bartek", "Kamila", "Ola 2"])).toEqual(["B", "K", "O"]);
  });

  test("ta sama litera: nick z cyfrą na końcu dostaje literę i cyfrę", () => {
    expect(initials(["Gracz 1", "Gracz 2", "Gracz 3"])).toEqual(["G1", "G2", "G3"]);
  });

  test("ta sama litera: pozostałe dostają dwa pierwsze znaki", () => {
    expect(initials(["Kamila", "Krystian", "Ola"])).toEqual(["Ka", "Kr", "O"]);
  });

  test("te same dwa znaki: drugi z pierwszej pozycji, na której nicki się różnią", () => {
    expect(initials(["Kasia", "Kamila"])).toEqual(["Ks", "Km"]);
    expect(initials(["Kasia", "KAMILA", "Karol"])).toEqual(["Ks", "KM", "Kr"]);
  });

  test("emoji i flaga to jeden znak, nie połówka pary", () => {
    expect(initials(["🇵🇱 Jan", "👨‍👩‍👧 rodzina", "🦊"])).toEqual(["🇵🇱", "👨‍👩‍👧", "🦊"]);
    expect(initials(["🦊 lis", "🦊 wilk"])).toEqual(["🦊l", "🦊w"]);
  });

  test("polskie znaki wielką literą", () => {
    expect(initials(["śliwka", "łoś", "żuk"])).toEqual(["Ś", "Ł", "Ż"]);
  });

  test("nick jednoznakowy obok dłuższego na tę samą literę", () => {
    expect(initials(["k", "Kamila"])).toEqual(["K", "Ka"]);
  });

  test("te same nicki mają tę samą etykietę, a reszta dalej się różni", () => {
    expect(initials(["Ala", "ala", "Adam"])).toEqual(["Al", "Al", "Ad"]);
  });

  test("etykieta ma najwyżej dwa znaki", () => {
    const segmenter = new Intl.Segmenter("pl", { granularity: "grapheme" });
    for (const label of initials(["Gracz 10", "Gracz 11", "Grzegorz Brzęczyszczykiewicz", "G", "👨‍👩‍👧👨‍👩‍👧👨‍👩‍👧", "g r a"])) {
      expect([...segmenter.segment(label)].length).toBeLessThanOrEqual(2);
    }
  });
});

describe("dailySeed", () => {
  test("ten sam dzień i gra dają to samo ziarno, liczba całkowita bez znaku", () => {
    expect(dailySeed(20_400, "stoper")).toBe(dailySeed(20_400, "stoper"));
    expect(Number.isInteger(dailySeed(20_400, "stoper"))).toBe(true);
    expect(dailySeed(20_400, "stoper")).toBeGreaterThanOrEqual(0);
    expect(dailySeed(20_400, "stoper")).toBeLessThan(2 ** 32);
  });

  test("różne dni i gry dają różne ziarna", () => {
    const seeds = new Set<number>();
    for (let day = 20_000; day < 20_030; day++) for (const id of ["stoper", "refleks", "w-pamieci"]) seeds.add(dailySeed(day, id));
    expect(seeds.size).toBe(90);
  });
});

// 19-07: seria dni wyzwania bez kary: jeden brak w 7 dniach wybaczony, dziś jeszcze nie grane nie przerywa.
describe("dailyStreak", () => {
  const T = 20_400;
  const run = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

  test("brak dni: zero", () => {
    expect(dailyStreak([], T)).toEqual({ streak: 0, total: 0 });
  });

  test("dni z rzędu do dziś", () => {
    expect(dailyStreak(run(T - 4, T), T)).toEqual({ streak: 5, total: 5 });
  });

  test("dziś jeszcze nie grane nie przerywa serii do wczoraj", () => {
    expect(dailyStreak(run(T - 4, T - 1), T)).toEqual({ streak: 4, total: 4 });
  });

  test("jeden brak w tygodniu jest wybaczony, seria liczy zagrane dni", () => {
    expect(dailyStreak([...run(T - 6, T - 3), ...run(T - 1, T)], T)).toEqual({ streak: 6, total: 6 });
  });

  test("dwa braki w 7 dniach kończą serię", () => {
    expect(dailyStreak([T - 8, T - 7, T - 5, T - 4, T - 2, T - 1, T], T)).toEqual({ streak: 5, total: 7 });
  });

  test("braki co 7 dni nie kończą serii", () => {
    const days = run(T - 20, T).filter((d) => d !== T - 3 && d !== T - 10 && d !== T - 17);
    expect(dailyStreak(days, T)).toEqual({ streak: days.length, total: days.length });
  });

  test("po przerwie seria zero, łączna liczba dni zostaje; powtórki i przyszłość się nie liczą", () => {
    expect(dailyStreak([T - 30, T - 29, T - 29, T + 1], T)).toEqual({ streak: 0, total: 2 });
  });

  test("jeden opuszczony dzień przed dziś: seria trwa (brak wybaczony)", () => {
    expect(dailyStreak(run(T - 3, T - 2), T)).toEqual({ streak: 2, total: 2 });
  });
});

// 19-10: rekord stołu to najlepszy wynik wszech czasów wśród obecnych; tylko gdy różni się od lidera wszech czasów.
describe("tableRecord", () => {
  const order = { lower: true, tie: { lower: true } };
  const rows = [
    { nick: "Mistrz", best: 180, tie: null, played: 9 },
    { nick: "Ola", best: 240, tie: 3, played: 4 },
    { nick: "Ala", best: 240, tie: 2, played: 2 },
    { nick: "Jan", best: 300, tie: null, played: 1 },
  ];

  test("najlepszy z obecnych z drugim kryterium, po nickKey", () => {
    expect(tableRecord(rows, ["ola", "ala", "jan"], order)).toEqual(rows[2]);
    expect(tableRecord(rows, ["OLA ", "jan"], order)?.nick).toBe("Ola");
  });

  test("nikt z obecnych nie grał: null", () => {
    expect(tableRecord(rows, ["nikt"], order)).toBeNull();
    expect(tableRecord([], ["ala"], order)).toBeNull();
  });

  test("lider wszech czasów siedzi przy stole: null, bo rekord już widać", () => {
    expect(tableRecord(rows, ["mistrz", "ola"], order)).toBeNull();
  });

  test("wyższy lepszy: lider to najwyższy wynik, przy równych wcześniejszy wiersz", () => {
    expect(tableRecord(rows, ["ala", "jan"], { lower: false })).toBeNull();
    expect(tableRecord(rows, ["ala", "ola"], { lower: false })?.nick).toBe("Ola");
  });
});

test("wygrana drużyny jest jawna, samo wspólne pierwsze miejsce to remis", () => {
  const tie = { ranking: ["a", "b", "c"], places: { a: 1, b: 1, c: 3 } };
  expect(resultWinners(tie)).toEqual([]);
  expect(resultWinners({ ...tie, winners: ["a", "b"] })).toEqual(["a", "b"]);
  expect(resultWinners({ ...tie, winners: ["a", "a", "b", "c", "obcy"] })).toEqual(["a", "b"]);
  expect(resultWinners({ winner: "a" })).toEqual(["a"]);
  expect(resultWinners({})).toEqual([]);
  expect(resultWinners(null)).toEqual([]);
});

describe("withoutLeft", () => {
  test("po wyjściu zwycięzcy awansuje następna osoba", () => {
    const result = { winner: "a", ranking: ["a", "b", "c"] };
    expect(withoutLeft(result, null, ["a"])).toEqual({ winner: "b", ranking: ["b", "c"], places: { b: 1, c: 2 } });
    expect(result.ranking).toEqual(["a", "b", "c"]);
  });
  test("remis po wyjściu lidera nie daje wygranej, miejsca za remisem przesuwają się", () => {
    const result = { winner: "a", ranking: ["a", "b", "c", "d", "e"] };
    expect(withoutLeft(result, { a: 1, b: 2, c: 2, d: 4, e: 5 }, ["a", "d"])).toEqual({
      ranking: ["b", "c", "e"], places: { b: 1, c: 1, e: 3 },
    });
  });
  test("jedyny pozostały lider wygrywa, drużynowa wygrana zostaje drużynowa", () => {
    const tied = { ranking: ["a", "b", "c"], places: { a: 1, b: 1, c: 3 } };
    expect(withoutLeft(tied, null, ["b"])).toEqual({ winner: "a", ranking: ["a", "c"], places: { a: 1, c: 2 } });
    expect(withoutLeft({ ...tied, winners: ["a", "b"] }, null, ["b"])).toEqual({ winners: ["a"], ranking: ["a", "c"], places: { a: 1, c: 2 } });
  });
});

describe("nextSeat", () => {
  const players = ["a", "b", "c", "d"];
  test("kolejne miejsce, po ostatnim pierwsze", () => {
    expect(players.map((_, seat) => nextSeat(players, seat))).toEqual([1, 2, 3, 0]);
  });
  test("pomija nieobecnych, także kilku pod rząd i przez koniec listy", () => {
    expect(nextSeat(players, 0, ["b"])).toBe(2);
    expect(nextSeat(players, 1, ["c", "d"])).toBe(0);
    expect(nextSeat(players, 2, ["d", "a"])).toBe(1);
  });
  test("liczy od miejsca nieobecnej osoby, gdy to ona miała ruch", () => {
    expect(nextSeat(players, 1, ["b"])).toBe(2);
  });
  test("ostatnia obecna osoba rusza znowu, a bez nikogo kolejka stoi", () => {
    expect(nextSeat(players, 2, ["a", "b", "d"])).toBe(2);
    expect(nextSeat(players, 2, players)).toBe(2);
  });
});

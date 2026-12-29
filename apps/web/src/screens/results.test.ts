import { createRng, GAMES, SOLO_GAME_IDS, type Tournament } from "@kwadrans/games";
import { describe, expect, test } from "vitest";
import { bestRound, eveningLine, heroResult, kampusReason, keepUnits, resultModel, revealDelay, revealOrder, revealStep, seriesHero, seriesLine, shouldReveal } from "./results.ts";

const NICKS: Record<string, string> = { a: "Ala", b: "Bob", c: "Cyd" };
const base = { places: null, seats: ["a", "b", "c"], me: "x", nick: (id: string) => NICKS[id] ?? "Gracz" };
const scored = (scores: Record<string, { best: number; tie?: number | null }>) => ({
  scoreOf: (id: string) => ({ best: scores[id].best, tie: scores[id].tie ?? null }),
  format: (n: number) => `${n} pkt`,
  gap: ({ gap }: { gap: number; onTie: boolean }) => `${gap} pkt`,
});

describe("heroResult", () => {
  test("wygrana drużyny ma tytuł dla obu zwycięzców, rywali i obserwatora", () => {
    const result = { ranking: ["a", "b", "c"], winners: ["a", "b"], places: { a: 1, b: 1, c: 3 } };
    for (const me of ["a", "b"]) expect(heroResult({ ...base, me, result })?.title).toBe("Wygrywacie!");
    for (const me of ["c", ""]) expect(heroResult({ ...base, me, result })?.title).toBe("Wygrywają Ala i Bob");
  });
  test("bez wyniku i partia jednoosobowa: bez bohatera, niezależnie od liczby miejsc", () => {
    expect(heroResult({ ...base, result: null })).toBeNull();
    expect(heroResult({ ...base, result: { ranking: ["a"] } })).toBeNull();
    expect(heroResult({ ...base, seats: ["a"], result: { ranking: ["a"] } })).toBeNull();
  });

  test("walkower: bohater i jeden wiersz, też przy jednym miejscu", () => {
    expect(heroResult({ ...base, seats: ["a"], result: { winner: "a" } })).toEqual({ title: "Wygrywa Ala", rows: [{ id: "a", place: 1 }] });
  });

  test("walkower w mini-grze nie czyta wyniku, bo gracz mógł go nie oddać", () => {
    const scoreOf = () => {
      throw new Error("bez rankingu nie ma wyników");
    };
    expect(heroResult({ ...base, seats: ["a"], result: { winner: "a" }, scoreOf })?.rows).toEqual([{ id: "a", place: 1 }]);
  });

  test("własna wygrana to „Wygrywasz!”", () => {
    expect(heroResult({ ...base, me: "a", result: { winner: "a", ranking: ["a", "b"] } })?.title).toBe("Wygrywasz!");
  });

  test("`me` puste: tytuł w trzeciej osobie", () => {
    expect(heroResult({ ...base, me: "", result: { winner: "a", ranking: ["a", "b"] } })?.title).toBe("Wygrywa Ala");
  });

  test("`{ winner }` bez rankingu (Gomoku, Statki, Labirynt): zwycięzca 1, reszta 2", () => {
    const hero = heroResult({ ...base, seats: ["b", "a"], result: { winner: "a" } });
    expect(hero?.rows).toEqual([{ id: "a", place: 1 }, { id: "b", place: 2 }]);
  });

  test("wynik `{}` (przerwana): bez wierszy", () => {
    expect(heroResult({ ...base, result: {} })).toEqual({ title: "Remis", rows: [] });
  });

  test("gra główna bez `record`: wiersze bez liczby", () => {
    const hero = heroResult({ ...base, result: { winner: "a", ranking: ["a", "b", "c"] } });
    expect(hero?.rows).toEqual([{ id: "a", place: 1 }, { id: "b", place: 2 }, { id: "c", place: 3 }]);
  });

  test("miejsca: `places` przed `result.places` i pozycją w rankingu", () => {
    const hero = heroResult({ ...base, places: { a: 1, b: 2, c: 2 }, result: { winner: "a", ranking: ["a", "b", "c"], places: { a: 1, b: 3, c: 3 } } });
    expect(hero?.rows.map((r) => r.place)).toEqual([1, 2, 2]);
  });

  test("Szybki Chińczyk: `result.places` z równymi dalszymi miejscami, bez `places`", () => {
    const hero = heroResult({ ...base, result: { winner: "b", ranking: ["b", "a", "c"], places: { b: 1, a: 2, c: 2 } } });
    expect(hero?.rows).toEqual([{ id: "b", place: 1 }, { id: "a", place: 2 }, { id: "c", place: 2 }]);
  });

  test("liczba i różnica do osoby wyżej", () => {
    const hero = heroResult({ ...base, ...scored({ a: { best: 18 }, b: { best: 16 }, c: { best: 11 } }), result: { winner: "a", ranking: ["a", "b", "c"] } });
    expect(hero?.rows).toEqual([
      { id: "a", place: 1, score: "18 pkt" },
      { id: "b", place: 2, score: "16 pkt", gap: "o 2 pkt" },
      { id: "c", place: 3, score: "11 pkt", gap: "o 5 pkt" },
    ]);
  });

  test("remis na górze: tytuł „Remis”, to samo miejsce, bez różnicy", () => {
    const hero = heroResult({ ...base, ...scored({ a: { best: 5 }, b: { best: 5 }, c: { best: 3 } }), places: { a: 1, b: 1, c: 3 }, result: { ranking: ["a", "b", "c"] } });
    expect(hero?.title).toBe("Remis");
    expect(hero?.rows).toEqual([
      { id: "a", place: 1, score: "5 pkt" },
      { id: "b", place: 1, score: "5 pkt" },
      { id: "c", place: 3, score: "3 pkt", gap: "o 2 pkt" },
    ]);
  });

  test("Schulte 1, 1, 3: druga osoba bez różnicy, trzecia liczy od osoby tuż wyżej", () => {
    const hero = heroResult({ ...base, ...scored({ a: { best: 20 }, b: { best: 20 }, c: { best: 25 } }), places: { a: 1, b: 1, c: 3 }, result: { ranking: ["a", "b", "c"] } });
    expect(hero?.rows.map((r) => [r.place, r.gap])).toEqual([[1, undefined], [1, undefined], [3, "o 5 pkt"]]);
  });

  test("równy wynik, różne miejsca: różnica z `tie`, nigdy „o 0”", () => {
    const gaps: { gap: number; onTie: boolean }[] = [];
    const hero = heroResult({
      ...base,
      ...scored({ a: { best: 12, tie: 250 }, b: { best: 12, tie: 280 } }),
      gap: (g) => {
        gaps.push(g);
        return `${g.gap} ms`;
      },
      seats: ["a", "b"],
      places: { a: 1, b: 2 },
      result: { winner: "a", ranking: ["a", "b"] },
    });
    expect(gaps).toEqual([{ gap: 30, onTie: true }]);
    expect(hero?.rows[1].gap).toBe("o 30 ms");
  });

  test("równy wynik bez `tie` przy różnych miejscach: bez różnicy", () => {
    const hero = heroResult({ ...base, ...scored({ a: { best: 12 }, b: { best: 12 } }), seats: ["a", "b"], places: { a: 1, b: 2 }, result: { winner: "a", ranking: ["a", "b"] } });
    expect(hero?.rows[1].gap).toBeUndefined();
  });

  test("różnica, która po zaokrągleniu daje zero, znika (Schulte: 40 ms to „0,0 s”)", () => {
    const hero = heroResult({ ...base, ...scored({ a: { best: 10_000 }, b: { best: 10_040 } }), gap: () => "0,0 s", seats: ["a", "b"], result: { winner: "a", ranking: ["a", "b"] } });
    expect(hero?.rows[1].gap).toBeUndefined();
  });

  test("zapis różnicy z własnym „o” nie dubluje przyimka (W pamięci)", () => {
    const hero = heroResult({ ...base, ...scored({ a: { best: 4, tie: 1 }, b: { best: 4, tie: 3 } }), gap: () => "o 2", seats: ["a", "b"], result: { winner: "a", ranking: ["a", "b"] } });
    expect(hero?.rows[1].gap).toBe("o 2");
  });

  test("wynik nieskończony po limicie: miejsce bez liczby i różnicy, także u osoby niżej", () => {
    const hero = heroResult({ ...base, ...scored({ a: { best: 10 }, b: { best: Infinity }, c: { best: 30 } }), result: { winner: "a", ranking: ["a", "b", "c"] } });
    expect(hero?.rows).toEqual([{ id: "a", place: 1, score: "10 pkt" }, { id: "b", place: 2 }, { id: "c", place: 3, score: "30 pkt" }]);
  });

  test.each(SOLO_GAME_IDS)("%s: wynik z widoku obserwatora po limitach daje wiersze bez wyjątku", (id) => {
    const def = GAMES[id];
    const rng = createRng(7);
    let state = def.setup(["a", "b"], rng);
    for (let i = 0; i < 2000 && !def.isOver(state); i++) {
      for (const player of def.waitingFor(state)) state = def.applyMove(state, player, def.timeoutMove!(state, player, rng), rng);
    }
    const result = def.isOver(state);
    expect(result).not.toBeNull();
    const view = def.playerView(state, "");
    const hero = heroResult({
      ...base,
      seats: ["a", "b"],
      me: "",
      result,
      places: def.places?.(state) ?? null,
      scoreOf: (player) => ({ best: def.record!.score(view, player), tie: def.record!.tie?.score(view, player) ?? null }),
    });
    expect(hero?.rows).toHaveLength(2);
  });
});

describe("revealOrder", () => {
  test("od ostatniego do pierwszego, bez zmiany wejścia", () => {
    const rows = [{ id: "a", place: 1 }, { id: "b", place: 2 }, { id: "c", place: 3 }];
    expect(revealOrder(rows).map((r) => r.id)).toEqual(["c", "b", "a"]);
    expect(rows[0].id).toBe("a");
  });
});

describe("shouldReveal", () => {
  test("tylko koniec partii na oczach gracza, przy 3+ wierszach", () => {
    expect(shouldReveal("playing", "over", 3)).toBe(true);
    expect(shouldReveal("playing", "over", 6)).toBe(true);
    expect(shouldReveal("playing", "over", 2)).toBe(false);
    expect(shouldReveal("over", "over", 3)).toBe(false);
    expect(shouldReveal(null, "over", 3)).toBe(false);
    expect(shouldReveal("over", "playing", 3)).toBe(false);
    expect(shouldReveal("lobby", "over", 3)).toBe(false);
  });

  test("rewanż znów daje odsłonę", () => {
    const steps = [shouldReveal("playing", "over", 3), shouldReveal("over", "playing", 3), shouldReveal("playing", "over", 3)];
    expect(steps).toEqual([true, false, true]);
  });
});

describe("bestRound", () => {
  test("jedyny najmniejszy błąd ze wszystkich rund i graczy", () => {
    expect(bestRound([{ id: "a", errors: [10, 4, 9] }, { id: "b", errors: [7, 5, 6] }])).toEqual({ round: 1, id: "a", error: 4 });
  });

  test("remis między graczami albo u jednego gracza: null", () => {
    expect(bestRound([{ id: "a", errors: [4, 8] }, { id: "b", errors: [9, 4] }])).toBeNull();
    expect(bestRound([{ id: "a", errors: [4, 4] }])).toBeNull();
  });

  test("puste `errors`: null, a gracz bez odpowiedzi nie przeszkadza reszcie", () => {
    expect(bestRound([])).toBeNull();
    expect(bestRound([{ id: "a", errors: [] }, { id: "b", errors: [] }])).toBeNull();
    expect(bestRound([{ id: "a", errors: [] }, { id: "b", errors: [3] }])).toEqual({ round: 0, id: "b", error: 3 });
  });
});

describe("resultModel", () => {
  const order = { lower: false };
  const row = (nick: string, best: number, tie: number | null = null) => ({ nick, best, tie, played: 1 });
  const common = { nick: "Ala", order, format: (s: { best: number }) => `${s.best} traf.`, gap: (g: { gap: number }) => `${g.gap} traf.` };
  const score = (best: number, tie: number | null = null) => ({ best, tie });
  const nicks = (m: ReturnType<typeof resultModel>) => m.rows.map((r) => r.nick);
  const ten = (ala: number) =>
    [row("Ola", 100), row("Ewa", 90), row("Jan", 80), row("Kuba", 70), row("Ida", 60), row("Zoe", 50), row("Ala", ala), row("Tom", 30), row("Ula", 20), row("Max", 10)].sort((a, b) => b.best - a.best);

  test("lider bez rekordu: przewaga nad drugim, w rankingu ja i osoba tuż za mną", () => {
    const rows = [row("Ala", 30), row("Ola", 25), row("Ewa", 20)];
    const m = resultModel({ ...common, before: rows, after: rows, score: score(28) });
    expect(m.goal).toEqual({ kind: "lead", text: "Twój rekord prowadzi, 5 traf. przewagi" });
    // 21-10: lider widzi też osobę tuż za sobą: przewaga jest nad nią.
    expect(nicks(m)).toEqual(["Ala", "Ola"]);
  });

  test("2. miejsce: brak do osoby wyżej, osoba wyżej to lider", () => {
    const rows = [row("Ola", 30), row("Ala", 25), row("Ewa", 20)];
    const m = resultModel({ ...common, before: rows, after: rows, score: score(22) });
    expect(m.goal).toEqual({ kind: "gap", text: "Przed twoim rekordem: Ola, 5 traf. różnicy" });
    expect(nicks(m)).toEqual(["Ola", "Ala"]);
  });

  test("dalekie miejsce: lider, osoba tuż wyżej i ja, w kolejności rankingu", () => {
    const rows = ten(40);
    const m = resultModel({ ...common, before: rows, after: rows, score: score(35) });
    expect(m.goal).toEqual({ kind: "gap", text: "Przed twoim rekordem: Zoe, 10 traf. różnicy" });
    expect(nicks(m)).toEqual(["Ola", "Zoe", "Ala"]);
  });

  test("pierwszy wynik: od razu cel, osoba wyżej (miejsce stoi w wierszu, plakietka mówi „Pierwszy wynik”)", () => {
    const m = resultModel({ ...common, before: [row("Ola", 30), row("Ewa", 20)], after: [row("Ola", 30), row("Ewa", 20), row("Ala", 5)], score: score(5) });
    expect(m.goal).toEqual({ kind: "first", text: "Przed twoim rekordem: Ewa, 15 traf. różnicy" });
    expect(nicks(m)).toEqual(["Ola", "Ewa", "Ala"]);
  });

  test("pierwszy wynik w grze, w której nikt nie grał: jeden wiersz", () => {
    const m = resultModel({ ...common, before: [], after: [row("Ala", 5)], score: score(5) });
    expect(m.goal).toEqual({ kind: "first", text: "Na razie jedyny wynik w tej grze" });
    expect(nicks(m)).toEqual(["Ala"]);
  });

  test("pierwszy wynik od razu na prowadzeniu: przewaga", () => {
    const m = resultModel({ ...common, before: [row("Ola", 30)], after: [row("Ala", 40), row("Ola", 30)], score: score(40) });
    expect(m.goal).toEqual({ kind: "first", text: "Twój rekord prowadzi, 10 traf. przewagi" });
  });

  test("nowy rekord z awansem: awans zamiast poprzedniego rekordu", () => {
    const m = resultModel({ ...common, before: ten(40), after: ten(85), score: score(85) });
    expect(m.goal).toEqual({ kind: "new", text: "Awans z 7. miejsca" });
    expect(nicks(m)).toEqual(["Ola", "Ewa", "Ala"]);
  });

  test("21-10: nowy rekord z awansem na 1. miejsce: kogo wyprzedzam, w rankingu ja i ta osoba", () => {
    const before = [row("Ola", 30), row("Ewa", 25), row("Ala", 20)];
    const m = resultModel({ ...common, before, after: [row("Ala", 35), row("Ola", 30), row("Ewa", 25)], score: score(35) });
    expect(m.goal).toEqual({ kind: "new", text: "Awans na 1. miejsce, przed: Ola" });
    expect(nicks(m)).toEqual(["Ala", "Ola"]);
    expect(m.celebrate).toBe(true);
  });

  test("21-10: awans na 1. miejsce bez własnego rekordu też mówi, kogo wyprzedzam", () => {
    const m = resultModel({ ...common, before: [row("Ola", 30), row("Ala", 20), row("Ewa", 10)], after: [row("Ala", 20), row("Ewa", 10)], score: score(18) });
    expect(m.goal).toEqual({ kind: "promo", text: "Awans na 1. miejsce, przed: Ewa" });
  });

  test("21-10: liczba nie odrywa się od jednostki przy łamaniu linii celu", () => {
    expect(keepUnits("Przed twoim rekordem: Trzeci2102, 103 ms różnicy")).toBe("Przed twoim rekordem: Trzeci2102, 103\u00a0ms różnicy");
    expect(keepUnits("Twój rekord prowadzi, 1,4 s przewagi")).toBe("Twój rekord prowadzi, 1,4\u00a0s przewagi");
    expect(keepUnits("Awans z 5. miejsca")).toBe("Awans z 5. miejsca");
  });

  test("nowy rekord bez zmiany miejsca: poprzedni rekord", () => {
    const m = resultModel({ ...common, before: [row("Ola", 30), row("Ala", 20)], after: [row("Ola", 30), row("Ala", 25)], score: score(25) });
    expect(m.goal).toEqual({ kind: "new", text: "Twój poprzedni rekord: 20 traf." });
    expect(nicks(m)).toEqual(["Ola", "Ala"]);
  });

  test("awans bez własnego rekordu (zmiana rankingu): promo", () => {
    const m = resultModel({ ...common, before: [row("Ola", 30), row("Ewa", 25), row("Ala", 20)], after: [row("Ola", 30), row("Ala", 20)], score: score(18) });
    expect(m.goal).toEqual({ kind: "promo", text: "Awans z 3. miejsca" });
  });

  test("sam w rankingu, poniżej rekordu: brak do własnego rekordu", () => {
    const rows = [row("Ala", 20)];
    expect(resultModel({ ...common, before: rows, after: rows, score: score(19) }).goal).toEqual({ kind: "own", text: "Do twojego rekordu zabrakło 1 traf." });
  });

  test("wyrównany rekord", () => {
    const rows = [row("Ala", 20)];
    expect(resultModel({ ...common, before: rows, after: rows, score: score(20) }).goal).toEqual({ kind: "equal", text: "Wyrównany rekord" });
  });

  test("bez stanu sprzed partii (odświeżenie) nie udaje wyrównania ani rekordu", () => {
    const rows = [row("Ala", 20)];
    const m = resultModel({ ...common, before: null, after: rows, score: score(20) });
    expect(m.goal).toBeNull();
    expect(nicks(m)).toEqual(["Ala"]);
  });

  test("różnica zaokrąglona do zera nie daje „brakuje 0”", () => {
    const rows = [row("Ola", 30), row("Ala", 20)];
    expect(resultModel({ ...common, gap: () => "0,0 s", before: rows, after: rows, score: score(19) }).goal).toBeNull();
  });

  test("remis w głównym wyniku rozstrzyga drugie kryterium", () => {
    const tied = { lower: false, tie: { lower: true } };
    const rows = [row("Ola", 20, 250), row("Ala", 20, 300), row("Ewa", 10, 200)];
    const m = resultModel({ ...common, order: tied, gap: (g: { gap: number; onTie: boolean }) => (g.onTie ? `${g.gap} ms` : `${g.gap} traf.`), before: rows, after: rows, score: score(20, 320) });
    expect(m.goal).toEqual({ kind: "gap", text: "Przed twoim rekordem: Ola, 50 ms różnicy" });
    expect(nicks(m)).toEqual(["Ola", "Ala"]);
  });

  test("obserwator: bez celu, pierwsza trójka", () => {
    const rows = ten(40);
    const m = resultModel({ ...common, before: rows, after: rows, score: undefined });
    expect(m.goal).toBeNull();
    expect(nicks(m)).toEqual(["Ola", "Ewa", "Jan"]);
  });

  test("wynik spoza rankingu: bez celu, pierwsza trójka", () => {
    const m = resultModel({ ...common, before: [], after: [row("Ola", 30)], score: score(5) });
    expect(m).toEqual({ badge: null, goal: null, rows: [row("Ola", 30)], celebrate: false });
  });

  test("21-05: nagroda (animacja i wibracja) za nowy rekord, awans i pierwszy wynik obok innych; nie za pierwszy wynik w pustej grze", () => {
    const celebrate = (args: Parameters<typeof resultModel>[0]) => resultModel(args).celebrate;
    expect(celebrate({ ...common, before: ten(40), after: ten(85), score: score(85) })).toBe(true);
    expect(celebrate({ ...common, before: [row("Ola", 30), row("Ala", 20)], after: [row("Ola", 30), row("Ala", 25)], score: score(25) })).toBe(true);
    expect(celebrate({ ...common, before: [row("Ola", 30), row("Ewa", 25), row("Ala", 20)], after: [row("Ola", 30), row("Ala", 20)], score: score(18) })).toBe(true);
    expect(celebrate({ ...common, before: [row("Ola", 30)], after: [row("Ola", 30), row("Ala", 5)], score: score(5) })).toBe(true);
    expect(celebrate({ ...common, before: [], after: [row("Ala", 5)], score: score(5) })).toBe(false);
    const rows = [row("Ola", 30), row("Ala", 25)];
    expect(celebrate({ ...common, before: rows, after: rows, score: score(22) })).toBe(false);
    expect(celebrate({ ...common, before: rows, after: rows, score: undefined })).toBe(false);
    expect(celebrate({ ...common, before: null, after: rows, score: score(25) })).toBe(false);
  });
});

describe("31-11: oznaczenie rekordu", () => {
  const row = (nick: string, best: number) => ({ nick, best, tie: null, played: 1 });
  const badge = (before: ReturnType<typeof row>[] | null, after: ReturnType<typeof row>[], best: number) =>
    resultModel({ nick: "Ala", order: { lower: false }, format: String, gap: (g) => String(g.gap), before, after, score: { best, tie: null } }).badge;

  test("rekord gry tylko przy wyniku lepszym od wszystkich", () => {
    expect(badge([row("Ola", 30), row("Ala", 20)], [row("Ala", 35), row("Ola", 30)], 35)).toBe("game");
    expect(badge([row("Ola", 30)], [row("Ala", 35), row("Ola", 30)], 35)).toBe("game");
    // Lider poprawia własny rekord: to dalej najlepszy wynik wszystkich.
    expect(badge([row("Ala", 35), row("Ola", 30)], [row("Ala", 40), row("Ola", 30)], 40)).toBe("game");
  });

  test("poprawa własnego wyniku na dalszym albo równym miejscu to „Twój rekord”", () => {
    expect(badge([row("Ola", 30), row("Ala", 20)], [row("Ola", 30), row("Ala", 25)], 25)).toBe("own");
    expect(badge([row("Ola", 30), row("Ala", 20)], [row("Ola", 30), row("Ala", 30)], 30)).toBe("own");
  });

  test("pierwszy wynik, gorsza próba i odświeżenie", () => {
    expect(badge([row("Ola", 30)], [row("Ola", 30), row("Ala", 5)], 5)).toBe("first");
    expect(badge([], [row("Ala", 5)], 5)).toBe("first");
    expect(badge([row("Ala", 20)], [row("Ala", 20)], 10)).toBeNull();
    expect(badge(null, [row("Ala", 20)], 20)).toBeNull();
  });
});

describe("31-11: seria", () => {
  const series = (points: Record<string, number>[], extra: Partial<Tournament> = {}): Tournament => ({ config: { length: points.length, must: [], skip: [] }, games: points.map(() => "stoper"), index: points.length, points, extra: false, ...extra });
  const seats = ["a", "b", "c"];
  const nick = (id: string) => NICKS[id];

  test("finał: miejsca, punkty i wygrane całej serii pod jej tytułem", () => {
    const t = series([{ a: 2, b: 1, c: 0 }, { a: 1, b: 2, c: 0 }, { a: 2, b: 1, c: 0 }]);
    expect(seriesHero(t, seats, "a", nick)).toEqual({
      title: "Wygrywasz turniej!",
      rows: [
        { id: "a", place: 1, score: "5 pkt", note: "2 wygrane" },
        { id: "b", place: 2, score: "4 pkt", note: "1 wygrana" },
        { id: "c", place: 3, score: "0 pkt", note: "0 wygranych" },
      ],
    });
    expect(seriesHero(t, seats, "b", nick).title).toBe("Turniej wygrywa Ala");
    expect(seriesHero({ ...t, cup: true }, seats, "a", nick).title).toBe("Wygrywasz Igrzyska!");
  });

  test("remis na szczycie nie ma mistrza", () => {
    const hero = seriesHero(series([{ a: 1, b: 1, c: 0 }]), seats, "a", nick);
    expect(hero.title).toBe("Turniej: remis");
    expect(hero.rows.map((r) => r.place)).toEqual([1, 1, 3]);
  });

  test("między grami: przyrost i miejsce, zmiana względem poprzedniej gry", () => {
    expect(seriesLine(series([{ a: 2, b: 1, c: 0 }]), seats, "a")).toBe("Turniej: +2 pkt, 1. miejsce");
    const two = series([{ a: 2, b: 1, c: 0 }, { a: 0, b: 2, c: 1 }]);
    expect(seriesLine(two, seats, "b")).toBe("Turniej: +2 pkt, awans na 1. miejsce");
    expect(seriesLine(two, seats, "a")).toBe("Turniej: bez punktów, spadek na 2. miejsce");
    expect(seriesLine(two, seats, "c")).toBe("Turniej: +1 pkt, nadal 3. miejsce");
    expect(seriesLine(series([{ a: 0, b: 0, c: 0 }], { cup: true }), seats, "a")).toBe("Igrzyska: bez punktów, remis na 1. miejscu");
  });

  test("obserwator, solo i seria bez rozegranej gry nie mają linii", () => {
    const t = series([{ a: 2, b: 1, c: 0 }]);
    expect(seriesLine(t, seats, "x")).toBeNull();
    expect(seriesLine(t, ["a"], "a")).toBeNull();
    expect(seriesLine(series([]), seats, "a")).toBeNull();
  });
});

describe("31-11: powód końca Kampus Tour", () => {
  const view = { phase: "over" as const, monopoly: null, players: ["a", "b", "c"], bankrupt: [] as string[] };
  test("monopol, majątek, remis, bankructwo; walkower bez powodu", () => {
    expect(kampusReason({ ...view, monopoly: "a" }, false)).toBe("Trzy pełne grupy pól");
    expect(kampusReason(view, false)).toBe("Największy majątek po 20 rundach");
    expect(kampusReason(view, true)).toBe("Równy majątek po 20 rundach");
    expect(kampusReason({ ...view, bankrupt: ["b", "c"] }, false)).toBe("Wszyscy pozostali zbankrutowali");
    expect(kampusReason({ ...view, players: ["a", "b"], bankrupt: ["b"] }, false)).toBe("Wygrana przez bankructwo rywala");
    expect(kampusReason({ ...view, phase: "roll" }, false)).toBeNull();
  });
});

// Wynik gry głównej (22-04): jedna linia wieczoru pod bohaterem, zanim przyjdzie tabela; odsłona nie dłuższa niż około 2 s.
describe("eveningLine", () => {
  const row = (key: string, points: number) => ({ key, nick: key.toUpperCase(), points, wins: 0 });
  const evening = (games: number, ...rows: ReturnType<typeof row>[]) => ({ games, played: [], table: rows, titles: [] });

  test("przed drugą partią nie ma wieczoru, więc i linii", () => {
    expect(eveningLine(evening(1, row("ala", 1), row("bob", 0)), "ala")).toBeNull();
  });

  test("samodzielny lider widzi przewagę nad drugim", () => {
    expect(eveningLine(evening(3, row("ala", 5), row("bob", 3), row("cyd", 1)), "ala")).toBe("Prowadzisz w wieczorze o 2 pkt");
  });

  test("remis na szczycie", () => {
    expect(eveningLine(evening(2, row("ala", 3), row("bob", 3), row("cyd", 1)), "bob")).toBe("Remis na prowadzeniu wieczoru");
  });

  test("pozostali widzą stratę do lidera", () => {
    expect(eveningLine(evening(4, row("ala", 6), row("bob", 2)), "bob")).toBe("Do lidera wieczoru: 4 pkt");
  });

  test("odmiana punktu przy stracie 1", () => {
    expect(eveningLine(evening(2, row("ala", 2), row("bob", 1)), "bob")).toBe("Do lidera wieczoru: 1 pkt");
  });

  test("osoba spoza tabeli (obserwator) nie ma linii", () => {
    expect(eveningLine(evening(3, row("ala", 5), row("bob", 3)), "zed")).toBeNull();
  });

  test("wszyscy po zero: nie ma czego mówić", () => {
    expect(eveningLine(evening(2, row("ala", 0), row("bob", 0)), "ala")).toBeNull();
  });
});

describe("revealDelay", () => {
  test("cisza tylko przed zwycięzcą, cała odsłona do około 2 s", () => {
    expect(revealDelay(3, 1)).toBe(600);
    expect(revealDelay(3, 2)).toBe(900);
    for (const n of [3, 4, 5, 6]) expect(Array.from({ length: n - 1 }, (_, i) => revealDelay(n, i + 1)).reduce((a, b) => a + b)).toBeLessThanOrEqual(2000);
  });
});

describe("revealStep", () => {
  test("do trzech wierszy dawne 0,6 s", () => {
    expect(revealStep(3)).toBe(600);
  });

  test("przy 6 osobach cała odsłona mieści się w około 2 s", () => {
    expect(revealStep(6) * 6).toBeLessThanOrEqual(2000);
    expect(revealStep(6)).toBeGreaterThanOrEqual(250);
  });
});

import type { PartyView } from "@kwadrans/games";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { keepParty, leaveParty, dropParty, currentParty, recentParty, linkWins, HALL_MS, type HallAnswer, pickScreen, type SavedParty, watchHall } from "./party.ts";

// 35-07: impreza w telefonie. Zapis w localStorage, odpytywanie sali i wybór ekranu to czyste funkcje, bez przeglądarki.
const DAY = 24 * 60 * 60 * 1000;
const saved = (code: string, over: Partial<SavedParty> = {}): SavedParty => ({ code, key: `klucz-${code}`, name: "", nick: "Ala", at: 1000, inside: true, ...over });

describe("zapisane imprezy", () => {
  test("bieżąca to ta, w której jestem; wyjście zostawia ją z kluczem do powrotu", () => {
    const list = keepParty([], saved("AAAA"));
    expect(currentParty(list, 2000)?.code).toBe("AAAA");
    const left = leaveParty(list);
    expect(currentParty(left, 2000)).toBeNull();
    expect(recentParty(left, 2000)).toMatchObject({ code: "AAAA", key: "klucz-AAAA" });
  });
  test("wejście do drugiej imprezy nie gubi klucza pierwszej, a jestem tylko w jednej", () => {
    const list = keepParty(keepParty([], saved("AAAA")), saved("BBBB"));
    expect(currentParty(list, 2000)?.code).toBe("BBBB");
    expect(list.filter((p) => p.inside)).toHaveLength(1);
    expect(list.find((p) => p.code === "AAAA")?.key).toBe("klucz-AAAA");
  });
  test("po dobie impreza znika, a lista ma najwyżej trzy wpisy", () => {
    expect(currentParty([saved("AAAA")], 1000 + DAY)).toBeNull();
    expect(recentParty([saved("AAAA", { inside: false })], 1000 + DAY)).toBeNull();
    expect(["A", "B", "C", "D"].reduce((list, code) => keepParty(list, saved(code)), [] as SavedParty[]).map((p) => p.code)).toEqual(["D", "C", "B"]);
  });
  test("usunięta z imprezy osoba nie ma do czego wracać", () => {
    expect(recentParty(dropParty([saved("AAAA")], "AAAA"), 2000)).toBeNull();
  });
});

describe("link przy starcie strony", () => {
  test("bez linku i z linkiem do tego samego miejsca wracamy tam, gdzie byliśmy", () => {
    expect(linkWins("", "STOL", saved("AAAA"))).toBe(false);
    expect(linkWins("STOL", "STOL", null)).toBe(false);
    expect(linkWins("AAAA", "STOL", saved("AAAA"))).toBe(false);
  });
  test("link do innego pokoju albo imprezy wygrywa", () => {
    expect(linkWins("ZZZZ", "STOL", null)).toBe(true);
    expect(linkWins("ZZZZ", "STOL", saved("AAAA"))).toBe(true);
    expect(linkWins("ZZZZ", null, saved("AAAA"))).toBe(true);
  });
});

describe("pickScreen", () => {
  const none = { resuming: false, room: false, evening: false, ended: false, party: false };
  test("najpierw powrót do stołu, potem stół, podsumowanie, sala i na końcu ekran główny", () => {
    expect(pickScreen({ ...none, resuming: true, party: true })).toBe("connecting");
    expect(pickScreen({ ...none, room: true, party: true })).toBe("room");
    expect(pickScreen({ ...none, party: true, ended: true })).toBe("partySummary");
    expect(pickScreen({ ...none, party: true })).toBe("hall");
    expect(pickScreen({ ...none, evening: true })).toBe("evening");
    expect(pickScreen(none)).toBe("home");
  });
});

describe("watchHall", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const view = (matches: number) => ({ matches }) as PartyView;
  const flush = () => vi.advanceTimersByTimeAsync(0);

  function hall(answers: HallAnswer[] | (() => Promise<HallAnswer>)) {
    let visible = true;
    let onVisible = () => {};
    const ask = vi.fn(typeof answers === "function" ? answers : async () => (answers.length > 1 ? answers.shift()! : answers[0]));
    const seen: string[] = [];
    const watch = watchHall({
      ask,
      visible: () => visible,
      onVisibility: (fn) => ((onVisible = fn), () => (onVisible = () => {})),
      onView: (v) => seen.push(`widok ${v.matches}`),
      onSilent: () => seen.push("cisza"),
      onGone: (why) => seen.push(why),
    });
    return { ask, seen, watch, show: (on: boolean) => ((visible = on), onVisible()) };
  }

  test("pyta od razu, a potem co 3 s od odpowiedzi", async () => {
    const { ask, seen } = hall([{ view: view(1) }, { view: view(2) }]);
    await flush();
    expect(seen).toEqual(["widok 1"]);
    await vi.advanceTimersByTimeAsync(HALL_MS - 1);
    expect(ask).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(seen).toEqual(["widok 1", "widok 2"]);
  });
  test("schowana strona nie pyta, a po powrocie pyta od razu", async () => {
    const { ask, show } = hall([{ view: view(1) }]);
    await flush();
    show(false);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(ask).toHaveBeenCalledTimes(1);
    show(true);
    await flush();
    expect(ask).toHaveBeenCalledTimes(2);
  });
  test("milczący serwer nie kasuje widoku i nie przerywa pytania", async () => {
    const { seen } = hall(["silent", "silent", { view: view(3) }]);
    await vi.advanceTimersByTimeAsync(2 * HALL_MS);
    expect(seen).toEqual(["cisza", "cisza", "widok 3"]);
  });
  test("koniec imprezy i utrata miejsca kończą pytanie", async () => {
    for (const why of ["ended", "lost"] as const) {
      const { ask, seen, show } = hall([why]);
      await vi.advanceTimersByTimeAsync(10 * HALL_MS);
      show(true);
      await flush();
      expect(seen).toEqual([why]);
      expect(ask).toHaveBeenCalledTimes(1);
    }
  });
  test("pytania się nie nakładają, a odświeżenie w trakcie daje jeszcze jedno zaraz po odpowiedzi", async () => {
    const waiting: ((a: HallAnswer) => void)[] = [];
    const { ask, watch, show } = hall(() => new Promise((done) => waiting.push(done)));
    show(true);
    watch.refresh();
    expect(ask).toHaveBeenCalledTimes(1);
    waiting[0]({ view: view(1) });
    await flush();
    expect(ask).toHaveBeenCalledTimes(2);
  });
  test("po zatrzymaniu spóźniona odpowiedź nic nie zmienia", async () => {
    let answer = (_: HallAnswer) => {};
    const { ask, seen, watch } = hall(() => new Promise((done) => (answer = done)));
    watch.stop();
    answer({ view: view(1) });
    await vi.advanceTimersByTimeAsync(2 * HALL_MS);
    expect(seen).toEqual([]);
    expect(ask).toHaveBeenCalledTimes(1);
  });
});

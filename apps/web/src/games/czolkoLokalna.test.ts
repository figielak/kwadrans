import { CZOLKO_COUNTDOWN_SECONDS, CZOLKO_PLAY_SECONDS, localPlaces, PARTY_ACTIONS } from "@kwadrans/games";
import { describe, expect, test } from "vitest";
import { actLocal, type LocalMatch, localSeconds, localTurns, newLocal, rotate, skipLocal, tickLocal, usedWords } from "./czolkoLokalna.ts";

// 36-09: partia na jednym telefonie. Zasady sprawdza czolko.test.ts, tu są zegar, używane hasła i to, co idzie na serwer.
const PLAY_MS = (CZOLKO_COUNTDOWN_SECONDS + CZOLKO_PLAY_SECONDS) * 1000;
const people = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i + 11, nick: `Osoba ${i}` }));
const fresh = (n = 3, used: string[] = []) => newLocal({ party: "k", id: "p", people: people(n) }, "pokaz", used, 5, 1000);
/** Tura z `hits` zgadniętymi; premię dostaje następna osoba. */
function turn(match: LocalMatch, hits: number, now: number): LocalMatch {
  let m = actLocal(match, { type: "start" }, now);
  for (let i = 0; i < hits; i++) m = actLocal(m, { type: "mark", index: i, hit: true }, now + 5000);
  m = tickLocal(m, now + PLAY_MS);
  return actLocal(m, hits ? { type: "best", player: m.state.players[(m.state.turn + 1) % m.state.players.length] } : { type: "next" }, now + PLAY_MS + 1);
}

describe("Czółko na jednym telefonie", () => {
  test.each([3, 10])("%i osób gra do końca, a serwer przyjmie wynik", (n) => {
    let m = fresh(n);
    for (let now = 1000; m.state.phase !== "over"; now += 100_000) m = turn(m, now % 3, now);
    const body = { turns: localTurns(m), seconds: localSeconds(m) };
    expect(PARTY_ACTIONS.localResult.safeParse(body).success).toBe(true);
    expect(localPlaces(body.turns)?.map((row) => row.id)).toEqual(people(n).map((p) => p.id));
    expect(body.seconds).toBeGreaterThan(300);
  });
  test("zegar ma tylko zgadywanie, a zapis i odczyt w trakcie zostawiają hasło i czas", () => {
    let m = fresh();
    expect(tickLocal(m, 1e12)).toBe(m);
    m = actLocal(m, { type: "start" }, 2000);
    expect(m.deadline).toBe(2000 + PLAY_MS);
    m = actLocal(m, { type: "mark", index: 0, hit: true }, 9000);
    expect(m.deadline).toBe(2000 + PLAY_MS);
    expect(JSON.parse(JSON.stringify(m))).toEqual(m);
    expect(tickLocal(m, 2000 + PLAY_MS - 1)).toBe(m);
    m = tickLocal(m, 2000 + PLAY_MS);
    expect([m.state.phase, m.deadline]).toEqual(["check", null]);
    expect(tickLocal(m, 1e12)).toBe(m);
  });
  test("drugie dotknięcie tego samego hasła nic nie zmienia, a cofnięcie je przywraca", () => {
    let m = actLocal(fresh(), { type: "start" }, 0);
    const word = m.state.words[0];
    m = actLocal(m, { type: "mark", index: 0, hit: false }, 5000);
    expect(actLocal(m, { type: "mark", index: 0, hit: true }, 5001)).toBe(m);
    m = actLocal(m, { type: "undo", index: 0 }, 6000);
    expect(m.state.words[m.state.marks.length]).toBe(word);
  });
  test("pominięta tura daje zero i przechodzi dalej, tylko przed startem", () => {
    const m = skipLocal(fresh(), 0);
    expect(m.state.turn).toBe(1);
    expect(localTurns(m)).toEqual([{ guesser: 11, count: 0, best: null }]);
    const playing = actLocal(m, { type: "start" }, 0);
    expect(skipLocal(playing, 1)).toBe(playing);
  });
  test("hasła z poprzednich partii wracają dopiero, gdy nowych zabraknie", () => {
    const first = turn(fresh(), 3, 0);
    const used = usedWords([], first);
    expect(used).toHaveLength(4);
    const second = fresh(3, used);
    expect(second.state.pile.slice(-4).sort()).toEqual([...used].sort());
    expect(new Set(second.state.pile).size).toBe(250);
    expect(usedWords(used, second)).toEqual(used);
  });
  test("w rewanżu zaczyna następna osoba", () => expect(rotate([1, 2, 3])).toEqual([2, 3, 1]));
});

test("odsłona haseł mieści się w 0,6 s także przy pełnej liście", async () => {
  Object.assign(globalThis, { location: { hostname: "localhost", origin: "http://localhost", search: "", hash: "" } });
  const { wordDelay } = await import("./Czolko.tsx");
  for (const n of [1, 5, 12, 60]) expect(wordDelay(n - 1, n) + 220).toBeLessThanOrEqual(600);
  expect(wordDelay(1, 5)).toBe(40);
});

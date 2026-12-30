import { afterEach, expect, test, vi } from "vitest";
import { ballots, END_MS, HEART_MS, lights, NAME_MS, newEntry } from "./mafiaShow.ts";
import { VIBRATE } from "../vibrate.ts";
import { setSound, soundOn } from "./mafiaSound.ts";

afterEach(() => vi.unstubAllGlobals());
const night = (out: string | null) => ({ type: "night" as const, day: 1, out });
const ids = ["a", "b", "c", "d", "e", "f", "g"];

test("odsłonę ma tylko nowy wpis tej samej partii, nigdy zastany", () => {
  const before = { nonce: 1, log: [] }, after = { nonce: 1, log: [night("a")] };
  expect(newEntry(before, after)).toEqual(night("a"));
  expect(newEntry(null, after)).toBeNull();
  expect(newEntry(after, { ...after })).toBeNull();
  expect(newEntry({ nonce: 2, log: [] }, after)).toBeNull();
});

test("do ostatniej chwili ciemne są trzy domy, w spokojną noc i przy ofierze", () => {
  for (const out of [null, ...ids]) for (const seed of ["1:3", "9:6"]) {
    const at = lights(ids, out, seed);
    expect(Object.keys(at).sort()).toEqual(ids.filter((id) => id !== out));
    const last = Math.max(...Object.values(at));
    expect(ids.filter((id) => !(at[id] < last))).toHaveLength(3);
    expect(last).toBeLessThan(NAME_MS);
  }
  expect(lights(ids, "c", "1:3")).toEqual(lights(ids, "c", "1:3"));
});

test("głosy sumują się do wyniku, a rozstrzygający pada na końcu", () => {
  const tally = { a: 2, b: 5, c: 1 };
  const list = ballots(tally, "b", "1:4");
  for (const [id, n] of Object.entries(tally)) expect(list.filter((v) => v.id === id)).toHaveLength(n);
  expect(list.at(-1)!.id).toBe("b");
  expect(list.map((v) => v.at)).toEqual(list.map((v) => v.at).toSorted((x, y) => x - y));
  expect(list.at(-1)!.at).toBeLessThan(NAME_MS);
  const gaps = list.slice(1).map((v, i) => v.at - list[i].at);
  expect(Math.max(...gaps), "na ostatni głos czeka się najdłużej").toBe(gaps.at(-1));
  expect(ballots({ a: 2, b: 2 }, null, "1:4")).toHaveLength(4);
  expect(ballots({}, null, "1:4")).toEqual([]);
  expect(END_MS).toBeLessThan(5000);
});

test("serce bije w ciszy po ostatnim oknie i głosie, a wzór kończy się przed imieniem", () => {
  const quiet = Math.max(...Object.values(lights(ids, "c", "1:3")), ...ballots({ a: 1, b: 2 }, "b", "1:3").map((v) => v.at));
  expect(HEART_MS).toBeGreaterThan(quiet);
  expect(HEART_MS + VIBRATE.heart.reduce((a, b) => a + b)).toBeLessThan(NAME_MS);
});

test("dźwięk jest domyślnie wyłączony, także przy zablokowanym localStorage", () => {
  const blocked = () => {
    throw new DOMException("blocked", "SecurityError");
  };
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
  expect(soundOn()).toBe(false);
  vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
  expect(soundOn()).toBe(false);
  setSound(true);
  expect(soundOn()).toBe(true);
});

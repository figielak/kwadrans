import { GAMES, createRng, type KapslePoint, type KapsleReplay, type KapsleShot, type KapsleView } from "@kwadrans/games";
import { describe, expect, test } from "vitest";
import { beforeRound, impacts, JOLT_SPEED, jolts, knockedOut, LEAD_MS, showMs, strongestFor, travelMs } from "./kapsleShow.ts";

const game = GAMES.kapsle;
/** Prawdziwa powtórka: strzały według miejsc, null to „Zostań”. */
function replay(shots: (KapsleShot | null)[]): KapsleReplay {
  const ids = shots.map((_, i) => "p" + i);
  let s = game.setup(ids, createRng(1));
  shots.forEach((shot, i) => {
    const { nonce, round } = game.playerView(s, "") as KapsleView;
    s = game.applyMove(s, ids[i], shot ? { type: "shoot", nonce, round, ...shot } : { type: "stay", nonce, round }, createRng(1));
  });
  return (game.playerView(s, "") as KapsleView).replay!;
}
const make = (extra: Partial<KapsleReplay>): KapsleReplay => ({ shots: {}, seconds: 1, frames: [], hits: [], exits: [null, null], ...extra });
const frames = (list: [number, KapslePoint | null, KapslePoint | null][]) => list.map(([t, a, b]) => ({ t, at: [a, b] }));

describe("Kapsle: pokaz odsłony", () => {
  test("ruch w prawdziwym tempie, dłuższy ściśnięty do 3 s, zawsze po strzałkach", () => {
    expect(travelMs(make({ seconds: 0.7 }))).toBeCloseTo(700);
    expect(travelMs(make({ seconds: 6 }))).toBe(3000);
    expect(showMs(make({ seconds: 0.7 }), 0.35)).toBeCloseTo(LEAD_MS + 350);
    expect(showMs(make({ seconds: 6 }), 6)).toBe(LEAD_MS + 3000);
    expect(showMs(make({ seconds: 0 }), 0)).toBe(LEAD_MS);
  });

  test("uderzenie w stojący kapsel: miejsce styku, prędkość i kto uderzył", () => {
    const r = replay([{ angle: 270, power: 100 }, null]);
    const [hit] = impacts(r);
    // Odległość środków przed ruchem bez średnicy: tyle przejechał kapsel z v² = v0² − 2as.
    const [a, b] = r.frames[0].at as KapslePoint[];
    const run = Math.hypot(a[0] - b[0], a[1] - b[1]) - 12;
    expect(hit.speed / Math.sqrt(2 * 80 * (240 - run))).toBeCloseTo(1, 1);
    expect(hit.pusher).toBe(0);
    expect(Math.hypot(hit.at[0] - b[0], hit.at[1] - b[1])).toBeCloseTo(6, 0);
    expect(hit.angle).toBeCloseTo(-90, 0);
  });

  test("mocne zderzenie porusza stół w kierunku uderzenia, słabe nie", () => {
    const strong = replay([{ angle: 270, power: 100 }, null]);
    const [jolt] = jolts({ ...strong, exits: [null, null] }, impacts(strong));
    expect(jolt.dx).toBeCloseTo(0, 1);
    expect(jolt.dy).toBeCloseTo(-1, 1);
    const weak = replay([{ angle: 270, power: 30 }, { angle: 90, power: 30 }]);
    expect(impacts(weak)).toHaveLength(1);
    expect(impacts(weak)[0].speed).toBeLessThan(JOLT_SPEED);
    expect(jolts(weak, impacts(weak))).toEqual([]);
  });

  test("najwyżej dwa drgnięcia, przy wypadnięciach tylko pierwsze, w stronę luki", () => {
    const r = make({
      frames: frames([[0, [0, 0], [40, 0]], [0.1, [28, 0], [40, 0]], [1, [28, 0], [90, 0]]]),
      hits: [{ t: 0.1, a: 0, b: 1 }, { t: 0.1, a: 0, b: 1 }],
      exits: [{ t: 0.9, at: [0, 94] }, { t: 0.5, at: [94, 0] }],
    });
    const list = jolts(r, impacts(r));
    expect(list).toHaveLength(2);
    expect(list[1]).toEqual({ t: 0.5, dx: 1, dy: 0 });
  });

  test("ściska najmocniejsze potrącenie, a kapsel bez potrąceń zostaje bez zmian", () => {
    const list = [{ a: 0, b: 1, speed: 20 }, { a: 1, b: 2, speed: 90 }] as ReturnType<typeof impacts>;
    expect(strongestFor(list, 0)?.speed).toBe(20);
    expect(strongestFor(list, 1)?.speed).toBe(90);
    expect(strongestFor(list, 3)).toBeNull();
  });

  test("nagłówek podczas powtórki trzyma punkty sprzed rundy", () => {
    const view = { score: { a: 8, b: 3 }, rounds: [{ a: 3, b: 3 }, { a: 5, b: 0 }] };
    expect(beforeRound(view).score).toEqual({ a: 3, b: 3 });
    expect(view.score).toEqual({ a: 8, b: 3 });
  });

  test("wybity jest ten, kogo uderzył rywal, nie ten, kto sam wyleciał", () => {
    const base = { frames: frames([[0, [0, 0], [40, 0]], [0.1, [28, 0], [40, 0]], [1, [28, 0], null]]), hits: [{ t: 0.1, a: 0, b: 1 }] };
    const victim = make({ ...base, exits: [null, { t: 0.8, at: [94, 0] }] });
    expect(knockedOut(victim, impacts(victim), 1)).toBe(true);
    expect(knockedOut(victim, impacts(victim), 0)).toBe(false);
    const own = make({ ...base, exits: [{ t: 0.8, at: [94, 0] }, null] });
    expect(knockedOut(own, impacts(own), 0)).toBe(false);
    const alone = replay([{ angle: 320, power: 100 }, null]);
    expect(alone.exits[0]).not.toBeNull();
    expect(knockedOut(alone, impacts(alone), 0)).toBe(false);
  });
});

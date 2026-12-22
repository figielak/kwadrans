import { createRng, createRybyTrip, type RybyFish, type RybySize } from "@kwadrans/games";
import { describe, expect, test } from "vitest";
import {
  createDive,
  createRing,
  createTug,
  type Dive,
  DIVE_DEPTH,
  diveX,
  JELLY_LOSS,
  type Ring,
  ringOffset,
  STRANDS,
  stepDive,
  stepRing,
  stepTug,
  type Tug,
  TUG_WARNING,
} from "./rybyProby.ts";

// Próby trzech mechanik łowienia (faza 26). Testy przed kodem ustalają zasady:
// - Zacięcie: stuknięcie w polu przyciąga rybę, środek pola bardziej, seria coraz mocniej; stuknięcie obok zrywa jedno z trzech włókien,
// - Przeciąganie: wychylenie przeciwne do ryby zwija i ładuje zryw, zgodne z nią napina żyłkę aż do zerwania, zmiana strony jest zapowiedziana,
// - W głąb: w dół haczyk omija ryby, pierwsza dotknięta zawraca go, w górę zbiera wszystkie; meduza zabiera ostatnie zdobycze.

const fishes = (seed: number) => createRybyTrip(createRng(seed)).flat();
const fish = (size: RybySize): RybyFish => ({ size, temperament: "calm", points: 50, jerks: [] });
const run = <S extends { status: string }>(state: S, next: (s: S) => S) => {
  for (let i = 0; i < 10_000 && state.status === "fighting"; i++) state = next(state);
  expect(state.status).not.toBe("fighting");
  return state;
};

describe("Zacięcie", () => {
  const inZone = (r: Ring, part = 1) => Math.abs(ringOffset(r)) <= r.half * part;
  const waitFor = (r: Ring, ok: (r: Ring) => boolean) => {
    for (let i = 0; i < 2000 && !ok(r); i++) r = stepRing(r, false);
    expect(ok(r)).toBe(true);
    return r;
  };

  test("trafienie przyciąga, środek pola mocniej, seria coraz mocniej", () => {
    const start = createRing(fish("big"), createRng(1));
    const edge = waitFor(start, (r) => inZone(r, 0.95));
    const middle = waitFor(start, (r) => inZone(r, 0.15));
    const [a, b] = [stepRing(edge, true), stepRing(middle, true)];
    expect([a.last, b.last]).toEqual(["hit", "perfect"]);
    expect(a.distance).toBeLessThan(edge.distance);
    expect(middle.distance - b.distance).toBeGreaterThan(edge.distance - a.distance);
    const again = waitFor(b, (r) => inZone(r, 0.15));
    const second = stepRing(again, true);
    expect(second.combo).toBe(2);
    expect(again.distance - second.distance).toBeGreaterThan(middle.distance - b.distance);
  });

  test("trzy stuknięcia obok zrywają żyłkę, przepuszczone pole tylko zeruje serię", () => {
    let r = createRing(fish("small"), createRng(2));
    expect(r.strands).toBe(STRANDS);
    const passed = waitFor(waitFor(r, (s) => inZone(s)), (s) => s.last === "pass");
    expect([passed.strands, passed.combo]).toEqual([STRANDS, 0]);
    for (let i = 0; i < STRANDS; i++) r = stepRing(waitFor(r, (s) => !inZone(s, 1.5)), true);
    expect([r.strands, r.status]).toEqual([0, "lost"]);
  });

  test("dobry gracz wyciąga każdą rybę, a bez stukania ryba odpływa", () => {
    for (const f of fishes(3)) {
      expect(run(createRing(f, createRng(4)), (r) => stepRing(r, inZone(r, 0.3))).status).toBe("landed");
      expect(run(createRing(f, createRng(4)), (r) => stepRing(r, false)).status).toBe("lost");
    }
  });
});

describe("Przeciąganie", () => {
  const against = (t: Tug) => stepTug(t, -t.heading);

  test("przeciwne wychylenie wyciąga każdą rybę i daje zrywy, zgodne zrywa żyłkę", () => {
    for (const f of fishes(5)) {
      let surges = 0;
      const won = run(createTug(f, createRng(6)), (t) => {
        const next = against(t);
        if (next.last === "surge") surges++;
        return next;
      });
      expect(won.status).toBe("landed");
      expect(surges).toBeGreaterThan(0);
      const lost = run(createTug(f, createRng(6)), (t) => stepTug(t, t.heading < 0 ? -1 : 1));
      expect([lost.status, lost.strain]).toEqual(["lost", 100]);
    }
  });

  test("puszczona żyłka nie napina się, ale ryba w końcu odpływa", () => {
    const lost = run(createTug(fish("small"), createRng(7)), (t) => stepTug(t, null));
    expect([lost.status, lost.strain]).toEqual(["lost", 0]);
  });

  test("każda zmiana strony jest zapowiedziana", () => {
    let t = createTug(fish("medium"), createRng(8));
    let warned = 0;
    let turns = 0;
    while (t.status === "fighting") {
      const next = against(t);
      if (next.side !== t.side) {
        turns++;
        expect(warned).toBeGreaterThanOrEqual(TUG_WARNING - 1);
      }
      warned = next.warning ? warned + 1 : 0;
      t = next;
    }
    expect(turns).toBeGreaterThan(1);
  });
});

describe("W głąb", () => {
  const steer = (d: Dive, pick: (d: Dive) => number | null) => {
    for (let i = 0; i < 10_000 && !d.over; i++) d = stepDive(d, pick(d));
    expect(d.over).toBe(true);
    return d;
  };
  /** Zanurzenie z samymi podanymi stworzeniami. */
  const only = (creatures: Dive["creatures"]) => ({ ...createDive(createRng(1)), creatures });
  /** W dół bokiem aż za płytsze ryby, potem środkiem. */
  const around = (d: Dive) => (!d.up && d.y < 106 ? 10 : 50);
  const still = (id: number, y: number, over = {}) => ({ id, kind: "small" as const, y, r: 4, speed: 0, phase: 50 - 4, points: 5, ...over });

  test("to samo ziarno daje te same ryby, głębiej są cenniejsze", () => {
    expect(createDive(createRng(9))).toEqual(createDive(createRng(9)));
    const all = Array.from({ length: 30 }, (_, i) => createDive(createRng(i)).creatures.filter((c) => c.kind !== "jelly")).flat();
    const mean = (list: typeof all) => list.reduce((sum, c) => sum + c.points, 0) / list.length;
    expect(mean(all.filter((c) => c.y > DIVE_DEPTH * 0.7))).toBeGreaterThan(2 * mean(all.filter((c) => c.y < DIVE_DEPTH * 0.3)));
    for (const c of all) for (const tick of [0, 77, 999]) expect(Math.abs(diveX(c, tick) - 50)).toBeLessThanOrEqual(50 - c.r + 1e-9);
  });

  test("pierwsza dotknięta ryba zawraca haczyk i jest złowiona, w górę zbiera się kolejne", () => {
    const end = steer(only([still(1, 60), still(2, 40), still(3, 90)]), (d) => (d.up || d.y < 45 ? (d.up ? 50 : 10) : 50));
    expect(end.caught.map((c) => c.id)).toEqual([1, 2]);
    expect(end.deepest).toBeLessThan(90);
  });

  test("bez dotknięcia haczyk zawraca na dnie", () => {
    const end = steer(only([]), () => null);
    expect([end.deepest, end.caught.length]).toEqual([DIVE_DEPTH, 0]);
  });

  test("kolejne szybkie zdobycze dają więcej punktów", () => {
    const end = steer(only([still(1, 130), still(2, 98), still(3, 92)]), around);
    expect(end.caught.map((c) => c.points)).toEqual([5, 6, 7]);
  });

  test("meduza w górę zabiera ostatnie zdobycze, ale nie wszystkie", () => {
    const fishes = [130, 98, 94, 90, 86].map((y, i) => still(i + 1, y));
    const end = steer(only([...fishes, still(9, 40, { kind: "jelly", points: 0 })]), around);
    expect(end.caught.map((c) => c.id)).toEqual([1, 2, 3, 4, 5].slice(0, 5 - JELLY_LOSS));
  });
});

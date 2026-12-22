import { createRng, createRybyTrip, type RybyFish, type RybySize } from "@kwadrans/games";
import { describe, expect, test } from "vitest";
import {
  createRing,
  createTug,
  type Ring,
  ringOffset,
  STRANDS,
  stepRing,
  stepTug,
  type Tug,
  TUG_WARNING,
} from "./rybyProby.ts";

// Próby mechanik łowienia (faza 26). Testy przed kodem ustalają zasady:
// - Zacięcie: stuknięcie w polu przyciąga rybę, środek pola bardziej, seria coraz mocniej; stuknięcie obok zrywa jedno z trzech włókien,
// - Przeciąganie: wychylenie przeciwne do ryby zwija i ładuje zryw, zgodne z nią napina żyłkę aż do zerwania, zmiana strony jest zapowiedziana.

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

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
  TUG_GRACE,
  TUG_SLIP,
} from "./rybyProby.ts";

// Próby mechanik łowienia (faza 26). Testy przed kodem ustalają zasady:
// - Zacięcie: stuknięcie w polu przyciąga rybę, środek pola bardziej, seria coraz mocniej; stuknięcie obok zrywa jedno z trzech włókien,
// - Przeciąganie: pole cały czas pływa w losowe strony, palec w polu ładuje moc, poza polem moc spada;
//   pełna moc to zryw, który przyciąga rybę, a moc na zerze zrywa hol.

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
  const chase = (t: Tug) => stepTug(t, t.zone);
  /** Miejsce na pewno poza polem. */
  const miss = (t: Tug) => (t.zone > 0 ? -1 : 1);
  const after = (t: Tug, ticks: number, next: (t: Tug) => Tug) => {
    for (let i = 0; i < ticks; i++) t = next(t);
    return t;
  };

  test("pole nigdy długo nie stoi, zmienia strony i zostaje na torze", () => {
    for (const f of fishes(8)) {
      let t = createTug(f, createRng(f.points));
      let turns = 0;
      let way = 0;
      let still = 0;
      for (let i = 0; i < 600; i++) {
        const next = { ...stepTug(t, t.zone), distance: 50, status: "fighting" as const };
        const move = next.zone - t.zone;
        still = Math.abs(move) < 0.002 ? still + 1 : 0;
        expect(still).toBeLessThan(10);
        if (move * way < 0) turns++;
        way = move || way;
        expect(Math.abs(next.zone) + next.half).toBeLessThanOrEqual(1 + 1e-9);
        t = next;
      }
      expect(turns, f.temperament).toBeGreaterThanOrEqual(5);
    }
  });

  test("to samo ziarno daje ten sam ruch, inne inny", () => {
    const path = (seed: number) => after(createTug(fish("medium"), createRng(seed)), 60, chase).zone;
    expect(path(1)).toBe(path(1));
    expect(path(1)).not.toBe(path(2));
  });

  test("palec w polu ładuje moc, środek szybciej; poza polem i bez palca moc spada", () => {
    const t = after(createTug(fish("medium"), createRng(3)), TUG_GRACE + 5, chase);
    const middle = stepTug(t, t.zone);
    const edge = stepTug(t, t.zone + (t.zone > 0 ? -1 : 1) * t.half * 0.8);
    expect(edge.charge).toBeGreaterThan(t.charge);
    expect(middle.charge).toBeGreaterThan(edge.charge);
    expect(stepTug(t, miss(t)).charge).toBeLessThan(t.charge);
    expect(stepTug(t, null).charge).toBeLessThan(t.charge);
  });

  test("pełna moc to zryw, a zrywy z rzędu ciągną coraz mocniej; ucieczka z pola zeruje serię", () => {
    let t = createTug(fish("big"), createRng(4));
    const pulls: number[] = [];
    for (let i = 0; i < 2000 && pulls.length < 2; i++) {
      const next = chase(t);
      if (next.last === "surge") pulls.push(t.distance - next.distance);
      t = next;
    }
    expect(pulls).toHaveLength(2);
    expect(t.chain).toBe(2);
    expect(pulls[1]).toBeGreaterThan(pulls[0]);
    expect(after(t, TUG_SLIP + 1, (s) => stepTug(s, miss(s))).chain).toBe(0);
  });

  test("palec w polu wyciąga każdą rybę, a poza polem ryba się zrywa dopiero po chwili na start", () => {
    for (const f of fishes(5)) {
      expect(run(createTug(f, createRng(6)), chase).status).toBe("landed");
      const lost = run(createTug(f, createRng(6)), (t) => stepTug(t, null));
      expect([lost.status, lost.charge]).toEqual(["lost", 0]);
      expect(lost.tick).toBeGreaterThan(TUG_GRACE);
    }
  });
});

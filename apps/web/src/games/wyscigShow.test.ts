import { createWyscigRun, stepWyscigRun, type WyscigCourse } from "@kwadrans/games";
import { expect, test } from "vitest";
import { FLY_TICKS, hammerAt, newTrace, placesAt, poseAt, record, type Trace } from "./wyscigShow.ts";

const empty: WyscigCourse = { length: 1_000_000, waters: [], logs: [], fences: [], hammers: [], pads: [], grains: [], bridge: null };

function trace(ticks: number, over: Partial<WyscigCourse> = {}, hold = (_: number) => false): Trace {
  const run = createWyscigRun({ ...empty, ...over });
  const t = newTrace();
  for (let i = 0; i < ticks; i++) {
    const before = run.x;
    stepWyscigRun(run, hold(i));
    record(t, run, before);
  }
  return t;
}

test("poza jedzie płynnie między tyknięciami, a przed startem stoi", () => {
  const t = trace(100);
  expect(poseAt(t, -50).x).toBe(0);
  expect(poseAt(t, 60).x).toBe(t.xs[60]);
  expect(poseAt(t, 60.5).x).toBe((t.xs[60] + t.xs[61]) / 2);
});

test("skok ma łuk: ziemia na końcach, najwyżej w środku", () => {
  const t = trace(80, {}, (i) => i >= 20 && i < 40);
  const top = Math.max(...t.heights);
  expect(top).toBeGreaterThan(8000);
  expect(poseAt(t, 40).charge).toBe(20);
  expect(poseAt(t, 79).height).toBe(0);
});

test("po wpadce leci do miejsca powrotu bez skoku w jednej klatce", () => {
  const t = trace(100, { waters: [{ from: 20_000, to: 60_000, back: 5000 }] });
  const [hit] = t.hits;
  expect(hit).toMatchObject({ to: 5000, kind: "water" });
  expect(poseAt(t, hit.tick).x).toBe(hit.from);
  for (let i = 0; i < FLY_TICKS; i++) expect(poseAt(t, hit.tick + i).x - poseAt(t, hit.tick + i + 1).x).toBeLessThan(2500);
  expect(poseAt(t, hit.tick + FLY_TICKS)).toMatchObject({ x: 5000, fly: null });
});

test("miejsca: na mecie liczy się czas, w biegu położenie", () => {
  const short = trace(200, { length: 50_000 });
  const far = trace(200);
  const slow = trace(200, {}, (i) => i < 60);
  expect(short.finish).not.toBeNull();
  expect(placesAt([slow, far, short], 199)).toEqual([3, 2, 1]);
  expect(placesAt([slow, far], 0)).toEqual([1, 1]);
});

test("młot na obrazie leży przez całe zamknięcie i ostrzega 24 tyknięcia wcześniej", () => {
  const hammer = { at: 70_000, depth: 10_000, cycle: 120, closed: 60, offset: 0, back: 55_000 };
  for (const tick of [0, 30, 59]) expect(hammerAt(hammer, tick).shut).toBe(1);
  expect(hammerAt(hammer, 80)).toEqual({ shut: 0, warn: 0 });
  expect(hammerAt(hammer, 108)).toEqual({ shut: 0, warn: 0.5 });
  expect(hammerAt(hammer, -12)).toEqual({ shut: 0, warn: 0.5 });
});

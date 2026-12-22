import { createWyscigRun, stepWyscigRun, type WyscigCourse, wyscigLiveValue } from "@kwadrans/games";
import { expect, test } from "vitest";
import { createRivals, DELAY_MS, FLY_TICKS, hammerAt, hopHeight, livePlace, newTrace, poseAt, record, type Trace } from "./wyscigShow.ts";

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

test("miejsce na żywo: na mecie liczy się czas, w biegu położenie, remis dzieli miejsce", () => {
  expect(livePlace({ x: 500, finish: null }, [{ x: 400, finish: null }, { x: 600, finish: null }])).toBe(2);
  expect(livePlace({ x: 500, finish: null }, [{ x: 100, finish: 1500 }])).toBe(2);
  expect(livePlace({ x: 500, finish: 1400 }, [{ x: 500, finish: 1500 }])).toBe(1);
  expect(livePlace({ x: 0, finish: null }, [{ x: 0, finish: null }])).toBe(1);
});

test("rywal jedzie płynnie między wartościami, spóźniony o 0,7 s, a wartości innej gonitwy przepadają", () => {
  const rivals = createRivals(empty, 2, 1000);
  expect(rivals.poseAt("ola", 1500, 0).x).toBe(0);
  rivals.push("ola", wyscigLiveValue(1, 90_000), 1200);
  rivals.push("ola", wyscigLiveValue(2, 20_000), 2000);
  rivals.push("ola", wyscigLiveValue(2, 40_000), 2500);
  expect(rivals.poseAt("ola", 1500 + DELAY_MS, 0).x).toBe(10_000);
  expect(rivals.poseAt("ola", 2250 + DELAY_MS, 0)).toMatchObject({ x: 30_000, fly: null });
  expect(rivals.poseAt("ola", 9000, 0)).toMatchObject({ x: 40_000, v: 0 });
});

test("cofnięcie to lot po wpadce, a wynik z serwera dowozi rywala za metę", () => {
  const rivals = createRivals({ ...empty, length: 100_000 }, 1, 0);
  rivals.push("ola", wyscigLiveValue(1, 60_000), 500);
  rivals.push("ola", wyscigLiveValue(1, 30_000), 1000);
  expect(rivals.poseAt("ola", 750 + DELAY_MS, 0)).toMatchObject({ x: 45_000, fly: 0.5 });
  rivals.end("ola", { finish: 1500, x: 100_000, hits: 1 }, 1500);
  expect(rivals.poseAt("ola", 1500 + DELAY_MS, 0).x).toBeGreaterThan(100_000);
});

test("nad wodą i płotkiem rywal jest w powietrzu, na ziemi i na kłodzie nie", () => {
  const course = { ...empty, waters: [{ from: 40_000, to: 100_000, back: 0 }], logs: [{ at: 60_000, half: 7000, sway: 0, cycle: 240, offset: 0 }], fences: [{ at: 20_000, depth: 2000, back: 0 }] };
  expect(hopHeight(course, 30_000, 0)).toBe(0);
  expect(hopHeight(course, 21_000, 0)).toBeGreaterThan(3000);
  expect(hopHeight(course, 80_000, 0)).toBeGreaterThan(3000);
  expect(hopHeight(course, 60_000, 0)).toBe(0);
});

test("młot na obrazie leży przez całe zamknięcie i ostrzega 24 tyknięcia wcześniej", () => {
  const hammer = { at: 70_000, depth: 10_000, cycle: 120, closed: 60, offset: 0, back: 55_000 };
  for (const tick of [0, 30, 59]) expect(hammerAt(hammer, tick).shut).toBe(1);
  expect(hammerAt(hammer, 80)).toEqual({ shut: 0, warn: 0 });
  expect(hammerAt(hammer, 108)).toEqual({ shut: 0, warn: 0.5 });
  expect(hammerAt(hammer, -12)).toEqual({ shut: 0, warn: 0.5 });
});

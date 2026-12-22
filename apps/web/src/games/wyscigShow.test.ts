import { createWyscigRun, stepWyscigRun, type WyscigZone } from "@kwadrans/games";
import { expect, test } from "vitest";
import { barrierAt, closeCall, FLY_TICKS, newTrace, poseAt, record } from "./wyscigShow.ts";

const zone: WyscigZone = { kind: "hammer", at: 70_000, depth: 10_000, cycle: 130, closed: 52, knock: 15_000, offset: 0 };

function trace(ticks: number, zones: WyscigZone[], length = 1_000_000) {
  const run = createWyscigRun({ length, zones, grounds: [] });
  const t = newTrace();
  for (let i = 0; i < ticks; i++) {
    const before = run.x;
    stepWyscigRun(run, true);
    record(t, run, before);
  }
  return t;
}

test("poza jedzie płynnie między tyknięciami, a przed startem stoi", () => {
  const t = trace(100, []);
  expect(poseAt(t, -50).x).toBe(0);
  expect(poseAt(t, 60).x).toBe(t.xs[60]);
  expect(poseAt(t, 60.5).x).toBe((t.xs[60] + t.xs[61]) / 2);
});

test("trafiony leci łukiem do miejsca lądowania, bez skoku w jednej klatce", () => {
  const t = trace(200, [{ ...zone, cycle: 10_000, closed: 10_000 }]);
  const [hit] = t.hits;
  expect(hit.to).toBe(55_000);
  expect(poseAt(t, hit.tick).x).toBe(hit.from);
  for (let i = 0; i < FLY_TICKS; i++) expect(poseAt(t, hit.tick + i).x - poseAt(t, hit.tick + i + 1).x).toBeLessThan(2000);
  expect(poseAt(t, hit.tick + FLY_TICKS)).toMatchObject({ x: 55_000, fly: null });
});

test("za metą kurczak dobiega i staje", () => {
  const t = trace(200, [], 50_000);
  expect(t.finish).not.toBeNull();
  expect(poseAt(t, t.finish! + 200).x).toBeGreaterThan(60_000);
});

test("przeszkoda jest na obrazie zamknięta przez całe zamknięcie i ostrzega 24 tyknięcia wcześniej", () => {
  for (const tick of [0, 30, 51]) expect(barrierAt(zone, tick).shut).toBe(1);
  expect(barrierAt(zone, 80)).toMatchObject({ shut: 0, warn: 0 });
  expect(barrierAt(zone, 105).warn).toBe(0);
  expect(barrierAt(zone, 118)).toMatchObject({ shut: 0, warn: 0.5 });
  expect(barrierAt(zone, -10).phase).toBe(120);
});

test("na styk: wyjście ze strefy mniej niż 6 tyknięć przed zamknięciem", () => {
  expect(closeCall([zone], 82_500, 83_100, 125)).toBe(true);
  expect(closeCall([zone], 82_500, 83_100, 124)).toBe(false);
  expect(closeCall([zone], 83_100, 83_800, 126)).toBe(false);
});

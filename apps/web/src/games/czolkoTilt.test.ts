import { expect, test } from "vitest";
import { level, step, TILT_START } from "./czolkoTilt.ts";

/** Kolejne odczyty co `every` ms; zwraca same zaliczone ruchy. */
function run(values: number[], every = 50) {
  let tilt = TILT_START;
  return values.flatMap((value, i) => {
    const next = step(tilt, value, i * every);
    tilt = next.tilt;
    return next.hit === null ? [] : [next.hit];
  });
}
const hold = (value: number, times = 20) => Array<number>(times).fill(value);

test("ekran do podłogi to zgadnięte, do sufitu pominięte", () => {
  expect(run([0, -0.9])).toEqual([true]);
  expect(run([0, 0.9])).toEqual([false]);
});

test("oba sposoby trzymania w poziomie dają ten sam wynik", () => {
  for (const gamma of [89, -89]) expect(Math.abs(level(0, gamma))).toBeLessThan(0.05);
  for (const gamma of [40, -40]) expect(level(0, gamma)).toBeGreaterThan(0.64);
  for (const gamma of [40, -40]) expect(level(180, gamma)).toBeLessThan(-0.64);
});

test("przytrzymanie przechylenia liczy się raz", () => {
  expect(run([0, ...hold(-0.9, 60)])).toEqual([true]);
});

test("telefon leżący od początku na stole nic nie liczy, dopóki nie stanie pionowo", () => {
  expect(run(hold(1, 60))).toEqual([]);
  expect(run([...hold(1), 0, -0.9])).toEqual([true]);
});

test("drżenie na progu nie zalicza kolejnych haseł", () => {
  expect(run([0, ...Array.from({ length: 60 }, (_, i) => (i % 2 ? -0.7 : -0.5))])).toEqual([true]);
});

test("powolne opadanie rąk zalicza się raz, dopiero za progiem", () => {
  const drift = Array.from({ length: 100 }, (_, i) => -i / 100);
  expect(run(drift.slice(0, 60))).toEqual([]);
  expect(run(drift)).toEqual([true]);
});

test("dwa szybkie przechylenia: drugie czeka na 700 ms od pierwszego", () => {
  expect(run([0, -0.9, 0, -0.9, 0])).toEqual([true]);
  expect(run([0, -0.9, 0, ...hold(-0.9)])).toEqual([true, true]);
});

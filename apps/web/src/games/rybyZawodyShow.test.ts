import type { RybyContestPlace, RybyContestView } from "@kwadrans/games";
import { expect, test } from "vitest";
import { chaseLine, climbed, dial, startLabel, tileLine, timeLeft } from "./rybyZawodyShow.ts";

const HOUR = 3_600_000;
const NOW = 1_000_000_000;
const row = (nick: string, points: number, place: number, me = false): RybyContestPlace => ({ nick, points, place, me });
const done = (no: number, points = 10) => ({ no, points, landed: 1, casts: 10, ended: true });
const running = (no: number) => ({ no, points: 0, landed: 0, casts: 3, ended: false });
const view = (over: Partial<RybyContestView> = {}): RybyContestView => ({ week: 1, end: NOW + 100 * HOUR, water: "staw", locked: false, attempts: [], open: null, table: [], podium: [], ...over });

test("czas do końca: dni, od dwóch dób w dół godziny, na końcu minuty", () => {
  const left = (hours: number) => timeLeft(NOW + hours * HOUR, NOW);
  expect([167, 72, 48].map(left)).toEqual(["jeszcze 6 dni", "jeszcze 3 dni", "jeszcze 2 dni"]);
  expect([47.9, 1].map(left)).toEqual(["jeszcze 47 godz.", "jeszcze 1 godz."]);
  expect([0.5, 0.001, -1].map(left)).toEqual(["jeszcze 30 min", "jeszcze 1 min", "jeszcze 1 min"]);
});

test("kto jest tuż przede mną, bez odmieniania nicku", () => {
  const table = [row("Ola", 90, 1), row("Ela", 90, 1), row("Iga", 80, 3), row("Ala", 50, 4, true), row("Ewa", 1, 5)];
  expect(chaseLine(table)).toBe("Tuż przed tobą: Iga, 30 pkt więcej");
  expect(chaseLine([row("Ola", 90, 1), row("Ela", 90, 1), row("Ala", 50, 3, true)])).toBe("Tuż przed tobą: Ela, 40 pkt więcej");
});

test("lider widzi przewagę, remis i pusty ranking mają własne zdanie", () => {
  expect(chaseLine([row("Ala", 90, 1, true), row("Ola", 70, 2)])).toBe("Prowadzisz. Za tobą: Ola, 20 pkt mniej");
  expect(chaseLine([row("Ola", 90, 1), row("Ala", 90, 1, true), row("Ela", 5, 3)])).toBe("Prowadzisz razem z: Ola");
  expect(chaseLine([row("Ala", 90, 1, true)])).toBe("Na razie nikt więcej nie łowił");
  expect(chaseLine([row("Ola", 90, 1)])).toBeNull();
});

test("przycisk mówi, które to podejście; po trzech nie ma czego zaczynać", () => {
  expect(startLabel(view())).toBe("Podejście 1 z 3");
  expect(startLabel(view({ attempts: [done(1)] }))).toBe("Podejście 2 z 3");
  expect(startLabel(view({ attempts: [done(1), running(2)] }))).toBe("Dokończ podejście 2 z 3");
  expect(startLabel(view({ attempts: [done(1), done(2), done(3)] }))).toBeNull();
});

test("kafel w porcie: zamknięte, nowe, trwa, miejsce", () => {
  expect(tileLine(view({ locked: true }), NOW)).toBe("Otworzy się po pierwszej wyprawie");
  expect(tileLine(view(), NOW)).toBe("Staw · 3 podejścia · jeszcze 4 dni");
  expect(tileLine(view({ attempts: [running(1)] }), NOW)).toBe("Podejście 1 z 3 czeka · jeszcze 4 dni");
  const table = [row("Ola", 90, 1), row("Ala", 50, 2, true)];
  expect(tileLine(view({ attempts: [done(1)], table }), NOW)).toBe("2. miejsce · zostały 2 podejścia");
  expect(tileLine(view({ attempts: [done(1), done(2)], table }), NOW)).toBe("2. miejsce · zostało 1 podejście");
  expect(tileLine(view({ attempts: [done(1), done(2), done(3)], table }), NOW)).toBe("2. miejsce · jeszcze 4 dni");
});

test("moja deska przeskakuje tych, których minęło to podejście", () => {
  const table = [row("Ola", 90, 1), row("Ala", 80, 2, true), row("Iga", 70, 3), row("Ewa", 40, 4), row("Ela", 10, 5)];
  expect(climbed(view({ table, attempts: [done(1, 30), done(2, 80)] }), 2)).toBe(2);
  // Pierwsze podejście wchodzi z samego dołu.
  expect(climbed(view({ table, attempts: [done(1, 80)] }), 1)).toBe(3);
  // Gorsze albo równe podejście niczego nie zmienia.
  expect(climbed(view({ table, attempts: [done(1, 80), done(2, 30)] }), 2)).toBe(0);
  expect(climbed(view({ table, attempts: [done(1, 80), done(2, 80)] }), 2)).toBe(0);
  expect(climbed(view({ attempts: [] }), 1)).toBe(0);
});

test("tarcza wagi mieści najlepszy wynik, także gdy nikt nic nie złowił", () => {
  expect(dial([row("Ola", 1240, 1), row("Ala", 960, 2, true)], 960).max).toBeGreaterThan(1240);
  expect(dial([row("Ala", 2000, 1, true)], 2000).max).toBeGreaterThan(2000);
  expect(dial([], 0).max).toBeGreaterThan(0);
});

test("na tarczy są sami rywale, a bliskie wyniki nie zasłaniają się", () => {
  const { marks, max } = dial([row("Ola", 1000, 1), row("Ela", 995, 2), row("Iga", 990, 3), row("Ala", 500, 4, true), row("Ewa", 100, 5)], 500);
  expect(marks.map(({ points }) => points)).toEqual([1000, 995, 990, 100]);
  expect(marks.map(({ lane }) => lane)).toEqual([0, 1, null, 0]);
  expect(marks[3].label).toBe("Ew");
  expect(max).toBeGreaterThan(1000);
});

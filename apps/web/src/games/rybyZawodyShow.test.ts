import type { RybyContestPlace, RybyContestView } from "@kwadrans/games";
import { expect, test } from "vitest";
import { chaseLine, startLabel, tileLine, timeLeft } from "./rybyZawodyShow.ts";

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

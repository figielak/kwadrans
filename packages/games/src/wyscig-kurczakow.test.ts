import { describe, expect, test } from "vitest";
import { createRng } from "./core.ts";
import {
  ACCEL, BRAKE, createRun, createTrack, HALF_BODY, isRunInput, MAX_CHANGES, MAX_SPEED, replayRun, type Run, RUN_TICKS, stepRun, STUN,
} from "./wyscig-kurczakow.ts";
import { type Course, courseOf, cycleOf, type Ground, HARD_SECTIONS, isClosed, SECTION, SECTIONS, FINALS, START, type Track, type Zone } from "./wyscigTrack.ts";

// Testy napisane przed implementacją. Ustalają zasady biegu (ZASADY-GIER.md §16). Oczekiwane liczby są policzone ze wzorów, nie odczytane z symulacji.
// Ruch:
// - trzymanie rozpędza do pełnej prędkości w 36 tyknięć, puszczenie zatrzymuje w 15,
// - strefa jest zamknięta dla (tyknięcie + offset) mod cykl < closed, dokładnie co do tyknięcia,
// - trafia każda część kurczaka w zamkniętej strefie, samo zetknięcie nie,
// - trafiony ląduje w at - knock z prędkością 0, stoi 55 tyknięć, a trzymany palec potem od razu go rozpędza,
// - taśmociąg cofa także stojącego, kałuża osłabia hamowanie,
// - meta w tyknięciu t to czas t + 1, po 2700 tyknięciach bieg się kończy i liczy się odległość.
// Zapis palca:
// - te same dane dają ten sam bieg, krok po kroku i z listy zmian,
// - lista musi rosnąć, mieścić się w 0-2699 i mieć najwyżej 800 liczb całkowitych.
// Dane i tor:
// - lądowania leżą poza strefami i podłożami, każdy odcinek i finał da się przejść z każdego tyknięcia cyklu,
// - to samo ziarno to ten sam tor, pięć różnych odcinków i podany finał, gonitwy 1-2 bez Dwupasmówki i Taśmociągu.

const zone = (over: Partial<Zone> = {}): Zone => ({ kind: "hammer", at: 70_000, depth: 10_000, cycle: 130, closed: 52, knock: 15_000, offset: 0, ...over });
const course = (over: Partial<Course> = {}): Course => ({ length: 1_000_000, zones: [], grounds: [], ...over });
/** Kurczak postawiony w wybranym miejscu i chwili. */
const runAt = (c: Course, over: Partial<Run> = {}): Run => ({ ...createRun(c), ...over });
function steps(run: Run, n: number, hold: boolean): Run {
  for (let i = 0; i < n; i++) stepRun(run, hold);
  return run;
}
/** Strefa zamknięta zawsze albo nigdy: cykl dłuższy niż gonitwa. */
const SHUT = { cycle: 10_000, closed: 10_000 };

describe("Wyścig kurczaków: ruch", () => {
  test("trzymanie rozpędza do pełnej prędkości w 36 tyknięć i więcej nie rośnie", () => {
    const run = steps(createRun(course()), 35, true);
    expect(run.v).toBe(735);
    stepRun(run, true);
    expect([run.v, run.x]).toEqual([MAX_SPEED, (ACCEL * 35 * 36) / 2 + MAX_SPEED]);
    expect(run.x).toBe(13_980);
    steps(run, 10, true);
    expect([run.v, run.x]).toEqual([MAX_SPEED, 13_980 + 7500]);
  });

  test("puszczenie zatrzymuje po 15 tyknięciach i 5,25 j.", () => {
    const run = runAt(course(), { x: 100_000, v: MAX_SPEED });
    steps(run, 14, false);
    expect(run.v).toBe(BRAKE);
    stepRun(run, false);
    expect([run.v, run.x]).toEqual([0, 105_250]);
    steps(run, 20, false);
    expect(run.x).toBe(105_250);
  });

  test("kurczak bez palca stoi na starcie", () => {
    expect(steps(createRun(course()), 100, false)).toMatchObject({ x: 0, v: 0, hits: 0, tick: 100, finish: null });
  });
});

describe("Wyścig kurczaków: strefy i trafienie", () => {
  test("strefa zamyka się i otwiera co do tyknięcia, offset przesuwa cykl", () => {
    const closed = (z: Zone, ticks: number[]) => ticks.map((t) => isClosed(z, t));
    expect(closed(zone(), [0, 51, 52, 129, 130, 181, 182])).toEqual([true, true, false, false, true, true, false]);
    expect(closed(zone({ offset: 30 }), [0, 21, 22, 99, 100])).toEqual([true, true, false, false, true]);
  });

  test("zetknięcie z krawędzią nie trafia, tysięczna dalej już tak", () => {
    const c = course({ zones: [zone(SHUT)] });
    expect(stepRun(runAt(c, { x: 67_000 }), false).hits).toBe(0);
    expect(stepRun(runAt(c, { x: 67_001 }), false).hits).toBe(1);
    expect(stepRun(runAt(c, { x: 82_999 }), false).hits).toBe(1);
    expect(stepRun(runAt(c, { x: 83_000 }), false).hits).toBe(0);
  });

  test("puszczenie na 61,75 zatrzymuje przed zamkniętym młotem, na 62 kończy się trafieniem", () => {
    const c = course({ zones: [zone(SHUT)] });
    expect(steps(runAt(c, { x: 61_750, v: MAX_SPEED }), 40, false)).toMatchObject({ x: 67_000, v: 0, hits: 0 });
    expect(steps(runAt(c, { x: 62_000, v: MAX_SPEED }), 40, false)).toMatchObject({ x: 55_000, v: 0, hits: 1 });
  });

  test("w tyknięciu zamknięcia przechodzi ten, kogo tył minął strefę, a kogo nie, ten dostaje", () => {
    const c = course({ zones: [zone()] });
    // Tyknięcie 129 jest jeszcze otwarte, 130 już zamknięte.
    const late = stepRun(runAt(c, { tick: 129, x: 81_250, v: MAX_SPEED }), true);
    expect([late.x, late.hits]).toEqual([82_000, 0]);
    expect(stepRun(late, true)).toMatchObject({ x: 55_000, hits: 1 });
    const clean = stepRun(runAt(c, { tick: 129, x: 81_500, v: MAX_SPEED }), true);
    expect(stepRun(clean, true)).toMatchObject({ x: 83_000, hits: 0 });
  });

  test("strefa, która zamyka się na stojącym kurczaku, też trafia", () => {
    const run = runAt(course({ zones: [zone()] }), { tick: 128, x: 75_000 });
    stepRun(run, false);
    stepRun(run, false);
    expect(run.hits).toBe(0);
    expect(stepRun(run, false)).toMatchObject({ x: 55_000, hits: 1 });
  });

  test("trafiony stoi 55 tyknięć, a trzymany palec rozpędza go od razu potem", () => {
    const run = stepRun(runAt(course({ zones: [zone(SHUT)] }), { x: 67_000, v: MAX_SPEED }), true);
    expect(run).toMatchObject({ x: 55_000, v: 0, hits: 1, stun: STUN });
    expect(STUN).toBe(55);
    steps(run, STUN, true);
    expect(run).toMatchObject({ x: 55_000, v: 0, hits: 1, stun: 0 });
    stepRun(run, true);
    expect(run).toMatchObject({ x: 55_000 + ACCEL, v: ACCEL });
  });
});

describe("Wyścig kurczaków: podłoża", () => {
  const belt: Ground = { kind: "belt", from: 30_000, to: 80_000 };
  const puddle: Ground = { kind: "puddle", from: 35_000, to: 60_000 };

  test("taśma cofa stojącego o 0,25 j. na tyknięcie, aż z niej zjedzie", () => {
    const run = steps(runAt(course({ grounds: [belt] }), { x: 50_000 }), 80, false);
    expect(run.x).toBe(30_000);
    steps(run, 50, false);
    expect(run.x).toBe(29_750);
  });

  test("po taśmie pełnym pędem jedzie się 0,5 j. na tyknięcie, a jej koniec już nie cofa", () => {
    const c = course({ grounds: [belt] });
    expect(steps(runAt(c, { x: 50_000, v: MAX_SPEED }), 10, true).x).toBe(55_000);
    expect(stepRun(runAt(c, { x: 80_000 }), false).x).toBe(80_000);
  });

  test("w kałuży hamowanie to 8 zamiast 50, a przyspiesza się zwyczajnie", () => {
    const c = course({ grounds: [puddle] });
    expect(stepRun(runAt(c, { x: 40_000, v: MAX_SPEED }), false).v).toBe(742);
    expect(stepRun(runAt(c, { x: 40_000, v: 100 }), true).v).toBe(121);
    expect(stepRun(runAt(c, { x: 60_000, v: MAX_SPEED }), false).v).toBe(700);
  });
});

describe("Wyścig kurczaków: meta i koniec czasu", () => {
  test("pusty tor 810 j. bez zatrzymania to 1098 tyknięć", () => {
    const run = replayRun(course({ length: 810_000 }), [0]);
    expect(run).toMatchObject({ finish: 1098, hits: 0, x: 810_000 });
  });

  test("po mecie nic się już nie zmienia", () => {
    const run = replayRun(course({ length: 20_000 }), [0]);
    const before = { ...run };
    expect(steps(run, 10, true)).toEqual(before);
  });

  test("kto nie dobiegł, ma odległość po 2700 tyknięciach", () => {
    // Rozpęd do 750, puszczenie w tyknięciu 100 i 15 tyknięć hamowania.
    const run = replayRun(course({ length: 810_000 }), [0, 100]);
    expect(run).toMatchObject({ tick: RUN_TICKS, finish: null, x: 13_980 + 64 * MAX_SPEED + 5250 });
    expect(replayRun(course(), [])).toMatchObject({ tick: RUN_TICKS, finish: null, x: 0 });
  });

  test("tyknięcie 2699 jest ostatnie: meta w nim daje czas 2700", () => {
    const run = runAt(course({ length: 100_000 }), { tick: RUN_TICKS - 1, x: 99_500, v: MAX_SPEED });
    expect(stepRun(run, true)).toMatchObject({ finish: RUN_TICKS, x: 100_000 });
    const late = runAt(course({ length: 100_000 }), { tick: RUN_TICKS - 1, x: 99_000, v: MAX_SPEED });
    stepRun(late, true);
    expect(stepRun(late, true)).toMatchObject({ tick: RUN_TICKS, finish: null, x: 99_750 });
  });
});

describe("Wyścig kurczaków: zapis palca", () => {
  test("bieg krok po kroku i bieg z listy zmian dają ten sam stan", () => {
    const rng = createRng(29);
    for (let seed = 1; seed <= 20; seed++) {
      const c = courseOf(createTrack(createRng(seed), 3, "brama"));
      const input: number[] = [];
      const live = createRun(c);
      let hold = false;
      for (let t = 0; t < RUN_TICKS; t++) {
        if (rng() < 0.03) {
          hold = !hold;
          input.push(t);
        }
        stepRun(live, hold);
      }
      expect(isRunInput(input)).toBe(true);
      expect(replayRun(c, input)).toEqual(live);
    }
  });

  test("odtwarzanie nie zmienia toru ani listy", () => {
    const c = courseOf(createTrack(createRng(5), 4, "autostrada"));
    const copy = structuredClone(c);
    const input = Object.freeze([0, 200, 260]) as readonly number[];
    replayRun(c, input);
    expect(c).toEqual(copy);
  });

  test("lista: rosnąca, całkowita, od 0 do 2699, najwyżej 800 pozycji", () => {
    for (const good of [[], [0], [0, 1, 2699], Array.from({ length: MAX_CHANGES }, (_, i) => i)]) expect(isRunInput(good)).toBe(true);
    const bad: unknown[] = [[-1], [2700], [5, 5], [5, 4], [1.5], [NaN], ["1"], [null], "0", null, undefined, { 0: 1 }, Array.from({ length: MAX_CHANGES + 1 }, (_, i) => i)];
    for (const input of bad) expect(isRunInput(input), JSON.stringify(input)).toBe(false);
  });
});

const ALL = { ...SECTIONS, ...FINALS };
const IDS = Object.keys(ALL);
/** Sam odcinek jako cały tor. */
const alone = (id: string, offset = 0): Course => courseOf({ sections: [{ id, offset }] }, 0);

/** Szuka przejścia bez trafienia, startując z miejsca na początku odcinka. Znaleziona droga jest prawdziwa, bo liczy ją `stepRun`. */
function passable(c: Course): boolean {
  const DECISION = 5;
  const seen = new Set<string>();
  const stack: Run[] = [createRun(c)];
  while (stack.length) {
    const run = stack.pop()!;
    // Trzymanie na końcu, więc sprawdzane jest najpierw.
    for (const hold of [false, true]) {
      const next = steps({ ...run }, DECISION, hold);
      if (next.finish !== null) return true;
      if (next.hits || next.tick >= 1200) continue;
      const key = `${next.tick}:${Math.round(next.x / 500)}:${Math.round(next.v / 50)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      stack.push(next);
    }
  }
  return false;
}

describe("Wyścig kurczaków: dane odcinków", () => {
  test("siedem odcinków i trzy finały", () => {
    expect(Object.keys(SECTIONS).sort()).toEqual(["bramka", "dwa-mloty", "dwupasmowka", "kaluza", "mlot", "tasmociag", "ulica"]);
    expect(Object.keys(FINALS).sort()).toEqual(["autostrada", "brama", "wielki-mlot"]);
  });

  test.each(IDS)("%s: lądowanie poza strefami i podłożami, w tym samym odcinku", (id) => {
    const c = alone(id);
    for (const { at, depth, knock, closed, cycle } of c.zones) {
      const landing = at - knock;
      expect(at + depth).toBeLessThanOrEqual(SECTION);
      expect(closed).toBeLessThan(cycle);
      expect(landing - HALF_BODY).toBeGreaterThanOrEqual(0);
      for (const z of c.zones) expect(landing + HALF_BODY <= z.at || landing - HALF_BODY >= z.at + z.depth, `${landing} a strefa ${z.at}`).toBe(true);
      for (const g of c.grounds) expect(landing < g.from || landing >= g.to, `${landing} a podłoże ${g.from}-${g.to}`).toBe(true);
    }
  });

  test.each(IDS)("%s da się przejść bez trafienia z każdego tyknięcia cyklu", (id) => {
    const cycle = cycleOf(id);
    for (const z of alone(id).zones) expect(cycle % z.cycle).toBe(0);
    for (let offset = 0; offset < cycle; offset++) expect(passable(alone(id, offset)), `offset ${offset}`).toBe(true);
  });
});

describe("Wyścig kurczaków: tor", () => {
  const ids = (t: Track) => t.sections.map((s) => s.id);

  test("to samo ziarno daje ten sam tor, inne zwykle inny, a tor przeżywa zapis JSON", () => {
    const track = createTrack(createRng(7), 3, "brama");
    expect(createTrack(createRng(7), 3, "brama")).toEqual(track);
    expect(JSON.parse(JSON.stringify(track))).toEqual(track);
    expect(new Set(Array.from({ length: 50 }, (_, seed) => JSON.stringify(createTrack(createRng(seed), 3, "brama")))).size).toBe(50);
  });

  test("30 j. startu, pięć różnych odcinków, podany finał i meta na 810 j.", () => {
    for (let seed = 0; seed < 200; seed++) {
      const track = createTrack(createRng(seed), 5, "wielki-mlot");
      const list = ids(track);
      expect(list).toHaveLength(6);
      expect(list[5]).toBe("wielki-mlot");
      expect(new Set(list.slice(0, 5)).size).toBe(5);
      for (const id of list.slice(0, 5)) expect(id in SECTIONS).toBe(true);
      for (const { id, offset } of track.sections) {
        expect(Number.isInteger(offset)).toBe(true);
        expect(offset >= 0 && offset < cycleOf(id)).toBe(true);
      }
      const c = courseOf(track);
      expect(c.length).toBe(810_000);
      expect(Math.min(...c.zones.map((z) => z.at))).toBeGreaterThanOrEqual(START);
    }
  });

  test("gonitwy 1 i 2 są bez Dwupasmówki i Taśmociągu, od trzeciej zdarza się wszystko", () => {
    const seen = (heat: number) => new Set(Array.from({ length: 100 }, (_, seed) => ids(createTrack(createRng(seed), heat, "brama")).slice(0, 5)).flat());
    expect([...HARD_SECTIONS].sort()).toEqual(["dwupasmowka", "tasmociag"]);
    for (const heat of [1, 2]) for (const id of HARD_SECTIONS) expect(seen(heat).has(id)).toBe(false);
    for (const heat of [3, 4, 5]) expect(seen(heat).size).toBe(7);
  });

  test("druga strefa Dwóch młotów jest przesunięta o 55 tyknięć, odcinek stoi za startem", () => {
    const { zones } = courseOf({ sections: [{ id: "mlot", offset: 3 }, { id: "dwa-mloty", offset: 10 }] });
    expect(zones.map((z) => [z.at, z.offset])).toEqual([[100_000, 3], [205_000, 10], [250_000, 65]]);
  });
});

import { describe, expect, test } from "vitest";
import { createRng } from "./core.ts";
import {
  createRun, createTrack, HEATS, isRunInput, jumpLength, livePosition, liveValue, MAX_CHANGES, MAX_CHARGE, type Move, PACE, replayRun, REVEAL_SECONDS, type Run, RUN_SECONDS, RUN_TICKS, SHORT_HEATS, type State, stepRun, STUN,
  type View, wyscigKurczakow as game,
} from "./wyscig-kurczakow.ts";
import { CUP_ID } from "./turniej.ts";
import { type Course, courseOf, cycleOf, LEVELS, logAt, SECTIONS, type Track } from "./wyscigTrack.ts";

// Testy napisane przed implementacją. Ustalają zasady biegu (ZASADY-GIER.md §17). Oczekiwane liczby są policzone ze wzorów, nie odczytane z symulacji.
// Ruch:
// - kurczak sam rozpędza się do tempa, trzymanie hamuje do zera i ładuje skok, puszczenie wybija na 12 j. + 0,55 j. za punkt,
// - w powietrzu palec nic nie zmienia, trzymany przy lądowaniu od razu ładuje,
// - meta w tyknięciu t to czas t + 1, po 2700 tyknięciach koniec.
// Przeszkody:
// - woda, przerwa i płotek trafiają tylko na ziemi, młot także w locie, a kłoda wiezie,
// - trampolina wybija każdego, kto jej dotknie, most wali się za tym, kto na niego wszedł,
// - wpadka: powrót na suche miejsce, 45 tyknięć ogłuszenia, seria od zera.
// Seria: czyste lądowanie i ziarno dają stopień, najwyżej pięć, długość skoku się nie zmienia.
// Partia:
// - 2-6 graczy, pięć gonitw (w Igrzyskach trzy), po każdej tabela, koniec dopiero po komplecie „Dalej” z ostatniej,
// - serwer sam liczy wynik z zapisu palca; punkt za każdego ściśle gorszego, w ostatniej gonitwie dwa,
// - przy równych punktach mniejsza suma czasów, potem wspólne miejsce; remis na szczycie bez zwycięzcy,
// - pass tylko z zegara, cudzy wynik nie odnawia terminu, następny tor powstaje dopiero przy wejściu w gonitwę.
// Zapis palca i tor: krok po kroku i z listy to samo, zła lista odpada, ziarno losowania ustala tor, wszystko da się przejść.

const course = (over: Partial<Course> = {}): Course => ({ length: 1_000_000, waters: [], logs: [], fences: [], hammers: [], pads: [], grains: [], bridge: null, ...over });
const runAt = (c: Course, over: Partial<Run> = {}): Run => ({ ...createRun(c), v: PACE, ...over });
function steps(run: Run, n: number, hold: boolean): Run {
  for (let i = 0; i < n; i++) stepRun(run, hold);
  return run;
}
/** Skok z miejsca `x` z ładunkiem `charge`; zwraca stan w tyknięciu lądowania. */
function jump(c: Course, x: number, charge: number, over: Partial<Run> = {}): Run {
  const run = runAt(c, { x, charge, v: 0, ...over });
  stepRun(run, false);
  while (run.air) stepRun(run, false);
  return run;
}

describe("Wyścig kurczaków: ruch", () => {
  test("kurczak sam rozpędza się do tempa 650", () => {
    const run = steps(createRun(course()), 16, false);
    expect([run.v, run.x]).toEqual([640, (40 * 16 * 17) / 2]);
    expect(stepRun(run, false).v).toBe(650);
    expect(steps(run, 10, false).v).toBe(650);
  });

  test("przykuc hamuje do zera i ładuje najwyżej 40", () => {
    const run = steps(runAt(course()), 21, true);
    expect([run.v, run.charge, run.x]).toEqual([20, 21, 21 * 650 - (30 * 21 * 22) / 2]);
    steps(run, 60, true);
    expect([run.v, run.charge]).toEqual([0, MAX_CHARGE]);
  });

  test("skok: 12 j. i 0,55 j. za punkt ładunku, w tempie kurczaka", () => {
    expect([jumpLength(1), jumpLength(10), jumpLength(40)]).toEqual([12_550, 17_500, 34_000]);
    const run = runAt(course(), { x: 100_000, charge: 10, v: 0 });
    steps(run, 26, false);
    expect(run.air).not.toBeNull();
    expect(stepRun(run, false)).toMatchObject({ x: 117_500, air: null, charge: 0, v: 650 });
  });

  test("w powietrzu palec nic nie zmienia, a trzymany po lądowaniu ładuje następny skok", () => {
    const run = runAt(course(), { charge: 10, v: 0 });
    stepRun(run, false);
    steps(run, 26, true);
    expect(run).toMatchObject({ x: 17_500, air: null, charge: 0 });
    expect(stepRun(run, true).charge).toBe(1);
  });
});

describe("Wyścig kurczaków: przeszkody", () => {
  const river = course({ waters: [{ from: 40_000, to: 56_000, back: 24_000 }] });

  test("woda: na brzegu sucho, tysięczna dalej wpadka i powrót z ogłuszeniem", () => {
    expect(stepRun(runAt(river, { x: 39_000 }), false)).toMatchObject({ x: 39_650, hits: 0 });
    expect(stepRun(runAt(river, { x: 39_350, streak: 3 }), false)).toMatchObject({ x: 24_000, v: 0, hits: 1, stun: STUN, streak: 0, event: { type: "hit", kind: "water" } });
  });

  test("ogłuszony stoi 45 tyknięć i nie ładuje, potem rusza sam", () => {
    expect(STUN).toBe(45);
    const run = steps(runAt(river, { x: 24_000, v: 0, stun: STUN }), 45, true);
    expect(run).toMatchObject({ x: 24_000, charge: 0, stun: 0 });
    expect(stepRun(run, false).v).toBe(40);
  });

  test("czyste lądowanie za wodą daje serię, dalekie nie, za krótkie to wpadka", () => {
    expect(jump(river, 39_000, 10)).toMatchObject({ x: 56_500, streak: 1, event: { type: "clean" } });
    expect(jump(river, 39_000, 40)).toMatchObject({ x: 73_000, streak: 0, event: { type: "land" } });
    expect(jump(river, 39_000, 8)).toMatchObject({ x: 24_000, hits: 1 });
  });

  test("lądowanie w czystym pasie bez przeskoczenia wody niczego nie daje", () => {
    expect(jump(course({ waters: [{ from: 40_000, to: 56_000, back: 24_000 }] }), 57_000, 1).streak).toBe(0);
  });

  const logs = course({ waters: [{ from: 35_000, to: 105_000, back: 20_000 }], logs: [{ at: 54_000, half: 8000, sway: 6000, cycle: 240, offset: 0 }] });

  test("kłoda pływa równo tam i z powrotem", () => {
    const [log] = logs.logs;
    expect([0, 60, 120, 180, 240].map((t) => logAt(log, t))).toEqual([48_000, 54_000, 60_000, 54_000, 48_000]);
  });

  test("kłoda wiezie, nie da się na niej biec, a skoczyć można zawsze", () => {
    // Lądowanie w tyknięciu 59, gdy kłoda stoi na 53,9.
    const run = runAt(logs, { x: 36_000, charge: 10, v: 0, tick: 33 });
    stepRun(run, false);
    while (run.air) stepRun(run, false);
    expect(run).toMatchObject({ tick: 60, x: 53_500, hits: 0, log: 0, streak: 1 });
    steps(run, 60, false);
    expect(run.x).toBe(53_500 + logAt(logs.logs[0], 119) - logAt(logs.logs[0], 59));
    steps(run, 20, true);
    expect(run.charge).toBe(20);
    expect(stepRun(run, false).air).not.toBeNull();
  });

  test("obok kłody jest woda", () => {
    expect(jump(logs, 34_500, 1, { tick: 100 })).toMatchObject({ hits: 1, x: 20_000 });
  });

  const fence = course({ fences: [{ at: 40_000, depth: 2000, back: 28_000 }] });

  test("płotek trafia na ziemi, w locie nie, a krótki skok za niego jest czysty", () => {
    expect(steps(runAt(fence, { x: 30_000 }), 13, false)).toMatchObject({ x: 28_000, hits: 1 });
    expect(jump(fence, 34_000, 1)).toMatchObject({ x: 46_550, hits: 0, streak: 1 });
    expect(jump(fence, 30_000, 1)).toMatchObject({ x: 28_000, hits: 1 });
  });

  const hammer = course({ hammers: [{ at: 70_000, depth: 10_000, cycle: 120, closed: 60, offset: 0, back: 55_000 }] });

  test("młot: zamknięty do tyknięcia 59, zetknięcie nie trafia, lot nie chroni", () => {
    expect(stepRun(runAt(hammer, { x: 67_000, v: 0, tick: 59 }), true).hits).toBe(0);
    expect(stepRun(runAt(hammer, { x: 67_001, v: 0, tick: 59 }), true)).toMatchObject({ hits: 1, x: 55_000 });
    expect(stepRun(runAt(hammer, { x: 67_001, v: 0, tick: 60 }), true).hits).toBe(0);
    expect(jump(hammer, 66_000, 20, { tick: 30 })).toMatchObject({ hits: 1, x: 55_000, air: null });
    expect(jump(hammer, 66_000, 13, { tick: 60 })).toMatchObject({ hits: 0, x: 85_150, streak: 1 });
  });

  const pad = course({ pads: [{ at: 46_000, half: 6000 }], waters: [{ from: 52_000, to: 108_000, back: 24_000 }] });

  test("trampolina wybija każdego na 72 j., a serię daje tylko lądowanie w środku", () => {
    const run = runAt(pad, { x: 28_500, charge: 10, v: 0 });
    steps(run, 27, false);
    expect(run).toMatchObject({ x: 46_000, streak: 1, event: { type: "bounce", clean: true } });
    steps(run, 71, false);
    expect(run.air).not.toBeNull();
    expect(stepRun(run, false)).toMatchObject({ x: 118_000, air: null, hits: 0 });
    const running = steps(runAt(pad, { x: 39_000 }), 2, false);
    expect(running).toMatchObject({ x: 40_300, streak: 0, event: { type: "bounce", clean: false } });
    expect(steps(running, 72, false)).toMatchObject({ x: 112_300, air: null, hits: 0 });
    // Ładowanie na trampolinie też wybija, a ładunek przepada.
    expect(steps(runAt(pad, { x: 39_600, charge: 5 }), 1, true)).toMatchObject({ charge: 0, event: { type: "bounce", clean: false } });
    const edge = runAt(pad, { x: 33_000, charge: 10, v: 0 });
    steps(edge, 27, false);
    expect(edge).toMatchObject({ x: 50_500, streak: 0, event: { type: "bounce", clean: false } });
  });

  test("ziarno zbiera kurczak na ziemi, raz na gonitwę", () => {
    const c = course({ grains: [20_000] });
    const run = steps(runAt(c, { x: 18_000 }), 1, false);
    expect(run).toMatchObject({ streak: 1, event: { type: "grain" } });
    expect(steps(run, 10, false).streak).toBe(1);
    run.x = 18_000;
    expect(steps(run, 5, false).streak).toBe(1);
    expect(jump(c, 10_000, 10).streak).toBe(0);
  });

  test("seria przyspiesza bieg o 40 za stopień, najwyżej do 850, a skoku nie wydłuża", () => {
    expect(steps(runAt(course(), { streak: 5 }), 20, false).v).toBe(850);
    expect(jump(course(), 0, 10, { streak: 5 }).x).toBe(17_500);
    expect(jump(river, 39_000, 10, { streak: 5 }).streak).toBe(5);
  });
});

describe("Wyścig kurczaków: walący się most", () => {
  const c = course({ bridge: { from: 20_000, to: 160_000, back: 10_000 } });

  test("zawał rusza dopiero po wejściu, 12 j. za początkiem, i robi 0,45 j. na tyknięcie", () => {
    const run = runAt(c, { x: 19_000 });
    expect(stepRun(run, false).front).toBeNull();
    expect(stepRun(run, false).front).toBe(8450);
    expect(steps(run, 10, false).front).toBe(12_950);
  });

  test("kto czeka, tego zawał dogania: powrót przed most i nowy zawał", () => {
    const run = runAt(c, { x: 20_000, v: 0 });
    while (!run.hits) stepRun(run, true);
    expect(run).toMatchObject({ x: 10_000, front: null, event: { type: "hit", kind: "bridge" } });
    expect(run.tick).toBe(27);
  });

  test("w locie zawał nie szkodzi, za mostem też nie", () => {
    const run = runAt(c, { x: 100_000, charge: 40, v: 0, front: 110_000 });
    expect(steps(run, 20, false).hits).toBe(0);
    expect(steps(runAt(c, { x: 161_000, v: 0, front: 159_900 }), 30, true)).toMatchObject({ hits: 0, front: 160_000 });
  });
});

describe("Wyścig kurczaków: meta i koniec czasu", () => {
  test("meta w tyknięciu t to czas t + 1, potem nic się nie zmienia", () => {
    const run = stepRun(runAt(course({ length: 100_000 }), { tick: 500, x: 99_350 }), false);
    expect(run).toMatchObject({ finish: 501, x: 100_000 });
    const before = structuredClone(run);
    expect(steps(run, 10, true)).toEqual(before);
  });

  test("tyknięcie 2699 jest ostatnie", () => {
    expect(stepRun(runAt(course({ length: 100_000 }), { tick: RUN_TICKS - 1, x: 99_500 }), false).finish).toBe(RUN_TICKS);
    const late = runAt(course({ length: 100_000 }), { tick: RUN_TICKS - 1, x: 99_000 });
    expect(steps(late, 2, false)).toMatchObject({ tick: RUN_TICKS, finish: null, x: 99_650 });
  });
});

describe("Wyścig kurczaków: zapis palca", () => {
  test("bieg krok po kroku i bieg z listy zmian dają ten sam stan, a tor się nie zmienia", () => {
    const rng = createRng(29);
    for (let seed = 1; seed <= 20; seed++) {
      const c = courseOf(createTrack(createRng(seed), 1 + (seed % 5)));
      const before = structuredClone(c);
      const input: number[] = [];
      const live = createRun(c);
      let hold = false;
      for (let t = 0; t < RUN_TICKS; t++) {
        if (rng() < 0.05) {
          hold = !hold;
          input.push(t);
        }
        stepRun(live, hold);
      }
      expect(isRunInput(input)).toBe(true);
      expect(replayRun(c, Object.freeze(input))).toEqual(live);
      expect(c).toEqual(before);
      expect(Number.isInteger(live.x)).toBe(true);
    }
  });

  test("lista: rosnąca, całkowita, od 0 do 2699, najwyżej 800 pozycji", () => {
    for (const good of [[], [0], [0, 1, 2699], Array.from({ length: MAX_CHANGES }, (_, i) => i)]) expect(isRunInput(good)).toBe(true);
    const bad: unknown[] = [[-1], [2700], [5, 5], [5, 4], [1.5], [NaN], ["1"], [null], "0", null, undefined, { 0: 1 }, Array.from({ length: MAX_CHANGES + 1 }, (_, i) => i)];
    for (const input of bad) expect(isRunInput(input), JSON.stringify(input)).toBe(false);
  });
});

const alone = (id: string, level: number, offset = 0): Course => courseOf({ sections: [{ id, level, offset }] }, 0);
const CASES = Object.keys(SECTIONS).flatMap((id) => Array.from({ length: LEVELS }, (_, level) => [id, level] as const));

const copy = (run: Run): Run => ({ ...run, air: run.air && { ...run.air }, eaten: [...run.eaten] });

/**
 * Szuka przejścia bez wpadki całymi skokami: ile biec, ile trzymać. Zwraca zapis palca, a gdy się nie da, null.
 * Znaleziona droga jest prawdziwa, bo liczy ją `stepRun`.
 */
function solve(c: Course): number[] | null {
  const seen = new Set<string>();
  const search = (start: Run, input: number[]): number[] | null => {
    const key = `${start.tick}:${start.x}`;
    if (seen.has(key) || start.tick > 2600) return null;
    seen.add(key);
    // Na kłodzie bieg to czekanie, więc wystarczy trzymać.
    for (const running = copy(start); running.tick - start.tick < 240; stepRun(running, false)) {
      if (running.finish !== null) return input;
      if (running.hits) return null;
      if ((running.tick - start.tick) % 2) continue;
      const holding = copy(running);
      for (let hold = 1; hold <= 160; hold++) {
        if (stepRun(holding, true).hits) break;
        if (hold % 3 !== 1) continue;
        const flying = copy(holding);
        do stepRun(flying, false);
        while (flying.air && flying.finish === null);
        if (flying.hits) continue;
        const pressed = [...input, running.tick, holding.tick];
        if (flying.finish !== null) return pressed;
        const rest = flying.x > start.x + 5000 ? search(flying, pressed) : null;
        if (rest) return rest;
      }
    }
    return null;
  };
  return search(createRun(c), []);
}
const passable = (c: Course) => solve(c) !== null;

describe("Wyścig kurczaków: dane odcinków", () => {
  test("pięć odcinków i most, po trzy poziomy", () => {
    expect(Object.keys(SECTIONS).sort()).toEqual(["klody", "mlot", "most", "plotki", "rzeka", "trampolina"]);
    expect(LEVELS).toBe(3);
  });

  test.each(CASES)("%s, poziom %i: miejsca powrotu są suche i wolne", (id, level) => {
    const c = alone(id, level);
    const backs = [...c.waters, ...c.fences, ...c.hammers, ...(c.bridge ? [c.bridge] : [])].map((o) => o.back);
    for (const back of backs) {
      expect(back).toBeGreaterThanOrEqual(3000);
      for (const w of c.waters) expect(back < w.from || back >= w.to).toBe(true);
      for (const f of c.fences) expect(back <= f.at - 2000 || back >= f.at + f.depth + 2000).toBe(true);
      for (const h of c.hammers) expect(back + 3000 <= h.at || back - 3000 >= h.at + h.depth).toBe(true);
      for (const p of c.pads) expect(Math.abs(back - p.at)).toBeGreaterThan(p.half);
    }
  });

  test.each(CASES)("%s, poziom %i: da się przejść bez wpadki w każdej chwili cyklu", (id, level) => {
    for (let offset = 0; offset < cycleOf(id); offset++) expect(passable(alone(id, level, offset)), `offset ${offset}`).toBe(true);
  });

  test("trampolina nie ma ślepej uliczki: bez skoku zawsze się przechodzi, a za nią od razu jest woda", () => {
    for (let level = 0; level < LEVELS; level++) {
      const c = alone("trampolina", level);
      expect(c.waters[0].from).toBe(c.pads[0].at + c.pads[0].half);
      const run = { ...createRun(c), x: c.waters[0].back };
      while (run.finish === null && !run.hits) stepRun(run, false);
      expect(run.hits).toBe(0);
    }
  });

  test("wody za trampoliną nie da się przeskoczyć zwykłym skokiem", () => {
    for (let level = 0; level < LEVELS; level++) for (const w of alone("trampolina", level).waters) expect(w.to - w.from).toBeGreaterThan(jumpLength(MAX_CHARGE));
  });
});

describe("Wyścig kurczaków: tor", () => {
  test("to samo ziarno daje ten sam tor, a tor przeżywa zapis JSON", () => {
    const track = createTrack(createRng(7), 4);
    expect(createTrack(createRng(7), 4)).toEqual(track);
    expect(JSON.parse(JSON.stringify(track))).toEqual(track);
  });

  test("wszystkie pięć odcinków w różnej kolejności, most na końcu, meta na 840 j.", () => {
    const orders = new Set<string>();
    for (let seed = 0; seed < 200; seed++) {
      const { sections } = createTrack(createRng(seed), 5);
      const ids = sections.map((s) => s.id);
      expect(ids).toHaveLength(6);
      expect(new Set(ids).size).toBe(6);
      expect(ids[5]).toBe("most");
      for (const s of sections) expect(Number.isInteger(s.offset) && s.offset >= 0 && s.offset < cycleOf(s.id)).toBe(true);
      expect(courseOf({ sections }).length).toBe(840_000);
      orders.add(ids.join());
    }
    expect(orders.size).toBeGreaterThan(60);
  });

  test("poziom rośnie z gonitwą", () => {
    const levels = (heat: number) => [...new Set(Array.from({ length: 60 }, (_, seed) => (createTrack(createRng(seed), heat) as Track).sections.map((s) => s.level)).flat())].sort();
    expect([1, 2, 3, 4, 5].map(levels)).toEqual([[0], [0, 1], [1], [1, 2], [2]]);
  });
});

describe("Wyścig kurczaków: partia", () => {
  const A = "ania";
  const B = "bartek";
  const C = "celina";
  const SIX = ["p1", "p2", "p3", "p4", "p5", "p6"];
  const rng = createRng(1);
  const fresh = (players = [A, B, C], mode?: string) => game.setup(players, createRng(5), mode);
  function send(state: State, player: string, move: Move, source: "client" | "timeout" = "client"): State {
    expect(game.validateMove(state, player, move, { source }), `${player}: ${move.type}`).toBe(true);
    return game.applyMove(state, player, move, rng);
  }
  const stamp = ({ nonce, heat }: State) => ({ nonce, heat });
  const result = (state: State, player: string, input: number[]) => send(state, player, { type: "result", input, ...stamp(state) });
  const pass = (state: State, player: string) => send(state, player, { type: "pass", ...stamp(state) }, "timeout");
  const next = (state: State) => state.players.reduce((s, p) => send(s, p, { type: "next", ...stamp(state) }), state);
  /** Zapis, który dobiega do mety na tym torze; `stand` stoi na starcie, `fall` wpada w pierwszą przeszkodę bez końca. */
  const finishing = (state: State) => solve(courseOf(state.track))!;
  const STAND = [0];
  const heat = (state: State, ...inputs: (number[] | null)[]) => state.players.reduce((s, p, i) => (inputs[i] ? result(s, p, inputs[i]) : pass(s, p)), state);
  const total = (state: State) => (game.playerView(state, A) as View).total;

  test("pięć gonitw, w Igrzyskach trzy, na torach 1, 3 i 5", () => {
    expect([HEATS, SHORT_HEATS]).toEqual([5, 3]);
    expect(fresh().heats).toBe(5);
    let short = fresh([A, B], CUP_ID);
    expect(short.heats).toBe(3);
    const levels = [short.track.sections[0].level];
    for (let i = 0; i < 2; i++) {
      short = next(heat(short, STAND, STAND));
      levels.push(short.track.sections[0].level);
    }
    expect(levels).toEqual([0, 1, 2]);
    expect(next(heat(short, STAND, STAND)).phase).toBe("over");
  });

  test("serwer liczy wynik z zapisu: meta, odległość i wpadki, a zapisu w stanie nie ma", () => {
    const state = fresh();
    const input = finishing(state);
    const run = replayRun(courseOf(state.track), input);
    const after = result(state, A, input);
    expect(after.results[A]).toEqual({ finish: run.finish, x: 840_000, hits: 0 });
    expect(JSON.stringify(after)).not.toContain("input");
    expect(result(after, B, STAND).results[B]).toEqual({ finish: null, x: 0, hits: 0 });
  });

  test("punkt za każdego ściśle gorszego: meta przed odległością, równe wyniki to to samo miejsce", () => {
    const state = heat(fresh(), finishing(fresh()), STAND, []);
    expect(state.phase).toBe("reveal");
    // Bez palca kurczak wbiega w pierwszą przeszkodę, więc jest dalej niż ten, kto stoi.
    expect(total(state)).toEqual({ [A]: 2, [B]: 0, [C]: 1 });
    expect(total(heat(fresh(), finishing(fresh()), STAND, STAND))).toEqual({ [A]: 2, [B]: 0, [C]: 0 });
  });

  test("ostatnia gonitwa liczy się podwójnie", () => {
    let state = fresh();
    for (let i = 1; i < HEATS; i++) state = next(heat(state, STAND, STAND, STAND));
    expect(state.heat).toBe(HEATS);
    state = heat(state, finishing(state), [], STAND);
    expect(total(state)).toEqual({ [A]: 4, [B]: 2, [C]: 0 });
    expect(game.isOver(state)).toBeNull();
    state = next(state);
    expect(game.isOver(state)).toMatchObject({ winner: A, ranking: [A, B, C] });
    expect(game.waitingFor(state)).toEqual([]);
  });

  test("przy równych punktach rozstrzyga suma czasów, pełny remis nie ma zwycięzcy", () => {
    let state = fresh([A, B], CUP_ID);
    // A wygrywa dwie pierwsze (2 pkt) z metą, B ostatnią, podwójną, bez mety: 2:2, mniejszą sumę czasów ma A.
    for (let i = 0; i < 2; i++) state = next(heat(state, finishing(state), STAND));
    state = next(heat(state, STAND, []));
    expect(total(state)).toEqual({ [A]: 2, [B]: 2 });
    expect(game.isOver(state)?.winner).toBe(A);
    let tie = fresh();
    for (let i = 0; i < HEATS; i++) tie = next(heat(tie, STAND, STAND, STAND));
    expect(game.isOver(tie)?.winner).toBeUndefined();
    expect(game.places!(tie)).toEqual({ [A]: 1, [B]: 1, [C]: 1 });
  });

  test("dwoje i sześcioro graczy: waitingFor kurczy się po kolei, cudzy wynik nie zmienia klucza zegara", () => {
    for (const players of [[A, B], SIX]) {
      let state = fresh(players);
      const { key, seconds } = game.turn!(state);
      expect(seconds).toBe(RUN_SECONDS);
      players.forEach((p, i) => {
        expect(game.waitingFor(state)).toEqual(players.slice(i));
        expect(game.turn!(state).key).toBe(key);
        state = result(state, p, STAND);
      });
      expect(game.turn!(state)).toEqual({ key: `${state.nonce}:1:reveal`, seconds: REVEAL_SECONDS });
      expect(game.waitingFor(state)).toEqual(players);
    }
  });

  test("drugi wynik, zła gonitwa, zły nonce, zła faza, obcy i zepsuty zapis odpadają", () => {
    const state = result(fresh(), A, STAND);
    const ok = { type: "result", input: STAND, ...stamp(state) } as const;
    const bad = (player: string, move: object) => expect(game.validateMove(state, player, move as Move), JSON.stringify(move)).toBe(false);
    bad(A, ok);
    bad("obcy", ok);
    bad("", ok);
    bad(B, { ...ok, heat: 2 });
    bad(B, { ...ok, nonce: state.nonce + 1 });
    bad(B, { type: "next", ...stamp(state) });
    bad(B, { type: "pass", ...stamp(state) });
    for (const input of [[5, 5], [-1], [2700], [1.5], Array.from({ length: MAX_CHANGES + 1 }, (_, i) => i)]) {
      bad(B, { ...ok, input });
      expect(game.moveSchema.safeParse({ ...ok, input }).success && game.validateMove(state, B, { ...ok, input })).toBe(false);
    }
    expect(game.validateMove(state, B, ok)).toBe(true);
    const revealed = heat(fresh(), STAND, STAND, STAND);
    expect(game.validateMove(revealed, A, { type: "result", input: STAND, ...stamp(revealed) })).toBe(false);
  });

  test("po limicie każdy brakujący dostaje odległość 0, a kilka limitów naraz nie zahacza o następną gonitwę", () => {
    const state = result(fresh(SIX), "p1", []);
    let after = state;
    for (const p of game.waitingFor(state)) {
      const move = game.timeoutMove!(after, p, rng);
      expect(move.type).toBe("pass");
      expect(game.validateMove(after, p, move)).toBe(false);
      after = send(after, p, move, "timeout");
    }
    expect(after).toMatchObject({ phase: "reveal", heat: 1 });
    expect(after.results.p2).toEqual({ finish: null, x: 0, hits: 0 });
    for (const p of game.waitingFor(after)) after = send(after, p, game.timeoutMove!(after, p, rng), "timeout");
    expect(after).toMatchObject({ phase: "run", heat: 2, results: {}, ready: [] });
  });

  test("wszyscy i obserwator mają ten sam widok, a ruch nie zmienia poprzedniego stanu", () => {
    const state = heat(fresh(), STAND, [], STAND);
    expect(game.playerView(state, "")).toEqual(game.playerView(state, A));
    const before = structuredClone(state);
    next(state);
    expect(state).toEqual(before);
  });

  test("położenie na żywo: gonitwa i połówki jednostki w jednej liczbie 0-9999", () => {
    expect(liveValue(1, 0)).toBe(0);
    expect(liveValue(3, 412_300)).toBe(4825);
    expect(livePosition(4825)).toEqual({ heat: 3, x: 412_500 });
    expect(liveValue(5, 5_000_000)).toBe(9999);
  });
});

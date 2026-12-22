import { describe, expect, test } from "vitest";
import { createRng } from "./core.ts";
import {
  discard,
  fits,
  fitsAnywhere,
  isEnded,
  klocki as game,
  type Move,
  place,
  replay,
  type ShapeId,
  SHAPES,
  SIZE,
  STAGES,
  STARS,
  stars,
  start,
  type State,
  type Step,
  type Trial,
  TRIAL_MS,
  type View,
} from "./klocki.ts";

// Testy napisane przed implementacją. Ustalają zasady:
// - 1-6 graczy dostaje tę samą kolejkę: zawsze te same 48 klocków (180 pól) w trzech etapach po 16, tasowanych osobno,
// - plansza 7×7, klocek kładzie się cały na wolnych polach, bez obracania i spadania,
// - pełne rzędy i kolumny znikają razem; 1 pkt za pole i 10·n² za n linii naraz,
// - taca ma 3 miejsca, w zużyte wchodzi następny klocek z kolejki; jedno odrzucenie na partię za 0 pkt,
// - koniec: zużyty zestaw albo nic się nie mieści i nie ma już odrzucenia; po końcu nie ma kroków,
// - klient oddaje listę kroków [miejsce, x, y], serwer odtwarza ją całą i sam liczy wynik; jeden zły krok odrzuca listę,
// - gwiazdki to stałe progi punktów (100, 200, 300, 420, 550), nie wpływają na ranking,
// - ranking: więcej punktów wyżej, przy równych mniej pól na planszy; zwycięzca tylko przy 2+ graczach i bez remisu.

const A = "ania";
const B = "bartek";
const C = "celina";

const fresh = (players = [A, B], seed = 1) => game.setup(players, createRng(seed));
const accepts = (s: State, player: string, move: unknown) => {
  const parsed = game.moveSchema.safeParse(move);
  return parsed.success && game.validateMove(s, player, parsed.data);
};
function send(s: State, player: string, moves: Step[]): State {
  const move: Move = { type: "result", moves };
  expect(accepts(s, player, move), `${player} oddaje wynik`).toBe(true);
  return game.applyMove(s, player, move, createRng(1));
}

/** Plansza z rysunku: „#” zajęte, brakujące rzędy puste. Bit x to kolumna x. */
const board = (...rows: string[]) => Array.from({ length: SIZE }, (_, y) => [...(rows[y] ?? "")].reduce((mask, c, x) => (c === "#" ? mask | (1 << x) : mask), 0));
const EMPTY = board();
const trial = (queue: ShapeId[], rows: string[] = [], over: Partial<Trial> = {}): Trial => ({ ...start(queue), board: board(...rows), ...over });
const ok = (t: Trial | null): Trial => {
  expect(t, "krok dozwolony").not.toBeNull();
  return t!;
};
const cells = (ids: readonly ShapeId[]) => ids.reduce((sum, id) => sum + SHAPES[id].cells.length, 0);

/** Gra pierwszym wolnym miejscem, od góry; gdy nic nie pasuje, odrzuca. Zawsze dochodzi do końca. */
function playFirst(queue: ShapeId[]): Step[] {
  const steps: Step[] = [];
  let t = start(queue);
  while (!isEnded(t)) {
    let step: Step | undefined;
    for (let slot = 0; slot < 3 && !step; slot++) {
      const id = t.tray[slot];
      if (id === null) continue;
      for (let y = 0; y < SIZE && !step; y++) for (let x = 0; x < SIZE && !step; x++) if (fits(t.board, id, x, y)) step = [slot, x, y];
    }
    step ??= [t.tray.findIndex((id) => id !== null), -1, -1];
    t = ok(step[1] < 0 ? discard(t, step[0]) : place(t, ...step));
    steps.push(step);
  }
  return steps;
}

describe("definicja i zestaw", () => {
  test("mini-gra dla 1-6 osób z limitem 300 s, próba trwa 240 s", () => {
    expect([game.id, game.name, game.minPlayers, game.maxPlayers, game.turnSeconds]).toEqual(["klocki", "Klocki", 1, 6, 300]);
    expect(game.live).toEqual({ kind: "score" });
    expect(game.modes).toBeUndefined();
    expect(TRIAL_MS).toBe(240_000);
    expect(300_000).toBeGreaterThanOrEqual(Math.max(1.2 * TRIAL_MS, TRIAL_MS + 10_000));
  });

  test("świeża partia czeka na wszystkich i nie jest skończona", () => {
    const s = fresh([A, B, C]);
    expect(game.waitingFor(s)).toEqual([A, B, C]);
    expect(game.isOver(s)).toBeNull();
    expect(s.results).toEqual({});
  });

  test("48 klocków i 180 pól w etapach po 51, 58 i 71", () => {
    expect(STAGES.map((s) => s.length)).toEqual([16, 16, 16]);
    expect(STAGES.map(cells)).toEqual([51, 58, 71]);
    expect(cells(STAGES.flat())).toBe(180);
  });

  test("kształty zaczynają się w lewym górnym rogu, mają prawdziwe wymiary i są różne", () => {
    const drawn = new Set<string>();
    for (const [id, { cells, width, height }] of Object.entries(SHAPES)) {
      expect(Math.min(...cells.map(([x]) => x)), id).toBe(0);
      expect(Math.min(...cells.map(([, y]) => y)), id).toBe(0);
      expect(Math.max(...cells.map(([x]) => x)) + 1, id).toBe(width);
      expect(Math.max(...cells.map(([, y]) => y)) + 1, id).toBe(height);
      drawn.add(cells.map(String).sort().join("|"));
    }
    expect(drawn.size).toBe(Object.keys(SHAPES).length);
    expect([...new Set(STAGES.flat())].sort()).toEqual(Object.keys(SHAPES).sort());
    expect(SHAPES.c3.cells.map(String).sort()).toEqual(["0,0", "0,1", "1,1"]);
    expect([SHAPES.h4.width, SHAPES.h4.height, SHAPES.v5.width, SHAPES.v5.height]).toEqual([4, 1, 1, 5]);
  });

  test("każda partia ma ten sam zestaw etapami, w innej kolejności; ten sam seed to samo", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const { queue } = fresh([A], seed);
      expect(queue).toHaveLength(48);
      STAGES.forEach((stage, i) => expect(queue.slice(i * 16, i * 16 + 16).sort(), `seed ${seed}, etap ${i + 1}`).toEqual([...stage].sort()));
    }
    expect(fresh([A], 1).queue).not.toEqual(fresh([A], 2).queue);
    expect(fresh([A], 1)).toEqual(fresh([A], 1));
  });
});

describe("położenie", () => {
  test("klocek mieści się do samej krawędzi i ani pola dalej", () => {
    for (const [id, { width, height }] of Object.entries(SHAPES) as [ShapeId, (typeof SHAPES)[ShapeId]][]) {
      const [x, y] = [SIZE - width, SIZE - height];
      for (const [cx, cy] of [[0, 0], [x, 0], [0, y], [x, y]]) expect(fits(EMPTY, id, cx, cy), `${id} ${cx},${cy}`).toBe(true);
      for (const [cx, cy] of [[-1, 0], [0, -1], [x + 1, y], [x, y + 1]]) expect(fits(EMPTY, id, cx, cy), `${id} ${cx},${cy}`).toBe(false);
    }
  });

  test("nie wolno nachodzić na zajęte pole, a puste pole w prostokącie klocka nie przeszkadza", () => {
    const taken = board("#");
    expect(fits(taken, "dot", 0, 0)).toBe(false);
    expect(fits(taken, "q", 0, 0)).toBe(false);
    expect(fits(taken, "c4", 0, 0)).toBe(true); // `.#/##`
  });

  test("daje 1 pkt za pole, wstawia pola i nie zmienia poprzedniej próby", () => {
    const before = trial(["t1", "dot", "dot", "h2"]);
    const copy = structuredClone(before);
    const after = ok(place(before, 0, 2, 3));
    expect(after).toMatchObject({ score: 4, lines: 0, best: 0, used: 1 });
    expect(after.board).toEqual(board("", "", "", "..###", "...#"));
    expect(before).toEqual(copy);
  });

  test("odrzuca nachodzenie, brzeg, ułamek i puste albo nieistniejące miejsce", () => {
    const t = trial(["h2", "dot"], ["#"]);
    expect(place(t, 0, 0, 0)).toBeNull();
    expect(place(t, 0, 6, 1)).toBeNull();
    expect(place(t, 0, 0.5, 1)).toBeNull();
    expect(place(t, 2, 1, 1), "puste miejsce").toBeNull();
    expect(place(t, 3, 1, 1)).toBeNull();
    expect(place(t, -1, 1, 1)).toBeNull();
  });
});

describe("linie", () => {
  test("pełny rząd znika: 10 pkt i pola klocka, reszta planszy stoi (nic nie spada)", () => {
    const after = ok(place(trial(["dot", "q"], ["#", "", "######", "", "", "", ".#"]), 0, 6, 2));
    expect(after).toMatchObject({ score: 11, lines: 1, best: 1 });
    expect(after.board).toEqual(board("#", "", "", "", "", "", ".#"));
  });

  test("pełna kolumna znika tak samo", () => {
    const after = ok(place(trial(["dot", "q"], ["#", "#", "#", "##", "#", "#"]), 0, 0, 6));
    expect(after.score).toBe(11);
    expect(after.board).toEqual(board("", "", "", ".#"));
  });

  test.each([["v2", 2, 42], ["v3", 3, 93], ["v4", 4, 164]] as const)("%s zamyka %i linie naraz", (id, n, points) => {
    const after = ok(place(trial([id, "q"], Array<string>(n).fill("######")), 0, 6, 0));
    expect(after).toMatchObject({ score: points, lines: n, best: n });
    expect(after.board).toEqual(EMPTY);
  });

  test("4 pola zamykające rząd i kolumnę dają 44 pkt i usuwają 13 pól", () => {
    // t1 `###/.#.` na (2, 0): rząd 0 bez kolumn 2-4 i kolumna 3 bez rzędów 0-1.
    const rows = ["##...##", "#", "...#", "...#", "...#", "...#", "...#"];
    const after = ok(place(trial(["t1", "q"], rows), 0, 2, 0));
    expect(after).toMatchObject({ score: 44, lines: 2, best: 2 });
    expect(after.board).toEqual(board("", "#"));
  });

  test("punkty i linie sumują się, a najlepszy ruch zostaje", () => {
    let t = trial(["v2", "dot", "dot"], ["######", "######", "######"]);
    t = ok(place(t, 0, 6, 0));
    t = ok(place(t, 1, 6, 2));
    expect(t).toMatchObject({ score: 53, lines: 3, best: 2 });
  });
});

describe("taca i odrzucenie", () => {
  test("w zużyte miejsce wchodzi następny klocek, pozostałe stoją", () => {
    const t = trial(["dot", "h2", "v2", "h3", "v3"]);
    expect(t.tray).toEqual(["dot", "h2", "v2"]);
    const second = ok(place(t, 1, 0, 0));
    expect(second.tray).toEqual(["dot", "h3", "v2"]);
    expect(ok(place(second, 0, 6, 6)).tray).toEqual(["v3", "h3", "v2"]);
  });

  test("n-te uzupełnienie nie zależy od wyborów", () => {
    const { queue } = fresh();
    for (const slots of [[0, 0, 0, 0], [2, 1, 0, 2]]) {
      let t = start(queue);
      slots.forEach((slot, n) => {
        t = ok(n === 1 ? discard(t, slot) : place(t, slot, ...firstFree(t, slot)));
        expect(t.tray[slot]).toBe(queue[3 + n]);
      });
    }
    function firstFree(t: Trial, slot: number): [number, number] {
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (fits(t.board, t.tray[slot]!, x, y)) return [x, y];
      throw new Error("brak miejsca");
    }
  });

  test("po wyczerpaniu kolejki miejsce zostaje puste", () => {
    expect(ok(place(trial(["dot", "h2", "v2"]), 1, 0, 0)).tray).toEqual(["dot", null, "v2"]);
  });

  test("odrzucenie jest jedno, za 0 pkt, i też uzupełnia tacę", () => {
    const t = ok(discard(trial(["dot", "h2", "v2", "h3"]), 2));
    expect(t).toMatchObject({ tray: ["dot", "h2", "h3"], score: 0, used: 1, discarded: true });
    expect(t.board).toEqual(EMPTY);
    expect(discard(t, 0)).toBeNull();
    expect(discard(trial(["dot"]), 1), "puste miejsce").toBeNull();
    expect(discard(trial(["dot"]), 3)).toBeNull();
  });
});

describe("koniec próby", () => {
  /** Wolne tylko pola po przekątnej: mieści się kropka, nic większego. */
  const DIAGONAL = Array.from({ length: SIZE }, (_, y) => [..."#######"].map((c, x) => (x === y ? "." : c)).join(""));

  test("nic nie pasuje, ale odrzucenie zostało: gra trwa", () => {
    const t = trial(["q", "h2", "v2", "h3"], DIAGONAL);
    expect(t.tray.some((id) => fitsAnywhere(t.board, id!))).toBe(false);
    expect(isEnded(t)).toBe(false);
    expect(isEnded(ok(discard(t, 0))), "następny też nie pasuje").toBe(true);
    expect(isEnded(ok(discard(trial(["q", "h2", "v2", "dot"], DIAGONAL), 0))), "kropka pasuje").toBe(false);
  });

  test("nic nie pasuje i nie ma odrzucenia: koniec i żadnych kroków", () => {
    const t = trial(["q", "h2", "v2", "dot"], DIAGONAL, { discarded: true });
    expect(isEnded(t)).toBe(true);
    expect(isEnded({ ...t, tray: ["q", "dot", "v2"] })).toBe(false);
  });

  test("zużyty zestaw kończy próbę, także odrzuceniem", () => {
    const last = trial(["dot"]);
    expect(isEnded(last)).toBe(false);
    expect(isEnded(ok(place(last, 0, 0, 0)))).toBe(true);
    const done = ok(discard(last, 0));
    expect(isEnded(done)).toBe(true);
    expect(place(done, 0, 0, 0)).toBeNull();
  });
});

describe("lista kroków", () => {
  test("replay zgadza się z grą krok po kroku i jest powtarzalny", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { queue } = fresh([A], seed);
      const steps = playFirst(queue);
      let t = start(queue);
      for (const step of steps) t = ok(step[1] < 0 ? discard(t, step[0]) : place(t, ...step));
      expect(replay(queue, steps)).toEqual(t);
      expect(isEnded(t)).toBe(true);
      expect(replay(queue, [...steps, [0, 0, 0]]), "krok po końcu").toBeNull();
    }
  });

  test("wynik liczy serwer, a stan nie trzyma listy kroków", () => {
    const s = fresh([A]);
    const steps = playFirst(s.queue);
    const t = replay(s.queue, steps)!;
    const after = send(s, A, steps);
    const left = t.board.reduce((sum, row) => sum + [...row.toString(2)].filter((c) => c === "1").length, 0);
    expect(after.results[A]).toEqual({ score: t.score, left, lines: t.lines, best: t.best, used: t.used, board: t.board });
    expect(t.score).toBeGreaterThan(0);
  });

  test("lista może skończyć się wcześniej, pusta daje 0", () => {
    const s = fresh([A]);
    expect(send(s, A, playFirst(s.queue).slice(0, 5)).results[A].used).toBe(5);
    expect(send(s, A, []).results[A]).toEqual({ score: 0, left: 0, lines: 0, best: 0, used: 0, board: EMPTY });
  });

  test("zła lista odpada, a potem dobra nadal przechodzi", () => {
    const s = fresh([A, B]);
    const good = playFirst(s.queue);
    const bad: unknown[] = [
      [[3, 0, 0]],
      [[-1, 0, 0]],
      [[0, 0, 7]],
      [[0, 7, 0]],
      [[0, -1, 2]],
      [[0, 2, -1]],
      [[0, -2, -2]],
      [[0, 0.5, 0]],
      [[0, 0]],
      [[0, 0, 0, 0]],
      [["0", 0, 0]],
      [[0, -1, -1], [0, -1, -1]],
      Array.from({ length: 49 }, () => [0, 0, 0]),
      [...good, [0, 0, 0]],
      "dużo",
      undefined,
    ];
    for (const moves of bad) expect(accepts(s, A, { type: "result", moves }), JSON.stringify(moves)?.slice(0, 60)).toBe(false);
    expect(accepts(s, A, { type: "progress", moves: [] })).toBe(false);
    expect(accepts(s, A, { type: "result", moves: good })).toBe(true);
  });

  test("nachodzenie w środku listy odrzuca całość", () => {
    const s = fresh([A]);
    // Dwa pierwsze klocki w to samo miejsce, od pola, które na pewno zajmuje pierwszy.
    const [cx, cy] = SHAPES[s.queue[0]].cells[0];
    const [dx, dy] = SHAPES[s.queue[1]].cells[0];
    expect(accepts(s, A, { type: "result", moves: [[0, 2, 2], [1, 2 + cx - dx, 2 + cy - dy]] })).toBe(false);
  });

  test("puste miejsce na końcu zestawu odpada", () => {
    expect(replay(["dot", "dot"], [[2, 0, 0]])).toBeNull();
    expect(replay(["dot", "dot"], [[0, 0, 0], [0, 1, 0]])).toBeNull();
  });

  test("drugi wynik i obcy odpadają, także po końcu partii", () => {
    const s = send(fresh([A, B]), A, []);
    expect(accepts(s, A, { type: "result", moves: [] })).toBe(false);
    expect(accepts(s, "obcy", { type: "result", moves: [] })).toBe(false);
    expect(game.waitingFor(s)).toEqual([B]);
    const over = send(s, B, []);
    expect(accepts(over, B, { type: "result", moves: [] })).toBe(false);
    expect(game.waitingFor(over)).toEqual([]);
  });
});

test("gwiazdki: próg wlicza się, pięć to maksimum", () => {
  expect(STARS).toEqual([100, 200, 300, 420, 550]);
  expect([0, 99, 100, 199, 200, 419, 420, 549, 550, 2000].map(stars)).toEqual([0, 0, 1, 1, 2, 3, 4, 4, 5, 5]);
});

describe("ranking", () => {
  const result = (score: number, left: number) => ({ score, left, lines: 0, best: 0, used: 48, board: EMPTY });
  const over = (results: Record<string, [number, number]>): State => ({ ...fresh(Object.keys(results)), results: Object.fromEntries(Object.entries(results).map(([p, r]) => [p, result(...r)])) });

  test("więcej punktów wyżej, każdy może wygrać", () => {
    expect(game.isOver(over({ [A]: [300, 0], [B]: [450, 20], [C]: [200, 0] }))).toEqual({ winner: B, ranking: [B, A, C] });
    expect(game.isOver(over({ [A]: [500, 0], [B]: [450, 20] }))).toMatchObject({ winner: A });
  });

  test("przy równych punktach wygrywa mniej pól na planszy", () => {
    const s = over({ [A]: [450, 12], [B]: [450, 7] });
    expect(game.isOver(s)).toEqual({ winner: B, ranking: [B, A] });
    expect(game.record!.tie!.score(s, B)).toBe(7);
  });

  test("równe punkty i pola to remis bez zwycięzcy", () => {
    const s = over({ [A]: [450, 7], [B]: [450, 7], [C]: [100, 0] });
    expect(game.isOver(s)).toEqual({ ranking: [A, B, C] });
    expect(game.places!(s)).toEqual({ [A]: 1, [B]: 1, [C]: 3 });
  });

  test("solo kończy się bez zwycięzcy", () => {
    expect(game.isOver(send(fresh([A]), A, []))).toEqual({ ranking: [A] });
  });

  test("dwa limity czasu remisują i przegrywają z każdą położoną kropką", () => {
    let s = fresh([A, B, C]);
    for (const p of [A, B]) {
      const move = game.timeoutMove!(s, p, createRng(1));
      expect(move).toEqual({ type: "result", moves: [] });
      s = send(s, p, move.moves);
    }
    s = send(s, C, [[0, 0, 0]]);
    expect(game.places!(s)).toEqual({ [A]: 2, [B]: 2, [C]: 1 });
  });
});

describe("stan", () => {
  test("applyMove nie zmienia starego stanu, a nowy przeżywa JSON", () => {
    const s = fresh([A, B]);
    const copy = structuredClone(s);
    const after = send(s, A, playFirst(s.queue));
    expect(s).toEqual(copy);
    expect(JSON.parse(JSON.stringify(after))).toEqual(after);
  });

  test("obserwator widzi kolejkę i wyniki", () => {
    const s = send(fresh([A, B]), A, []);
    expect(game.playerView(s, "") as View).toEqual(s);
  });
});

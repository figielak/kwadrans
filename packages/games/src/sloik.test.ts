import { describe, expect, test } from "vitest";
import { createRng } from "./core.ts";
import {
  createJar,
  dropFruit,
  isSettled,
  JAR_HEIGHT,
  JAR_WIDTH,
  type Jar,
  MAX_TICKS,
  MIN_GAP,
  type Move,
  QUEUE_LENGTH,
  RADII,
  replay,
  sloik as game,
  type State,
  step,
  type View,
} from "./sloik.ts";

// Testy napisane przed implementacją. Ustalają zasady:
// - 1-6 graczy dostaje tę samą potasowaną kolejkę: zawsze 120 owoców, po 24 z pięciu najmniejszych rodzajów,
// - owoc spada, staje i zostaje w słoiku; dwa jednakowe łączą się w większy, różne nie, połączenia idą łańcuchem, dwa arbuzy znikają,
// - połączenie rodzaju k (od 1) daje k(k+1)/2 punktów, także dla arbuzów,
// - koniec: owoc wystaje ponad brzeg przez 1,5 s, uspokojenie po ostatnim zrzucie albo 300 s,
// - klient oddaje listę zrzutów [x w dziesiątych, tick], wynik liczy serwer, zawsze tak samo,
// - ranking: więcej punktów wyżej, przy równych większy owoc; zwycięzca tylko przy 2+ graczach i bez remisu.

const A = "ania";
const B = "bartek";
const C = "celina";

const fresh = (players = [A, B], seed = 1) => game.setup(players, createRng(seed));
const accepts = (s: State, player: string, move: unknown) => {
  const parsed = game.moveSchema.safeParse(move);
  return parsed.success && game.validateMove(s, player, parsed.data);
};
function send(s: State, player: string, move: Move): State {
  expect(accepts(s, player, move), `${player} oddaje wynik`).toBe(true);
  return game.applyMove(s, player, move, createRng(1));
}

type Fruit = { kind: number; x: number; y: number; r: number };
const fruits = (jar: Jar): Fruit[] => Array.from({ length: jar.n }, (_, i) => ({ kind: jar.kind[i], x: jar.x[i], y: jar.y[i], r: jar.r[i] }));

function run(jar: Jar, ticks: number) {
  for (let i = 0; i < ticks; i++) step(jar);
  return jar;
}
function settle(jar: Jar) {
  for (let i = 0; i < 3000 && !jar.asleep && !jar.over; i++) step(jar);
  expect(jar.asleep || jar.over, "słoik się uspokaja").toBe(true);
  return jar;
}
/** Zrzuca po kolei [rodzaj, x], każdy po uspokojeniu poprzedniego. */
function pile(...drops: [kind: number, x: number][]) {
  const jar = createJar();
  for (const [kind, x] of drops) {
    dropFruit(jar, kind, x * 10);
    settle(jar);
  }
  return jar;
}
/** Zrzuty losowe, ale dozwolone dla tej kolejki. */
function randomDrops(queue: number[], count: number, gap: number, seed = 7): [number, number][] {
  const rng = createRng(seed);
  return queue.slice(0, count).map((kind, i) => [Math.round((RADII[kind] + rng() * (JAR_WIDTH - 2 * RADII[kind])) * 10), i * gap]);
}

describe("definicja i kolejka", () => {
  test("1-6 graczy, limit 360 s ze stałym kluczem, świeża gra trwa", () => {
    const s = fresh();
    expect([game.id, game.name, game.minPlayers, game.maxPlayers, game.turnSeconds]).toEqual(["sloik", "Owocowy słoik", 1, 6, 360]);
    expect(game.turn!(s)).toEqual({ key: "run", seconds: 360 });
    expect(game.live).toEqual({ kind: "score" });
    expect(game.isOver(s)).toBeNull();
    expect(game.waitingFor(s)).toEqual([A, B]);
  });

  test("zawsze 120 owoców, po 24 z pięciu najmniejszych rodzajów, seed zmienia tylko kolejność", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { queue } = fresh([A], seed);
      expect(queue).toHaveLength(QUEUE_LENGTH);
      for (let kind = 0; kind < 5; kind++) expect(queue.filter((k) => k === kind)).toHaveLength(24);
    }
    expect(fresh([A], 1).queue).toEqual(fresh([A], 1).queue);
    expect(fresh([A], 1).queue).not.toEqual(fresh([A], 2).queue);
  });

  test("10 rodzajów, każdy większy od poprzedniego", () => {
    expect(RADII).toHaveLength(10);
    for (let i = 1; i < RADII.length; i++) expect(RADII[i]).toBeGreaterThan(RADII[i - 1]);
  });

  test("zestaw wystarcza na arbuza: połączenie to zawsze dwa razy więcej wiśni", () => {
    const cherries = fresh([A]).queue.reduce((sum, kind) => sum + 2 ** kind, 0);
    expect(cherries).toBeGreaterThan(2 ** (RADII.length - 1) * 1.25);
  });

  test("partia ze starymi rodzajami nie toczy się dalej po wdrożeniu", () => expect(game.stateVersion).toBe(1));
});

describe("fizyka", () => {
  test("jeden owoc spada na dno i staje", () => {
    const [f] = fruits(pile([2, 50]));
    expect(Math.abs(f.x - 50)).toBeLessThan(0.25);
    expect(Math.abs(f.y - RADII[2])).toBeLessThan(0.1);
  });

  test("owoce zostają między ścianami i nad dnem, a w spoczynku nie nachodzą na siebie", () => {
    const { queue } = fresh([A], 3);
    const jar = createJar();
    for (const [i, [x]] of randomDrops(queue, 45, 40).entries()) {
      dropFruit(jar, queue[i], x);
      run(jar, 40);
      for (const f of fruits(jar)) {
        expect(f.x).toBeGreaterThan(0);
        expect(f.x).toBeLessThan(JAR_WIDTH);
        expect(f.y).toBeGreaterThan(0);
      }
    }
    settle(jar);
    const all = fruits(jar);
    for (const [i, a] of all.entries()) {
      for (const b of all.slice(i + 1)) {
        const depth = (a.r + b.r - Math.hypot(a.x - b.x, a.y - b.y)) / Math.min(a.r, b.r);
        expect(depth).toBeLessThan(0.03);
      }
    }
  });

  test("owoce puszczane w tym samym miejscu rozsypują się, a nie stają w wieży", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const { queue } = fresh([A], seed);
      const jar = replay(queue, queue.slice(0, 40).map((_, i): [number, number] => [500, i * 60]));
      expect(jar.over, `seed ${seed}`).toBe(false);
      expect(jar.used).toBe(40);
    }
  });

  test("dwa jednakowe owoce łączą się w następny i dają k(k+1)/2 punktów", () => {
    for (let kind = 0; kind < RADII.length - 1; kind++) {
      const jar = pile([kind, 50], [kind, 50]);
      expect(fruits(jar).map((f) => f.kind)).toEqual([kind + 1]);
      expect(fruits(jar)[0].r).toBe(RADII[kind + 1]);
      expect(jar.score).toBe(((kind + 1) * (kind + 2)) / 2);
      expect(jar.top).toBe(kind + 1);
    }
  });

  test("dwa różne owoce się nie łączą", () => {
    const jar = pile([1, 50], [0, 50]);
    expect(jar.n).toBe(2);
    expect(jar.score).toBe(0);
    expect(jar.top).toBe(0);
  });

  test("łańcuch: dwie wiśnie obok truskawki dają winogrono, razem 4 punkty", () => {
    // Wiśnia w rogu, truskawka tuż obok: nowa truskawka nie ma dokąd się odtoczyć.
    const jar = pile([0, 4], [1, 13.6]);
    dropFruit(jar, 0, 40);
    const chains: number[] = [];
    for (let i = 0; i < 400; i++) {
      step(jar);
      for (const e of jar.events) if (e.type === "merge") chains.push(e.chain);
    }
    expect(chains).toEqual([1, 2]);
    expect(fruits(jar).map((f) => f.kind)).toEqual([2]);
    expect(jar.score).toBe(4);
  });

  test("połączenie nie wystrzeliwuje sąsiadów: w górę najwyżej 40 na sekundę, na boki 80, nic z wnętrza nie wylatuje nad brzeg", () => {
    let up = 0;
    let side = 0;
    const thrown: string[] = [];
    for (let seed = 1; seed <= 12; seed++) {
      const { queue } = fresh([A], seed);
      const drops = randomDrops(queue, 120, 70, seed);
      const jar = createJar();
      const inside = new Set<number>();
      for (let i = 0; !jar.over && jar.tick < 120 * 70; step(jar)) {
        if (drops[i]?.[1] === jar.tick) dropFruit(jar, queue[i], drops[i++][0]);
        for (let k = 0; k < jar.n; k++) {
          up = Math.max(up, jar.vy[k]);
          side = Math.max(side, Math.abs(jar.vx[k]));
          if (jar.y[k] + jar.r[k] < JAR_HEIGHT - 10) inside.add(jar.id[k]);
          else if (inside.has(jar.id[k]) && jar.y[k] - jar.r[k] > JAR_HEIGHT) thrown.push(`${seed}: ${jar.id[k]}`);
        }
      }
    }
    expect(up).toBeLessThanOrEqual(40);
    expect(side).toBeLessThanOrEqual(80);
    expect(thrown).toEqual([]);
  });

  test("dwa arbuzy znikają i dają 55 punktów", () => {
    const jar = pile([9, 50], [9, 50]);
    expect(jar.n).toBe(0);
    expect(jar.score).toBe(55);
  });

  test("trzy stykające się jednakowe: łączą się dwa, trzeci zostaje", () => {
    const jar = pile([3, 10], [3, 80]);
    dropFruit(jar, 3, 100);
    settle(jar);
    expect(fruits(jar).map((f) => f.kind).sort()).toEqual([3, 4]);
  });

  test("przepełnienie: owoc ponad brzegiem przez 1,5 s kończy próbę, w locie nie", () => {
    const jar = createJar();
    // Naprzemienne duże owoce, które nie mają z czym się łączyć.
    for (const [kind, x] of [[9, 30], [8, 74], [7, 25], [6, 65], [5, 85], [9, 45], [8, 50]] as const) {
      dropFruit(jar, kind, x * 10);
      run(jar, 60);
      if (jar.n === 1) expect(jar.over).toBe(false);
    }
    run(jar, 400);
    expect(jar.over).toBe(true);
    const at = jar.tick;
    step(jar);
    expect(jar.tick, "po końcu nic się nie dzieje").toBe(at);
  });
});

describe("odtworzenie", () => {
  const { queue } = fresh([A], 5);

  test("te same zrzuty dają zawsze to samo, a pominięcie spoczynku niczego nie zmienia", () => {
    const drops = randomDrops(queue, 60, 140);
    const a = replay(queue, drops);
    expect(a.score).toBeGreaterThan(0);
    expect(fruits(replay(queue, drops))).toEqual(fruits(a));
    const b = replay(queue, drops, false);
    expect(fruits(b)).toEqual(fruits(a));
    expect([b.score, b.top, b.tick, b.over]).toEqual([a.score, a.top, a.tick, a.over]);
  });

  test("gra na żywo krok po kroku daje ten sam słoik co odtworzenie", () => {
    const drops = randomDrops(queue, 40, 55);
    const jar = createJar();
    let i = 0;
    while (!jar.over && !(i === drops.length && isSettled(jar))) {
      if (drops[i]?.[1] === jar.tick) dropFruit(jar, queue[i], drops[i++][0]);
      step(jar);
    }
    const again = replay(queue, drops);
    expect(fruits(again)).toEqual(fruits(jar));
    expect(again.score).toBe(jar.score);
  });

  test("po ostatnim zrzucie słoik jeszcze się uspokaja", () => {
    const jar = replay([0, 0], [[500, 0], [500, 30]]);
    expect(jar.score).toBe(1);
    expect(jar.asleep).toBe(true);
  });

  test("po 300 s próba się kończy", () => {
    const jar = replay([0, 0], [[500, 0], [500, MAX_TICKS - 1]]);
    expect(jar.tick).toBe(MAX_TICKS);
    expect(jar.score).toBe(0);
  });

  test("zrzuty po przepełnieniu są ignorowane", () => {
    const drops = randomDrops(queue, 120, MIN_GAP, 3).map(([, tick], i): [number, number] => [(JAR_WIDTH - RADII[queue[i]]) * 10, tick]);
    const jar = replay(queue, drops);
    expect(jar.over).toBe(true);
    expect(jar.used).toBeLessThan(120);
    expect(replay(queue, drops.slice(0, jar.used)).score).toBe(jar.score);
  });
});

describe("ruch", () => {
  const s = fresh([A, B], 5);
  const first = s.queue[0];
  const min = RADII[first] * 10;
  const max = (JAR_WIDTH - RADII[first]) * 10;
  const one = (x: number, tick = 0) => ({ type: "result", drops: [[x, tick]] });

  test("x od ściany do ściany dla każdego promienia", () => {
    for (let kind = 0; kind < 5; kind++) {
      const state = { ...s, queue: [kind] };
      expect(accepts(state, A, one(RADII[kind] * 10))).toBe(true);
      expect(accepts(state, A, one((JAR_WIDTH - RADII[kind]) * 10))).toBe(true);
      expect(accepts(state, A, one(RADII[kind] * 10 - 1))).toBe(false);
      expect(accepts(state, A, one((JAR_WIDTH - RADII[kind]) * 10 + 1))).toBe(false);
    }
    expect(min).toBeLessThan(max);
  });

  test("tick 0-17999, kolejne zrzuty co najmniej 30 ticków później", () => {
    expect(accepts(s, A, one(500, MAX_TICKS - 1))).toBe(true);
    expect(accepts(s, A, one(500, MAX_TICKS))).toBe(false);
    expect(accepts(s, A, one(500, -1))).toBe(false);
    const two = (tick: number) => ({ type: "result", drops: [[500, 100], [500, tick]] });
    expect(accepts(s, A, two(100 + MIN_GAP))).toBe(true);
    expect(accepts(s, A, two(99 + MIN_GAP))).toBe(false);
    expect(accepts(s, A, two(50))).toBe(false);
  });

  test("najwyżej 120 zrzutów", () => {
    const drops = (n: number) => ({ type: "result", drops: Array.from({ length: n }, (_, i) => [500, i * 30]) });
    expect(accepts(s, A, drops(120))).toBe(true);
    expect(accepts(s, A, drops(121))).toBe(false);
  });

  test("schemat odrzuca śmieci", () => {
    for (const move of [null, {}, { type: "result" }, { type: "drop", drops: [] }, one(500.5), one(500, 0.5), one(NaN), { type: "result", drops: [[500]] }, { type: "result", drops: [["500", 0]] }]) {
      expect(accepts(s, A, move), JSON.stringify(move)).toBe(false);
    }
  });

  test("obcy, drugi wynik i ruch po końcu są odrzucone", () => {
    expect(accepts(s, "obcy", one(500))).toBe(false);
    const after = send(s, A, { type: "result", drops: [] });
    expect(accepts(after, A, one(500))).toBe(false);
    const over = send(after, B, { type: "result", drops: [] });
    for (const p of [A, B]) expect(accepts(over, p, one(500))).toBe(false);
    expect(game.waitingFor(over)).toEqual([]);
  });

  test("wynik liczy serwer z kolejki, a podany przez klienta nic nie znaczy", () => {
    const drops = randomDrops(s.queue, 50, 60);
    const move = game.moveSchema.parse({ type: "result", drops, score: 9999 });
    const jar = replay(s.queue, drops);
    const r = send(s, A, move).results[A];
    expect([r.score, r.top, r.used]).toEqual([jar.score, jar.top, jar.used]);
    expect(r.bodies).toHaveLength(jar.n);
    expect(r).not.toHaveProperty("drops");
  });
});

describe("koniec i ranking", () => {
  const result = (score: number, top: number) => ({ score, top, used: 10, bodies: [] });
  const over = (results: State["results"]) => ({ ...fresh(Object.keys(results)), results });

  test("więcej punktów wygrywa, u każdego gracza", () => {
    expect(game.isOver(over({ [A]: result(300, 5), [B]: result(420, 4) }))).toEqual({ winner: B, ranking: [B, A] });
    expect(game.isOver(over({ [A]: result(420, 4), [B]: result(300, 5) }))).toEqual({ winner: A, ranking: [A, B] });
  });

  test("przy równych punktach wyżej jest większy owoc, a równe oba to remis", () => {
    const s = over({ [A]: result(420, 7), [B]: result(420, 8), [C]: result(420, 7) });
    expect(game.places!(s)).toEqual({ [A]: 2, [B]: 1, [C]: 2 });
    expect(game.isOver(over({ [A]: result(420, 8), [B]: result(420, 8) }))?.winner).toBeUndefined();
  });

  test("limit czasu daje 0 punktów i solo nie ma zwycięzcy", () => {
    const s = fresh([A]);
    const move = game.timeoutMove!(s, A, createRng(1));
    const done = send(s, A, move);
    expect(done.results[A]).toEqual({ score: 0, top: 0, used: 0, bodies: [] });
    expect(game.isOver(done)).toEqual({ ranking: [A] });
  });

  test("applyMove nie zmienia poprzedniego stanu, a stan przeżywa JSON", () => {
    const s = fresh();
    const before = structuredClone(s);
    const next = send(s, A, { type: "result", drops: randomDrops(s.queue, 30, 60) });
    expect(s).toEqual(before);
    expect(JSON.parse(JSON.stringify(next))).toEqual(next);
    expect(game.playerView(next, "") as View).toEqual(next);
  });
});

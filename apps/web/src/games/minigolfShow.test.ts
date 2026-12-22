import { MINIGOLF_HOLES, minigolfGateClosed, type MinigolfRoll } from "@kwadrans/games";
import { describe, expect, test } from "vitest";
import { aroundCup, beforeHole, bladeTurn, bladeWidth, firstWall, holeSummary, joltOf, nearMiss, rollEffects, rollFrames, strokesShown } from "./minigolfShow.ts";

test("klatki trzymają czas próbek serwera, od 0 do 1", () => {
  const frames = rollFrames({ frames: [[0, 1, 2], [0.5, 3, 4], [2, 5, 6]], seconds: 2 });
  expect(frames.map((f) => f.offset)).toEqual([0, 0.25, 1]);
  expect(frames[1].transform).toBe("translate(3px, 4px)");
});

test("linia celowania kończy się na pierwszej ścianie", () => {
  const { prosta, zakret } = MINIGOLF_HOLES;
  const up = firstWall(prosta, prosta.tee, 2700);
  expect(up[0]).toBeCloseTo(50);
  expect(up[1]).toBeCloseTo(5);
  expect(firstWall(prosta, prosta.tee, 0)[0]).toBeCloseTo(70);
  // Zakręt: prosto w górę jest ukośna banda x + y = 45.
  const bank = firstWall(zakret, zakret.tee, 2700);
  expect(bank[0] + bank[1]).toBeCloseTo(45);
});

test("sumy sprzed dołka odejmują tylko dołek w odsłonie", () => {
  const view = { scores: { a: [2, 3], b: [1, 7] }, total: { a: 5, b: 8 } };
  expect(beforeHole({ ...view, phase: "reveal" as const }).total).toEqual({ a: 2, b: 1 });
  expect(beforeHole({ ...view, phase: "play" as const }).total).toEqual(view.total);
});

const shot = (over: Partial<MinigolfRoll>): MinigolfRoll => ({ tick: 0, frames: [[0, 0, 0], [1, 10, 0]], hits: [], seconds: 1, end: [10, 0], outcome: "rest", ...over });

test("skrzydło zasłania przejście dokładnie wtedy, gdy jest zamknięte", () => {
  for (const hole of Object.values(MINIGOLF_HOLES)) {
    for (const gate of hole.gates ?? []) {
      for (let tick = 0; tick < 60; tick++) {
        // Środek tyknięcia, żeby nie porównywać samych krawędzi klina.
        const turn = ((bladeTurn(gate, tick + 0.5) % 90) + 90) % 90;
        const covered = Math.min(turn, 90 - turn) < bladeWidth(gate) / 2;
        expect(covered, `${hole.id} ${tick}`).toBe(minigolfGateClosed(gate, tick + 0.5));
      }
    }
  }
});

test("prawie: obok dołka „o włos”, nad dołkiem „za mocno”, daleko, wpadnięcie i odjazd od dołka nic nie dają", () => {
  const { prosta } = MINIGOLF_HOLES;
  const [x, y] = prosta.cup;
  const past = (dx: number) => shot({ frames: [[0, x + dx, y + 40], [1, x + dx, y - 10]] });
  expect(nearMiss(prosta, past(5))).toEqual({ t: 0.8, over: false });
  expect(nearMiss(prosta, past(1))).toEqual({ t: 0.8, over: true });
  expect(nearMiss(prosta, past(8))).toBeNull();
  expect(nearMiss(prosta, { ...past(1), outcome: "holed" })).toBeNull();
  expect(nearMiss(prosta, shot({ frames: [[0, x + 5, y], [1, x + 30, y]] }))).toBeNull();
  // Skok przez portal nad dołkiem nie jest przejazdem.
  expect(nearMiss(prosta, shot({ frames: [[0, x, y + 40], [1, x, y + 30], [1, x, y - 30], [2, x, y - 40]] }))).toBeNull();
});

test("tor drga raz, przy najmocniejszym odbiciu i tylko powyżej progu", () => {
  const roll = (speed: number) => shot({ frames: [[0, 0, 0], [0.5, 10, 0], [1, 5, 0]], hits: [{ t: 0.5, at: [10, 0], speed }, { t: 0.9, at: [5, 0], speed: 10 }] });
  expect(joltOf(roll(150))).toEqual({ t: 0.5, by: [1.4, 0] });
  expect(joltOf(roll(30))).toBeNull();
  expect(joltOf(shot({}))).toBeNull();
});

test("licznik: toczące się uderzenie liczy się od razu, kara za wodę po wpadnięciu", () => {
  const rolls = [shot({ outcome: "water" }), shot({})];
  expect(strokesShown(rolls, 0, false)).toBe(0);
  expect(strokesShown(rolls, 0, true)).toBe(1);
  expect(strokesShown(rolls, 1, false)).toBe(2);
  expect(strokesShown(rolls, 1, true)).toBe(3);
  expect(strokesShown(Array.from({ length: 4 }, () => shot({ outcome: "water" })), 4, false)).toBe(6);
});

describe("finał dołka", () => {
  const nick = (id: string) => ({ a: "Ala", b: "Ola" })[id] ?? "?";
  const view = (a: number[], b: number[]) => {
    const sum = (list: number[]) => list.reduce((x, y) => x + y, 0);
    return { phase: "reveal" as const, hole: a.length, scores: { a, b }, total: { a: sum(a), b: sum(b) } };
  };

  test("zwycięzca dołka, remis i nikt", () => {
    expect(holeSummary(view([2], [3]), "a", nick)).toMatchObject({ title: "Wygrywasz dołek!", winner: "a" });
    expect(holeSummary(view([2], [3]), "b", nick).title).toBe("Ala wygrywa dołek");
    expect(holeSummary(view([2], [2]), "a", nick)).toMatchObject({ title: "Remis na dołku", winner: null });
    expect(holeSummary(view([7], [7]), "a", nick).title).toBe("Nikt nie trafił");
  });

  test("prowadzenie: przejęcie tylko po pierwszym dołku, strata i remis", () => {
    expect(holeSummary(view([2], [3]), "a", nick)).toMatchObject({ standing: "Prowadzisz o 1 uderzenie", taken: false });
    expect(holeSummary(view([3, 1], [2, 4]), "a", nick)).toMatchObject({ standing: "Obejmujesz prowadzenie o 2 uderzenia", taken: true });
    expect(holeSummary(view([3, 1], [2, 4]), "b", nick).standing).toBe("Tracisz 2 uderzenia, na czele Ala");
    expect(holeSummary(view([1, 2], [2, 2]), "", nick).standing).toBe("Ala prowadzi o 1 uderzenie");
    expect(holeSummary(view([2, 2], [3, 1]), "a", nick).standing).toBe("Remis na prowadzeniu");
  });
});

test("chwile na torze: mocniejsze odbicie ma większy pierścień, piasek raz, na końcu woda albo dołek", () => {
  const { plaza } = MINIGOLF_HOLES;
  const list = rollEffects(plaza, shot({
    frames: [[0, 50, 110], [0.5, 50, 60], [0.8, 50, 55], [1, 50, 40]], outcome: "holed", end: [50, 22],
    hits: [{ t: 0.1, at: [1, 1], speed: 20 }, { t: 0.2, at: [2, 2], speed: 100 }],
  }));
  expect(list.map((e) => e.kind)).toEqual(["hit", "hit", "sand", "cup"]);
  expect(list[1].size).toBeGreaterThan(list[0].size);
  expect(list[2]).toMatchObject({ t: 0.5, at: [50, 60] });
  expect(rollEffects(plaza, shot({ outcome: "water" })).at(-1)).toMatchObject({ kind: "water", t: 1, at: [10, 0] });
});

test("piłki w dołku nie zasłaniają się nawzajem", () => {
  expect(aroundCup([50, 25], 0, 1)).toEqual([50, 25]);
  const six = Array.from({ length: 6 }, (_, i) => aroundCup([50, 25], i, 6));
  six.forEach((a, i) => six.slice(i + 1).forEach((b) => expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(5)));
});

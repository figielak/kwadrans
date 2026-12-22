import { MINIGOLF_HOLES, minigolfGateClosed, type MinigolfRoll } from "@kwadrans/games";
import { expect, test } from "vitest";
import { aroundCup, beforeHole, bladeTurn, bladeWidth, firstWall, replayTime, replayTrack, rollEffects, rollFrames } from "./minigolfShow.ts";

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

test("powtórka: uderzenia po kolei z przerwą, a po wodzie skok na miejsce uderzenia", () => {
  const track = replayTrack([shot({ outcome: "water" }), shot({ frames: [[0, 0, 0], [2, 0, 5]], seconds: 2, end: [0, 5], outcome: "holed" })]);
  expect(track.starts).toEqual([0, 1.25]);
  expect(track.seconds).toBe(3.25);
  expect(track.frames).toEqual([[0, 0, 0], [1, 10, 0], [1.25, 10, 0], [1.25, 0, 0], [3.25, 0, 5]]);
  expect(replayTrack([])).toEqual({ frames: [], starts: [], seconds: 0 });
});

test("powtórka trwa najwyżej 8 s, krótsza idzie w prawdziwym tempie", () => {
  expect(replayTime([[shot({})], [shot({}), shot({})]])).toEqual({ seconds: 2.25, ms: 2250 });
  expect(replayTime([Array.from({ length: 6 }, () => shot({ seconds: 3 }))]).ms).toBe(8000);
  expect(replayTime([[], []])).toEqual({ seconds: 0, ms: 0 });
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

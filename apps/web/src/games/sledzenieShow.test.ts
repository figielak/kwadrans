import { createRng, GAMES, sledzenieMoveMs, sledzeniePosition, type SledzenieView } from "@kwadrans/games";
import { describe, expect, test } from "vitest";
import { lost, nearest, REPLAY_MS, trail } from "./sledzenieShow.ts";

const { rounds } = GAMES.sledzenie.setup(["a"], createRng(7)) as SledzenieView;

describe("Śledzenie: dotknięcie", () => {
  const at = [{ x: 0.2, y: 0.2 }, { x: 0.35, y: 0.2 }, { x: 0.8, y: 0.8 }];

  test("wybiera najbliższą kulkę, także obok niej", () => {
    expect(nearest(at, 0.26, 0.2)).toBe(0);
    expect(nearest(at, 0.29, 0.22)).toBe(1);
  });

  test("puste pole niczego nie wybiera", () => expect(nearest(at, 0.5, 0.6)).toBeNull());

  test("po zatrzymaniu każda kulka ma koło 48 px na polu 328 px", () => {
    rounds.forEach((balls, r) => {
      const end = balls.map((b) => sledzeniePosition(b, r, sledzenieMoveMs(r)));
      end.forEach((p, i) => {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) expect(nearest(end, p.x + (dx * 24) / 328, p.y + (dy * 24) / 328)).toBe(i);
      });
    });
  });
});

describe("Śledzenie: powtórka zgubienia", () => {
  test("pokazuje przeoczony cel i kulkę wskazaną zamiast niego, w granicach ruchu rundy", () => {
    rounds.forEach((balls, r) => {
      const show = lost(balls, r, [0, 6, 2]);
      expect([show.target, show.wrong]).toEqual([1, 6]);
      expect(show.from).toBeGreaterThanOrEqual(0);
      expect(show.to).toBeLessThanOrEqual(sledzenieMoveMs(r));
      expect(show.to - show.from).toBe(REPLAY_MS);
      expect(show.t).toBeGreaterThanOrEqual(show.from);
      expect(show.t).toBeLessThanOrEqual(show.to);
    });
  });

  test("moment to spotkanie kulek, a bez spotkania koniec ruchu", () => {
    const right = { x: 0.2, y: 0.5, angle: 0 };
    const left = { x: 0.8, y: 0.5, angle: Math.PI };
    const away = { x: 0.5, y: 0.1, angle: 0 };
    // Runda 1: 0,3 boku na sekundę z obu stron, dzieli je 0,6, więc spotkanie po sekundzie.
    const meet = lost([right, away, away, left, away, away, away, away], 0, [1, 2, 3]);
    expect(meet).toMatchObject({ target: 0, wrong: 3, met: true });
    expect(meet.t).toBeCloseTo(1000, -2);
    expect(lost([right, away, away, away], 0, [1, 2, 3])).toMatchObject({ met: false, t: 3000, to: 3000 });
  });

  test("ślad zaczyna i kończy się tam, gdzie kulka", () => {
    const ball = { x: 0.2, y: 0.5, angle: 0 };
    const points = trail(ball, 0, 0, 1000).split(" ");
    expect(points[0]).toBe("20.0,50.0");
    expect(points.at(-1)).toBe("50.0,50.0");
  });
});

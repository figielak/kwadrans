import { SLEDZENIE_RADIUS, SLEDZENIE_TARGETS, sledzenieMoveMs, sledzeniePosition, type SledzenieView } from "@kwadrans/games";

type Balls = SledzenieView["rounds"][number];
type Point = { x: number; y: number };

const STEP = 20;
/** Ile ruchu pokazuje powtórka i ile z tego przed mijanką. */
export const REPLAY_MS = 2000;
const BEFORE_MS = 1200;
/** Dalej niż tyle (w boku pola) od najbliższej kulki dotknięcie niczego nie wybiera. */
const REACH = 0.12;

/** Kulka najbliżej dotknięcia albo null, gdy dotknięcie trafiło w puste pole. */
export function nearest(at: Point[], x: number, y: number): number | null {
  const far = at.map((p) => Math.hypot(p.x - x, p.y - y));
  const best = Math.min(...far);
  return best <= REACH ? far.indexOf(best) : null;
}

/**
 * Gdzie gracz najpewniej zgubił cel: chwila największego zbliżenia przeoczonego celu i kulki wskazanej zamiast niego.
 * `met` mówi, czy się wtedy dotknęły; gdy nie, powtórka pokazuje po prostu koniec ruchu.
 */
export function lost(balls: Balls, round: number, picked: number[]) {
  const end = sledzenieMoveMs(round);
  let best = { target: 0, wrong: 0, t: end, d: Infinity };
  for (let target = 0; target < SLEDZENIE_TARGETS; target++) {
    if (picked.includes(target)) continue;
    for (const wrong of picked.filter((i) => i >= SLEDZENIE_TARGETS)) {
      for (let t = 0; t <= end; t += STEP) {
        const a = sledzeniePosition(balls[target], round, t);
        const b = sledzeniePosition(balls[wrong], round, t);
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < best.d) best = { target, wrong, t, d };
      }
    }
  }
  const met = best.d < 2 * SLEDZENIE_RADIUS;
  const t = met ? best.t : end;
  const from = Math.max(0, Math.min(t - BEFORE_MS, end - REPLAY_MS));
  return { target: best.target, wrong: best.wrong, met, t, from, to: Math.min(end, from + REPLAY_MS) };
}

/** Ślad kulki od `from` do `to` jako punkty linii SVG w polu 100 × 100. */
export function trail(ball: Balls[number], round: number, from: number, to: number): string {
  const points: string[] = [];
  for (let t = from; t < to; t += STEP) points.push(point(sledzeniePosition(ball, round, t)));
  points.push(point(sledzeniePosition(ball, round, to)));
  return points.join(" ");
}

const point = (p: Point) => `${(p.x * 100).toFixed(1)},${(p.y * 100).toFixed(1)}`;

import { type MinigolfCourse, type MinigolfPoint, type MinigolfRoll, type MinigolfView, minigolfWallsOf } from "@kwadrans/games";

/** Pokaz Minigolfa liczony z danych serwera. Tylko obraz, bez wpływu na wynik. */

/** Klatki dla `element.animate`: próbki serwera w prawdziwym czasie, między nimi ruch jednostajny. */
export const rollFrames = ({ frames, seconds }: MinigolfRoll) =>
  frames.map(([t, x, y]) => ({ offset: seconds > 0 ? Math.min(1, t / seconds) : 1, transform: `translate(${x}px, ${y}px)` }));

/** Punkt pierwszej ściany na linii strzału. Linia celowania nie sięga dalej i nie zdradza miejsca zatrzymania. */
export function firstWall(course: MinigolfCourse, [x, y]: MinigolfPoint, angle: number): MinigolfPoint {
  const [dx, dy] = [Math.cos((angle / 1800) * Math.PI), Math.sin((angle / 1800) * Math.PI)];
  let nearest = Number.POSITIVE_INFINITY;
  for (const [x1, y1, x2, y2] of minigolfWallsOf(course)) {
    const [wx, wy] = [x2 - x1, y2 - y1];
    const cross = dx * wy - dy * wx;
    if (Math.abs(cross) < 1e-9) continue;
    const along = ((x1 - x) * wy - (y1 - y) * wx) / cross;
    const at = ((x1 - x) * dy - (y1 - y) * dx) / cross;
    if (along > 0 && at >= 0 && at <= 1) nearest = Math.min(nearest, along);
  }
  return Number.isFinite(nearest) ? [x + dx * nearest, y + dy * nearest] : [x, y];
}

/** Sumy sprzed bieżącego dołka: nagłówek nie zdradza wyniku, dopóki toczy się moja ostatnia piłka. */
export function beforeHole<V extends Pick<MinigolfView, "phase" | "scores" | "total">>(view: V): V {
  if (view.phase === "play") return view;
  return { ...view, total: Object.fromEntries(Object.entries(view.total).map(([id, sum]) => [id, sum - (view.scores[id].at(-1) ?? 0)])) };
}

import {
  MINIGOLF_BALL_RADIUS, MINIGOLF_CUP_RADIUS, MINIGOLF_CYCLE_TICKS, MINIGOLF_FAILED, MINIGOLF_MAX_STROKES, type MinigolfCourse, type MinigolfGate, minigolfInside, type MinigolfPoint, type MinigolfRoll, type MinigolfView, minigolfWallsOf,
} from "@kwadrans/games";
import { plural } from "../screens/format.ts";

/** Pokaz Minigolfa liczony z danych serwera. Tylko obraz, bez wpływu na wynik. */

/** Klatki dla `element.animate`: próbki serwera w prawdziwym czasie, między nimi ruch jednostajny. */
export const rollFrames = ({ frames, seconds }: Pick<MinigolfRoll, "frames" | "seconds">) =>
  frames.map(([t, x, y]) => ({ offset: seconds > 0 ? Math.min(1, t / seconds) : 1, transform: `translate(${x}px, ${y}px)` }));

/** Skrzydła wiatraka: cztery kliny, które zasłaniają dół dokładnie wtedy, gdy przejście jest zamknięte. */
const BLADES = 4;
export const bladeWidth = ({ closed: [from, to] }: MinigolfGate) => ((to - from) / MINIGOLF_CYCLE_TICKS) * (360 / BLADES);
/** Obrót skrzydeł w stopniach; przy 0 środek klina stoi na przejściu. */
export const bladeTurn = ({ closed: [from, to] }: MinigolfGate, ticks: number) => ((ticks - (from + to) / 2) / MINIGOLF_CYCLE_TICKS) * (360 / BLADES);

export type Effect = { kind: "hit" | "water" | "sand" | "cup" | "near"; t: number; at: MinigolfPoint; size: number };

/** Chwile na torze: odbicia (większe przy szybszym), wjazd na piasek, woda i dołek. `t` w sekundach od uderzenia. */
export function rollEffects(course: MinigolfCourse, roll: MinigolfRoll): Effect[] {
  const list: Effect[] = roll.hits.map(({ t, at, speed }) => ({ kind: "hit", t, at, size: 3 + 5 * Math.min(1, speed / 120) }));
  const onSand = ([, x, y]: MinigolfRoll["frames"][number]) => !!course.sand?.some((p) => minigolfInside(p, x, y));
  const entry = roll.frames.find((f, i) => i > 0 && onSand(f) && !onSand(roll.frames[i - 1]));
  if (entry) list.push({ kind: "sand", t: entry[0], at: [entry[1], entry[2]], size: 6 });
  const near = nearMiss(course, roll);
  if (near) list.push({ kind: "near", t: near.t, at: course.cup, size: 9 });
  if (roll.outcome === "water") list.push({ kind: "water", t: roll.seconds, at: roll.end, size: 9 });
  if (roll.outcome === "holed") list.push({ kind: "cup", t: roll.seconds, at: roll.end, size: 9 });
  return list;
}

/** Najbliżej dołka na torze, który nie wpadł: „prawie”. `over`: piłka przejechała nad samym dołkiem, czyli była za szybka. */
export function nearMiss({ cup }: MinigolfCourse, { frames, outcome }: MinigolfRoll): { t: number; over: boolean } | null {
  if (outcome === "holed") return null;
  let best = { t: 0, far: Number.POSITIVE_INFINITY };
  frames.slice(1).forEach(([t2, x2, y2], i) => {
    const [t1, x1, y1] = frames[i];
    // Skok przez portal nie jest drogą.
    if (t1 === t2) return;
    const [dx, dy] = [x2 - x1, y2 - y1];
    const length = dx * dx + dy * dy;
    const along = length ? Math.min(1, Math.max(0, ((cup[0] - x1) * dx + (cup[1] - y1) * dy) / length)) : 0;
    const far = Math.hypot(x1 + dx * along - cup[0], y1 + dy * along - cup[1]);
    if (far < best.far) best = { t: t1 + (t2 - t1) * along, far };
  });
  // Najbliżej na samym starcie: piłka tylko odjechała od dołka.
  if (best.t === 0 || best.far > MINIGOLF_CUP_RADIUS + MINIGOLF_BALL_RADIUS) return null;
  return { t: best.t, over: best.far <= MINIGOLF_CUP_RADIUS };
}

/** Prędkość odbicia, od której drga tor, i wielkość drgnięcia w jednostkach toru. */
const JOLT_SPEED = 80;
const JOLT = 1.4;
/** Jedno drgnięcie na uderzenie: przy najmocniejszym odbiciu, w stronę, w którą leciała piłka. */
export function joltOf({ hits, frames }: MinigolfRoll): { t: number; by: MinigolfPoint } | null {
  const hit = hits.toSorted((a, b) => b.speed - a.speed)[0];
  if (!hit || hit.speed < JOLT_SPEED) return null;
  const before = frames.findLast(([t]) => t < hit.t) ?? frames[0];
  const [dx, dy] = [hit.at[0] - before[1], hit.at[1] - before[2]];
  const length = Math.hypot(dx, dy) || 1;
  return { t: hit.t, by: [(dx / length) * JOLT, (dy / length) * JOLT] };
}

/** Uderzenia, które już widać: toczące się liczy się od razu, ale kara za wodę dopiero, gdy piłka do niej wpadnie. */
export function strokesShown(rolls: MinigolfRoll[], landed: number, rolling: boolean) {
  const water = rolls.slice(0, landed).filter((r) => r.outcome === "water").length;
  return Math.min(MINIGOLF_MAX_STROKES, landed + (rolling ? 1 : 0) + water);
}

/** Kto ma najmniej, gdy jest sam. */
const lowest = (sums: Record<string, number>) => {
  const best = Math.min(...Object.values(sums));
  const ids = Object.keys(sums).filter((id) => sums[id] === best);
  return ids.length === 1 ? ids[0] : null;
};

/** Finał dołka: nagłówek (kto wygrał) i zdanie o prowadzeniu w partii, z punktu widzenia `me`. */
export function holeSummary(view: Pick<MinigolfView, "phase" | "scores" | "total" | "hole">, me: string, nick: (id: string) => string) {
  const hole = Object.fromEntries(Object.entries(view.scores).map(([id, list]) => [id, list.at(-1) ?? MINIGOLF_FAILED]));
  const winner = lowest(hole);
  const missed = Object.values(hole).every((n) => n === MINIGOLF_FAILED);
  const title = winner ? (winner === me ? "Wygrywasz dołek!" : `${nick(winner)} wygrywa dołek`) : missed ? "Nikt nie trafił" : "Remis na dołku";
  const leader = lowest(view.total);
  const best = Math.min(...Object.values(view.total));
  const others = Object.entries(view.total).filter(([id]) => id !== leader).map(([, sum]) => sum);
  const ahead = plural(Math.min(...others) - best, "uderzenie", "uderzenia", "uderzeń");
  // Na pierwszym dołku prowadzi po prostu jego zwycięzca, więc nie ma czego przejmować.
  const taken = view.hole > 1 && leader !== null && leader !== lowest(beforeHole(view).total);
  const standing = !leader ? "Remis na prowadzeniu"
    : leader === me ? `${taken ? "Obejmujesz prowadzenie" : "Prowadzisz"} o ${ahead}`
    : me in view.total ? `Tracisz ${plural(view.total[me] - best, "uderzenie", "uderzenia", "uderzeń")}, ${taken ? "na czele" : "prowadzi"} ${nick(leader)}`
    : `${nick(leader)} ${taken ? "obejmuje prowadzenie" : "prowadzi"} o ${ahead}`;
  return { title, winner, standing, taken };
}

/** Piłki w dołku stają wokół niego, żeby było widać każdą. Zaczynamy z boku, bo nad dołkiem stoi chorągiewka. */
export function aroundCup([x, y]: MinigolfPoint, i: number, n: number): MinigolfPoint {
  const angle = (i / n) * 2 * Math.PI;
  return n < 2 ? [x, y] : [x + Math.cos(angle) * 6, y + Math.sin(angle) * 6];
}

/** Punkt pierwszej ściany na linii strzału. Strzałka celowania nie sięga dalej. */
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

/** Sumy sprzed bieżącego dołka: nagłówek nie zdradza wyniku, dopóki toczy się ostatnia piłka. */
export function beforeHole<V extends Pick<MinigolfView, "phase" | "scores" | "total">>(view: V): V {
  if (view.phase === "play") return view;
  return { ...view, total: Object.fromEntries(Object.entries(view.total).map(([id, sum]) => [id, sum - (view.scores[id].at(-1) ?? 0)])) };
}

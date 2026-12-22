import {
  MINIGOLF_CYCLE_TICKS, type MinigolfCourse, type MinigolfGate, minigolfInside, type MinigolfPoint, type MinigolfRoll, type MinigolfView, minigolfWallsOf,
} from "@kwadrans/games";

/** Pokaz Minigolfa liczony z danych serwera. Tylko obraz, bez wpływu na wynik. */

/** Klatki dla `element.animate`: próbki serwera w prawdziwym czasie, między nimi ruch jednostajny. */
export const rollFrames = ({ frames, seconds }: Pick<MinigolfRoll, "frames" | "seconds">) =>
  frames.map(([t, x, y]) => ({ offset: seconds > 0 ? Math.min(1, t / seconds) : 1, transform: `translate(${x}px, ${y}px)` }));

/** Skrzydła wiatraka: cztery kliny, które zasłaniają dół dokładnie wtedy, gdy przejście jest zamknięte. */
const BLADES = 4;
export const bladeWidth = ({ closed: [from, to] }: MinigolfGate) => ((to - from) / MINIGOLF_CYCLE_TICKS) * (360 / BLADES);
/** Obrót skrzydeł w stopniach; przy 0 środek klina stoi na przejściu. */
export const bladeTurn = ({ closed: [from, to] }: MinigolfGate, ticks: number) => ((ticks - (from + to) / 2) / MINIGOLF_CYCLE_TICKS) * (360 / BLADES);

/** Najdłuższa powtórka dołka i przerwa między uderzeniami. */
export const REPLAY_MS = 8000;
const PAUSE = 0.25;

export type Effect = { kind: "hit" | "water" | "sand" | "cup"; t: number; at: MinigolfPoint; size: number };

/** Chwile na torze: odbicia (większe przy szybszym), wjazd na piasek, woda i dołek. `t` w sekundach od uderzenia. */
export function rollEffects(course: MinigolfCourse, roll: MinigolfRoll): Effect[] {
  const list: Effect[] = roll.hits.map(({ t, at, speed }) => ({ kind: "hit", t, at, size: 3 + 5 * Math.min(1, speed / 120) }));
  const onSand = ([, x, y]: MinigolfRoll["frames"][number]) => !!course.sand?.some((p) => minigolfInside(p, x, y));
  const entry = roll.frames.find((f, i) => i > 0 && onSand(f) && !onSand(roll.frames[i - 1]));
  if (entry) list.push({ kind: "sand", t: entry[0], at: [entry[1], entry[2]], size: 6 });
  if (roll.outcome === "water") list.push({ kind: "water", t: roll.seconds, at: roll.end, size: 9 });
  if (roll.outcome === "holed") list.push({ kind: "cup", t: roll.seconds, at: roll.end, size: 9 });
  return list;
}

/** Wszystkie uderzenia jednej piłki po kolei. Po wodzie piłka przeskakuje tam, skąd uderzano: dwie próbki w tej samej chwili. */
export function replayTrack(rolls: MinigolfRoll[]) {
  const frames: MinigolfRoll["frames"] = [];
  const starts: number[] = [];
  let at = 0;
  for (const roll of rolls) {
    const last = frames.at(-1);
    if (last) {
      at += PAUSE;
      frames.push([at, last[1], last[2]]);
    }
    starts.push(at);
    const from = at;
    for (const [t, x, y] of roll.frames) frames.push([from + t, x, y]);
    at += roll.seconds;
  }
  return { frames, starts, seconds: at };
}

/** Wspólny czas powtórki w sekundach i jej tempo: prawdziwe, przyspieszone tylko, gdy trwałaby ponad 8 s. */
export function replayTime(all: MinigolfRoll[][]) {
  const seconds = Math.max(0, ...all.map((rolls) => replayTrack(rolls).seconds));
  return { seconds, ms: Math.min(REPLAY_MS, seconds * 1000) };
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

/** Sumy sprzed bieżącego dołka: nagłówek nie zdradza wyniku, dopóki toczy się moja ostatnia piłka. */
export function beforeHole<V extends Pick<MinigolfView, "phase" | "scores" | "total">>(view: V): V {
  if (view.phase === "play") return view;
  return { ...view, total: Object.fromEntries(Object.entries(view.total).map(([id, sum]) => [id, sum - (view.scores[id].at(-1) ?? 0)])) };
}

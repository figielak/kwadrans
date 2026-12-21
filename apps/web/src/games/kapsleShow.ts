import { KAPSLE_TABLE_RADIUS, type KapslePoint, type KapsleReplay, type KapsleView } from "@kwadrans/games";

/** Pokaz odsłony Kapsli liczony z powtórki serwera: czasy, siła zderzeń i drgnięcia stołu. Tylko obraz, bez wpływu na wynik. */

/** Strzałki wszystkich stoją przed ruchem. */
export const LEAD_MS = 400;
/** Ruch idzie w prawdziwym tempie, dłuższy jest ściśnięty do tylu ms. */
export const MAX_TRAVEL_MS = 3000;
/** Od tej prędkości zbliżania (j./s) najmocniejsze zderzenie rundy porusza stół. */
export const JOLT_SPEED = 80;
/** Prędkość z różnicy położeń: krótszy odstęp zawyżałby zaokrąglenie klatek do 0,01 j. */
const SPEED_WINDOW = 0.02;

export type Impact = { t: number; a: number; b: number; at: KapslePoint; speed: number; angle: number; pusher: number };
export type Jolt = { t: number; dx: number; dy: number };

export const travelMs = (replay: KapsleReplay) => Math.min(MAX_TRAVEL_MS, replay.seconds * 1000);

/** Chwila symulacji w ms od początku pokazu. */
export const showMs = (replay: KapsleReplay, t: number) =>
  LEAD_MS + (replay.seconds > 0 ? travelMs(replay) * t / replay.seconds : 0);

function positionAt({ frames }: KapsleReplay, i: number, t: number): KapslePoint | null {
  const next = frames.findIndex((f) => f.t >= t);
  const to = frames[next < 0 ? frames.length - 1 : next];
  const from = frames[Math.max(0, (next < 0 ? frames.length : next) - 1)];
  const [p, q] = [from.at[i], to.at[i]];
  if (!p || !q || to.t === from.t) return q ?? p;
  const k = (t - from.t) / (to.t - from.t);
  return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
}

/** Potrącenia z miejscem styku, prędkością zbliżania i kątem od `a` do `b`. `pusher` jechał szybciej, więc to on uderzył. */
export function impacts(replay: KapsleReplay): Impact[] {
  return replay.hits.flatMap(({ t, a, b }) => {
    const before = Math.max(0, t - SPEED_WINDOW);
    const [a0, b0, a1, b1] = [positionAt(replay, a, before), positionAt(replay, b, before), positionAt(replay, a, t), positionAt(replay, b, t)];
    if (!a0 || !b0 || !a1 || !b1 || t <= before) return [];
    const gap = (p: KapslePoint, q: KapslePoint) => Math.hypot(q[0] - p[0], q[1] - p[1]);
    return [{
      t, a, b,
      at: [(a1[0] + b1[0]) / 2, (a1[1] + b1[1]) / 2] as KapslePoint,
      speed: Math.max(0, gap(a0, b0) - gap(a1, b1)) / (t - before),
      angle: Math.atan2(b1[1] - a1[1], b1[0] - a1[0]) * 180 / Math.PI,
      pusher: gap(a0, a1) >= gap(b0, b1) ? a : b,
    }];
  });
}

/** Widok z punktami sprzed bieżącej rundy: nagłówek podczas powtórki nie zdradza wyniku. */
export function beforeRound<V extends Pick<KapsleView, "score" | "rounds">>(view: V): V {
  const last = view.rounds.at(-1);
  return { ...view, score: Object.fromEntries(Object.entries(view.score).map(([id, points]) => [id, points - (last?.[id] ?? 0)])) };
}

const strongest = (list: Impact[]) => list.reduce<Impact | null>((top, hit) => (top && top.speed >= hit.speed ? top : hit), null);

/** Najmocniejsze potrącenie kapsla: tylko ono go ściska. */
export const strongestFor = (list: Impact[], i: number) => strongest(list.filter((h) => h.a === i || h.b === i));

/** Najwyżej dwa drgnięcia: najmocniejsze zderzenie powyżej progu, w kierunku uderzenia, i pierwsze wypadnięcie, w stronę luki. */
export function jolts(replay: KapsleReplay, list: Impact[]): Jolt[] {
  const result: Jolt[] = [];
  const hit = strongest(list);
  if (hit && hit.speed >= JOLT_SPEED) {
    const angle = (hit.angle + (hit.pusher === hit.a ? 0 : 180)) * Math.PI / 180;
    result.push({ t: hit.t, dx: Math.cos(angle), dy: Math.sin(angle) });
  }
  const exit = replay.exits.filter((e) => e !== null).toSorted((a, b) => a.t - b.t)[0];
  if (exit) {
    const r = Math.hypot(...exit.at) || KAPSLE_TABLE_RADIUS;
    result.push({ t: exit.t, dx: exit.at[0] / r, dy: exit.at[1] / r });
  }
  return result;
}

/** Czy kapsel wypadł po uderzeniu rywala, a nie własnym strzałem: w ostatnim potrąceniu przed luką szybszy był rywal. */
export function knockedOut(replay: KapsleReplay, list: Impact[], i: number) {
  const exit = replay.exits[i];
  const last = exit && list.findLast((h) => h.t <= exit.t && (h.a === i || h.b === i));
  return !!last && last.pusher !== i;
}

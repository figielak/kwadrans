import type { RybySize } from "@kwadrans/games";
import { reducedMotion } from "./rybyFx.ts";

// Wspólna kamera portu, wyboru cienia, holu i odsłony. Obraz wypełnia cały ekran, a panele leżą nad nim, więc zmiana ekranu to jeden najazd:
// następna scena zaczyna od okna, linii wody i zbliżenia, na których skończyła poprzednia.

/**
 * Okno sceny to miejsce między panelami; łódź stoi na jego dole. Rysuje się w jego układzie: y = 0 to góra okna.
 * `above` i `below`: ile obrazu jest jeszcze nad oknem i pod nim, `shift`: o ile okno w ruchu różni się od swojego miejsca w układzie strony.
 */
export type SceneView = { width: number; height: number; top: number; above: number; below: number; shift: number; horizon: number; zoom: number; play: number };
/** Cień z wyboru, w px ekranu: hol zaczyna od tego miejsca. */
export type SeenFish = { size: RybySize; x: number; y: number; chosen: boolean };

/** `horizon`: linia wody jako część okna, `zoom`: zbliżenie krajobrazu, `play` 0-1: od widoku portu do samej wody. */
const SHOTS = {
  port: { horizon: 0.44, zoom: 1, play: 0 },
  pool: { horizon: 0.13, zoom: 1.4, play: 1 },
  haul: { horizon: 0.15, zoom: 1.6, play: 1 },
} as const;
/** O ile okno wyboru cienia zaczyna się niżej niż w porcie (nagłówek i pasek mają tę samą wysokość) i ile zajmuje panel pod nim, w px. */
const POOL_HEAD = 0;
const POOL_FOOT = 140;
const GLIDE_MS = 900;
/** Po dłuższej przerwie (inny ekran, wczytywanie) scena zaczyna od swojego widoku. */
const FRESH_MS = 400;

type Shot = { top: number; height: number; horizon: number; zoom: number; play: number };
let last: { shot: Shot; at: number; fish: SeenFish[] } | null = null;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const blend = (a: Shot, b: Shot, t: number): Shot => ({ top: mix(a.top, b.top, t), height: mix(a.height, b.height, t), horizon: mix(a.horizon, b.horizon, t), zoom: mix(a.zoom, b.zoom, t), play: mix(a.play, b.play, t) });
/** Zaczyna z rozpędem, bo poprzednia scena już się ruszała, i miękko hamuje. */
const settle = (t: number) => 1 - (1 - t) ** 3;

export type Camera = ReturnType<typeof createCamera>;
export function createCamera(kind: keyof typeof SHOTS) {
  const goal = SHOTS[kind];
  let from: Shot | null = null;
  let start = 0;
  let begun = false;
  return {
    /** Cienie z poprzedniej sceny, jeśli to z niej tu przyszliśmy; wołane przed pierwszą klatką. */
    seen: (): SeenFish[] => (last && performance.now() - last.at < FRESH_MS ? last.fish : []),
    /** Widok w tej klatce. `rise` 0-1 zaczyna najazd już w porcie, zanim serwer odpowie. */
    frame(canvas: HTMLCanvasElement, rise = 0, fish: SeenFish[] = []): SceneView {
      const now = performance.now();
      const page = canvas.getBoundingClientRect();
      const box = canvas.parentElement!.getBoundingClientRect();
      if (!begun) {
        begun = true;
        start = now;
        from = !reducedMotion && last && now - last.at < FRESH_MS ? last.shot : null;
      }
      const still: Shot = { top: box.top, height: box.height, horizon: box.height * goal.horizon, zoom: goal.zoom, play: goal.play };
      // Miejsce okna wyboru jest tu tylko przybliżone: dokładne poda następna scena, a ruch przejmie w biegu.
      const top = box.top + POOL_HEAD;
      const height = page.bottom - POOL_FOOT - top;
      const own = rise ? blend(still, { top, height, horizon: height * SHOTS.pool.horizon, zoom: SHOTS.pool.zoom, play: 1 }, rise) : still;
      const shot = from ? blend(from, own, settle(Math.min(1, (now - start) / GLIDE_MS))) : own;
      // Scena bez cieni nie kasuje ich, bo hol pyta o nie dopiero po swojej pierwszej klatce (podwójny montaż w StrictMode).
      last = { shot, at: now, fish: fish.length ? fish : (last?.fish ?? []) };
      const above = shot.top - page.top;
      return { width: page.width, height: shot.height, top: above, above, below: Math.max(0, page.height - above - shot.height), shift: shot.top - box.top, horizon: shot.horizon, zoom: shot.zoom, play: shot.play };
    },
  };
}
/** Zegar krajobrazu wspólny dla scen, żeby fale i światło nie przeskakiwały. */
export const sceneTime = () => (reducedMotion ? 4 : performance.now() / 1000);

/** Szczytówka i spławik między rzutami: w porcie leży na wodzie, przy wyborze cienia wisi zwinięty przy wędce. */
export function restingTackle({ width, height, horizon, play }: SceneView) {
  const tip = { x: width * (0.66 + 0.08 * play), y: height * (0.6 + 0.12 * play) };
  const water = { x: width * 0.38, y: horizon + (height - horizon) * 0.5 };
  return { tip, float: { x: mix(water.x, tip.x, play), y: mix(water.y, tip.y + 34, play) }, scale: mix(1.15, 0.75, play), slack: 30 * (1 - play) };
}

/** Panele nad sceną wjeżdżają i zjeżdżają miękko, zamiast znikać w jednej klatce. */
export const PANEL = "transition-[opacity,translate] duration-300 ease-settle motion-reduce:transition-none";
export const PANEL_IN = `${PANEL} starting:translate-y-8 starting:opacity-0`;
/** Canvas na cały ekran pod panelami; na laptopie ma szerokość kolumny i miękkie boki. */
export const BACKDROP = "pointer-events-none fixed inset-y-0 left-1/2 h-full w-full max-w-md -translate-x-1/2 sm:[mask-image:linear-gradient(to_right,transparent,black_5%,black_95%,transparent)]";

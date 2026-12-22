import type { RybySize } from "@kwadrans/games";
import { reducedMotion } from "./rybyFx.ts";

// Wspólna kamera portu, wyboru cienia, holu i odsłony. Każda scena zaczyna tam, gdzie poprzednia skończyła, więc zmiana ekranu wygląda jak jeden ruch.

/** `horizon`: linia wody w px sceny, `unit`: skala lądu w px, `play` 0-1: od widoku portu do samej wody. */
export type SceneView = { horizon: number; unit: number; play: number };
/** Cień z wyboru, w px ekranu: hol zaczyna od tego miejsca. */
export type SeenFish = { size: RybySize; x: number; y: number; chosen: boolean };

const PORT = { horizon: 0.44, unit: 1, play: 0 };
const PLAY = { horizon: 0.16, unit: 0.5, play: 1 };
/** Dojazd kamery po zmianie sceny. */
export const GLIDE_MS = 700;
/** Po dłuższej przerwie (inny ekran, wczytywanie) scena zaczyna od swojego widoku. */
const FRESH_MS = 400;

type Last = { rect: DOMRect; horizon: number; unit: number; play: number; at: number; fish: SeenFish[] };
let last: Last | null = null;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Zaczyna z rozpędem, bo poprzednia scena już się ruszała. */
const settle = (t: number) => 1 - (1 - t) ** 3;

export function createCamera(kind: "port" | "play") {
  const goal = kind === "port" ? PORT : PLAY;
  let from: Last | null = null;
  let start = 0;
  let begun = false;
  return {
    /** Cienie z poprzedniej sceny, jeśli to z niej tu przyszliśmy; wołane przed pierwszą klatką. */
    seen: (): SeenFish[] => (last && performance.now() - last.at < FRESH_MS ? last.fish : []),
    /**
     * Widok w tej klatce. `rise` 0-1 oddala ląd, gdy łódź już rusza; linia wody zostaje,
     * bo karta wyboru stoi niżej i na ekranie wypada ona prawie w tym samym miejscu.
     */
    frame(canvas: HTMLCanvasElement, rise = 0, fish: SeenFish[] = []): SceneView & { glide: number } {
      const now = performance.now();
      const rect = canvas.getBoundingClientRect();
      if (!begun) {
        begun = true;
        start = now;
        from = !reducedMotion && last && now - last.at < FRESH_MS ? last : null;
        // Karta sceny rośnie z miejsca poprzedniej, zamiast przeskoczyć.
        if (from && canvas.parentElement) {
          const inset = (n: number) => `${Math.max(0, n)}px`;
          const old = from.rect;
          canvas.parentElement.animate(
            [{ clipPath: `inset(${inset(old.top - rect.top)} 0px ${inset(rect.bottom - old.bottom)} 0px round 24px)` }, { clipPath: "inset(0px 0px 0px 0px round 20px)" }],
            { duration: GLIDE_MS * 0.6, easing: "ease-out" },
          );
        }
      }
      const glide = from ? settle(Math.min(1, (now - start) / GLIDE_MS)) : 1;
      const own = { horizon: rect.height * goal.horizon, unit: rect.height * mix(goal.unit, PLAY.unit, rise), play: mix(goal.play, PLAY.play, rise) };
      const view = from
        ? { horizon: mix(from.horizon - rect.top, own.horizon, glide), unit: mix(from.unit, own.unit, glide), play: mix(from.play, own.play, glide) }
        : own;
      last = { rect, horizon: view.horizon + rect.top, unit: view.unit, play: view.play, at: now, fish };
      return { ...view, glide };
    },
  };
}
/** Zegar krajobrazu wspólny dla scen, żeby fale i światło nie przeskakiwały. */
export const sceneTime = () => (reducedMotion ? 4 : performance.now() / 1000);

import { useEffect, useLayoutEffect, useRef } from "react";
import { reducedMotion } from "./rybyFx.ts";
import { BACKDROP, type Camera, type SceneView } from "./rybyKamera.ts";
import { type RybyInk, rybyInk } from "./rybyDraw.ts";
import { fitCanvas } from "./sloikDraw.ts";

export type Frame = (c: CanvasRenderingContext2D, view: { width: number; height: number; time: number; dt: number; ink: RybyInk }) => void;

/** Canvas z własną pętlą; `still` rysuje jedną klatkę w chwili `at`. */
export function Film({ draw, still = false, at = 0, className, label }: { draw: Frame; still?: boolean; at?: number; className: string; label?: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    const c = canvas?.getContext("2d");
    if (!canvas || !c) return;
    const ink = rybyInk(canvas);
    const start = performance.now();
    let last = start;
    const paint = (now: number, time: number) => {
      const width = canvas.clientWidth;
      // Zdjęte ze strony płótno ma jeszcze stare piksele, ale już żadnego miejsca.
      if (!canvas.width || !canvas.height || !width || !canvas.clientHeight) return;
      const ratio = canvas.width / width;
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      c.clearRect(0, 0, width, canvas.clientHeight);
      draw(c, { width, height: canvas.clientHeight, time, dt: Math.min(100, Math.max(0, now - last)), ink });
      last = now;
    };
    const resize = new ResizeObserver(() => {
      fitCanvas(canvas);
      if (still) paint(last, at);
    });
    resize.observe(canvas);
    fitCanvas(canvas);
    let raf = 0;
    // Długi ekran ma kilka obrazów naraz: te przewinięte poza okno nie rysują się wcale.
    let seen = true;
    const watch = new IntersectionObserver((entries) => void (seen = entries[entries.length - 1].isIntersecting));
    watch.observe(canvas);
    if (still) paint(start, at);
    else
      raf = requestAnimationFrame(function frame(now) {
        if (seen) paint(now, Math.max(0, now - start) / 1000);
        raf = requestAnimationFrame(frame);
      });
    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
      watch.disconnect();
    };
  }, [draw, still, at]);
  return <canvas ref={ref} className={className} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })} />;
}

export type Shoot = (c: CanvasRenderingContext2D, view: SceneView & { time: number; dt: number; ink: RybyInk }) => void;

/**
 * Obraz na cały ekran pod panelami; rodzic to okno sceny (`Water`). Rysuje się w układzie okna.
 * Pierwsza klatka powstaje przed pokazaniem ekranu, więc między scenami nie ma mignięcia. `rise`: najazd zaczęty jeszcze w tej scenie.
 */
export function Backdrop({ camera, draw, rise, label }: { camera: Camera; draw: Shoot; rise?: () => number; label?: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useLayoutEffect(() => {
    const canvas = ref.current;
    const c = canvas?.getContext("2d");
    if (!canvas || !c) return;
    const ink = rybyInk(canvas);
    const start = performance.now();
    let last = start;
    const paint = (now: number) => {
      if (!canvas.width || !canvas.height) return;
      const view = camera.frame(canvas, rise?.() ?? 0);
      const ratio = canvas.width / canvas.clientWidth;
      c.setTransform(ratio, 0, 0, ratio, 0, view.top * ratio);
      draw(c, { ...view, time: (now - start) / 1000, dt: Math.min(100, Math.max(0, now - last)), ink });
      last = now;
    };
    const fit = () => {
      fitCanvas(canvas);
      paint(last);
    };
    const resize = new ResizeObserver(fit);
    resize.observe(canvas);
    resize.observe(canvas.parentElement!);
    fit();
    let raf = reducedMotion
      ? 0
      : requestAnimationFrame(function frame(now) {
          paint(Math.max(last, now));
          raf = requestAnimationFrame(frame);
        });
    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
    };
  }, [camera, draw, rise]);
  return <canvas ref={ref} className={`${BACKDROP} -z-1`} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })} />;
}

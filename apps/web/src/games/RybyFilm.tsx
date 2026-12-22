import { useEffect, useRef } from "react";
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
      if (!canvas.width || !canvas.height) return;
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
    if (still) paint(start, at);
    else
      raf = requestAnimationFrame(function frame(now) {
        paint(now, Math.max(0, now - start) / 1000);
        raf = requestAnimationFrame(frame);
      });
    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
    };
  }, [draw, still, at]);
  return <canvas ref={ref} className={className} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })} />;
}

import type { RybyPlayerState, RybySize, RybyTemperament } from "@kwadrans/games";
import { useEffect, useRef } from "react";
import { drawWater, FISH_BODY, FISH_TAIL, FISH_WIDTH, rybyInk } from "./rybyDraw.ts";
import { reducedMotion } from "./rybyFx.ts";
import { Water } from "./RybyHol.tsx";
import { swim } from "./rybySwim.ts";
import { fitCanvas } from "./sloikDraw.ts";

type Trip = NonNullable<RybyPlayerState["save"]["trip"]>;

export const SHADOW_NAME: Record<RybySize, string> = { small: "Mały cień", medium: "Średni cień", big: "Duży cień" };
/** Jak ryba pływa i czego się po niej spodziewać w holu. */
export const SWIM_NAME: Record<RybyTemperament, string> = {
  calm: "Płynie spokojnie, szarpie rzadko",
  jerky: "Płynie zrywami, szarpie często",
  diver: "Nurkuje, szarpie długo i odpływa",
  stubborn: "Prawie stoi, mocno napina żyłkę",
};
/** Zapas wokół ryby, żeby dało się ją trafić w ruchu. */
const PAD = 14;
/** Każda ryba ma swój pas wody, ale pasy na siebie zachodzą. */
const REACH = 1.5;

/** Woda ze swobodnie pływającymi cieniami; dotknięcie wybiera jeden. Tor ryb nic nie znaczy dla zasad. */
export function Pool({ trip, chosen, busy, onChoose }: { trip: Trip; chosen: RybySize | null; busy: boolean; onChoose: (size: RybySize) => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fishRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const { shadows, casts } = trip;

  useEffect(() => {
    const canvas = canvasRef.current;
    const c = canvas?.getContext("2d");
    if (!canvas || !c) return;
    const ink = rybyInk(canvas);
    const start = performance.now();
    const place = (now: number) => {
      const [width, height, time] = [canvas.clientWidth, canvas.clientHeight, (now - start) / 1000];
      if (!canvas.width || !canvas.height) return;
      const ratio = canvas.width / width;
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      drawWater(c, { width, height, time }, ink);
      shadows.forEach(({ temperament }, i) => {
        const button = fishRefs.current[i];
        const body = button?.querySelector("svg");
        if (!button || !body) return;
        const s = swim(temperament, time, casts * 1.3 + i * 2.1);
        // Pasy zmieniają się co rzut, żeby duża ryba nie pływała zawsze na dole.
        const band = height / shadows.length;
        const middle = (((i + casts) % shadows.length) + 0.5) * band;
        const free = Math.max(0, Math.min(height, band * REACH) - button.offsetHeight);
        const x = s.x * (width - button.offsetWidth);
        const y = Math.min(height - button.offsetHeight, Math.max(0, middle - button.offsetHeight / 2 + (s.y - 0.5) * free));
        button.style.transform = `translate(${x}px, ${y}px)`;
        body.style.transform = `scale(${s.turn * (0.75 + 0.25 * s.depth)}, ${0.75 + 0.25 * s.depth}) rotate(${s.tilt}rad)`;
        body.style.opacity = String(0.2 + 0.62 * s.depth);
        const tail = body.lastElementChild;
        if (!reducedMotion) tail?.setAttribute("transform", `rotate(${Math.sin(time * (temperament === "stubborn" ? 4 : 9) + i) * 14} 31 20)`);
      });
    };
    const resize = new ResizeObserver(() => {
      fitCanvas(canvas);
      place(reducedMotion ? start : performance.now());
    });
    resize.observe(canvas);
    fitCanvas(canvas);
    place(start);
    let raf = reducedMotion
      ? 0
      : requestAnimationFrame(function frame(now) {
          place(now);
          raf = requestAnimationFrame(frame);
        });
    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
    };
  }, [shadows, casts]);

  return (
    <Water>
      <canvas ref={canvasRef} className="absolute inset-0 size-full" aria-hidden />
      {shadows.map(({ size, temperament, unseen }, i) => (
        <button
          key={size}
          ref={(el) => void (fishRefs.current[i] = el)}
          type="button"
          disabled={busy}
          aria-pressed={chosen === size}
          aria-label={`${SHADOW_NAME[size]}. ${SWIM_NAME[temperament]}${unseen ? ". Nie ma w albumie" : ""}`}
          // Mniejsza ryba jest wyżej, żeby duża jej nie zasłoniła przed palcem.
          className={`absolute top-0 left-0 grid min-h-14 place-items-center rounded-full border-2 ${chosen === size ? "border-fg bg-fg/15" : "border-transparent"}`}
          style={{ padding: PAD, zIndex: shadows.length - i }}
          onClick={() => onChoose(size)}
        >
          <svg viewBox="0 0 100 40" width={FISH_WIDTH[size]} className="fill-bg" aria-hidden>
            <path d={FISH_BODY} />
            <path d={FISH_TAIL} />
          </svg>
          {unseen && (
            <span className="absolute -bottom-3 rounded-chip bg-bg px-2 py-0.5 text-xs font-bold" aria-hidden>
              Nowa
            </span>
          )}
        </button>
      ))}
    </Water>
  );
}

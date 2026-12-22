import type { RybyGear, RybyPlayerState, RybySize, RybyTemperament } from "@kwadrans/games";
import { useEffect, useRef } from "react";
import { FISH_BODY, FISH_TAIL, FISH_WIDTH, rybyInk } from "./rybyDraw.ts";
import { reducedMotion } from "./rybyFx.ts";
import { createCamera, sceneTime, type SeenFish } from "./rybyKamera.ts";
import { drawPlace } from "./rybyKrajobraz.ts";
import { drawFloat, drawRodAt, drawStand } from "./rybySprzet.ts";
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
/** Tyle u dołu zajmuje brzeg albo burta. */
const DECK = 30;
/** Każda ryba ma swój pas wody, ale pasy na siebie zachodzą. */
const REACH = 1.5;

/** Woda ze swobodnie pływającymi cieniami; dotknięcie wybiera jeden. Tor ryb nic nie znaczy dla zasad. */
export function Pool({ trip, gear, chosen, busy, onChoose }: { trip: Trip; gear: RybyGear; chosen: RybySize | null; busy: boolean; onChoose: (size: RybySize) => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const frontRef = useRef<HTMLCanvasElement | null>(null);
  const fishRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const { shadows, casts, water } = trip;
  const picked = useRef(chosen);
  useEffect(() => void (picked.current = chosen));

  useEffect(() => {
    const canvas = canvasRef.current;
    const front = frontRef.current;
    const c = canvas?.getContext("2d");
    const f = front?.getContext("2d");
    if (!canvas || !c || !front || !f) return;
    const ink = rybyInk(canvas);
    const camera = createCamera("play");
    const start = performance.now();
    let seen: SeenFish[] = [];
    const place = (now: number) => {
      const [width, height, time] = [canvas.clientWidth, canvas.clientHeight, (now - start) / 1000];
      if (!canvas.width || !canvas.height) return;
      const ratio = canvas.width / width;
      const view = camera.frame(canvas, 0, seen);
      const corner = canvas.getBoundingClientRect();
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      drawPlace(c, water, width, height, sceneTime(), view);
      // Łódź i wędka na osobnym canvasie, bo cienie przepływają pod nimi.
      f.setTransform(ratio, 0, 0, ratio, 0, 0);
      f.clearRect(0, 0, width, height);
      drawStand(f, gear, width, height, sceneTime());
      const tip = { x: width * (0.66 + 0.08 * view.play), y: height * (0.6 + 0.12 * view.play) };
      const sway = reducedMotion ? 0 : Math.sin(time * 1.6) * 3;
      f.strokeStyle = ink.text;
      f.lineWidth = 1.5;
      f.beginPath();
      f.moveTo(tip.x, tip.y);
      f.lineTo(tip.x + sway, tip.y + 24);
      f.stroke();
      drawFloat(f, gear.float, tip.x + sway, tip.y + 34, 0.75, sceneTime());
      const base = { x: width * 0.94, y: height + 12 };
      drawRodAt(f, gear.rod, base, { x: (base.x + tip.x) / 2 + 10, y: (base.y + tip.y) / 2 - 10 }, tip, { x: width * 0.88, y: height - 22 }, 2.4, ink);

      seen = [];
      const [low, high] = [view.horizon + 4, height - DECK];
      const depth = high - low;
      shadows.forEach(({ size, temperament }, i) => {
        const button = fishRefs.current[i];
        const body = button?.querySelector("svg");
        if (!button || !body) return;
        const s = swim(temperament, time, casts * 1.3 + i * 2.1);
        // Pasy zmieniają się co rzut, żeby duża ryba nie pływała zawsze na dole.
        const band = depth / shadows.length;
        const middle = low + (((i + casts) % shadows.length) + 0.5) * band;
        const free = Math.max(0, Math.min(depth, band * REACH) - button.offsetHeight);
        const x = s.x * (width - button.offsetWidth);
        const y = Math.min(high - button.offsetHeight, Math.max(low, middle - button.offsetHeight / 2 + (s.y - 0.5) * free));
        button.style.transform = `translate(${x}px, ${y}px)`;
        // Cienie wyłaniają się, gdy kamera dojeżdża.
        button.style.opacity = String(view.play);
        body.style.transform = `scale(${s.turn * (0.75 + 0.25 * s.depth)}, ${0.75 + 0.25 * s.depth}) rotate(${s.tilt}rad)`;
        body.style.opacity = String(0.25 + 0.6 * s.depth);
        const tail = body.lastElementChild;
        if (!reducedMotion) tail?.setAttribute("transform", `rotate(${Math.sin(time * (temperament === "stubborn" ? 4 : 9) + i) * 14} 31 20)`);
        seen.push({ size, x: corner.left + x + button.offsetWidth / 2, y: corner.top + y + button.offsetHeight / 2, chosen: size === picked.current });
      });
    };
    const fit = () => {
      fitCanvas(canvas);
      fitCanvas(front);
    };
    const resize = new ResizeObserver(() => {
      fit();
      place(reducedMotion ? start : performance.now());
    });
    resize.observe(canvas);
    fit();
    place(start);
    let raf = reducedMotion
      ? 0
      : requestAnimationFrame(function frame(now) {
          place(Math.max(start, now));
          raf = requestAnimationFrame(frame);
        });
    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
    };
  }, [shadows, casts, water, gear]);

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
      <canvas ref={frontRef} className="pointer-events-none absolute inset-0 z-10 size-full" aria-hidden />
    </Water>
  );
}

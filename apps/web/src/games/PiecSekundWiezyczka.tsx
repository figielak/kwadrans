import { PIEC_SEKUND_SECONDS } from "@kwadrans/games";
import { useEffect, useRef } from "react";
import { WIEZYCZKA } from "./colors.ts";
import { Spy } from "./PodPrzykrywkaPostac.tsx";
import { reducedMotion } from "./rybyFx.ts";

const TOTAL = PIEC_SEKUND_SECONDS.play * 1000;
const BALLS = 9;
/** Tyle kulka toczy się po spirali; ostatnia ląduje dokładnie z końcem czasu. */
const ROLL_MS = 3200;
const TURNS = 8;
const R = 4.6;
const [TOP, BOTTOM, CENTER] = [36, 264, 36];
const PITCH = (BOTTOM - TOP) / TURNS;

/** Miejsce kulki w stosie na dole; stos u góry to ten sam po obrocie wieżyczki o 180°. */
const pile = (i: number) => ({ x: CENTER + ((i % 4) - 1.5) * 9.4 + (i >= 8 ? 14 : 0), y: 279 - Math.floor(i / 4) * 8.4 });

/** Gdzie jest kulka `i`, gdy zostało `ms`. `back`: za spiralą. */
export function ballAt(i: number, ms: number) {
  const start = ((TOTAL - ROLL_MS) * i) / (BALLS - 1);
  const way = (TOTAL - ms - start) / ROLL_MS;
  const rest = pile(i);
  if (way >= 1) return { ...rest, back: false };
  if (way <= 0 || reducedMotion) return { x: 2 * CENTER - rest.x, y: 300 - rest.y, back: false };
  const turn = way * TURNS;
  return { x: CENTER - Math.cos(turn * 2 * Math.PI) * 15, y: TOP + turn * PITCH - R - 2, back: turn % 1 > 0.5 };
}

const ramp = (i: number, back: boolean) => {
  const y = TOP + (i + (back ? 0.5 : 0)) * PITCH;
  const [from, to] = back ? [58, 14] : [14, 58];
  return `M${from} ${y} Q${CENTER} ${y + PITCH * 0.25 + (back ? -4 : 6)} ${to} ${y + PITCH / 2}`;
};

/** Wieżyczka ze spiralą i kulkami: zegar odpowiedzi. `msLeft` równe `null` to stos na dole; `flip` obraca ją na oczach stołu. */
export function Tube({ msLeft, cap, flip = false, className = "" }: { msLeft: number | null; cap: string; flip?: boolean; className?: string }) {
  const balls = useRef<(SVGGElement | null)[]>([]);
  const at = (i: number, ms: number) => {
    const { x, y, back } = ballAt(i, ms);
    return { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})`, opacity: back ? 0.4 : 1 };
  };
  useEffect(() => {
    if (msLeft === null) return;
    const end = performance.now() + msLeft;
    let frame = 0;
    const draw = () => {
      const ms = Math.max(0, end - performance.now());
      balls.current.forEach((ball, i) => {
        const { transform, opacity } = at(i, ms);
        ball?.setAttribute("transform", transform);
        ball?.setAttribute("opacity", String(opacity));
      });
      if (ms > 0) frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [msLeft]);

  const ramps = (back: boolean) =>
    Array.from({ length: TURNS }, (_, i) => <path key={i} d={ramp(i, back)} fill="none" stroke={back ? WIEZYCZKA.back : WIEZYCZKA.front} strokeWidth={back ? 8 : 10} />);
  return (
    <svg viewBox="0 0 72 300" className={`${className} ${flip ? "animate-[ps-flip_0.45s_var(--ease-settle)]" : ""}`} aria-hidden>
      <rect x="13" y="10" width="46" height="280" rx="6" className="fill-bg" />
      {ramps(true)}
      {ramps(false)}
      {Array.from({ length: BALLS }, (_, i) => (
        <g key={i} ref={(el) => { balls.current[i] = el; }} {...at(i, msLeft ?? 0)}>
          <circle r={R} fill={WIEZYCZKA.shade} />
          <circle cx="-0.7" cy="-0.8" r={R - 1.1} fill={WIEZYCZKA.steel} />
        </g>
      ))}
      {/* Szkło: jedna smuga światła z lewej. */}
      <path d="M19 26 V274" className="stroke-fg" strokeWidth="3" strokeLinecap="round" opacity="0.28" />
      <rect x="13" y="10" width="46" height="280" rx="6" fill="none" className="stroke-fg" strokeWidth="1.5" opacity="0.35" />
      {[2, 284].map((y) => <rect key={y} x="3" y={y} width="66" height="14" rx="6" style={{ fill: cap }} />)}
    </svg>
  );
}

/**
 * Mówiący trzyma wieżyczkę. Postać to wspólny `Spy`, więc wybrany kiedyś wygląd gracza zadziała też tutaj.
 * Rodzic daje wysokość, scena ma stałe proporcje 2:3.
 */
export function Holder({ color, cap, shape, msLeft = null, flip, talk, panic, className = "" }: { color: string; cap: string; shape: number; msLeft?: number | null; flip?: boolean; talk?: boolean; panic?: boolean; className?: string }) {
  return (
    <div className={`relative aspect-[2/3] shrink-0 ${className}`}>
      <Spy color={color} shape={shape} side="majority" talk={talk} panic={panic} className={`absolute bottom-0 left-0 w-[70%] ${panic ? "animate-[ps-panic_0.2s_linear_infinite]" : ""}`} />
      <Tube msLeft={msLeft} cap={cap} flip={flip} className="absolute inset-y-0 right-0 h-full w-[36%]" />
      <svg viewBox="0 0 200 300" className="absolute inset-0 size-full" aria-hidden>
        <path d="M112 291 Q142 282 146 226" fill="none" strokeWidth="25" strokeLinecap="round" style={{ stroke: `color-mix(in srgb, ${color} 62%, var(--color-bg))` }} />
        <rect x="134" y="188" width="42" height="33" rx="14" style={{ fill: color }} />
        <path d="M154 199 h18 M154 209 h18" className="stroke-bg" strokeWidth="2" strokeLinecap="round" opacity="0.45" />
      </svg>
    </div>
  );
}

import { createRng, type RybyFish } from "@kwadrans/games";
import { Warning } from "@phosphor-icons/react";
import { type PointerEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { VIBRATE } from "../vibrate.ts";
import { drawRyby, FISH_WIDTH, rybyInk, type RybyScene } from "./rybyDraw.ts";
import { createFx, easeOut, reducedMotion } from "./rybyFx.ts";
import { type Hand, type MechanicId, MECHANICS } from "./rybyMechaniki.ts";
import type { Catch } from "./rybyShow.ts";
import { fitCanvas } from "./sloikDraw.ts";

const TICK = 1000 / 60;
/** Dłuższa przerwa między klatkami (zwis, ukryta karta) nie jest nadrabiana, tylko przepada. */
const MAX_FRAME_MS = 100;
const DANGER = 80;
const STRIPES = "repeating-linear-gradient(135deg, var(--color-warning) 0 4px, transparent 4px 9px)";
const CAST_MS = 450;
/** Podskubywanie przed braniem, w częściach czekania. */
const NIBBLES = [0.45, 0.72];
const NIBBLE_MS = 260;
/** Zatrzymanie klatki po rozstrzygnięciu holu, a po nim lot ryby albo ucieczka. */
const FREEZE_MS = 100;
const LEAP_MS = 750;
const ESCAPE_MS = 650;

export const Water = ({ children }: { children: ReactNode }) => <div className="relative min-h-72 grow overflow-hidden rounded-tile bg-water">{children}</div>;

/** Kąt najkrótszą drogą w stronę celu. */
const turnTo = (from: number, to: number, part: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * part;

/** Palec na całej powierzchni; spacja zastępuje dotknięcie, strzałki przesuwają. */
export function useHand() {
  const hand = useRef<Hand>({ down: false, tapped: false, x: 0.5 });
  useEffect(() => {
    const h = hand.current;
    const release = () => (h.down = false);
    const key = (e: KeyboardEvent) => {
      const side = e.code === "ArrowLeft" ? 0.2 : e.code === "ArrowRight" ? 0.8 : null;
      if (e.code !== "Space" && side === null) return;
      e.preventDefault();
      if (e.type === "keydown" && !e.repeat) h.tapped = true;
      if (side !== null) h.x = side;
      h.down = e.type === "keydown";
    };
    addEventListener("blur", release);
    document.addEventListener("visibilitychange", release);
    addEventListener("keydown", key);
    addEventListener("keyup", key);
    return () => {
      removeEventListener("blur", release);
      document.removeEventListener("visibilitychange", release);
      removeEventListener("keydown", key);
      removeEventListener("keyup", key);
    };
  }, []);
  const place = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    hand.current.x = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width));
  };
  const lift = () => (hand.current.down = false);
  const on = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (!e.isPrimary) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      place(e);
      hand.current.down = hand.current.tapped = true;
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => e.isPrimary && hand.current.down && place(e),
    onPointerUp: lift,
    onPointerCancel: lift,
    onLostPointerCapture: lift,
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
  };
  return [hand, on] as const;
}

/** Od zarzucenia do końca holu: jedna powierzchnia dotyku, więc palec położony przed braniem już trzyma. */
export function Hol({ mechanic, fish, waitMs, seed, onEnd }: { mechanic: MechanicId; fish: RybyFish; waitMs: number; seed: number; onEnd: (result: Catch) => void }) {
  const m = MECHANICS[mechanic];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<{ text: string; alarm?: boolean }>({ text: "Czekaj na branie…" });
  const [hot, setHot] = useState(false);
  const [hand, on] = useHand();
  const end = useRef(onEnd);
  end.current = onEnd;

  useEffect(() => {
    const canvas = canvasRef.current;
    const c = canvas?.getContext("2d");
    if (!canvas || !c) return;
    const ink = rybyInk(canvas);
    const resize = new ResizeObserver(() => fitCanvas(canvas));
    resize.observe(canvas);
    fitCanvas(canvas);
    const fx = createFx();
    const fresh = m.create(fish, createRng(seed));
    const startAt = m.view(fresh, hand.current).distance;

    let state: typeof fresh | null = null;
    let waited = 0;
    let rest = 0;
    let last = performance.now();
    let time = 0;
    let over = 0;
    let shown = "";
    let wasHot = false;
    let bend = 0;
    let bendSpeed = 0;
    let reel = 0;
    let angle = 0;
    let bubble = 0;
    let nibbled = 0;
    let splashed = false;
    let lean = 0;
    let from = { x: 0, y: 0 };

    let raf = requestAnimationFrame(function frame(now) {
      const dt = Math.min(MAX_FRAME_MS, Math.max(0, now - last));
      last = now;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const depth = (distance: number) => height * (0.62 - 0.42 * distance);
      const moving = fx.advance(dt);
      const visual = moving / 1000;
      time += visual;

      if (!state) {
        waited += dt;
        const spot = { x: width / 2, y: depth(startAt) };
        if (nibbled <= NIBBLES.length && waited >= (nibbled ? CAST_MS + NIBBLES[nibbled - 1] * waitMs : CAST_MS)) {
          nibbled++;
          fx.burst("small", spot.x, spot.y);
        }
        if (waited >= CAST_MS + waitMs) {
          state = fresh;
          hand.current.tapped = false;
          navigator.vibrate?.(VIBRATE.turn);
          fx.burst("medium", spot.x, spot.y);
          fx.say("Bierze!", spot.x, spot.y - 36);
        }
      } else if (!m.outcome(state)) {
        for (rest += moving; rest >= TICK && !m.outcome(state); rest -= TICK) {
          const before = state;
          state = m.step(state, hand.current);
          hand.current.tapped = false;
          m.react(before, state, fx, { ...from, width, height });
        }
        const result = m.outcome(state);
        if (result) {
          fx.freeze(FREEZE_MS);
          if (result.landed) navigator.vibrate?.(VIBRATE.cup);
          else navigator.vibrate?.(VIBRATE.mistake);
          if (!result.landed) fx.jolt(1);
        }
      }

      const result = state && m.outcome(state);
      if (result) over += moving;
      const frozen = moving === 0;
      const v = m.view(state ?? fresh, hand.current);
      const held = !!state && !result && v.held;
      // Sprężyna: naciśnięcie od razu szarpie szczytówką i lekko ją przestrzeliwuje.
      const bendTo = !state || result ? 0 : v.tension * 0.85 + (held ? 0.2 : 0) + (v.wild === 1 ? 0.2 : 0);
      const s = Math.min(0.033, visual);
      bendSpeed += ((bendTo - bend) * 260 - bendSpeed * 18) * s;
      bend += bendSpeed * s;
      if (held) reel += visual * 14;
      lean += ((v.lean ?? 0) - lean) * Math.min(1, visual * 16);
      const tip = { x: width * 0.74 - bend * 26, y: height * 0.72 + bend * 14 };
      if (v.lean !== undefined) tip.x = width * 0.5 + lean * width * 0.34;

      let scene: RybyScene["fish"] = null;
      let bobber: RybyScene["bobber"] = null;
      let line: RybyScene["line"] = null;
      let whip: number | null = null;
      if (!state) {
        const cast = Math.min(1, waited / CAST_MS);
        const near = Math.max(0, (waited - CAST_MS) / waitMs);
        const start = depth(startAt);
        const sunk = NIBBLES.some((n) => waited >= CAST_MS + n * waitMs && waited < CAST_MS + n * waitMs + NIBBLE_MS) ? 0.55 : 0;
        bobber = { x: tip.x + (width / 2 - tip.x) * easeOut(cast), y: tip.y + (start - tip.y) * easeOut(cast) - Math.sin(Math.PI * cast) * 60 + (cast === 1 ? Math.sin(time * 3) * 2 : 0), sunk };
        line = { x: bobber.x, y: bobber.y, tension: 0.3, color: "text", tremble: 0 };
        // Cień podpływa do spławika tym bliżej, im bliżej branie.
        from = { x: width / 2 - (1 - easeOut(near)) * width * 0.75 - 30, y: start + 14 };
        scene = { ...from, angle: 0, scale: 0.8, wag: Math.sin(time * 7) * 0.3, alpha: 0.35 + 0.45 * near, size: fish.size, lit: null };
      } else {
        const scale = 0.75 + (1 - v.distance) * 0.35;
        if (!result) {
          const x = width / 2 + (v.heading ?? Math.sin(time * 1.1) * 0.43) * width * 0.3 + Math.sin(time * 16) * v.wild * 9;
          const y = depth(v.distance) + Math.cos(time * 13) * v.wild * 5;
          // Ryba odwraca się od wędki, gdy szarpie; w spokoju ciągnie ją żyłka albo płynie w bok.
          const away = Math.atan2(y - tip.y, x - tip.x);
          const target = v.heading !== undefined ? (v.heading > 0 ? -0.45 : Math.PI + 0.45) : v.wild >= 0.35 ? away + Math.sin(time * 18) * v.wild * 0.4 : held ? away + Math.PI : away + Math.PI * 0.65;
          angle = turnTo(angle, target, Math.min(1, visual * 14));
          from = { x: from.x + (x - from.x) * Math.min(1, visual * 9), y: from.y + (y - from.y) * Math.min(1, visual * 9) };
          const mouth = (FISH_WIDTH[fish.size] / 2) * scale * 0.92;
          const wag = Math.sin(time * (v.wild === 1 ? 42 : held ? 16 : 9)) * (v.wild === 1 ? 0.7 : 0.35);
          line = { x: from.x + Math.cos(angle) * mouth, y: from.y + Math.sin(angle) * mouth, tension: Math.min(1, v.tension), color: v.alarm || m.bar.hot(state) ? "warning" : "text", tremble: v.alarm ? 1 : m.bar.hot(state) ? 0.5 : 0 };
          scene = { ...from, angle, scale, wag, alpha: 0.85, size: fish.size, lit: null };
          bubble += held && !reducedMotion ? visual * 9 : 0;
          if (bubble >= 1) {
            bubble = 0;
            fx.ripples.push({ x: from.x - Math.cos(angle) * mouth, y: from.y - Math.sin(angle) * mouth, r: 10 + mouth * 0.15, life: 0.8 });
          }
        } else if (result.landed) {
          const p = reducedMotion ? 1 : Math.min(1, over / LEAP_MS);
          if (!splashed && !frozen) {
            splashed = true;
            fx.burst("large", from.x, from.y);
          }
          scene = {
            x: from.x + (width / 2 - from.x) * easeOut(p),
            y: from.y + (height * 0.42 - from.y) * easeOut(p) - Math.sin(Math.PI * p) * height * 0.16,
            angle: turnTo(angle, 0, easeOut(p)) + Math.sin(p * Math.PI * 3) * 0.35 * (1 - p),
            scale: scale + (1.3 - scale) * easeOut(p),
            wag: Math.sin(time * 34) * 0.6 * (1 - p),
            alpha: 1,
            size: fish.size,
            lit: splashed ? fish.temperament : null,
          };
        } else {
          const p = Math.min(1, over / ESCAPE_MS);
          whip = result.lost?.[0] === "Żyłka pękła" ? p : 1;
          if (!splashed && !frozen) {
            splashed = true;
            fx.burst("medium", from.x, from.y);
          }
          scene = { x: from.x, y: from.y - p * p * height * 0.8, angle: turnTo(angle, -Math.PI / 2, Math.min(1, p * 4)), scale, wag: Math.sin(time * 40) * 0.6, alpha: 0.85 * (1 - p), size: fish.size, lit: null };
        }
      }

      if (canvas.width && canvas.height) {
        // Pierścień i tor palca leżą pod napisami, ale nad wodą, i nie trzęsą się ze sceną.
        const overlay = state && !result && m.overlay ? () => m.overlay!(c, state, { ...from, width, height }, ink, hand.current) : undefined;
        drawRyby(c, { width, height, time, shake: fx.shake(now), tip, bend, reel, line, whip, bobber, fish: scene, drops: fx.drops, ripples: fx.ripples, labels: fx.labels }, ink, overlay);
      }

      if (barRef.current) barRef.current.style.width = `${m.bar.value(state ?? fresh)}%`;
      const next = !state ? { text: "Czekaj na branie…" } : result ? { text: "" } : m.text(state);
      if (next.text !== shown) {
        shown = next.text;
        setStatus(next);
      }
      const isHot = !!state && !result && m.bar.hot(state);
      if (isHot !== wasHot) setHot((wasHot = isHot));

      if (result && over >= (reducedMotion ? 400 : result.landed ? LEAP_MS : ESCAPE_MS)) return end.current({ fish, landed: result.landed, distance: v.distance * 100, lost: result.lost });
      raf = requestAnimationFrame(frame);
    });
    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
    };
  }, [m, fish, waitMs, seed]);

  return (
    <div className="flex grow touch-none flex-col gap-3.5 select-none [-webkit-touch-callout:none]" {...on}>
      <Water>
        <canvas ref={canvasRef} className="absolute inset-0 size-full" role="img" aria-label="Woda, wędka i ryba na żyłce" />
        <p className={`absolute inset-x-3 top-3 flex h-10 items-center justify-center gap-2 text-lg font-bold ${status.alarm ? "rounded-chip bg-bg text-warning-text" : ""}`} role="status">
          {status.alarm && <Warning size={22} weight="fill" aria-hidden />}
          {status.text}
        </p>
      </Water>
      <div>
        <p className="label flex justify-between">
          {m.bar.label}
          {hot && <span className="text-warning-text">{m.bar.hotText}</span>}
        </p>
        <div className={`relative mt-1 h-6 overflow-hidden rounded-full bg-raised ${hot ? "ring-2 ring-warning" : ""}`}>
          {/* Skośne paski: strefę zerwania widać też bez koloru. */}
          {m.bar.stripes && <span className="absolute inset-y-0 right-0 opacity-60" style={{ left: `${DANGER}%`, backgroundImage: STRIPES }} aria-hidden />}
          <div ref={barRef} data-tension className={`relative h-full rounded-full ${hot ? "bg-warning" : "bg-fg"}`} />
        </div>
      </div>
    </div>
  );
}

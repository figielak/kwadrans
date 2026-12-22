import { createRng } from "@kwadrans/games";
import { useEffect, useRef, useState } from "react";
import { VIBRATE } from "../vibrate.ts";
import { RYBY_FISH, RYBY_WATER } from "./colors.ts";
import { drawFish, drawFx, FISH_WIDTH, rybyInk, type RybyInk } from "./rybyDraw.ts";
import { createFx, reducedMotion } from "./rybyFx.ts";
import { useHand, Water } from "./RybyHol.tsx";
import { type Creature, createDive, type CreatureKind, type Dive, DIVE_DEPTH, diveX, stepDive, swimsRight } from "./rybyProby.ts";
import { fitCanvas } from "./sloikDraw.ts";

const TICK = 1000 / 60;
const MAX_FRAME_MS = 100;
/** Na końcu ryby wyskakują z wody jedna po drugiej, razem najwyżej tyle ms, i chwila na ostatnią. */
const SHOWER_MS = 1500;
const SHOWER_STEP_MS = 120;
const LAST_MS = 650;
/** Gdzie na wysokości sceny jest haczyk: w dół widać więcej pod nim, w górę nad nim. */
const HOOK_AT = { down: 0.28, up: 0.68 };

const LIT: Record<Exclude<CreatureKind, "jelly">, keyof typeof RYBY_FISH> = { small: "jerky", medium: "calm", big: "stubborn", gold: "gold" };
export const metres = (depth: number) => Math.round(depth / 5);
export type DiveResult = { points: number; fish: number; gold: number; deepest: number };
const pointsOf = (d: Dive) => d.caught.reduce((sum, f) => sum + f.points, 0);

function creature(c: CanvasRenderingContext2D, k: number, kind: CreatureKind, r: number, x: number, y: number, angle: number, time: number, ink: RybyInk, alpha = 1) {
  if (kind !== "jelly") return drawFish(c, { x, y, angle, scale: (r * 2.5 * k) / FISH_WIDTH.small, wag: Math.sin(time * 9 + r + x * 0.05) * 0.35, alpha, size: "small", lit: LIT[kind] }, ink);
  const size = r * k;
  const pulse = 1 + Math.sin(time * 5) * 0.08;
  c.save();
  c.translate(x, y);
  c.strokeStyle = c.fillStyle = RYBY_WATER.jelly;
  c.lineWidth = 2;
  c.beginPath();
  for (let i = -2; i <= 2; i++) {
    c.moveTo(i * size * 0.32, 0);
    c.quadraticCurveTo(i * size * 0.32 + Math.sin(time * 4 + i) * 6, size * 0.7, i * size * 0.3, size * 1.3);
  }
  c.stroke();
  c.scale(pulse, 1 / pulse);
  c.beginPath();
  c.arc(0, 0, size, Math.PI, 0);
  c.fill();
  // Znak na kloszu odróżnia meduzę od ryb także bez koloru.
  c.fillStyle = ink.bg;
  c.font = `800 ${size}px ${ink.font}`;
  c.textAlign = "center";
  c.fillText("!", 0, -size * 0.12);
  c.restore();
}

/** Jedno zanurzenie: zaczyna się od pierwszego dotknięcia. */
export function Glebia({ seed, onEnd }: { seed: number; onEnd: (result: DiveResult) => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hand, on] = useHand();
  const [hud, setHud] = useState({ points: 0, depth: 0, text: "Dotknij i prowadź haczyk" });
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
    let dive = createDive(createRng(seed));
    let started = false;
    let rest = 0;
    let time = 0;
    let last = performance.now();
    let hookAt = HOOK_AT.down;
    let over = 0;
    let shownText = "";
    let shownPoints = 0;
    let shownDepth = 0;
    let thrown = 0;

    function react(before: Dive, x: number, y: number) {
      if (dive.last === "hook" || dive.last === "catch") {
        const f = dive.caught[dive.caught.length - 1];
        const big = f.kind === "big" || dive.last === "hook";
        fx.burst(f.kind === "gold" ? "large" : big ? "medium" : "small", x, y);
        fx.freeze(f.kind === "gold" ? 90 : big ? 50 : 0);
        fx.say(f.kind === "gold" ? `Złota! +${f.points}` : `+${f.points}${dive.combo > 1 ? ` ×${dive.combo}` : ""}`, Math.min(canvas!.clientWidth - 70, Math.max(70, x)), y - 34, f.kind === "gold" || dive.combo > 2);
        if (big || f.kind === "gold") navigator.vibrate?.(VIBRATE.jerk);
      } else if (dive.last === "jelly") {
        fx.jolt(0.75);
        const lost = before.caught.length - dive.caught.length;
        fx.say(lost ? `Meduza! −${lost}` : "Meduza!", Math.min(canvas!.clientWidth - 80, Math.max(80, x)), y - 34);
        navigator.vibrate?.(VIBRATE.mistake);
      } else if (dive.last === "bottom") {
        fx.burst("medium", x, y);
        fx.say("Dno!", canvas!.clientWidth / 2, y - 40, true);
      }
    }

    function draw(now: number, width: number, height: number) {
      const k = width / 100;
      const hook = { x: dive.x * k, y: height * hookAt };
      const top = dive.y - hook.y / k;
      const at = (y: number) => (y - top) * k;
      const ratio = c!.canvas.width / width;
      const shake = fx.shake(now);
      c!.setTransform(ratio, 0, 0, ratio, 0, 0);
      c!.globalAlpha = 1;
      c!.save();
      c!.translate(shake.x, shake.y);
      // Niebo, woda i mrok, który gęstnieje z głębokością.
      c!.fillStyle = ink.sky;
      c!.fillRect(-20, -20, width + 40, height + 40);
      const surface = Math.max(-20, at(0));
      c!.fillStyle = ink.water;
      c!.fillRect(-20, surface, width + 40, height + 40 - surface);
      c!.globalAlpha = Math.min(0.72, (Math.max(0, dive.y) / DIVE_DEPTH) * 0.8);
      c!.fillStyle = ink.bg;
      c!.fillRect(-20, surface, width + 40, height + 40 - surface);
      c!.globalAlpha = 1;
      // Światło przy haczyku.
      const glow = c!.createRadialGradient(hook.x, hook.y, 4, hook.x, hook.y, 38 * k);
      glow.addColorStop(0, RYBY_WATER.glow);
      glow.addColorStop(1, RYBY_WATER.clear);
      c!.fillStyle = glow;
      c!.fillRect(-20, surface, width + 40, height + 40 - surface);
      // Pęcherzyki w świecie: pokazują prędkość.
      c!.strokeStyle = RYBY_WATER.wave;
      c!.lineWidth = 2;
      for (let i = Math.max(1, Math.floor(top / 9)); i * 9 < top + height / k; i++) {
        c!.beginPath();
        c!.arc(((i * 61) % 97) * k, at(i * 9), 2 + (i % 4), 0, Math.PI * 2);
        c!.stroke();
      }
      if (at(DIVE_DEPTH) < height + 20) {
        c!.fillStyle = ink.bg;
        c!.fillRect(-20, at(DIVE_DEPTH) + 3 * k, width + 40, height);
      }
      const seen = (y: number) => at(y) > -60 && at(y) < height + 60;
      const taken = new Set([...dive.gone, ...dive.caught.map((f) => f.id)]);
      for (const f of dive.creatures) {
        if (taken.has(f.id) || !seen(f.y)) continue;
        creature(c!, k, f.kind, f.r, diveX(f, dive.tick) * k, at(f.y), swimsRight(f, dive.tick) ? 0 : Math.PI, time, ink);
      }
      // Żyłka i haczyk; po użądleniu haczyk miga wolniej niż 3 razy na sekundę.
      c!.strokeStyle = ink.text;
      c!.lineWidth = 1.5;
      c!.beginPath();
      c!.moveTo(width / 2 + (hook.x - width / 2) * 0.4, Math.max(-20, surface - 60));
      c!.lineTo(hook.x, hook.y - 8);
      c!.stroke();
      if (!dive.over) {
        const list = dive.caught.slice(-9);
        list.forEach((f, i) => {
          const r = (byId.get(f.id) as Creature).r;
          creature(c!, k, f.kind, r * 0.75, hook.x + Math.sin(i * 2.4) * (4 + i * 2.2), hook.y + 10 + i * 5, Math.PI / -2 + Math.sin(time * 7 + i * 2) * 0.35, time, ink);
        });
      }
      c!.globalAlpha = dive.tick < dive.stunnedUntil ? 0.5 : 1;
      c!.lineWidth = 3.5;
      c!.lineCap = "round";
      c!.beginPath();
      c!.moveTo(hook.x, hook.y - 8);
      c!.lineTo(hook.x, hook.y + 4);
      c!.arc(hook.x - 5, hook.y + 4, 5, 0, Math.PI * 0.95);
      c!.stroke();
      c!.globalAlpha = 1;
      // Finał: zdobycz wyskakuje z wody.
      if (dive.over) {
        const step = Math.min(SHOWER_STEP_MS, SHOWER_MS / Math.max(1, dive.caught.length));
        dive.caught.forEach((f, i) => {
          const p = reducedMotion ? 0.5 : (over - i * step) / 900;
          if (p <= 0 || p >= 1) return;
          const x = width / 2 + Math.sin(i * 2.1) * width * 0.38 * p;
          creature(c!, k, f.kind, (byId.get(f.id) as Creature).r, x, surface - Math.sin(Math.PI * p) * height * (0.34 + 0.1 * (i % 3)), -Math.PI / 2 + p * Math.PI, time, ink);
        });
      }
      drawFx(c!, fx, ink);
      c!.restore();
    }
    const byId = new Map(dive.creatures.map((f) => [f.id, f]));

    let raf = requestAnimationFrame(function frame(now) {
      const dt = Math.min(MAX_FRAME_MS, Math.max(0, now - last));
      last = now;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const moving = fx.advance(dt);
      time += moving / 1000;
      if (!started && hand.current.tapped) {
        started = true;
        fx.burst("medium", width / 2, height * hookAt);
      }
      if (started && !dive.over) {
        for (rest += moving; rest >= TICK && !dive.over; rest -= TICK) {
          const before = dive;
          dive = stepDive(dive, hand.current.down ? hand.current.x * 100 : null);
          if (dive.last) react(before, (dive.x * width) / 100, height * hookAt);
        }
        if (dive.over && dive.caught.length) {
          fx.burst("large", width / 2, height * hookAt);
          navigator.vibrate?.(VIBRATE.cup);
        }
      }
      hookAt += ((dive.up ? HOOK_AT.up : HOOK_AT.down) - hookAt) * Math.min(1, (moving / 1000) * 2.2);
      if (canvas.width && canvas.height) draw(now, width, height);

      const total = pointsOf(dive);
      let points = total;
      if (dive.over) {
        over += moving;
        // Punkty liczą się od nowa, ryba po rybie.
        const step = Math.min(SHOWER_STEP_MS, SHOWER_MS / Math.max(1, dive.caught.length));
        const count = reducedMotion ? dive.caught.length : Math.min(dive.caught.length, Math.floor(over / step));
        points = dive.caught.slice(0, count).reduce((sum, f) => sum + f.points, 0);
        if (count > thrown) {
          thrown = count;
          fx.burst("small", width / 2, height * hookAt);
        }
      }
      const depth = metres(dive.y);
      const text = !started ? "Dotknij i prowadź haczyk" : dive.over ? (dive.caught.length ? "Na brzeg!" : "Pusty haczyk") : dive.up ? "Zgarniaj!" : "Omijaj ryby, płyń głębiej";
      if (text !== shownText || points !== shownPoints || depth !== shownDepth) {
        [shownText, shownPoints, shownDepth] = [text, points, depth];
        setHud({ text, points, depth });
      }
      const shower = reducedMotion ? 0 : Math.min(SHOWER_MS, dive.caught.length * SHOWER_STEP_MS);
      if (dive.over && over >= shower + LAST_MS) {
        return end.current({ points: total, fish: dive.caught.length, gold: dive.caught.filter((f) => f.kind === "gold").length, deepest: dive.deepest });
      }
      raf = requestAnimationFrame(frame);
    });
    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
    };
  }, [seed]);

  return (
    <div className="flex grow touch-none flex-col select-none [-webkit-touch-callout:none]" {...on}>
      <Water>
        <canvas ref={canvasRef} className="absolute inset-0 size-full" role="img" aria-label="Haczyk pod wodą, ryby i meduzy" />
        <p className="absolute inset-x-3 top-3 text-center text-lg font-bold" role="status">
          {hud.text}
        </p>
        <p className="absolute top-11 left-3 rounded-chip bg-bg/80 px-3 py-1 font-mono font-bold tabular-nums">{hud.depth} m</p>
        <p className="absolute top-11 right-3 rounded-chip bg-bg/80 px-3 py-1 font-mono font-bold tabular-nums">
          {hud.points} pkt
        </p>
      </Water>
    </div>
  );
}


import { isRybyWaterOpen, RYBY_WATERS, type RybyGear, rybySpecies, type RybySpeciesId, type RybyWater } from "@kwadrans/games";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { drawFx, placeFish } from "./rybyDraw.ts";
import { Backdrop, type Shoot } from "./RybyFilm.tsx";
import { createFx, easeOut, reducedMotion } from "./rybyFx.ts";
import { createCamera, restingTackle, sceneTime } from "./rybyKamera.ts";
import { drawFloor, drawReeds, drawWaters, SWELL } from "./rybyKrajobraz.ts";
import { drawFloat, drawRodAt, drawStand } from "./rybySprzet.ts";

/** Czas dojazdu kamery do wybranego łowiska (stała wygładzania). */
const PAN_MS = 130;
/** Wejście na ekran: spławik leci na wodę, a zaraz potem pierwsza ryba wyskakuje. */
const CAST_S = 0.55;
const FIRST_JUMP_S = 1.3;
const JUMP_EVERY_S = 5.2;
const JUMP_S = 1.05;
const NIBBLE_EVERY_S = 3.4;
/** Od „Wypłyń” do wysłania prośby. Łódź płynie dalej, póki serwer nie odpowie, więc obraz nigdy nie staje. */
export const SAIL_MS = 360;
/** Rozpęd kamery przy wypływaniu. */
const DEPART_S = 0.55;
const SHADOWS = 3;

type Jump = { id: RybySpeciesId | null; x: number; dir: 1 | -1; at: number; up: number; out: boolean };

type Props = { water: RybyWater; gear: RybyGear; caught: readonly RybySpeciesId[]; sailing: boolean; label: string };

/** Port na żywo: łowisko, mój sprzęt i ryby, które już tu złowiłem. Dotknięcie wody robi plusk i płoszy rybę. */
export function Widok({ water, gear, caught, sailing, label }: Props) {
  const tap = useRef<{ x: number; y: number } | null>(null);
  // Pętla czyta bieżące wartości z refa, więc zmiana łowiska nie zaczyna sceny od nowa.
  const now = useRef({ water, gear, caught, sailing });
  useEffect(() => {
    now.current = { water, gear, caught, sailing };
  });

  const draw = useMemo<Shoot>(() => {
    const fx = createFx();
    let camera = RYBY_WATERS.indexOf(water);
    let jump: Jump | null = null;
    let next = FIRST_JUMP_S;
    let turn = 0;
    let landed = false;
    let nibble = 0;
    let sail = 0;
    let shown = water;
    return (c, view) => {
      const { width, height, horizon: top, above, time, dt, ink } = view;
      const s = now.current;
      const goal = RYBY_WATERS.indexOf(s.water);
      camera = reducedMotion ? goal : Math.abs(goal - camera) < 0.002 ? goal : camera + (goal - camera) * (1 - Math.exp(-dt / PAN_MS));
      fx.advance(dt);
      const open = (id: RybyWater) => isRybyWaterOpen(id, s.gear);
      const here = Math.max(0, 1 - Math.abs(goal - camera) * 1.6);
      const shake = fx.shake(time * 1000);
      const t = sceneTime();

      if (shown !== s.water) {
        shown = s.water;
        jump = null;
        next = time + 0.75;
      }
      c.save();
      // Kadr jest minimalnie większy, żeby drgnięcie nie odsłoniło brzegu.
      sail = s.sailing ? Math.min(1, sail + dt / SAIL_MS) : 0;
      const zoom = 1 + (Math.abs(shake.x) + Math.abs(shake.y) + Math.abs(shake.roll) * 200) * 0.006;
      c.translate(width / 2 + shake.x, height / 2 + shake.y);
      c.rotate(shake.roll);
      c.scale(zoom, zoom);
      c.translate(-width / 2, -height / 2);
      drawWaters(c, camera, view, t, open);

      // Cienie pod powierzchnią: tyle, że wiadomo, że coś tam pływa.
      for (let i = 0; i < SHADOWS; i++) {
        const dir = i % 2 ? -1 : 1;
        const u = (t * (0.035 + i * 0.012) + i * 0.37) % 1.3;
        const x = (dir > 0 ? u - 0.15 : 1.15 - u) * width;
        const y = top + (height - top) * (0.24 + i * 0.13) + Math.sin(t * 0.7 + i) * 4;
        c.globalAlpha = 0.3 * here;
        placeFish(c, s.caught[i % Math.max(1, s.caught.length)] ?? "karp", x, y, 40 + i * 17, 0, dir, { phase: t * 5 + i, amp: 0.9 }, ink.bg);
        c.globalAlpha = 1;
      }

      if (!reducedMotion && open(s.water) && here > 0.9 && !jump && time >= next) {
        const dir = turn % 2 ? -1 : 1;
        jump = { id: s.caught.length ? s.caught[(turn * 5 + 1) % s.caught.length] : null, x: width * (dir > 0 ? 0.22 : 0.6) + (turn % 3) * width * 0.05, dir, at: time, up: height * (0.17 + 0.03 * (turn % 3)), out: false };
        turn++;
        next = time + JUMP_EVERY_S;
      }
      if (jump) {
        const base = top + (height - top) * 0.36;
        const p = (time - jump.at) / JUMP_S;
        const spot = (q: number) => ({ x: jump!.x + jump!.dir * width * 0.24 * q, y: base - 4 * jump!.up * q * (1 - q) });
        if (!jump.out) {
          jump.out = true;
          fx.burst("small", jump.x, base);
        }
        if (p >= 1) {
          const end = spot(1);
          fx.burst("medium", end.x, base);
          jump = null;
        } else {
          const { x, y } = spot(p);
          const size = jump.id ? { small: 62, medium: 86, big: 112 }[rybySpecies(jump.id).size] : 74;
          // Nos idzie za torem lotu: w górę na starcie, w dół przed wodą.
          const tilt = Math.atan2(-4 * jump.up * (1 - 2 * p), width * 0.24);
          c.save();
          c.beginPath();
          c.rect(-20, -above, width + 40, base + above + 4);
          c.clip();
          placeFish(c, jump.id ?? "karp", x, y, size, tilt, jump.dir, { phase: time * 26, amp: 1.1, flap: Math.sin(time * 24), gape: 0.6 }, jump.id ? undefined : ink.bg);
          c.restore();
        }
      }
      drawReeds(c, width, height, t, (1 - Math.min(1, camera * 2)) * (1 - view.play));

      // Mój sprzęt: łódź kołysze się z falą, wędka razem z nią.
      const swell = reducedMotion ? 0 : SWELL[s.water];
      const rock = s.gear.boat > 1 ? Math.sin(time * 1.25) * swell : 0;
      const lift = rock * 2.2 + Math.sin(Math.PI * sail) * 14;
      const { tip, float: rest, scale, slack } = restingTackle(view);
      const from = { x: tip.x, y: tip.y + lift };
      const fly = reducedMotion ? 1 : Math.min(1, time / CAST_S);
      const bob = Math.sin(time * 2.1) * 2.2 * (reducedMotion ? 0 : 1 - view.play);
      if (fly === 1 && !landed) {
        landed = true;
        nibble = time + 1.1;
        if (!reducedMotion) fx.burst("small", rest.x, rest.y);
      }
      if (landed && !reducedMotion && !s.sailing && time >= nibble) {
        nibble = time + NIBBLE_EVERY_S;
        fx.ripples.push({ x: rest.x, y: rest.y + 4, r: 26, life: 1 });
      }
      const dip = landed && !reducedMotion ? Math.max(0, 1 - Math.abs(nibble - NIBBLE_EVERY_S + 0.16 - time) / 0.16) : 0;
      if (s.sailing && sail > 0 && sail - dt / SAIL_MS <= 0) fx.burst("large", width * 0.5, height * 0.84);
      const float = { x: from.x + (rest.x - from.x) * easeOut(fly), y: from.y + (rest.y - from.y) * easeOut(fly) - Math.sin(Math.PI * fly) * height * 0.14 + bob + dip * 9 };

      c.strokeStyle = ink.text;
      for (const r of fx.ripples) {
        c.globalAlpha = r.life * 0.55;
        c.lineWidth = 2;
        c.beginPath();
        c.ellipse(r.x, r.y, r.r * (1.4 - r.life), r.r * (1.4 - r.life) * 0.34, 0, 0, Math.PI * 2);
        c.stroke();
      }
      c.globalAlpha = 0.85;
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(from.x, from.y);
      c.quadraticCurveTo((from.x + float.x) / 2, (from.y + float.y) / 2 + slack, float.x, float.y);
      c.stroke();
      c.globalAlpha = 1 - dip * 0.35;
      drawFloat(c, s.gear.float, float.x, float.y, scale, t);
      c.globalAlpha = 1;
      drawFx(c, fx, ink);

      c.save();
      c.translate(width / 2, height);
      c.rotate(rock * 0.008);
      c.translate(-width / 2, -height + lift);
      drawStand(c, s.gear, width, height, t);
      const base = { x: width * 0.94, y: height + 12 };
      drawRodAt(c, s.gear.rod, base, { x: (base.x + from.x) / 2 + 10, y: (base.y + from.y - lift) / 2 - 10 }, { x: from.x, y: from.y - lift }, { x: width * 0.88, y: height - 22 }, 2.4 + sail * 9, ink);
      c.restore();
      drawFloor(c, view, ink.bg);
      c.restore();

      if (tap.current) {
        const { x, y } = tap.current;
        tap.current = null;
        if (y > top) {
          fx.burst("small", x, y);
          // Spłoszona ryba wyskakuje zaraz po plusku.
          if (!jump) next = Math.min(next, time + 0.28);
        }
      }
    };
    // Scena żyje tyle co ekran; resztę czyta z `now`.
  }, []);

  const camera = useMemo(() => createCamera("port"), []);
  /** Najazd rusza razem z dotknięciem „Wypłyń”, więc obraz nie czeka na serwer. */
  const since = useRef<number | null>(null);
  const rise = useCallback(() => {
    if (!now.current.sailing) return 0;
    const seconds = (performance.now() - (since.current ??= performance.now())) / 1000;
    return 1 - Math.exp(-((seconds / DEPART_S) ** 2));
  }, []);

  return (
    <div
      className="absolute inset-0"
      onPointerDown={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        tap.current = { x: e.clientX - box.left, y: e.clientY - box.top };
      }}
    >
      {/* Przy ograniczonym ruchu klatka stoi, więc nowe łowisko to nowy obraz. */}
      <Backdrop key={reducedMotion ? water : "live"} camera={camera} draw={draw} rise={rise} label={label} />
    </div>
  );
}

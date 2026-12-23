import { type RybyGear, type RybyHaulFish, type RybySize, type RybySpeciesId, rybySpecies, type RybyWater } from "@kwadrans/games";
import { Warning } from "@phosphor-icons/react";
import { type PointerEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { VIBRATE } from "../vibrate.ts";
import { CAUGHT_LENGTH, drawRyby, FISH_WIDTH, rybyInk, type RybyScene } from "./rybyDraw.ts";
import { createFight, DANGER, distanceOf, type Fight, isHot, outcomeOf, phaseOf, react, stepFight, textOf } from "./rybyFight.ts";
import { createFx, easeOut, reducedMotion } from "./rybyFx.ts";
import { BACKDROP, createCamera, PANEL_IN, sceneTime, type SeenFish } from "./rybyKamera.ts";
import { lessonText } from "./rybyNauka.ts";
import { fitCanvas } from "./sloikDraw.ts";

const TICK = 1000 / 60;
/** Dłuższa przerwa między klatkami (zwis, ukryta karta) nie jest nadrabiana, tylko przepada. */
const MAX_FRAME_MS = 100;
const STRIPES = "repeating-linear-gradient(135deg, var(--color-warning) 0 4px, transparent 4px 9px)";
const CAST_MS = 450;
/** Podskubywanie przed braniem, w częściach czekania. */
const NIBBLES = [0.45, 0.72];
const NIBBLE_MS = 260;
/** Zatrzymanie klatki po rozstrzygnięciu holu, a po nim lot ryby albo ucieczka. */
const FREEZE_MS = 100;
/** Niewybrane cienie odpływają. */
const GHOST_MS = 700;
const LEAP_MS = 750;
const ESCAPE_MS = 650;

/** Okno sceny między panelami; sam obraz sięga dalej, pod nie (`Backdrop`). */
export const Water = ({ children }: { children: ReactNode }) => <div className="relative -mx-4 min-h-72 grow">{children}</div>;

/** Kąt najkrótszą drogą w stronę celu. */
const turnTo = (from: number, to: number, part: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * part;

/** Palec na całej powierzchni; spacja zastępuje dotknięcie. */
function useHold() {
  const down = useRef(false);
  useEffect(() => {
    const release = () => (down.current = false);
    const key = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      e.preventDefault();
      down.current = e.type === "keydown";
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
  const lift = () => (down.current = false);
  const on = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (!e.isPrimary) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      down.current = true;
    },
    onPointerUp: lift,
    onPointerCancel: lift,
    onLostPointerCapture: lift,
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
  };
  return [down, on] as const;
}

type Props = {
  water: RybyWater;
  fish: RybyHaulFish;
  /** Mój sprzęt; siłę ryby zmienia tylko wędka, reszta jest na obrazku. */
  gear: RybyGear;
  waitMs: number;
  /** Numer rzutu w nauce. */
  lesson: number | null;
  /** Zdanie po holu, gdy wynik jeszcze nie wrócił z serwera. */
  waiting: string | false;
  /** Hol rozstrzygnięty: zapis dotknięć rusza na serwer, zanim ryba wyskoczy z wody. Oddaje gatunek z odpowiedzi serwera. */
  onResult: (ticks: number[]) => Promise<RybySpeciesId | null>;
  /** Koniec lotu albo ucieczki; `distance` od 0 do 100. */
  onEnd: (distance: number) => void;
};

/** Od zarzucenia do końca holu: jedna powierzchnia dotyku, więc palec położony przed braniem już trzyma. */
export function Hol({ water, fish, gear, waitMs, lesson, waiting, onResult, onEnd }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<{ text: string; alarm?: boolean }>({ text: "Czekaj na branie…" });
  const [hot, setHot] = useState(false);
  const [down, on] = useHold();
  const calls = useRef({ onResult, onEnd });
  calls.current = { onResult, onEnd };

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const c = canvas?.getContext("2d");
    if (!canvas || !c) return;
    const ink = rybyInk(canvas);
    const resize = new ResizeObserver(() => fitCanvas(canvas));
    resize.observe(canvas);
    fitCanvas(canvas);
    const fx = createFx();
    const camera = createCamera("haul");
    const seen = camera.seen();
    /** Skąd cień płynie do spławika: z miejsca, w którym gracz go wybrał; ustala to pierwsza klatka. */
    let origin: { x: number; y: number } | null = null;
    let others: { x: number; y: number; size: RybySize }[] = [];
    const fresh = createFight(fish, gear.rod);
    const startAt = distanceOf(fresh);

    let state: Fight | null = null;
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
    let alive = true;
    /** Do odpowiedzi serwera wyciągnięta ryba jest cieniem. */
    let species: RybySpeciesId | null = null;
    let from = { x: 0, y: 0 };

    let raf = 0;
    const frame = (now: number) => {
      const dt = Math.min(MAX_FRAME_MS, Math.max(0, now - last));
      last = now;
      const view = camera.frame(canvas);
      const { width, height } = view;
      if (!origin) {
        const page = canvas.getBoundingClientRect();
        const local = (f: SeenFish) => ({ x: f.x - page.left, y: f.y - page.top - view.top });
        const mine = seen.find((f) => f.chosen);
        origin = mine ? local(mine) : { x: -width * 0.25, y: height * 0.4 };
        others = seen.filter((f) => !f.chosen).map((f) => ({ ...local(f), size: f.size }));
      }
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
          navigator.vibrate?.(VIBRATE.turn);
          fx.burst("medium", spot.x, spot.y);
          fx.say("Bierze!", spot.x, spot.y - 36);
        }
      } else if (!outcomeOf(state)) {
        for (rest += moving; rest >= TICK && !outcomeOf(state); rest -= TICK) {
          const before = state;
          state = stepFight(state, down.current);
          react(before, state, fx, { ...from, width, height });
        }
        const result = outcomeOf(state);
        if (result) {
          void calls.current.onResult(state.ticks).then((id) => alive && (species = id));
          fx.freeze(FREEZE_MS);
          if (result.landed) navigator.vibrate?.(VIBRATE.cup);
          else navigator.vibrate?.(VIBRATE.mistake);
          if (!result.landed) fx.jolt(1);
        }
      }

      const result = state && outcomeOf(state);
      if (result) over += moving;
      const frozen = moving === 0;
      const fight = state ?? fresh;
      const phase = phaseOf(fight);
      const wild = phase === "jerk" ? 1 : phase === "warning" ? 0.35 : 0;
      const tension = fight.haul.tension / 100;
      const distance = distanceOf(fight);
      const hotNow = !!state && !result && isHot(state);
      const held = !!state && !result && down.current;
      // Sprężyna: naciśnięcie od razu szarpie szczytówką i lekko ją przestrzeliwuje.
      const bendTo = !state || result ? 0 : tension * 0.85 + (held ? 0.2 : 0) + (wild === 1 ? 0.2 : 0);
      const s = Math.min(0.033, visual);
      bendSpeed += ((bendTo - bend) * 260 - bendSpeed * 18) * s;
      bend += bendSpeed * s;
      if (held) reel += visual * 14;
      const tip = { x: width * 0.74 - bend * 26, y: height * 0.72 + bend * 14 };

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
        const swim = near * near * (3 - 2 * near);
        const side = origin.x > width / 2 ? 1 : -1;
        from = { x: origin.x + (width / 2 + side * 30 - origin.x) * swim, y: origin.y + (start + 14 - origin.y) * swim };
        angle = side > 0 ? Math.PI : 0;
        scene = { ...from, angle, scale: 1 - 0.2 * swim, wag: Math.sin(time * 7) * 0.3, alpha: 0.7 + 0.1 * near, size: fish.size, lit: null };
      } else {
        const scale = 0.75 + (1 - distance) * 0.35;
        if (!result) {
          const x = width / 2 + Math.sin(time * 1.1) * width * 0.13 + Math.sin(time * 16) * wild * 9;
          const y = depth(distance) + Math.cos(time * 13) * wild * 5;
          // Ryba odwraca się od wędki, gdy szarpie; w spokoju ciągnie ją żyłka albo płynie w bok.
          const away = Math.atan2(y - tip.y, x - tip.x);
          const target = wild ? away + Math.sin(time * 18) * wild * 0.4 : held ? away + Math.PI : away + Math.PI * 0.65;
          angle = turnTo(angle, target, Math.min(1, visual * 14));
          from = { x: from.x + (x - from.x) * Math.min(1, visual * 9), y: from.y + (y - from.y) * Math.min(1, visual * 9) };
          const mouth = (FISH_WIDTH[fish.size] / 2) * scale * 0.92;
          const wag = Math.sin(time * (wild === 1 ? 42 : held ? 16 : 9)) * (wild === 1 ? 0.7 : 0.35);
          line = { x: from.x + Math.cos(angle) * mouth, y: from.y + Math.sin(angle) * mouth, tension, color: wild || hotNow ? "warning" : "text", tremble: wild ? 1 : hotNow ? 0.5 : 0 };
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
            scale: scale + (CAUGHT_LENGTH[fish.size] / FISH_WIDTH[fish.size] - scale) * easeOut(p),
            wag: Math.sin(time * 34) * 0.6 * (1 - p),
            alpha: 1,
            size: fish.size,
            air: splashed,
            // Legendarna leci jako cień o dziwnym kształcie: kolory pokazuje dopiero odsłona.
            lit: splashed && species ? { species, dark: !reducedMotion && rybySpecies(species).rarity === "legendary", pose: { phase: time * 24, amp: 0.4 + 1.2 * (1 - p), flap: Math.sin(time * 20) * (1 - p), gape: 0.3 + 0.7 * (1 - p) } } : null,
          };
        } else {
          const p = Math.min(1, over / ESCAPE_MS);
          whip = result.snapped ? p : 1;
          if (!splashed && !frozen) {
            splashed = true;
            fx.burst("medium", from.x, from.y);
          }
          scene = { x: from.x, y: from.y - p * p * height * 0.8, angle: turnTo(angle, -Math.PI / 2, Math.min(1, p * 4)), scale, wag: Math.sin(time * 40) * 0.6, alpha: 0.85 * (1 - p), size: fish.size, lit: null };
        }
      }

      if (canvas.width && canvas.height) {
        const gone = Math.min(1, waited / GHOST_MS);
        const ghosts = reducedMotion || gone === 1 ? [] : others.map((f) => {
          const dir = f.x > width / 2 ? 1 : -1;
          return { ...f, x: f.x + dir * gone * gone * width * 0.5, dir, alpha: 0.7 * (1 - gone) } as const;
        });
        drawRyby(c, { place: { water, view, time: sceneTime() }, ghosts, width, height, time, shake: fx.shake(now), tip, bend, reel, line, whip, bobber, fish: scene, gear, drops: fx.drops, ripples: fx.ripples, labels: fx.labels }, ink);
      }

      if (barRef.current) barRef.current.style.width = `${fight.haul.tension}%`;
      const next = !state ? { text: "Czekaj na branie…" } : result ? { text: "" } : ((lesson !== null && lessonText(lesson, state)) || textOf(state));
      if (next.text !== shown) {
        shown = next.text;
        setStatus(next);
      }
      if (hotNow !== wasHot) setHot((wasHot = hotNow));

      if (result && over >= (reducedMotion ? 400 : result.landed ? LEAP_MS : ESCAPE_MS)) return calls.current.onEnd(distance * 100);
      raf = requestAnimationFrame(frame);
    };
    // Od razu, przed pokazaniem ekranu: między wyborem a holem nie ma pustej klatki.
    frame(last);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      resize.disconnect();
    };
  }, [water, fish, gear, waitMs, lesson]);

  return (
    <div className="flex grow touch-none flex-col gap-3.5 select-none [-webkit-touch-callout:none]" {...on}>
      <Water>
        <canvas ref={canvasRef} className={`${BACKDROP} -z-1`} role="img" aria-label="Woda, wędka i ryba na żyłce" />
        <p className={`absolute top-2 left-1/2 flex h-10 w-max max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center justify-center gap-2 rounded-chip bg-bg px-4 font-bold empty:hidden ${status.alarm ? "text-warning-text" : ""}`} role="status">
          {status.alarm && <Warning size={22} weight="fill" aria-hidden />}
          {waiting || status.text}
        </p>
      </Water>
      <div className={PANEL_IN}>
        <p className="label flex justify-between">
          Napięcie żyłki
          {hot && <span className="text-warning-text">Zaraz pęknie!</span>}
        </p>
        <div className={`relative mt-1 h-6 overflow-hidden rounded-full bg-raised ${hot ? "ring-2 ring-warning" : ""}`}>
          {/* Skośne paski: strefę zerwania widać też bez koloru. */}
          <span className="absolute inset-y-0 right-0 opacity-60" style={{ left: `${DANGER}%`, backgroundImage: STRIPES }} aria-hidden />
          <div ref={barRef} data-tension className={`relative h-full rounded-full ${hot ? "bg-warning" : "bg-fg"}`} />
        </div>
      </div>
    </div>
  );
}

import {
  createRng,
  createRybyHaul,
  createRybyTrip,
  RYBY_CASTS,
  RYBY_MAX_DISTANCE,
  RYBY_POINTS,
  RYBY_TICKS_PER_SECOND,
  type RybyFish,
  type RybyHaul,
  type RybyHaulStatus,
  type RybySize,
  type RybyTemperament,
  rybyHaulPhase,
  stepRybyHaul,
} from "@kwadrans/games";
import { Warning } from "@phosphor-icons/react";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { Screen, Stats, StickyBar } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { RYBY_FISH } from "./colors.ts";
import { type Drop, drawRyby, FISH_BODY, FISH_TAIL, FISH_WIDTH, type Label, type Ripple, rybyInk, type RybyScene } from "./rybyDraw.ts";
import { isTrophy, praise } from "./rybyShow.ts";
import { fitCanvas } from "./sloikDraw.ts";

// Prototyp „Na ryby” (faza 26), tylko pod /dev/ryby w trybie dev.

const TICK = 1000 / RYBY_TICKS_PER_SECOND;
/** Dłuższa przerwa między klatkami (zwis, ukryta karta) nie jest nadrabiana, tylko przepada. */
const MAX_FRAME_MS = 100;
/** Od tylu napięcia pasek ostrzega. */
const DANGER = 80;
const STRIPES = "repeating-linear-gradient(135deg, var(--color-warning) 0 4px, transparent 4px 9px)";
/** Tyle dobiegają punkty złowionej ryby. */
const COUNT_MS = 500;

const SIZE_NAME: Record<RybySize, string> = { small: "Mała ryba", medium: "Średnia ryba", big: "Duża ryba" };
const SHADOW_NAME: Record<RybySize, string> = { small: "Mały cień", medium: "Średni cień", big: "Duży cień" };
const SIZE_ORDER: Record<RybySize, number> = { small: 0, medium: 1, big: 2 };
/** Sposób pływania zdradza temperament. `label` mówi to samo czytnikowi ekranu. */
const SWIM: Record<RybyTemperament, { className: string; label: string }> = {
  calm: { className: "animate-[ryby-calm_10s_ease-in-out_infinite]", label: "płynie spokojnie" },
  jerky: { className: "animate-[ryby-jerky_5s_ease-out_infinite]", label: "płynie zrywami" },
  diver: { className: "animate-[ryby-diver_8s_ease-in-out_infinite]", label: "co chwilę nurkuje" },
  stubborn: { className: "animate-[ryby-stubborn_7s_ease-in-out_infinite]", label: "prawie stoi w miejscu" },
};
const LOST: Record<Exclude<RybyHaulStatus, "fighting" | "landed">, [title: string, reason: string]> = {
  snapped: ["Żyłka pękła", "Puść, gdy ryba szarpie."],
  slack: ["Ryba się zerwała", "Żyłka była za luźna."],
  timeout: ["Ryba uciekła", "Hol trwał za długo."],
};

function Shadow({ size, className = "" }: { size: RybySize; className?: string }) {
  return (
    <svg viewBox="0 0 100 40" width={FISH_WIDTH[size]} className={`fill-bg/80 ${className}`} aria-hidden>
      <path d={FISH_BODY + FISH_TAIL} />
    </svg>
  );
}

const Water = ({ children }: { children: ReactNode }) => <div className="relative min-h-72 grow overflow-hidden rounded-tile bg-water">{children}</div>;

function Pick({ fish, cast, onPick }: { fish: RybyFish[]; cast: number; onPick: (fish: RybyFish) => void }) {
  return (
    <Water>
      <div className="absolute inset-0 flex flex-col">
        {fish.map((f, i) => (
          <button
            key={f.size}
            type="button"
            className="@container relative min-h-12 w-full grow overflow-hidden text-left"
            aria-label={`${SHADOW_NAME[f.size]}, ${SWIM[f.temperament].label}, ${RYBY_POINTS[f.size].join("-")} pkt`}
            onClick={() => onPick(f)}
          >
            {/* Przesunięcie w czasie, żeby cienie nie płynęły równo. */}
            <span className={`absolute top-1/2 left-0 -mt-5 block w-fit ${SWIM[f.temperament].className}`} style={{ animationDelay: `${-1.7 * (i + 1) - cast}s` }}>
              <Shadow size={f.size} />
            </span>
            <span className="absolute right-3 bottom-2 font-mono text-xs font-bold tabular-nums" aria-hidden>
              {RYBY_POINTS[f.size].join("-")} pkt
            </span>
          </button>
        ))}
      </div>
    </Water>
  );
}

/** Efekty holu w jednym miejscu, trzy poziomy: mały, średni i duży. Małe zdarzenia nie trzęsą sceną. */
const TIERS = {
  small: { trauma: 0, drops: 4, speed: 70, ripple: 22 },
  medium: { trauma: 0.4, drops: 10, speed: 130, ripple: 40 },
  large: { trauma: 0.8, drops: 34, speed: 230, ripple: 80 },
};
const TRAUMA_DECAY = 1.3;
const CAST_MS = 450;
/** Podskubywanie przed braniem, w częściach czekania. */
const NIBBLES = [0.45, 0.72];
const NIBBLE_MS = 260;
const LABEL_MS = 900;
/** Zatrzymanie klatki po rozstrzygnięciu holu, a po nim lot ryby albo ucieczka. */
const FREEZE_MS = 100;
const LEAP_MS = 750;
const ESCAPE_MS = 650;
/** Tyle ticków trzymania w szarpnięciu jeszcze liczy się jako unik. */
const DODGE_SLIP = 6;
const MAX_DROPS = 80;

const reducedMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const easeOut = (t: number) => 1 - (1 - t) ** 3;
/** Kąt najkrótszą drogą w stronę celu. */
const turnTo = (from: number, to: number, part: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * part;

/** Od zarzucenia do końca holu: jedna powierzchnia dotyku, więc palec położony przed braniem już trzyma. */
function Fight({ fish, waitMs, onEnd }: { fish: RybyFish; waitMs: number; onEnd: (haul: RybyHaul) => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<"wait" | "calm" | "warning" | "jerk" | "over">("wait");
  const [hot, setHot] = useState(false);
  const holding = useRef(false);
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

    let haul: RybyHaul | null = null;
    let waited = 0;
    let rest = 0;
    let last = performance.now();
    let time = 0;
    let over = 0;
    let shown = "wait";
    let wasHot = false;
    // Tylko obraz: symulacja nigdy tego nie czyta.
    let trauma = 0;
    let bend = 0;
    let bendSpeed = 0;
    let reel = 0;
    let angle = 0;
    let wag = 0;
    let bubble = 0;
    let nibbled = 0;
    let slips = 0;
    let dodges = 0;
    let splashed = false;
    let from = { x: 0, y: 0 };
    let drops: Drop[] = [];
    let ripples: Ripple[] = [];
    let labels: Label[] = [];

    const say = (text: string, x: number, y: number, good = false) => {
      labels = [...labels.slice(-1), { text, x, y, good, life: 1 }];
    };
    function feedback(tier: keyof typeof TIERS, x: number, y: number) {
      const t = TIERS[tier];
      ripples.push({ x, y, r: t.ripple, life: 1 });
      if (reducedMotion) return;
      trauma = Math.min(1, trauma + t.trauma);
      for (let i = 0; i < t.drops && drops.length < MAX_DROPS; i++) {
        const a = -Math.PI * (0.1 + 0.8 * Math.random());
        const v = t.speed * (0.5 + Math.random());
        drops.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 1.5 + Math.random() * 2.5, life: 1 });
      }
    }

    let raf = requestAnimationFrame(function frame(now) {
      const dt = Math.min(MAX_FRAME_MS, Math.max(0, now - last));
      last = now;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const depth = (distance: number) => height * (0.62 - 0.42 * (distance / RYBY_MAX_DISTANCE));

      if (!haul) {
        waited += dt;
        const spot = { x: width / 2, y: depth(createRybyHaul(fish).distance) };
        if (nibbled <= NIBBLES.length && waited >= (nibbled ? CAST_MS + NIBBLES[nibbled - 1] * waitMs : CAST_MS)) {
          nibbled++;
          feedback("small", spot.x, spot.y);
        }
        if (waited >= CAST_MS + waitMs) {
          haul = createRybyHaul(fish);
          navigator.vibrate?.(VIBRATE.turn);
          feedback("medium", spot.x, spot.y);
          say("Bierze!", spot.x, spot.y - 36);
        }
      } else if (haul.status === "fighting") {
        for (rest += dt; rest >= TICK && haul.status === "fighting"; rest -= TICK) {
          const before = rybyHaulPhase(fish, haul.tick);
          haul = stepRybyHaul(haul, holding.current);
          const after = rybyHaulPhase(fish, haul.tick);
          if (before === "jerk" && holding.current) slips++;
          if (after === before) continue;
          if (after === "warning") navigator.vibrate?.(VIBRATE.jerk);
          if (after === "jerk") {
            slips = 0;
            feedback("medium", from.x, from.y);
          }
          if (before === "jerk") {
            dodges = slips <= DODGE_SLIP ? dodges + 1 : 0;
            if (dodges) {
              say(dodges > 1 ? `Unik ×${dodges}` : "Unik!", width / 2, height * 0.8, true);
              ripples.push({ ...from, r: 30, life: 1 });
            }
          }
        }
        if (haul.status !== "fighting") {
          const { status } = haul;
          if (status === "landed") navigator.vibrate?.(VIBRATE.cup);
          else navigator.vibrate?.(VIBRATE.mistake);
          if (status === "snapped" && !reducedMotion) trauma = 1;
        }
      }

      const fighting = haul?.status === "fighting";
      const ended = haul !== null && !fighting;
      if (ended) over += dt;
      // Zatrzymana klatka stoi, ale drgnięcie gaśnie w zwykłym czasie.
      const frozen = ended && over < FREEZE_MS && !reducedMotion;
      const visual = frozen ? 0 : dt / 1000;
      time += visual;
      trauma = Math.max(0, trauma - (TRAUMA_DECAY * dt) / 1000);

      const phase = fighting ? rybyHaulPhase(fish, haul!.tick) : "calm";
      const tension = haul ? haul.tension / 100 : 0;
      const held = fighting && holding.current;
      // Sprężyna: naciśnięcie od razu szarpie szczytówką i lekko ją przestrzeliwuje.
      const bendTo = ended ? 0 : tension * 0.85 + (held ? 0.2 : 0) + (phase === "jerk" ? 0.2 : 0);
      bendSpeed += ((bendTo - bend) * 260 - bendSpeed * 18) * Math.min(0.033, visual);
      bend += bendSpeed * Math.min(0.033, visual);
      if (held) reel += visual * 14;
      const tip = { x: width * 0.74 - bend * 26, y: height * 0.72 + bend * 14 };

      let scene: RybyScene["fish"] = null;
      let bobber: RybyScene["bobber"] = null;
      let line: RybyScene["line"] = null;
      let whip: number | null = null;
      const start = depth(createRybyHaul(fish).distance);
      if (!haul) {
        const cast = Math.min(1, waited / CAST_MS);
        const near = Math.max(0, (waited - CAST_MS) / waitMs);
        const bob = NIBBLES.some((n) => waited >= CAST_MS + n * waitMs && waited < CAST_MS + n * waitMs + NIBBLE_MS) ? 0.55 : 0;
        bobber = { x: tip.x + (width / 2 - tip.x) * easeOut(cast), y: tip.y + (start - tip.y) * easeOut(cast) - Math.sin(Math.PI * cast) * 60 + (cast === 1 ? Math.sin(time * 3) * 2 : 0), sunk: bob };
        line = { x: bobber.x, y: bobber.y, tension: 0.3, color: "text", tremble: 0 };
        // Cień podpływa do spławika tym bliżej, im bliżej branie.
        const x = width / 2 - (1 - easeOut(near)) * width * 0.75 - 30;
        from = { x, y: start + 14 };
        scene = { ...from, angle: 0, scale: 0.8, wag: Math.sin(time * 7) * 0.3, alpha: 0.35 + 0.45 * near, size: fish.size, lit: null };
      } else {
        const near = 1 - haul.distance / RYBY_MAX_DISTANCE;
        const scale = 0.75 + near * 0.35;
        if (!ended) {
          const wild = phase === "jerk" ? 1 : phase === "warning" ? 0.35 : 0;
          const x = width / 2 + Math.sin(time * 1.1) * width * 0.13 + Math.sin(time * 16) * wild * 9;
          const y = depth(haul.distance) + Math.cos(time * 13) * wild * 5;
          // Zapowiedź: ryba odwraca się od wędki, w spokoju ciągnie ją żyłka albo płynie w bok.
          const away = Math.atan2(y - tip.y, x - tip.x);
          const target = phase !== "calm" ? away + Math.sin(time * 18) * wild * 0.4 : held ? away + Math.PI : away + Math.PI * 0.65;
          angle = turnTo(angle, target, Math.min(1, visual * 14));
          from = { x: from.x + (x - from.x) * Math.min(1, visual * 9), y: from.y + (y - from.y) * Math.min(1, visual * 9) };
          wag = Math.sin(time * (phase === "jerk" ? 42 : held ? 16 : 9)) * (phase === "jerk" ? 0.7 : 0.35);
          const mouth = (FISH_WIDTH[fish.size] / 2) * scale * 0.92;
          const danger = haul.tension >= DANGER;
          line = { x: from.x + Math.cos(angle) * mouth, y: from.y + Math.sin(angle) * mouth, tension, color: danger || phase !== "calm" ? "warning" : "text", tremble: phase !== "calm" ? 1 : danger ? 0.5 : 0 };
          scene = { ...from, angle, scale, wag, alpha: 0.85, size: fish.size, lit: null };
          bubble += held && !reducedMotion ? visual * 9 : 0;
          if (bubble >= 1) {
            bubble = 0;
            ripples.push({ x: from.x - Math.cos(angle) * mouth, y: from.y - Math.sin(angle) * mouth, r: 10 + mouth * 0.15, life: 0.8 });
          }
        } else if (haul.status === "landed") {
          const p = reducedMotion ? 1 : Math.min(1, Math.max(0, (over - FREEZE_MS) / LEAP_MS));
          if (!splashed && !frozen) {
            splashed = true;
            feedback("large", from.x, from.y);
          }
          scene = {
            x: from.x + (width / 2 - from.x) * easeOut(p),
            y: from.y + (height * 0.42 - from.y) * easeOut(p) - Math.sin(Math.PI * p) * height * 0.16,
            angle: turnTo(angle, 0, easeOut(p)) + Math.sin(p * Math.PI * 3) * 0.35 * (1 - p),
            scale: scale + (1.3 - scale) * easeOut(p),
            wag: Math.sin(time * 34) * 0.6 * (1 - p),
            alpha: 1,
            size: fish.size,
            lit: frozen ? null : fish.temperament,
          };
        } else {
          const p = Math.min(1, Math.max(0, (over - FREEZE_MS) / ESCAPE_MS));
          whip = haul.status === "snapped" ? p : 1;
          if (!splashed && !frozen) {
            splashed = true;
            feedback("medium", from.x, from.y);
          }
          scene = { x: from.x, y: from.y - p * p * height * 0.8, angle: turnTo(angle, -Math.PI / 2, Math.min(1, p * 4)), scale, wag: Math.sin(time * 40) * 0.6, alpha: 0.85 * (1 - p), size: fish.size, lit: null };
        }
      }

      for (const d of drops) {
        d.x += d.vx * visual;
        d.y += d.vy * visual;
        d.vy += 420 * visual;
        d.life -= visual * 1.5;
      }
      drops = drops.filter((d) => d.life > 0);
      for (const r of ripples) r.life -= visual * 1.8;
      ripples = ripples.filter((r) => r.life > 0);
      for (const l of labels) {
        l.life -= dt / LABEL_MS;
        if (!reducedMotion) l.y -= visual * 24;
      }
      labels = labels.filter((l) => l.life > 0);
      const k = trauma * trauma;
      const shake = { x: Math.sin(now * 0.051) * 10 * k, y: Math.sin(now * 0.069) * 7 * k, roll: Math.sin(now * 0.033) * 0.03 * k };
      if (canvas.width && canvas.height) drawRyby(c, { width, height, time, shake, tip, bend, reel, line, whip, bobber, fish: scene, drops, ripples, labels }, ink);

      if (barRef.current) barRef.current.style.width = `${haul?.tension ?? 0}%`;
      const next = !haul ? "wait" : ended ? "over" : phase;
      if (next !== shown) setStatus((shown = next) as typeof status);
      const isHot = fighting && haul!.tension >= DANGER;
      if (isHot !== wasHot) setHot((wasHot = isHot));

      if (ended && over >= (reducedMotion ? 400 : FREEZE_MS + (haul!.status === "landed" ? LEAP_MS : ESCAPE_MS))) return end.current(haul!);
      raf = requestAnimationFrame(frame);
    });

    const release = () => (holding.current = false);
    const key = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      e.preventDefault();
      holding.current = e.type === "keydown";
    };
    addEventListener("blur", release);
    document.addEventListener("visibilitychange", release);
    addEventListener("keydown", key);
    addEventListener("keyup", key);
    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
      removeEventListener("blur", release);
      document.removeEventListener("visibilitychange", release);
      removeEventListener("keydown", key);
      removeEventListener("keyup", key);
    };
  }, [fish, waitMs]);

  const alarm = status === "warning" ? "Puść!" : status === "jerk" ? "Szarpie!" : null;
  return (
    <div
      className="flex grow touch-none flex-col gap-3.5 select-none [-webkit-touch-callout:none]"
      onPointerDown={(e) => {
        if (!e.isPrimary) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        holding.current = true;
      }}
      onPointerUp={() => (holding.current = false)}
      onPointerCancel={() => (holding.current = false)}
      onLostPointerCapture={() => (holding.current = false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Water>
        <canvas ref={canvasRef} className="absolute inset-0 size-full" role="img" aria-label="Woda, wędka i ryba na żyłce" />
        <p className={`absolute inset-x-3 top-3 flex h-10 items-center justify-center gap-2 text-lg font-bold ${alarm ? "rounded-chip bg-bg text-warning-text" : ""}`} role="status">
          {alarm && <Warning size={22} weight="fill" aria-hidden />}
          {alarm ?? (status === "wait" ? "Czekaj na branie…" : status === "calm" ? "Trzymaj, żeby zwijać" : "")}
        </p>
      </Water>
      <div>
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

/** Punkty dobiegają do wyniku; przy ograniczonym ruchu stoją od razu. */
function CountUp({ to }: { to: number }) {
  const [shown, setShown] = useState(reducedMotion ? to : 0);
  useEffect(() => {
    if (reducedMotion) return;
    const start = performance.now();
    let raf = requestAnimationFrame(function frame(now) {
      const p = Math.min(1, Math.max(0, now - start) / COUNT_MS);
      setShown(Math.round(to * easeOut(p)));
      if (p < 1) raf = requestAnimationFrame(frame);
    });
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{shown}</>;
}

function Outcome({ hauls }: { hauls: RybyHaul[] }) {
  const { status, fish } = hauls[hauls.length - 1];
  const extra = praise(hauls);
  const landed = status === "landed";
  const trophy = landed && isTrophy(fish);
  const [title, reason] = status === "landed" || status === "fighting" ? [SIZE_NAME[fish.size], null] : LOST[status];
  return (
    <Water>
      <div className="absolute inset-0 grid place-content-center justify-items-center gap-2 p-4 text-center" role="status">
        {landed ? <CaughtFish fish={fish} pop={trophy} /> : <Shadow size={fish.size} className="opacity-50" />}
        <p className="mt-2 text-2xl font-extrabold">{title}</p>
        {reason && <p>{reason}</p>}
        <p className="font-mono text-4xl font-bold tabular-nums" aria-label={`${score(hauls[hauls.length - 1])} pkt`}>
          {landed ? <>+<CountUp to={fish.points} /></> : 0} <span className="text-lg">pkt</span>
        </p>
        {extra && <p className={`mt-1 animate-[stone-pop_0.35s_ease-out] rounded-full bg-bg px-4 py-2 font-bold ${landed ? "text-success" : ""}`}>{extra}</p>}
      </div>
    </Water>
  );
}

function CaughtFish({ fish, pop }: { fish: RybyFish; pop: boolean }) {
  const colors = RYBY_FISH[fish.temperament];
  return (
    <svg viewBox="0 0 100 40" width={FISH_WIDTH[fish.size] * 1.3} className={pop ? "animate-[record-pop_0.6s_ease-out]" : ""} style={{ "--glow": "var(--color-success)" } as CSSProperties} aria-hidden>
      <clipPath id="ryby-body">
        <path d={FISH_BODY} />
      </clipPath>
      <path d={FISH_TAIL} fill={colors.fin} />
      <path d={FISH_BODY} fill={colors.body} />
      <ellipse cx="62" cy="36" rx="42" ry="12" fill={colors.belly} clipPath="url(#ryby-body)" />
      <circle cx="85" cy="16" r="2.6" className="fill-bg" />
    </svg>
  );
}

const score = (haul: RybyHaul) => (haul.status === "landed" ? haul.fish.points : 0);

function Summary({ hauls }: { hauls: RybyHaul[] }) {
  const best = hauls
    .filter((h) => h.status === "landed")
    .map((h) => h.fish)
    .sort((a, b) => SIZE_ORDER[b.size] - SIZE_ORDER[a.size] || b.points - a.points)[0];
  return (
    <section className="flex grow flex-col gap-3.5">
      <div className="tile p-4 text-center">
        <p className="label">Cała wyprawa</p>
        <p className="mt-1 font-mono text-4xl font-bold tabular-nums">{hauls.reduce((sum, h) => sum + score(h), 0)} pkt</p>
      </div>
      <div className="tile p-4">
        <p className="label">Największa ryba</p>
        {best ? (
          <p className="mt-2 flex items-center justify-between gap-3 font-bold">
            {SIZE_NAME[best.size]}
            <span className="font-mono tabular-nums">{best.points} pkt</span>
          </p>
        ) : (
          <p className="mt-2">Tym razem żadna</p>
        )}
      </div>
      <ol className="grid grid-cols-5 gap-2" aria-label="Kolejne rzuty">
        {hauls.map((h, i) => (
          <li key={i} className={`rounded-chip bg-surface py-3 text-center font-mono font-bold tabular-nums ${score(h) ? "" : "text-fg-muted"}`}>
            {score(h)}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** `?seed=` powtarza tę samą wyprawę przy każdym „Jeszcze raz”; bez niego każda jest nowa. */
function newSeed(): number {
  const fixed = new URLSearchParams(location.search).get("seed");
  return fixed && /^\d+$/.test(fixed) ? Number(fixed) >>> 0 : crypto.getRandomValues(new Uint32Array(1))[0];
}
function newTrip() {
  const seed = newSeed();
  const rng = createRng(seed);
  const casts = createRybyTrip(rng);
  return { seed, casts, waits: casts.map(() => 1000 + rng() * 2000) };
}

type Phase = { type: "pick" } | { type: "fight"; fish: RybyFish } | { type: "outcome" } | { type: "summary" };

export function Ryby() {
  const [trip, setTrip] = useState(newTrip);
  const [hauls, setHauls] = useState<RybyHaul[]>([]);
  const [phase, setPhase] = useState<Phase>({ type: "pick" });
  // W wyniku rzutu licznik stoi jeszcze na tym, który się skończył.
  const total = hauls.reduce((sum, h) => sum + score(h), 0);
  const cast = phase.type === "outcome" ? hauls.length - 1 : hauls.length;

  function again() {
    setTrip(newTrip());
    setHauls([]);
    setPhase({ type: "pick" });
  }

  return (
    <Screen dropped={false}>
      <header className="flex items-baseline justify-between">
        <h1 className="screen-title">Na ryby</h1>
        <span className="font-mono text-[11px] text-fg-muted tabular-nums">seed {trip.seed}</span>
      </header>
      {phase.type !== "summary" && (
        <Stats
          items={[
            { label: "Rzut", value: `${cast + 1}/${RYBY_CASTS}` },
            { label: "Punkty", value: <span key={total} className="animate-[stone-pop_0.35s_ease-out]">{total}</span> },
          ]}
        />
      )}
      {phase.type === "pick" && <Pick key={cast} fish={trip.casts[cast]} cast={cast} onPick={(fish) => setPhase({ type: "fight", fish })} />}
      {phase.type === "fight" && (
        <Fight
          fish={phase.fish}
          waitMs={trip.waits[cast]}
          onEnd={(haul) => {
            setHauls((all) => [...all, haul]);
            setPhase({ type: "outcome" });
          }}
        />
      )}
      {phase.type === "outcome" && <Outcome hauls={hauls} />}
      {phase.type === "summary" && <Summary hauls={hauls} />}
      {phase.type !== "fight" && (
        <StickyBar className="mt-auto">
          {phase.type === "pick" ? (
            <p className="flex min-h-13.5 w-full items-center justify-center font-semibold">Wybierz cień</p>
          ) : phase.type === "summary" ? (
            <button type="button" className="btn btn-primary w-full" onClick={again}>
              Jeszcze raz
            </button>
          ) : (
            <button type="button" className="btn btn-primary w-full" onClick={() => setPhase({ type: hauls.length === RYBY_CASTS ? "summary" : "pick" })}>
              {hauls.length === RYBY_CASTS ? "Wyniki" : "Dalej"}
            </button>
          )}
        </StickyBar>
      )}
    </Screen>
  );
}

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
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Screen, Stats, StickyBar } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";

// Prototyp „Na ryby” (faza 26), tylko pod /dev/ryby w trybie dev.

const TICK = 1000 / RYBY_TICKS_PER_SECOND;
/** Dłuższa przerwa między klatkami (zwis, ukryta karta) nie jest nadrabiana, tylko przepada. */
const MAX_FRAME_MS = 100;
/** Od tylu napięcia pasek ostrzega. */
const DANGER = 80;

const WIDTH: Record<RybySize, number> = { small: 52, medium: 92, big: 148 };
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
    <svg viewBox="0 0 100 40" width={WIDTH[size]} className={`fill-bg/80 ${className}`} aria-hidden>
      <path d="M98 20C86 4 58 0 30 15L4 3Q12 20 4 37L30 25C58 40 86 36 98 20Z" />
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

function Bar({ label, value, danger }: { label: string; value: number; danger?: number }) {
  const hot = danger !== undefined && value >= danger;
  return (
    <div>
      <p className="label flex justify-between">
        {label}
        {hot && <span className="text-warning-text">Zaraz pęknie</span>}
      </p>
      <div className="relative mt-1 h-4 overflow-hidden rounded-full bg-raised">
        <div className={`h-full ${hot ? "bg-warning" : "bg-fg"}`} style={{ width: `${value}%` }} />
        {danger !== undefined && <span className="absolute inset-y-0 w-0.5 bg-warning-text" style={{ left: `${danger}%` }} aria-hidden />}
      </div>
    </div>
  );
}

/** Od zarzucenia do końca holu: jedna powierzchnia dotyku, więc palec położony przed braniem już trzyma. */
function Fight({ fish, waitMs, onEnd }: { fish: RybyFish; waitMs: number; onEnd: (haul: RybyHaul) => void }) {
  const [haul, setHaul] = useState<RybyHaul | null>(null);
  const holding = useRef(false);
  const end = useRef(onEnd);
  end.current = onEnd;

  useEffect(() => {
    let current: RybyHaul | null = null;
    let wait = waitMs;
    let rest = 0;
    let last = performance.now();
    let raf = requestAnimationFrame(function frame(now) {
      const dt = Math.min(MAX_FRAME_MS, Math.max(0, now - last));
      last = now;
      if (!current) {
        wait -= dt;
        if (wait <= 0) {
          current = createRybyHaul(fish);
          navigator.vibrate?.(VIBRATE.turn);
          setHaul(current);
        }
      } else {
        const before = current;
        for (rest += dt; rest >= TICK; rest -= TICK) current = stepRybyHaul(current, holding.current);
        if (current !== before) setHaul(current);
        if (current.status !== "fighting") {
          if (current.status !== "landed") navigator.vibrate?.(VIBRATE.mistake);
          return end.current(current);
        }
      }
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
      removeEventListener("blur", release);
      document.removeEventListener("visibilitychange", release);
      removeEventListener("keydown", key);
      removeEventListener("keyup", key);
    };
  }, [fish, waitMs]);

  const phase = haul && rybyHaulPhase(haul.fish, haul.tick);
  const alarm = phase === "warning" ? "Zaraz szarpnie!" : phase === "jerk" ? "Szarpie!" : null;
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
        <p className={`absolute inset-x-3 top-3 z-10 flex h-8 items-center justify-center gap-2 text-lg font-bold ${alarm ? "rounded-chip bg-bg text-warning-text" : ""}`} role="status">
          {alarm && <Warning size={20} weight="fill" aria-hidden />}
          {haul ? (alarm ?? "Trzymaj, żeby zwijać") : "Czekaj na branie…"}
        </p>
        {haul && (
          <span className="absolute left-1/2 -translate-1/2" style={{ top: `${85 - (haul.distance / RYBY_MAX_DISTANCE) * 60}%` }}>
            <Shadow size={fish.size} />
          </span>
        )}
      </Water>
      <Bar label="Napięcie żyłki" value={haul?.tension ?? 0} danger={DANGER} />
      <Bar label="Odległość ryby" value={haul ? (haul.distance / RYBY_MAX_DISTANCE) * 100 : 0} />
    </div>
  );
}

function Outcome({ haul }: { haul: RybyHaul }) {
  const { status, fish } = haul;
  const landed = status === "landed";
  const [title, reason] = status === "landed" || status === "fighting" ? [SIZE_NAME[fish.size], "Złowiona!"] : LOST[status];
  return (
    <Water>
      <div className="absolute inset-0 grid place-content-center justify-items-center gap-2 p-4 text-center" role="status">
        <Shadow size={fish.size} className={landed ? "" : "opacity-50"} />
        <p className="text-2xl font-extrabold">{title}</p>
        <p>{reason}</p>
        <p className="font-mono text-xl font-bold tabular-nums">{landed ? `+${fish.points}` : 0} pkt</p>
      </div>
    </Water>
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
            { label: "Punkty", value: hauls.reduce((sum, h) => sum + score(h), 0) },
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
      {phase.type === "outcome" && <Outcome haul={hauls[cast]} />}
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

import { createRng, createRybyTrip, RYBY_CASTS, RYBY_POINTS, type RybyFish, type RybySize, type RybyTemperament } from "@kwadrans/games";
import { CaretLeft, HandGrabbing, HandTap, Anchor, ArrowsHorizontal } from "@phosphor-icons/react";
import { type CSSProperties, useEffect, useState } from "react";
import { Screen, Stats, StickyBar } from "../screens/ui.tsx";
import { RYBY_FISH } from "./colors.ts";
import { FISH_BODY, FISH_TAIL, FISH_WIDTH } from "./rybyDraw.ts";
import { easeOut, reducedMotion } from "./rybyFx.ts";
import { type DiveResult, Glebia, metres } from "./RybyGlebia.tsx";
import { Hol, Water } from "./RybyHol.tsx";
import type { MechanicId } from "./rybyMechaniki.ts";
import { type Catch, isTrophy, praise } from "./rybyShow.ts";

// Prototyp „Na ryby” (faza 26), tylko pod /dev/ryby w trybie dev.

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

function Shadow({ size, className = "" }: { size: RybySize; className?: string }) {
  return (
    <svg viewBox="0 0 100 40" width={FISH_WIDTH[size]} className={`fill-bg/80 ${className}`} aria-hidden>
      <path d={FISH_BODY + FISH_TAIL} />
    </svg>
  );
}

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

function Outcome({ hauls }: { hauls: Catch[] }) {
  const last = hauls[hauls.length - 1];
  const { fish, landed } = last;
  const extra = praise(hauls);
  const [title, reason] = last.lost ?? [SIZE_NAME[fish.size], null];
  return (
    <Water>
      <div className="absolute inset-0 grid place-content-center justify-items-center gap-2 p-4 text-center" role="status">
        {landed ? <CaughtFish fish={fish} pop={isTrophy(fish)} /> : <Shadow size={fish.size} className="opacity-50" />}
        <p className="mt-2 text-2xl font-extrabold">{title}</p>
        {reason && <p>{reason}</p>}
        <p className="font-mono text-4xl font-bold tabular-nums" aria-label={`${score(last)} pkt`}>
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

const score = (haul: Catch) => (haul.landed ? haul.fish.points : 0);

function Summary({ hauls }: { hauls: Catch[] }) {
  const best = hauls
    .filter((h) => h.landed)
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
/** Próby są krótsze, żeby szybko porównać mechaniki. */
const TRIAL_CASTS = 5;
const DIVES = 3;

function Trip({ mechanic }: { mechanic: MechanicId }) {
  const [trip, setTrip] = useState(newTrip);
  const [hauls, setHauls] = useState<Catch[]>([]);
  const [phase, setPhase] = useState<Phase>({ type: "pick" });
  const casts = mechanic === "trzymanie" ? RYBY_CASTS : TRIAL_CASTS;
  // W wyniku rzutu licznik stoi jeszcze na tym, który się skończył.
  const cast = phase.type === "outcome" ? hauls.length - 1 : hauls.length;
  const total = hauls.reduce((sum, h) => sum + score(h), 0);

  function again() {
    setTrip(newTrip());
    setHauls([]);
    setPhase({ type: "pick" });
  }

  return (
    <>
      {phase.type !== "summary" && <Hud label="Rzut" value={`${cast + 1}/${casts}`} total={total} />}
      {phase.type === "pick" && <Pick key={cast} fish={trip.casts[cast]} cast={cast} onPick={(fish) => setPhase({ type: "fight", fish })} />}
      {phase.type === "fight" && (
        <Hol
          mechanic={mechanic}
          fish={phase.fish}
          waitMs={trip.waits[cast]}
          seed={trip.seed + cast}
          onEnd={(result) => {
            setHauls((all) => [...all, result]);
            setPhase({ type: "outcome" });
          }}
        />
      )}
      {phase.type === "outcome" && <Outcome hauls={hauls} />}
      {phase.type === "summary" && <Summary hauls={hauls} />}
      {phase.type === "pick" && (
        <StickyBar className="mt-auto">
          <p className="flex min-h-13.5 w-full items-center justify-center gap-3 font-semibold">
            Wybierz cień <span className="font-mono text-[11px] text-fg-muted tabular-nums">seed {trip.seed}</span>
          </p>
        </StickyBar>
      )}
      {phase.type === "outcome" && <Action onClick={() => setPhase({ type: hauls.length === casts ? "summary" : "pick" })}>{hauls.length === casts ? "Wyniki" : "Dalej"}</Action>}
      {phase.type === "summary" && <Action onClick={again}>Jeszcze raz</Action>}
    </>
  );
}

function Dives() {
  const [seed, setSeed] = useState(newSeed);
  const [dives, setDives] = useState<DiveResult[]>([]);
  const [diving, setDiving] = useState(true);
  const total = dives.reduce((sum, d) => sum + d.points, 0);
  const last = dives[dives.length - 1];
  const done = dives.length === DIVES;

  if (diving) {
    return (
      <>
        <Hud label="Zanurzenie" value={`${dives.length + 1}/${DIVES}`} total={total} />
        <Glebia
          key={`${seed}:${dives.length}`}
          seed={seed + dives.length}
          onEnd={(result) => {
            setDives((all) => [...all, result]);
            setDiving(false);
          }}
        />
      </>
    );
  }
  const best = dives.length > 1 && dives.slice(0, -1).every((d) => d.points < last.points);
  return (
    <>
      <Hud label="Zanurzenie" value={`${dives.length}/${DIVES}`} total={total} />
      <div className="tile grid grow place-content-center justify-items-center gap-3 p-4 text-center" role="status">
        <p className="label">{done ? "Cała wyprawa" : "To zanurzenie"}</p>
        <p className="font-mono text-5xl font-bold tabular-nums">
          <CountUp to={done ? total : last.points} /> <span className="text-lg">pkt</span>
        </p>
        <p>
          Ryby: {last.fish}, głębokość: {metres(last.deepest)} m
        </p>
        {(last.gold > 0 || best) && (
          <p className="animate-[stone-pop_0.35s_ease-out] rounded-full bg-bg px-4 py-2 font-bold text-success">{last.gold > 0 ? "Złota ryba!" : "Najlepsze zanurzenie!"}</p>
        )}
        {done && <p className="font-mono text-sm text-fg-muted tabular-nums">{dives.map((d) => d.points).join(" + ")}</p>}
      </div>
      <Action
        onClick={() => {
          if (done) {
            setSeed(newSeed());
            setDives([]);
          }
          setDiving(true);
        }}
      >
        {done ? "Jeszcze raz" : "Dalej"}
      </Action>
    </>
  );
}

const Hud = ({ label, value, total }: { label: string; value: string; total: number }) => (
  <Stats
    items={[
      { label, value },
      { label: "Punkty", value: <span key={total} className="animate-[stone-pop_0.35s_ease-out]">{total}</span> },
    ]}
  />
);
const Action = ({ onClick, children }: { onClick: () => void; children: string }) => (
  <StickyBar className="mt-auto">
    <button type="button" className="btn btn-primary w-full" onClick={onClick}>
      {children}
    </button>
  </StickyBar>
);

type Mode = MechanicId | "glebia";
const MODES: { id: Mode; name: string; hint: string; icon: typeof HandTap }[] = [
  { id: "zaciecie", name: "Zacięcie", hint: "Stukaj, gdy wskazówka jest w zielonym polu. Seria ciągnie mocniej.", icon: HandTap },
  { id: "przeciaganie", name: "Przeciąganie", hint: "Ryba rwie na boki, Ty ciągniesz palcem w drugą stronę.", icon: ArrowsHorizontal },
  { id: "glebia", name: "W głąb", hint: "W dół omijaj ryby, w górę zgarnij ich jak najwięcej.", icon: Anchor },
  { id: "trzymanie", name: "Trzymanie", hint: "Dotychczasowy hol, do porównania.", icon: HandGrabbing },
];

/** `?gra=` otwiera od razu wybraną mechanikę. */
const fromUrl = () => MODES.find((m) => m.id === new URLSearchParams(location.search).get("gra"))?.id ?? null;

export function Ryby() {
  const [mode, setMode] = useState<Mode | null>(fromUrl);
  return (
    <Screen dropped={false}>
      <header className="flex min-h-12 items-center gap-2">
        {mode && (
          <button type="button" className="btn-icon" aria-label="Wybierz inną mechanikę" onClick={() => setMode(null)}>
            <CaretLeft size={22} aria-hidden />
          </button>
        )}
        <h1 className="screen-title">{MODES.find((m) => m.id === mode)?.name ?? "Na ryby"}</h1>
      </header>
      {mode === null ? (
        <section className="flex flex-col gap-2">
          {MODES.map(({ id, name, hint, icon: Icon }) => (
            <button key={id} type="button" className="tile flex min-h-24 items-center gap-4 p-4 text-left" onClick={() => setMode(id)}>
              <Icon size={32} className="shrink-0 text-accent" aria-hidden />
              <span>
                <span className="block text-lg font-bold">{name}</span>
                <span className="block text-sm text-fg-muted">{hint}</span>
              </span>
            </button>
          ))}
        </section>
      ) : mode === "glebia" ? (
        <Dives />
      ) : (
        <Trip key={mode} mechanic={mode} />
      )}
    </Screen>
  );
}

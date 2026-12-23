import { type LobbyPlayer, RYTM_BEATS, RYTM_GUARD_MS, RYTM_TAPS, type RytmView, rytmWindow } from "@kwadrans/games";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { Intro, RoundTable, Stats } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { CLOSE, habit, markAt, marks, PERFECT, type Round, swingDelay, TEMPOS, tone, verdict } from "./rytmShow.ts";
import { Art } from "./art.tsx";

interface Props {
  view: RytmView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  onMove: (move: { type: "result"; taps: number[][] }) => void;
}

type Phase = "intro" | "listen" | "tap" | "show" | "sent";

/** Cisza przed pierwszym uderzeniem rundy: wahadło już chodzi. */
const LEAD_MS = 1000;
/** Tyle świeci pole po uderzeniu metronomu. */
const FLASH_MS = 100;
/** Ostatnia fala dochodzi do końca, zanim wejdzie ślad rundy. */
const SETTLE_MS = 450;
/** Tyle stoi werdykt rundy. */
const SHOW_MS = 1600;

const bpm = (interval: number) => Math.round(60_000 / interval);

/** Wahadło bije w skrajnych położeniach. Nieruchome (podgląd na liście, mniej ruchu) stoi odchylone. */
const Pendulum = ({ interval, lead = 0, hidden = false, className }: { interval: number; lead?: number; hidden?: boolean; className: string }) => (
  <span className={`transition-opacity duration-300 ease-(--ease-settle) ${hidden ? "opacity-0" : ""} ${className}`} aria-hidden>
    <span
      className="absolute inset-0 origin-bottom [transform:rotate(-26deg)] animate-[rytm-swing_0.6s_cubic-bezier(0.37,0,0.63,1)_infinite_alternate]"
      style={{ animationDuration: `${interval}ms`, animationDelay: `${swingDelay(interval, lead)}ms` }}
    >
      <span className="absolute inset-y-0 left-1/2 w-1 -translate-x-1/2 rounded-full bg-fg-muted" />
      <span className="absolute top-[12%] left-1/2 size-6 -translate-x-1/2 rounded-full bg-fg" />
    </span>
    <span className="absolute bottom-0 left-1/2 h-1.5 w-12 -translate-x-1/2 rounded-full bg-line-2" />
  </span>
);

/** Kafel i ekran instrukcji: metronom, a pod nim stuknięcia gracza w tym samym tempie. */
export function Preview({ color }: { color?: string }) {
  return (
    <Art color={color}>
      <path d="M62 78 L70 8 H90 L98 78 Z" className="fill-raised stroke-line-2" strokeWidth={3} strokeLinejoin="round" />
      <g className="[transform:rotate(-26deg)] animate-[rytm-swing_0.6s_cubic-bezier(0.37,0,0.63,1)_infinite_alternate]" style={{ transformOrigin: "80px 72px" }}>
        <path d="M80 72 V8" className="stroke-fg" strokeWidth={4} strokeLinecap="round" />
        <circle cx={80} cy={26} r={9} className="fill-current" />
      </g>
      <rect x={56} y={70} width={48} height={8} rx={4} className="fill-line-2" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <circle key={i} cx={40 + i * 16} cy={91} r={5} className={i < 4 ? "fill-current" : "fill-line-2"} />
      ))}
    </Art>
  );
}

/** Fala spod palca: duża za policzone stuknięcie, mała za dotknięcie, które się nie liczy. */
const Wave = ({ at, size, color }: { at: { x: number; y: number }; size: number; color?: string }) => (
  <span
    aria-hidden
    className="pointer-events-none absolute animate-[refleks-wave_0.5s_var(--ease-settle)] rounded-full opacity-0"
    style={{ width: size, height: size, left: at.x - size / 2, top: at.y - size / 2, border: `${size > 200 ? 6 : 3}px solid ${color}` }}
  />
);

/** `labels`: podpis i układ całej partii; `numbers`: odchyłki temp pod śladem (w pokoju stoją w tabeli). Ślad stuknięć: linia to równe tempo, kropka nad nią za wcześnie, pod nią za późno, a pusty krążek to zgubione uderzenie. */
function Trail({ rounds, color, labels = false, numbers = false }: { rounds: Round[]; color?: string; labels?: boolean; numbers?: boolean }) {
  return (
    <div className="flex w-full flex-col gap-1">
      <span className={`text-xs text-fg-muted ${labels ? "text-center" : "text-left"}`}>{labels ? "Nad linią za wcześnie, pod linią za późno" : "Za wcześnie"}</span>
      <div className="flex gap-3">
        {rounds.map((round, r) => {
          const { off } = verdict(round);
          return (
            <div key={r} className="min-w-0 flex-1">
              <div className={`relative ${labels ? "h-14" : "h-20"}`} aria-hidden>
                <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-line-2" />
                {marks(round).map((d, i) => (
                  <span
                    key={i}
                    className={`absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full ${d === null ? "border-2 border-dashed border-warning-text bg-surface" : ""}`}
                    style={{ left: `${((i + 0.5) / RYTM_TAPS) * 100}%`, top: `${d === null ? 50 : markAt(d, round.interval)}%`, backgroundColor: d === null ? undefined : color }}
                  />
                ))}
              </div>
              {numbers && (
                <span className="flex items-baseline justify-center gap-1.5 text-sm">
                  <span className="text-fg-muted">{TEMPOS[r]}</span>
                  <span className={`font-mono tabular-nums ${tone(off)}`}>{off}</span>
                </span>
              )}
            </div>
          );
        })}
      </div>
      {!labels && <span className="text-left text-xs text-fg-muted">Za późno</span>}
    </div>
  );
}

function Results({ view, me, players, ranking }: Omit<Props, "onMove">) {
  const solo = view.players.length === 1;
  const mine = view.players.includes(me) ? me : solo ? view.players[0] : undefined;
  const off = mine === undefined ? undefined : view.results[mine];
  const roundsOf = (id: string): Round[] => (view.intervals ?? []).map((interval, i) => ({ interval, taps: view.taps?.[id]?.[i] as number[] ?? [] }));
  const color = players.find((p) => p.id === mine)?.color;
  const old = mine !== undefined && !view.intervals ? view.taps?.[mine] ?? [] : [];
  return (
    <>
      {mine !== undefined && off !== undefined && (
        <section className="tile flex flex-col items-center gap-1 px-4 py-3">
          <span className="label">Średnia odchyłka</span>
          <span className="font-mono text-6xl leading-none font-semibold whitespace-nowrap tabular-nums">
            {off}
            <span className="text-2xl"> ms</span>
          </span>
          {view.intervals ? (
            <>
              <span className="text-center">{habit(roundsOf(mine))}</span>
              {view.taps[mine]?.some((r) => r.length > 0) && <Trail rounds={roundsOf(mine)} color={color} labels numbers={solo} />}
            </>
          ) : (
            // Dawna partia z jednym tempem: średni odstęp to czas ostatniego stuknięcia podzielony przez ich liczbę.
            old.length > 0 && (
              <span className="text-sm text-fg-muted tabular-nums">
                Tempo {bpm(old[old.length - 1] / old.length)} BPM, cel {bpm(view.interval)} BPM
              </span>
            )
          )}
        </section>
      )}
      {!solo && view.intervals && (
        <RoundTable
          heads={TEMPOS}
          rows={(ranking ?? view.players).map((id) => {
            const p = players.find((pl) => pl.id === id);
            const done = id in view.results;
            return { id, nick: p?.nick ?? "Gracz", color: p?.color, me: id === me, score: done ? `${view.results[id]} ms` : null, errors: done && view.taps[id]?.length ? roundsOf(id).map((r) => verdict(r).off) : [] };
          })}
          perfect={PERFECT}
          close={CLOSE}
          unit="ms"
          best={false}
          format={(d) => d}
          caption="Odchyłki w ms w każdym tempie. Wynik to ich średnia, mniej znaczy lepiej."
        />
      )}
    </>
  );
}

export function Rytm({ view, me, players, ranking, onMove }: Props) {
  const playing = view.players.includes(me) && !(me in view.results);
  const color = players.find((p) => p.id === me)?.color;
  const intervals = view.intervals ?? [];
  const [phase, setPhase] = useState<Phase>("intro");
  const [round, setRound] = useState(0);
  /** Numer ostatniego uderzenia metronomu w rundzie, -1 przed pierwszym. */
  const [beat, setBeat] = useState(-1);
  const [lit, setLit] = useState(false);
  /** Policzone stuknięcia rundy, tylko do kropek na ekranie. */
  const [count, setCount] = useState(0);
  const [wave, setWave] = useState<{ x: number; y: number; id: number; size: number } | null>(null);
  const run = useRef({ last: 0, taps: [] as number[][], end: 0, audio: null as AudioContext | null });
  const interval = intervals[round];
  const started = phase !== "intro" && phase !== "sent";

  /** Metronom rundy. Bez gestu (start sam po czasie instrukcji) przeglądarka nie zagra: zostają wahadło, błysk i wibracja. */
  function sound(delay: number) {
    // ponytail: opóźnienie wyjścia audio (głośnik Bluetooth) przesuwa tylko pierwszy odstęp rundy, kalibracji nie ma.
    try {
      const audio = (run.current.audio ??= new AudioContext());
      for (let i = 0; i < RYTM_BEATS; i++) {
        const when = audio.currentTime + (delay + i * interval) / 1000;
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.frequency.value = i ? 880 : 1320;
        gain.gain.setValueAtTime(0.3, when);
        gain.gain.exponentialRampToValueAtTime(0.001, when + 0.03);
        osc.connect(gain).connect(audio.destination);
        osc.start(when);
        osc.stop(when + 0.04);
      }
    } catch {
      // Brak WebAudio: gra działa z samym obrazem.
    }
  }

  // Runda rusza z efektu, nie z „Start”: przy starcie bez instrukcji StrictMode montuje grę dwa razy i skasowałby zegary metronomu.
  useEffect(() => {
    if (!started || !playing) return;
    const r = run.current;
    const begin = performance.now();
    const at = (i: number) => LEAD_MS + i * interval;
    // Terminy liczone od startu rundy, nie od poprzedniego timera: spóźniony setTimeout nie przesuwa kolejnych uderzeń.
    const timers: number[] = [];
    const after = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, begin + ms - performance.now()));
    r.last = begin + at(RYTM_BEATS - 1);
    r.taps[round] = [];
    sound(at(0));
    for (let i = 0; i < RYTM_BEATS; i++) {
      after(at(i), () => {
        setBeat(i);
        setLit(true);
        navigator.vibrate?.(VIBRATE.beat);
      });
      after(at(i) + FLASH_MS, () => setLit(false));
    }
    // „Teraz ty” dopiero, gdy stuknięcia zaczynają się liczyć: razem z ostatnim uderzeniem kazałoby stuknąć za wcześnie.
    after(at(RYTM_BEATS - 1) + RYTM_GUARD_MS, () => setPhase("tap"));
    after(at(RYTM_BEATS - 1) + rytmWindow(interval), () => setPhase("show"));
    return () => {
      timers.forEach(clearTimeout);
      clearTimeout(r.end);
    };
  }, [started, playing, round]);

  // Werdykt rundy, potem następne tempo albo oddanie wyniku.
  useEffect(() => {
    if (phase !== "show" || !playing) return;
    const id = setTimeout(() => {
      if (round + 1 === intervals.length) {
        setPhase("sent");
        return onMove({ type: "result", taps: run.current.taps });
      }
      setBeat(-1);
      setLit(false);
      setCount(0);
      setWave(null);
      setPhase("listen");
      setRound(round + 1);
    }, SHOW_MS);
    return () => clearTimeout(id);
  }, [phase, playing, round]);

  useEffect(
    () => () => {
      void run.current.audio?.close();
      run.current.audio = null;
    },
    [],
  );

  function tap(e: PointerEvent<HTMLElement>) {
    const r = run.current;
    const taps = r.taps[round];
    if (phase === "show" || taps.length === RYTM_TAPS) return;
    // Czas zdarzenia, nie obsługi: zajęty wątek nie dolicza opóźnienia.
    const t = Math.round(e.timeStamp - r.last);
    const counts = t >= RYTM_GUARD_MS && t > (taps.at(-1) ?? 0) && t <= rytmWindow(interval);
    if (counts) {
      taps.push(t);
      setCount(taps.length);
      if (taps.length === RYTM_TAPS) r.end = window.setTimeout(() => setPhase("show"), SETTLE_MS);
    }
    const box = e.currentTarget.getBoundingClientRect();
    setWave({ x: e.clientX - box.left, y: e.clientY - box.top, id: e.timeStamp, size: counts ? 480 : 140 });
  }

  if (!playing || phase === "sent") return <Results view={view} me={me} players={players} ranking={ranking} />;

  if (phase === "intro") {
    return (
      <Intro
        preview={<Preview />}
        time={`Trzy tempa, w każdym ${RYTM_BEATS} uderzenia metronomu`}
        task={`Gdy metronom ucichnie, stuknij jeszcze ${RYTM_TAPS} razy w tym samym tempie`}
        score="Liczy się średnia odchyłka, mniej znaczy lepiej"
        onStart={() => {
          // Dźwięk trzeba odblokować w geście „Start”.
          try {
            run.current.audio ??= new AudioContext();
          } catch {
            // Brak WebAudio.
          }
          setPhase("listen");
        }}
      />
    );
  }

  const show = phase === "show";
  const tapping = phase === "tap";
  const mine = { interval, taps: run.current.taps[round] ?? [] };
  const result = show ? verdict(mine) : null;
  return (
    <div className="flex flex-1 flex-col gap-3">
      <Stats items={intervals.map((ms, i) => ({ label: TEMPOS[i], value: i < round || (i === round && show) ? `${verdict({ interval: ms, taps: run.current.taps[i] }).off} ms` : "…" }))} />
      <button
        type="button"
        onPointerDown={tap}
        className={`relative flex min-h-80 flex-1 touch-none select-none flex-col items-center justify-center gap-5 overflow-hidden rounded-tile border border-line px-6 ${lit ? (beat === 0 ? "bg-line-2" : "bg-line") : "bg-surface"}`}
      >
        {wave && <Wave key={wave.id} at={wave} size={wave.size} color={color} />}
        {result ? (
          <>
            <Trail rounds={[mine]} color={color} />
            <span className={`flex animate-[stone-pop_0.35s_ease-out] flex-col items-center ${result.tone}`}>
              <span className="text-2xl font-semibold">{result.title}</span>
              <span className="text-base tabular-nums">średnio {result.off} ms</span>
            </span>
          </>
        ) : (
          <>
            {/* Wahadło znika, gdy gracz przejmuje tempo; jego miejsce zostaje, więc nic nie skacze. */}
            <span className="relative flex h-40 w-full items-center justify-center">
              <Pendulum key={round} interval={interval} lead={LEAD_MS} hidden={tapping} className="absolute inset-y-0 left-1/2 w-40 -translate-x-1/2" />
              {tapping && <span className="text-3xl font-semibold">Teraz ty</span>}
            </span>
            <span className="flex h-20 items-center justify-center">
              {tapping ? (
                <span className="flex gap-2.5" role="img" aria-label={`Stuknięcia: ${count} z ${RYTM_TAPS}`}>
                  {Array.from({ length: RYTM_TAPS }, (_, i) => (
                    <span key={i} className={`size-4 rounded-full ${i < count ? "" : "bg-line"}`} style={{ backgroundColor: i < count ? color : undefined }} />
                  ))}
                </span>
              ) : beat < 0 ? (
                <span className="text-2xl font-semibold text-fg-muted">{TEMPOS[round]}</span>
              ) : (
                <span className="font-mono text-7xl font-semibold tabular-nums">{beat + 1}</span>
              )}
            </span>
          </>
        )}
      </button>
    </div>
  );
}

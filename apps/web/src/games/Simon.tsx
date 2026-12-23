import { Circle, type Icon, Square, Star, Triangle, X } from "@phosphor-icons/react";
import { type LobbyPlayer, SIMON_GAP_MS, SIMON_START, simonLitMs, type SimonView } from "@kwadrans/games";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { formatBest } from "../screens/format.ts";
import { Intro, Scores, Stats } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { SIGNAL_HUES } from "./colors.ts";
import { Art } from "./art.tsx";

interface Props {
  view: SimonView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  onMove: (move: { type: "result" | "progress"; score: number }) => void;
}

/** Kolor i kształt, żeby dało się grać bez rozróżniania kolorów. */
const PADS: { color: string; icon: Icon }[] = [Circle, Square, Triangle, Star].map((icon, i) => ({ color: SIGNAL_HUES[i], icon }));
const NAMES = ["koło", "kwadrat", "trójkąt", "gwiazda"];
const WAS = ["było koło", "był kwadrat", "był trójkąt", "była gwiazda"];
/** Oddech przed pierwszym polem pokazu. */
const LEAD_MS = 600;
/** Przerwa po powtórzonej serii; razem z `LEAD_MS` to czas na falę nagrody. */
const REST_MS = 400;
const TAP_MS = 200;
/**
 * Po pomyłce: tyle widać planszę, potem gaśnie i dopiero wtedy idzie wynik. Wysłany od razu wstawiałby ekran końcowy pod planszę.
 * Limit nic tu nie zabiera: po czasie serwer oddaje `progress`, czyli ten sam wynik.
 */
const REVEAL_MS = 1000;
const FADE_MS = 180;
/** Najpierw drży złe pole, potem zapala się właściwe. */
const RIGHT_MS = 250;
/** Fala nagrody biegnie od dotkniętego pola: sąsiednie, potem to po przekątnej. */
const WAVE_STEP_MS = 80;
/** Co tyle kroków nagroda jest większa. */
const MILESTONE = 5;

/** Ile pól dzieli dwa miejsca na planszy 2×2 (0, 1 albo 2). */
const distance = (a: number, b: number) => (a % 2 === b % 2 ? 0 : 1) + (a >> 1 === b >> 1 ? 0 : 1);

/** Podgląd na ekranie instrukcji: pola zapalają się po kolei. */
const PREVIEW_ORDER = [0, 3, 1, 2];

/** Kafel i ekran instrukcji: cztery pola z gry, zapalają się po kolei. */
export function Preview({ color }: { color?: string }) {
  return (
    <Art color={color}>
      {PADS.map(({ color: hue, icon: PadIcon }, i) => {
        const [x, y] = [(i % 2) * 58 + 24, Math.floor(i / 2) * 47 + 5];
        return (
          <g key={hue}>
            <rect x={x} y={y} width={54} height={43} rx={10} style={{ fill: `color-mix(in srgb, ${hue} 22%, var(--color-bg))` }} />
            <PadIcon x={x + 14} y={y + 8.5} width={26} height={26} weight="fill" style={{ color: hue }} />
            <g className="animate-[preview-quarter_2.4s_linear_infinite] opacity-0" style={{ animationDelay: `${PREVIEW_ORDER.indexOf(i) * 0.6 - 2.4}s` }}>
              <rect x={x} y={y} width={54} height={43} rx={10} fill={hue} />
              <PadIcon x={x + 14} y={y + 8.5} width={26} height={26} weight="fill" className="text-bg" />
            </g>
          </g>
        );
      })}
    </Art>
  );
}

interface Mistake { pressed: number; right: number; step: number; steps: number[] }

/** Pod wynikiem: cała ostatnia seria z zaznaczonym krokiem, na którym padła. */
function MistakeSteps({ mistake }: { mistake: Mistake }) {
  return (
    <section className="tile flex flex-col gap-2 p-4">
      <p>
        Krok {mistake.step + 1} z {mistake.steps.length}: {WAS[mistake.right]}
      </p>
      <ol className="flex flex-wrap gap-1.5">
        {mistake.steps.map((pad, i) => {
          const PadIcon = PADS[pad].icon;
          const here = i === mistake.step;
          return (
            <li
              key={i}
              aria-label={here ? `${NAMES[pad]}, tu pomyłka` : NAMES[pad]}
              className={`relative flex size-8 items-center justify-center rounded-card ${here ? "bg-warning-soft ring-2 ring-warning" : "bg-raised"} ${i > mistake.step ? "opacity-50" : ""}`}
              style={{ color: PADS[pad].color }}
            >
              <PadIcon size={18} weight="fill" aria-hidden />
              {here && <X size={12} weight="bold" className="absolute -top-1 -right-1 rounded-full bg-bg text-warning-text" aria-hidden />}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

type Phase = "intro" | "show" | "input" | "wrong" | "sent";

export function Simon({ view, me, players, ranking, onMove }: Props) {
  const playing = view.players.includes(me) && !(me in view.results);
  const [phase, setPhase] = useState<Phase>("intro");
  const [length, setLength] = useState(Math.max(SIMON_START, (view.progress?.[me] ?? 0) + 1));
  /** Ostatnia zaliczona seria. */
  const [done, setDone] = useState(view.progress?.[me] ?? 0);
  // Świeci w pokazie (`tap` 0) albo pod palcem (numer dotknięcia, żeby to samo pole dwa razy z rzędu odbiło się dwa razy).
  const [lit, setLit] = useState<{ pad: number; tap: number } | null>(null);
  /** Ile kroków bieżącej serii gracz już powtórzył. */
  const [repeated, setRepeated] = useState(0);
  /** Fala nagrody: od którego pola się rozchodzi. */
  const [wave, setWave] = useState<number | null>(null);
  const [mistake, setMistake] = useState<Mistake | null>(null);
  /** Właściwe pole świeci chwilę po złym. */
  const [answer, setAnswer] = useState(false);
  const [fading, setFading] = useState(false);
  const taps = useRef(0);
  const step = useRef(0);
  const accepting = useRef(false);
  const sent = useRef(false);
  const timers = useRef<number[]>([]);

  const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  /** Pokaz w toku; StrictMode odmontowuje ekran na próbę i kasuje zegary, a instrukcja drugi raz `onStart` nie zawoła. */
  const showing = useRef<number | null>(null);
  useEffect(() => {
    if (showing.current !== null && !timers.current.length) show(showing.current);
    return clear;
  }, []);

  /** Odtwarza n pierwszych kroków, potem oddaje głos graczowi. */
  function show(n: number) {
    clear();
    showing.current = n;
    accepting.current = false;
    setLength(n);
    setLit(null);
    setRepeated(0);
    setPhase("show");
    step.current = 0;
    const litFor = simonLitMs(n);
    for (let i = 0; i < n; i++) {
      const at = LEAD_MS + i * (litFor + SIMON_GAP_MS);
      later(at, () => { setWave(null); setLit({ pad: view.sequence[i], tap: 0 }); });
      later(at + litFor, () => setLit(null));
    }
    later(LEAD_MS + n * (litFor + SIMON_GAP_MS), () => { showing.current = null; accepting.current = true; setPhase("input"); });
  }

  function finish(score: number, reveal = false) {
    if (!playing || sent.current) return;
    sent.current = true;
    accepting.current = false;
    if (!reveal) {
      setPhase("sent");
      return onMove({ type: "result", score });
    }
    setPhase("wrong");
    later(RIGHT_MS, () => setAnswer(true));
    later(REVEAL_MS, () => setFading(true));
    // Plansza czeka zgaszona na stan z serwera, więc wynik pojawia się raz, bez przejściowego „gra…”.
    later(REVEAL_MS + FADE_MS, () => onMove({ type: "result", score }));
  }

  function press(pad: number) {
    if (phase !== "input" || !playing || !accepting.current) return;
    if (pad !== view.sequence[step.current]) {
      navigator.vibrate?.(VIBRATE.mistake);
      setMistake({ pressed: pad, right: view.sequence[step.current], step: step.current, steps: view.sequence.slice(0, length) });
      return finish(done, true);
    }
    const tap = ++taps.current;
    setLit({ pad, tap });
    // Szybkie następne dotknięcie świeci dalej: gasi je dopiero jego własny zegar.
    later(TAP_MS, () => setLit((now) => (now?.tap === tap ? null : now)));
    setRepeated(++step.current);
    if (step.current < length) return;
    accepting.current = false;
    onMove({ type: "progress", score: length });
    setDone(length);
    if (length === view.sequence.length) return finish(length);
    setWave(pad);
    setPhase("show");
    later(REST_MS, () => show(length + 1));
  }

  const rows = (ranking ?? view.players).map((id) => {
    const p = players.find((pl) => pl.id === id);
    return { id, nick: p?.nick ?? "Gracz", color: p?.color, me: id === me, score: id in view.results ? formatBest("simon", view.results[id]) : null };
  });

  if (!playing || phase === "sent") {
    return (
      <div className="flex flex-col gap-3">
        <Scores rows={rows} />
        {mistake && <MistakeSteps mistake={mistake} />}
      </div>
    );
  }

  if (phase === "intro") {
    return (
      <Intro
        preview={<Preview />}
        time={`Od ${SIMON_START} kroków, co rundę o jeden więcej i szybciej`}
        task="Zapamiętaj sekwencję i powtórz ją"
        score="Liczy się najdłuższa seria, pierwsza pomyłka kończy grę"
        onStart={() => {
          const completed = view.progress?.[me] ?? 0;
          if (completed === view.sequence.length) finish(completed);
          else show(Math.max(SIMON_START, completed + 1));
        }}
      />
    );
  }

  const mine = players.find((p) => p.id === me)?.color;
  const big = done > 0 && done % MILESTONE === 0;

  return (
    <div className={`flex flex-col gap-3 transition-opacity duration-180 ${fading ? "opacity-0" : ""}`}>
      <Stats
        items={[
          // Klucz: licznik błyska od nowa przy każdej zaliczonej serii.
          { label: "Seria", value: <span key={done} className={wave !== null ? "inline-block animate-[tile-hit_0.35s_ease-out] rounded-card px-1" : "px-1"}>{done}</span> },
          { label: "Teraz", value: phase === "wrong" ? "Pomyłka" : phase === "input" ? "Powtórz" : wave !== null ? "Dobrze!" : "Patrz", warn: phase === "wrong" },
        ]}
      />
      <div className="relative grid aspect-square grid-cols-2 gap-3">
        {PADS.map(({ color, icon: PadIcon }, i) => {
          const on = phase === "wrong" ? answer && mistake?.right === i : lit?.pad === i;
          const tap = on ? (lit?.tap ?? 0) : 0;
          // Pokaz rośnie i ma poświatę, dotyk się ugina: od razu widać, co jest czyje.
          const glows = on && !tap;
          const missed = phase === "wrong" && mistake?.pressed === i;
          return (
            <button
              key={color}
              type="button"
              aria-label={`Pole ${i + 1}`}
              disabled={phase !== "input"}
              onPointerDown={() => press(i)}
              className={`flex touch-none select-none items-center justify-center rounded-tile transition-[background-color,color,scale,box-shadow] duration-100 ${missed ? "animate-[tile-miss_0.35s_ease-out]" : wave !== null ? "animate-[simon-wave_0.4s_var(--ease-settle)]" : ""}`}
              style={{
                backgroundColor: on ? color : `color-mix(in srgb, ${color} 22%, var(--color-bg))`,
                color: on ? "var(--color-bg)" : color,
                scale: glows ? 1.03 : tap ? 0.95 : 1,
                boxShadow: glows ? `0 0 28px color-mix(in srgb, ${color} 55%, transparent)` : undefined,
                zIndex: glows ? 1 : undefined,
                ...(wave !== null && ({ animationDelay: `${distance(wave, i) * WAVE_STEP_MS}ms`, "--wave": big ? 1.8 : 1 } as CSSProperties)),
              }}
            >
              <span key={tap} className={tap ? "animate-[simon-tap_0.2s_var(--ease-settle)]" : undefined}>
                <PadIcon size={48} weight="fill" aria-hidden />
              </span>
            </button>
          );
        })}
        {wave !== null && big && (
          <div className="pointer-events-none absolute inset-0 z-2 flex items-center justify-center" aria-hidden>
            <span className="flex size-24 animate-[simon-badge_0.9s_var(--ease-settle)_both] items-center justify-center rounded-full bg-bg font-mono text-4xl font-bold tabular-nums" style={{ color: mine }}>
              {done}
            </span>
          </div>
        )}
      </div>
      {/* Stała wysokość: kropki i zdanie o pomyłce nie przesuwają planszy. */}
      <div className="flex min-h-6 flex-wrap items-center justify-center gap-1">
        {phase === "wrong" && mistake ? (
          <p className="font-semibold text-warning-text">
            Krok {mistake.step + 1} z {mistake.steps.length}: {WAS[mistake.right]}
          </p>
        ) : (
          Array.from({ length }, (_, i) => (
            <span key={i} className={`size-2 rounded-full ${i < repeated ? "" : "bg-line-2"}`} style={i < repeated ? { backgroundColor: mine } : undefined} aria-hidden />
          ))
        )}
      </div>
    </div>
  );
}

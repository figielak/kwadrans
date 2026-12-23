import { FlagCheckered } from "@phosphor-icons/react";
import { type LobbyPlayer, ZASLONA_ROUNDS, zaslonaDeviation, type ZaslonaView } from "@kwadrans/games";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { calm } from "../screens/motion.ts";
import { Intro, RoundTable, Scores, Stats } from "../screens/ui.tsx";
import { CLOSE, PERFECT } from "./stoperShow.ts";
import { chartAt, GOAL, habit, HEATS, laneAt, note, tapCounts, verdict } from "./zaslonaShow.ts";
import { Art, FIRST } from "./art.tsx";

interface Props {
  view: ZaslonaView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  onMove: (move: { type: "result"; taps: number[] }) => void;
}

type Phase = "intro" | "lead" | "run" | "reveal" | "sent";

/** Przerwa przed ruszeniem kulki; przed finałem dłuższa, żeby zdążyć przeczytać, co się zmienia. */
const LEAD_MS = 1000;
const FINAL_LEAD_MS = 2500;
/** Odsłona: kulka stoi tam, gdzie była w chwili dotknięcia, a zasłona idzie w górę i ją odkrywa. Potem tyle stoi werdykt. */
const CURTAIN_MS = 350;
const HOLD_MS = 1300;
const FINAL_HOLD_MS = 2200;
/** Drugie dotknięcie tego samego palca nie pomija odsłony. */
const GUARD_MS = 300;

/** Kafel i ekran instrukcji: kulka chowa się za zasłoną, meta jest na jej końcu. */
export function Preview({ color }: { color?: string }) {
  return (
    <Art color={color}>
      <rect x={4} y={88} width={152} height={4} rx={2} className="fill-line-2" />
      <g className={FIRST}>
        <circle cx={46} cy={70} r={18} className="fill-current" />
        <path d="M29 76 L63 64" className="stroke-bg/40" strokeWidth={7} />
      </g>
      <rect x={48} y={8} width={70} height={80} className="fill-line" />
      {[48, 62, 76, 90, 104].map((x) => (
        <g key={x}>
          <rect x={x} y={8} width={5} height={80} className="fill-raised" />
          <rect x={x + 8} y={8} width={4} height={80} className="fill-line-2" />
        </g>
      ))}
      <rect x={44} y={5} width={78} height={6} rx={3} className="fill-fg-muted" />
      <rect x={120} y={8} width={4} height={82} rx={2} className="fill-fg" />
      <FlagCheckered x={126} y={8} width={28} height={28} weight="fill" className="text-fg" />
    </Art>
  );
}

interface LaneProps {
  round: ZaslonaView["rounds"][number];
  color?: string;
  phase: Phase;
  tapped: number | null;
  settled: boolean;
  /** Początek biegu i odsłony (`performance.now()`), wspólny dla obu torów finału. */
  started: number;
  revealed: number;
  hint?: string;
  touch: { x: number; y: number } | null;
  onPress: (e: PointerEvent<HTMLButtonElement>) => void;
}

/** Tor jednej kulki z zasłoną i metą; cały jest przyciskiem. Kulkę i zasłonę przesuwa pętla klatek wprost w DOM. */
function Lane({ round, color, phase, tapped, settled, started, revealed, hint, touch, onPress: press }: LaneProps) {
  const stage = useRef<HTMLSpanElement>(null);
  const ball = useRef<HTMLSpanElement>(null);
  const spin = useRef<HTMLSpanElement>(null);
  const curtain = useRef<HTMLSpanElement>(null);
  const reveal = phase === "reveal";
  const left = laneAt(round.visible, round);

  function place(t: number, lift: number) {
    const at = laneAt(t, round);
    if (ball.current) ball.current.style.transform = `translateX(${at * 100}%)`;
    // Obrót z przebytej drogi: kulka się toczy, a nie ślizga.
    if (spin.current && stage.current) spin.current.style.transform = `rotate(${((at * stage.current.offsetWidth) / (Math.PI * spin.current.offsetWidth)) * 360}deg)`;
    if (curtain.current) curtain.current.style.transform = `translateY(${-lift * 105}%)`;
  }

  // Zegar to `performance.now()`, nie przejście CSS: reguła prefers-reduced-motion zeruje przejścia, a pomiar nie może zależeć od animacji.
  useEffect(() => {
    let id = 0;
    if (phase === "lead") place(0, 0);
    if (phase === "run" && tapped === null) {
      const frame = () => {
        place(Math.max(0, performance.now() - started), 0);
        id = requestAnimationFrame(frame);
      };
      frame();
    }
    if (reveal && tapped !== null) {
      const frame = () => {
        const p = settled || calm() ? 1 : Math.min(1, (performance.now() - revealed) / CURTAIN_MS);
        place(round.visible + tapped, 1 - (1 - p) ** 3);
        if (p < 1) id = requestAnimationFrame(frame);
      };
      frame();
    }
    return () => cancelAnimationFrame(id);
  }, [phase, tapped, settled, round]);

  const result = reveal && settled && tapped !== null ? verdict(tapped, round.hidden) : null;
  return (
    <button
      type="button"
      onPointerDown={press}
      onContextMenu={(e) => e.preventDefault()}
      aria-label="Dotknij, gdy kulka dojedzie do mety"
      className="tile relative flex min-h-36 flex-1 touch-none select-none flex-col items-center justify-center gap-2 overflow-hidden px-6 py-3 [-webkit-touch-callout:none]"
    >
      {reveal && touch && (
        <span
          aria-hidden
          className="pointer-events-none absolute animate-[refleks-wave_0.5s_var(--ease-settle)] rounded-full opacity-0"
          style={{ width: 480, height: 480, left: touch.x - 240, top: touch.y - 240, border: `6px solid ${color}` }}
        />
      )}
      <span ref={stage} className="relative max-h-60 min-h-16 w-full flex-1">
        {/* Podłoga toru od startu do mety: punkt odniesienia dla prędkości. */}
        <span className="absolute bottom-0 left-0 h-1 w-full rounded-full bg-line" />
        {/* Meta: słupek z flagą, w odsłonie widać, po której stronie stoi kulka. */}
        <span className="absolute inset-y-0 w-1 -translate-x-1/2 rounded-full bg-fg" style={{ left: `${GOAL * 100}%` }} />
        <FlagCheckered size={24} weight="fill" className="absolute top-0 text-fg" style={{ left: `calc(${GOAL * 100}% + 4px)` }} aria-hidden />
        {/* Kulka jest ucinana na brzegu zasłony, więc chowa się pod nią stopniowo (w chwili `visible` w połowie) i nie wystaje za metą; w odsłonie widać ją całą. */}
        <span className="absolute inset-0" style={{ clipPath: reveal ? undefined : `polygon(-100% -100%, ${left * 100}% -100%, ${left * 100}% 200%, -100% 200%)` }}>
          <span ref={ball} className="absolute inset-0">
            <span ref={spin} className="absolute bottom-1 left-0 -ml-5 flex size-10 items-center overflow-hidden rounded-full" style={{ backgroundColor: color }}>
              <span className="h-2 w-full bg-bg/40" />
            </span>
          </span>
        </span>
        {/* Zasłona z fałdami od miejsca zniknięcia do mety; w trakcie biegu nieruchoma, żeby nie podpowiadać. */}
        <span className="absolute inset-0 overflow-hidden">
          <span
            ref={curtain}
            className="absolute inset-y-0 rounded-b-md border-t-4 border-line-2"
            style={{
              left: `${left * 100}%`,
              width: `${(GOAL - left) * 100}%`,
              background: "repeating-linear-gradient(90deg, var(--color-raised) 0 6px, var(--color-line-2) 11px, var(--color-line) 14px, var(--color-raised) 18px)",
            }}
          />
        </span>
      </span>
      {/* Stałe miejsce na werdykt i podpowiedź, żeby tor nie skakał. */}
      <span className="flex h-14 flex-col items-center justify-center text-center text-sm text-fg-muted">
        {result ? (
          <span className={`flex animate-[stone-pop_0.35s_ease-out] flex-col items-center ${result.tone}`}>
            <span className="text-2xl font-semibold">{result.title}</span>
            <span className="text-base tabular-nums">{note(tapped!, round.hidden)}</span>
          </span>
        ) : (
          hint
        )}
      </span>
    </button>
  );
}

/** Rundy jednego gracza po partii: kropka na lewo od mety to za wcześnie, na prawo za późno; od góry runda 1. */
function Chart({ taps, rounds, color }: { taps: number[]; rounds: ZaslonaView["rounds"]; color?: string }) {
  return (
    <div className="w-full">
      <div className="relative h-12" aria-hidden>
        <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-fg" />
        {taps.map((tap, i) => (
          <span key={i} className="absolute h-px w-full bg-line" style={{ top: `${((i + 0.5) / taps.length) * 100}%` }}>
            <span className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${chartAt(tap, rounds[i].hidden)}%`, backgroundColor: color }} />
          </span>
        ))}
      </div>
      <p className="mt-1 flex justify-between text-xs text-fg-muted">
        <span>za wcześnie</span>
        <span>meta</span>
        <span>za późno</span>
      </p>
    </div>
  );
}

function Results({ view, me, players, ranking }: Omit<Props, "onMove">) {
  const over = ranking !== undefined;
  const rows = (ranking ?? view.players).map((id) => {
    const p = players.find((pl) => pl.id === id);
    return { id, nick: p?.nick ?? "Gracz", color: p?.color, me: id === me, score: id in view.results ? `${view.results[id]} ms` : null };
  });
  const solo = rows.length === 1;
  const mine = solo ? rows[0] : rows.find((r) => r.me);
  const taps = (mine && view.taps[mine.id]) ?? [];
  // Na koniec rundy wszystkich w jednej tabeli; w trakcie tylko własne.
  const shown = rows
    .filter((r) => (over || r.me) && view.taps[r.id])
    // Wynik stoi już w `Scores` nad tabelą: w wierszu rund tylko błędy.
    .map(({ score: _, ...r }) => ({ ...r, errors: view.taps[r.id].map((t, i) => zaslonaDeviation(view.rounds[i].hidden, t)) }));
  return (
    <>
      {mine?.score && (solo || taps.length > 0) && (
        <section className="tile flex flex-col items-center gap-1.5 px-4 py-3">
          {/* W pokoju wynik stoi w wierszu gracza, tu zostaje sama wskazówka z wykresem. */}
          {solo && (
            <>
              <span className="label">Suma odchyłek</span>
              <span className="font-mono text-5xl leading-none font-semibold whitespace-nowrap tabular-nums">{mine.score}</span>
            </>
          )}
          {taps.length > 0 && (
            <>
              <p className="font-semibold">{habit(taps, view.rounds)}</p>
              <Chart taps={taps} rounds={view.rounds} color={mine.color} />
            </>
          )}
        </section>
      )}
      {!solo && <Scores rows={rows} />}
      {!solo && shown.length > 0 && (
        <RoundTable
          heads={view.rounds.map((_, i) => i + 1)}
          rows={shown}
          perfect={PERFECT}
          close={CLOSE}
          unit="ms od mety"
          shortUnit="ms"
          format={(d) => d}
          legend={`Wynik to ich suma, mniej znaczy lepiej. Zielony: do ${PERFECT} ms, czerwony: ponad ${CLOSE} ms.`}
        />
      )}
    </>
  );
}

export function Zaslona({ view, me, players, ranking, onMove }: Props) {
  const playing = view.players.includes(me) && !(me in view.results);
  const color = players.find((p) => p.id === me)?.color;
  const [phase, setPhase] = useState<Phase>("intro");
  const [heat, setHeat] = useState(0);
  const [taps, setTaps] = useState<(number | null)[]>(() => view.rounds.map(() => null));
  /** Odsłona doszła do końca: widać werdykt. */
  const [settled, setSettled] = useState(false);
  /** Ostatnie dotknięcie, które zamknęło bieg: stąd rusza fala. */
  const [touch, setTouch] = useState<{ round: number; x: number; y: number } | null>(null);
  const run = useRef({ taps: view.rounds.map(() => null) as (number | null)[], started: 0, revealed: 0 });

  const lanes = HEATS[heat];
  const final = lanes.length > 1;

  function lead(next: number) {
    setHeat(next);
    setSettled(false);
    setTouch(null);
    setPhase("lead");
  }

  /** Zapisuje dotknięcie; odsłona rusza dopiero po wszystkich kulkach biegu, żeby jedna nie rozpraszała przy drugiej. */
  function record(i: number, tap: number) {
    const r = run.current;
    if (r.taps[i] !== null) return;
    r.taps[i] = tap;
    setTaps([...r.taps]);
    if (lanes.some((lane) => r.taps[lane] === null)) return;
    r.revealed = performance.now();
    setPhase("reveal");
  }

  /** Po werdykcie: następny bieg albo oddanie wyniku. */
  function next() {
    if (heat + 1 < HEATS.length) return lead(heat + 1);
    setPhase("sent");
    onMove({ type: "result", taps: run.current.taps.map((t) => t ?? 0) });
  }

  useEffect(() => {
    if (!playing) return;
    const timers: number[] = [];
    const after = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
    if (phase === "lead") {
      after(final ? FINAL_LEAD_MS : LEAD_MS, () => {
        run.current.started = performance.now();
        setPhase("run");
      });
    }
    // Bez dotknięcia bieg kończy się sam; dalej odchyłka i tak jest ucięta.
    if (phase === "run") for (const i of lanes) after(view.rounds[i].visible + 2 * view.rounds[i].hidden, () => record(i, 2 * view.rounds[i].hidden));
    if (phase === "reveal") {
      if (settled) after(final ? FINAL_HOLD_MS : HOLD_MS, next);
      else after(calm() ? 0 : CURTAIN_MS, () => setSettled(true));
    }
    return () => timers.forEach(clearTimeout);
  }, [phase, heat, settled, playing]);

  function press(e: PointerEvent<HTMLButtonElement>, i: number) {
    const r = run.current;
    if (phase === "reveal") {
      if (performance.now() - r.revealed < GUARD_MS) return;
      if (settled) next();
      else setSettled(true);
      return;
    }
    if (phase !== "run") return;
    // Czas zdarzenia, nie obsługi; dotknięcie, gdy kulkę jeszcze widać albo tuż po zniknięciu, nic nie robi.
    const { visible, hidden } = view.rounds[i];
    const tap = Math.round(e.timeStamp - r.started - visible);
    if (!tapCounts(tap)) return;
    const box = e.currentTarget.getBoundingClientRect();
    setTouch({ round: i, x: e.clientX - box.left, y: e.clientY - box.top });
    record(i, Math.min(2 * hidden, tap));
  }

  if (!playing || phase === "sent") return <Results view={view} me={me} players={players} ranking={ranking} />;

  if (phase === "intro") {
    return (
      <Intro
        preview={<Preview color={color} />}
        time={`${ZASLONA_ROUNDS} kulek, dwie ostatnie jadą naraz`}
        task="Kulka znika za zasłoną. Dotknij jej toru w chwili, gdy dotrze do mety"
        score="Liczy się suma odchyłek, mniej znaczy lepiej"
        onStart={() => lead(0)}
      />
    );
  }

  const sum = taps.reduce<number>((s, t, i) => s + (t === null || (lanes.includes(i) && !settled) ? 0 : zaslonaDeviation(view.rounds[i].hidden, t)), 0);
  const hint = (i: number) => {
    if (phase === "reveal") return undefined;
    if (taps[i] !== null) return "Zatrzymana";
    if (final) return i === lanes[0] ? "Finał: dwie kulki naraz" : "Dotknij toru tej kulki, która jest na mecie";
    return heat === 0 ? "Kulka na mecie? Dotknij gdziekolwiek" : undefined;
  };
  return (
    <div className="flex flex-1 flex-col gap-3">
      <Stats
        items={[
          { label: "Kulka", value: final ? "7 i 8" : `${heat + 1}/${ZASLONA_ROUNDS}` },
          { label: "Suma odchyłek", value: `${sum} ms` },
        ]}
      />
      {lanes.map((i) => (
        <Lane
          key={i}
          round={view.rounds[i]}
          color={color}
          phase={phase}
          tapped={taps[i]}
          settled={settled}
          started={run.current.started}
          revealed={run.current.revealed}
          hint={hint(i)}
          touch={touch?.round === i ? touch : null}
          onPress={(e) => press(e, i)}
        />
      ))}
    </div>
  );
}

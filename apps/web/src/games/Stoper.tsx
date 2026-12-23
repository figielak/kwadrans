import { type LobbyPlayer, STOPER_TARGETS_MS, STOPER_VISIBLE_MS, stoperGiveUp, type StoperView } from "@kwadrans/games";
import { type PointerEvent, type RefObject, useEffect, useRef, useState } from "react";
import * as clock from "../clock.ts";
import { calm } from "../screens/motion.ts";
import { Intro, RoundTable, Stats } from "../screens/ui.tsx";
import { axisAt, CLOSE, counterAt, note, PERFECT, signed, tone, triesOf, verdict } from "./stoperShow.ts";
import { Art, ArtText, FIRST, THEN } from "./art.tsx";

interface Props {
  view: StoperView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  onMove: (move: { type: "result"; deviation: number; tries: number[] }) => void;
}

/** Odliczanie „3, 2, 1” przed próbą; w pokoju pierwszą próbę odlicza już platforma. */
const COUNT_MS = 3000;
/** Odsłona: tyle licznik pędzi do zatrzymanego czasu, a potem tyle stoi werdykt. */
const REVEAL_MS = 1100;
const HOLD_MS = 1400;
/** Drugie dotknięcie tego samego palca nie pomija odsłony. */
const GUARD_MS = 300;

const seconds = (ms: number) => (ms / 1000).toFixed(2).replace(".", ",");
const whole = (ms: number) => `${ms / 1000} s`;

/** Kafel i ekran instrukcji: wskazówka obiega tarczę, a cyfra znika, zanim dojdzie do celu. */
export function Preview({ color }: { color?: string }) {
  return (
    <Art color={color}>
      <rect x={73} y={2} width={14} height={9} rx={3} className="fill-fg-muted" />
      <circle cx={80} cy={54} r={38} fill="none" className="stroke-line-2" strokeWidth={8} />
      <path d="M80 16 A38 38 0 1 1 47 73" fill="none" className="stroke-current" strokeWidth={8} strokeLinecap="round" />
      <g className={FIRST}>
        <ArtText x={80} y={55} size={42}>?</ArtText>
      </g>
      <g className={THEN}>
        <ArtText x={80} y={55} size={42}>3</ArtText>
      </g>
    </Art>
  );
}

type Phase = "intro" | "run" | "show" | "sent";

/** Oś odsłony: cel w środku, wskazówka w kolorze gracza. */
function Axis({ needle, color }: { needle: RefObject<HTMLDivElement | null>; color?: string }) {
  return (
    <div className="relative h-10 w-full" aria-hidden>
      <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-line" />
      <div className="absolute inset-y-0 left-1/2 w-1 -translate-x-1/2 rounded-full bg-fg" />
      {/* Warstwa szerokości osi: przesunięcie w procentach to miejsce na osi, bez przeliczania układu. */}
      <div ref={needle} className="absolute inset-0">
        <span className="absolute top-1/2 left-0 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-bg" style={{ backgroundColor: color }} />
      </div>
    </div>
  );
}

function Results({ view, me, players, ranking }: Omit<Props, "onMove">) {
  const rows = (ranking ?? view.players).map((id) => {
    const p = players.find((pl) => pl.id === id);
    return { id, nick: p?.nick ?? "Gracz", color: p?.color, me: id === me, tries: triesOf(view, id), result: view.results[id] as number | undefined };
  });
  const solo = rows.length === 1;
  const mine = solo ? rows[0] : rows.find((r) => r.me);
  const targets = view.targets ?? [view.target];
  // Bohater to wynik rekordu; próby ze znakiem to drobne szczegóły. Sam w partii: tabela pod spodem powtarzałaby liczby.
  return (
    <>
      {mine?.result !== undefined && (
        <section className="tile flex flex-col items-center gap-2 p-4">
          <span className="label">{targets.length > 1 ? "Średnia odchyłka" : "Odchyłka"}</span>
          <span className="font-mono text-6xl leading-none font-semibold whitespace-nowrap tabular-nums">
            {mine.result}
            <span className="text-2xl"> ms</span>
          </span>
          {solo && !view.targets && mine.tries.map(({ target, stopped }) => (
            <span key={target} className="text-sm text-fg-muted tabular-nums">
              Zatrzymane na {seconds(stopped)} s, {stopped < target ? "za wcześnie" : stopped > target ? "za późno" : "w punkt"}
            </span>
          ))}
          {solo && view.targets && mine.tries.length > 0 && (
            <ul className="mt-1 flex w-full justify-around gap-2">
              {mine.tries.map(({ target, stopped }, i) => (
                <li key={i} className="flex flex-col items-center text-sm">
                  <span className="text-fg-muted">
                    Cel <span className="font-mono tabular-nums">{whole(target)}</span>
                  </span>
                  <span className={`font-mono tabular-nums ${tone(Math.abs(stopped - target))}`}>{signed(stopped - target)} ms</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {!solo && (
        <RoundTable
          heads={targets.map(whole)}
          rows={rows.map((r) => ({ id: r.id, nick: r.nick, color: r.color, me: r.me, score: r.result === undefined ? null : `${r.result} ms`, errors: r.tries.map((t) => Math.abs(t.stopped - t.target)) }))}
          perfect={PERFECT}
          close={CLOSE}
          unit="ms"
          best={false}
          format={(d, i, id) => {
            const t = rows.find((r) => r.id === id)!.tries[i];
            return signed(Math.sign(t.stopped - t.target) * d);
          }}
          caption="Odchyłki w ms przy każdym celu, minus znaczy za wcześnie. Wynik to ich średnia, mniej znaczy lepiej."
        />
      )}
    </>
  );
}

export function Stoper({ view, me, players, ranking, onMove }: Props) {
  const playing = view.players.includes(me) && !(me in view.results);
  const [phase, setPhase] = useState<Phase>("intro");
  const [round, setRound] = useState(0);
  // Ujemne w trakcie odliczania przed próbą.
  const [elapsed, setElapsed] = useState(-COUNT_MS);
  /** Odsłona doszła do końca: widać werdykt. */
  const [settled, setSettled] = useState(false);
  /** Miejsce palca w polu, stąd rusza fala; null po próbie bez dotknięcia. */
  const [touch, setTouch] = useState<{ x: number; y: number } | null>(null);
  const start = useRef(0);
  const stoppedAt = useRef(0);
  const tries = useRef<number[]>([]);
  const digits = useRef<HTMLSpanElement>(null);
  const needle = useRef<HTMLDivElement>(null);
  const color = players.find((p) => p.id === me)?.color;
  const targets = view.targets ?? STOPER_TARGETS_MS;
  const target = targets[round];
  const goal = whole(target);
  /** Po tylu ms bez dotknięcia próba kończy się sama. */
  const giveUp = stoperGiveUp(target);
  const stopped = tries.current[round];

  function begin(next: number, lead: number) {
    start.current = performance.now() + lead;
    setRound(next);
    setElapsed(-lead);
    setSettled(false);
    setPhase("run");
  }

  function stop(at: { x: number; y: number } | null) {
    const took = Math.min(performance.now() - start.current, giveUp);
    if (took < 0) return;
    tries.current = [...tries.current, Math.round(took)];
    stoppedAt.current = performance.now();
    setTouch(at);
    setPhase("show");
  }

  /** Po werdykcie: następna próba albo oddanie wyniku. Pomiar jest już zamknięty, odsłona go nie zmienia. */
  function next() {
    const list = tries.current;
    if (list.length < targets.length) return begin(list.length, COUNT_MS);
    setPhase("sent");
    onMove({ type: "result", deviation: Math.round(list.reduce((sum, t, i) => sum + Math.abs(t - targets[i]), 0) / list.length), tries: list });
  }

  useEffect(() => {
    if (phase !== "run" || !playing) return;
    const id = setInterval(() => {
      setElapsed(performance.now() - start.current);
      if (performance.now() - start.current >= giveUp) stop(null);
    }, 30);
    return () => clearInterval(id);
  }, [phase, playing, round]);

  // Odsłona: licznik i wskazówka idą z jednego zegara wprost w DOM.
  useEffect(() => {
    if (phase !== "show" || !playing) return;
    const draw = (p: number) => {
      const t = counterAt(p, stopped);
      if (digits.current) digits.current.textContent = seconds(t);
      if (needle.current) needle.current.style.transform = `translateX(${axisAt(t, target)}%)`;
    };
    if (settled || calm()) {
      draw(1);
      setSettled(true);
      const id = setTimeout(next, HOLD_MS);
      return () => clearTimeout(id);
    }
    let frame = 0;
    const step = () => {
      const p = Math.min(1, (performance.now() - stoppedAt.current) / REVEAL_MS);
      draw(p);
      if (p < 1) frame = requestAnimationFrame(step);
      else setSettled(true);
    };
    step();
    return () => cancelAnimationFrame(frame);
  }, [phase, playing, settled]);

  if (!playing || phase === "sent") return <Results view={view} me={me} players={players} ranking={ranking} />;

  if (phase === "intro") {
    const list = targets.map((t) => t / 1000);
    return (
      <Intro
        preview={<Preview />}
        time={`Trzy próby: ${list.slice(0, -1).join(", ")} i ${list[list.length - 1]} sekund`}
        task={`Po ${STOPER_VISIBLE_MS / 1000} sekundach licznik znika. Dotknij, gdy uznasz, że minął cel`}
        score="Liczy się średnia odchyłka od celu, mniej znaczy lepiej"
        onStart={() => begin(0, view.players.length > 1 ? 0 : COUNT_MS)}
      />
    );
  }

  const show = phase === "show";
  const hidden = !show && elapsed >= STOPER_VISIBLE_MS;
  const result = show && settled ? verdict(stopped, target) : null;
  const done = tries.current.length - (show && !settled ? 1 : 0);
  return (
    <div className="flex flex-1 flex-col gap-3">
      {/* Bez jednostki: „+3500 ms” nie mieści się w kaflu, a ms stoją w werdykcie. */}
      <Stats items={targets.map((t, i) => ({ label: `Cel ${whole(t)}`, value: i < done ? signed(tries.current[i] - t) : "…" }))} />
      <button
        type="button"
        onPointerDown={(e: PointerEvent<HTMLElement>) => {
          if (!show) {
            clock.input("stoper", e);
            const box = e.currentTarget.getBoundingClientRect();
            return stop({ x: e.clientX - box.left, y: e.clientY - box.top });
          }
          if (performance.now() - stoppedAt.current < GUARD_MS) return;
          if (settled) next();
          else setSettled(true);
        }}
        className="relative flex min-h-80 flex-1 touch-none select-none flex-col items-center justify-center gap-2 overflow-hidden rounded-tile border border-line bg-surface px-6"
      >
        {show && touch && <Wave key={`tap-${round}`} at={touch} size={480} color={color} />}
        <span className="label">Cel</span>
        <span className="text-3xl font-semibold tabular-nums">{goal}</span>
        {/* Stałe wysokości: zniknięcie licznika, oś i werdykt nie przesuwają reszty. */}
        <span className="relative my-2 flex h-20 items-center justify-center font-mono text-7xl font-semibold tabular-nums">
          {show ? (
            <span ref={digits} />
          ) : hidden ? (
            <>
              <span key={`gone-${round}`} className="absolute animate-[stoper-gone_0.5s_var(--ease-settle)] opacity-0" aria-hidden>
                {seconds(STOPER_VISIBLE_MS)}
              </span>
              <span className="font-sans text-2xl whitespace-nowrap">Licz w głowie</span>
            </>
          ) : elapsed < 0 ? (
            Math.ceil(-elapsed / 1000)
          ) : (
            seconds(elapsed)
          )}
        </span>
        <div className="flex h-28 w-full flex-col items-center gap-1">
          {show ? (
            <>
              <Axis needle={needle} color={color} />
              {result && (
                <span className={`flex animate-[stone-pop_0.35s_ease-out] flex-col items-center ${result.tone}`}>
                  <span className="text-2xl font-semibold">{result.title}</span>
                  <span className="text-base tabular-nums">{note(stopped, target)}</span>
                </span>
              )}
            </>
          ) : (
            <span className="text-fg-muted">{elapsed < 0 ? "Przygotuj się" : `Dotknij, gdy minie ${goal}`}</span>
          )}
        </div>
      </button>
    </div>
  );
}

/** Fala spod palca: gra usłyszała dotknięcie, zanim odsłona pokaże czas. */
const Wave = ({ at, size, color }: { at: { x: number; y: number }; size: number; color?: string }) => (
  <span
    aria-hidden
    className="pointer-events-none absolute animate-[refleks-wave_0.5s_var(--ease-settle)] rounded-full opacity-0"
    style={{ width: size, height: size, left: at.x - size / 2, top: at.y - size / 2, border: `6px solid ${color}` }}
  />
);

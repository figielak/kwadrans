import { type LobbyPlayer, STOJ_DURATION_MS, STOJ_ERROR_COST, STOJ_FAST_MS, STOJ_MIN_REACTION_MS, STOJ_SCHEDULE, STOJ_VISIBLE, stojOldScore, stojPoints, stojScore, type StojView } from "@kwadrans/games";
import { HandPalm } from "@phosphor-icons/react";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import * as clock from "../clock.ts";
import { markFrame, reaction } from "../stimulus.ts";
import { Intro, Stats } from "../screens/ui.tsx";
import { Results } from "./Quiz.tsx";
import { habit, outcomes, waveSize } from "./stojShow.ts";
import { VIBRATE } from "../vibrate.ts";
import { Art, Tap, THEN } from "./art.tsx";

type Move = { type: "result"; taps: (number | null)[] };

interface Props {
  view: StojView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  winner?: string;
  onMove: (move: Move) => void;
}

type Phase = "intro" | "play" | "sent";

const FAST = (STOJ_FAST_MS / 1000).toString().replace(".", ",");

/** Kafel i ekran instrukcji: zielone pole się dotyka, przy czerwonym ręka stoi. */
export function Preview({ color }: { color?: string }) {
  return (
    <Art color={color}>
      <rect x={-200} y={-50} width={280} height={200} className="fill-success" />
      <Tap x={40} y={50} className="fill-bg stroke-bg" />
      <rect x={-200} y={-50} width={280} height={200} className={`fill-bg ${THEN}`} fillOpacity={0.7} />
      <rect x={80} y={-50} width={280} height={200} style={{ fill: "var(--color-warning)" }} />
      <HandPalm x={92} y={22} width={56} height={56} weight="fill" className="text-bg" />
    </Art>
  );
}

/** Przebieg partii: słupek w górę to trafienie (wysoki: za 2 punkty), w dół dotknięte czerwone, pusty to przegapione zielone, kropka to czerwone zostawione w spokoju. */
function Course({ taps, reds, color }: { taps: (number | null)[]; reds: boolean[]; color?: string }) {
  return (
    <section className="tile flex flex-col gap-1 px-4 py-2.5">
      <p className="text-center">{habit(taps, reds)}</p>
      <div className="flex h-10 gap-0.5" aria-hidden>
        {outcomes(taps, reds).map((o, i) => (
          <span key={i} className="flex flex-1 flex-col">
            <span className="flex flex-2 flex-col justify-end">
              {o === "fast" && <span className="h-full rounded-t-xs" style={{ backgroundColor: color }} />}
              {o === "slow" && <span className="h-1/2 rounded-t-xs" style={{ backgroundColor: color }} />}
              {o === "missed" && <span className="h-1/2 rounded-t-xs border border-b-0 border-fg-subtle" />}
            </span>
            <span className="h-0.5 bg-line-2" />
            <span className="flex flex-1 flex-col items-center">
              {o === "error" && <span className="h-full w-full rounded-b-xs bg-warning" />}
              {o === "held" && <span className="mt-1 size-1 rounded-full bg-fg-subtle" />}
            </span>
          </span>
        ))}
      </div>
    </section>
  );
}

export function Stoj({ view, me, players, ranking, winner, onMove }: Props) {
  const playing = view.players.includes(me) && !(me in view.results);
  const [phase, setPhase] = useState<Phase>("intro");
  /** Bieżący bodziec: czy jeszcze świeci i czy gracz go już dotknął. */
  const [shown, setShown] = useState<{ i: number; lit: boolean; tapped: boolean } | null>(null);
  /** Miejsce i siła fali przy ostatnim dotknięciu; gaśnie najpóźniej z następnym bodźcem. */
  const [wave, setWave] = useState<{ x: number; y: number; size: number; id: number } | null>(null);
  const [now, setNow] = useState(0);
  const run = useRef({ start: 0, shownAt: 0, taps: [] as (number | null)[], timer: 0 });

  // Terminy liczone od startu partii, nie od poprzedniego timera: spóźniony setTimeout nie przesuwa kolejnych bodźców.
  const after = (ms: number, fn: () => void) => {
    run.current.timer = window.setTimeout(fn, run.current.start + ms - performance.now());
  };

  function show(i: number) {
    if (i >= STOJ_SCHEDULE.length) return setShown(null);
    const { at, window: span } = STOJ_SCHEDULE[i];
    const r = run.current;
    markFrame((t) => (r.shownAt = t));
    clock.stimulus("stoj");
    setShown({ i, lit: true, tapped: false });
    setWave(null);
    after(at + span * STOJ_VISIBLE, () => {
      setShown((s) => s && { ...s, lit: false });
      after(at + span, () => show(i + 1));
    });
  }

  function tap(e: PointerEvent<HTMLElement>) {
    if (!shown || shown.tapped) return;
    const r = run.current;
    const took = reaction(r.shownAt, e);
    if (took < STOJ_MIN_REACTION_MS) return;
    // Spóźniony timer następnego bodźca mógłby wydłużyć okno ponad to, co przyjmie serwer.
    r.taps[shown.i] = Math.min(took, STOJ_SCHEDULE[shown.i].window);
    setShown({ ...shown, tapped: true });
    if (view.reds[shown.i]) return void navigator.vibrate?.(VIBRATE.mistake);
    const box = e.currentTarget.getBoundingClientRect();
    setWave({ x: e.clientX - box.left, y: e.clientY - box.top, size: waveSize(took), id: shown.i });
  }

  // Partia rusza z efektu, nie z „Start”: przy starcie bez instrukcji StrictMode montuje grę dwa razy i skasowałby zegar bodźców.
  // Zegar gry odświeża licznik i kończy partię po 30 s.
  useEffect(() => {
    if (phase !== "play") return;
    run.current = { start: performance.now(), shownAt: 0, taps: STOJ_SCHEDULE.map(() => null), timer: 0 };
    setNow(run.current.start);
    show(0);
    const id = setInterval(() => {
      const r = run.current;
      setNow(performance.now());
      if (performance.now() - r.start < STOJ_DURATION_MS) return;
      clearTimeout(r.timer);
      setPhase("sent");
      onMove({ type: "result", taps: r.taps });
    }, 100);
    return () => {
      clearInterval(id);
      clearTimeout(run.current.timer);
    };
  }, [phase]);

  if (!playing || phase === "sent") {
    const mine = view.players.includes(me) ? me : view.players.length === 1 ? view.players[0] : undefined;
    const taps = mine === undefined ? undefined : view.taps?.[mine];
    return (
      <>
        <Results
          view={view}
          me={me}
          players={players}
          ranking={ranking}
          winner={winner}
          points={view.taps ? stojScore : stojOldScore}
          note={
            view.taps
              ? `Trafienie do ${FAST} s to 2 punkty, wolniejsze 1, a każdy błąd zabiera ${STOJ_ERROR_COST}. Przy remisie wygrywa niższy średni czas. Na wykresie słupki w górę to trafienia, w dół dotknięte czerwone, a puste przegapione zielone.`
              : "Punkty według dawnych zasad: trafienia minus 2 za każdy błąd."
          }
        />
        {taps && <Course taps={taps} reds={view.reds} color={players.find((p) => p.id === mine)?.color} />}
      </>
    );
  }

  if (phase === "intro") {
    return (
      <Intro
        preview={<Preview />}
        time={`${STOJ_DURATION_MS / 1000} sekund, tempo rośnie`}
        task="Dotykaj zielonych pól, czerwonych nie wolno"
        score={`Trafienie do ${FAST} s to 2 punkty, wolniejsze 1, czerwone zabiera ${STOJ_ERROR_COST}`}
        onStart={() => setPhase("play")}
      />
    );
  }

  const { taps } = run.current;
  const color = players.find((p) => p.id === me)?.color;
  const errors = taps.filter((t, i) => t !== null && view.reds[i]).length;
  const times = taps.filter((t, i): t is number => t !== null && !view.reds[i]);
  const left = Math.max(0, Math.ceil((STOJ_DURATION_MS - (now - run.current.start)) / 1000));
  const red = shown !== null && view.reds[shown.i];
  const missed = red && shown.tapped;
  const lit = shown?.lit && !shown.tapped;
  const took = shown?.tapped ? taps[shown.i]! : null;
  // Zielone można jeszcze dotknąć po zgaśnięciu, więc o przegapionym wiadomo dopiero przy następnym bodźcu.
  const late = lit && shown.i > 0 && !view.reds[shown.i - 1] && taps[shown.i - 1] === null;
  return (
    <div className="flex flex-1 flex-col gap-3">
      <Stats
        items={[
          { label: "Punkty", value: stojScore({ times, errors }) },
          { label: "Błędy", value: errors, warn: errors > 0 },
          { label: "Do końca", value: `${left} s` },
        ]}
      />
      <button
        // Klucz z błędu: przycisk montuje się od nowa i animacja startuje jeszcze raz.
        key={missed ? `miss-${shown.i}` : "field"}
        type="button"
        onPointerDown={(e) => {
          clock.input("stoj", e);
          tap(e);
        }}
        className={`relative flex min-h-80 flex-1 touch-none select-none items-center justify-center gap-3 overflow-hidden rounded-tile border border-line text-2xl font-semibold ${
          missed
            ? "animate-[tile-miss_0.35s_ease-out] bg-surface text-warning-text"
            : !lit
              ? "bg-surface text-fg-muted"
              : red
                ? "bg-warning text-bg"
                : "bg-success text-bg"
        }`}
      >
        {wave && (
          <span
            key={wave.id}
            aria-hidden
            className="pointer-events-none absolute animate-[refleks-wave_0.5s_var(--ease-settle)] rounded-full opacity-0"
            style={{ width: wave.size, height: wave.size, left: wave.x - wave.size / 2, top: wave.y - wave.size / 2, border: `6px solid ${color}` }}
          />
        )}
        {late && <span className="absolute inset-x-0 top-5 text-center text-lg">Poprzednie: za późno</span>}
        {missed ? (
          <span className="font-mono text-5xl tabular-nums">−{STOJ_ERROR_COST}</span>
        ) : took !== null ? (
          <span className="flex flex-col items-center text-fg">
            <span className="font-mono text-5xl tabular-nums">+{stojPoints(took)}</span>
            <span className="font-mono text-lg text-fg-muted tabular-nums">{took} ms</span>
          </span>
        ) : !lit ? (
          // Powstrzymanie się to połowa gry; bez ruchu, bo pada kilkanaście razy na partię.
          red && <span className="text-success">Dobrze!</span>
        ) : red ? (
          <>
            <HandPalm size={32} weight="fill" aria-hidden />
            Stój!
          </>
        ) : (
          "Dotknij"
        )}
      </button>
    </div>
  );
}

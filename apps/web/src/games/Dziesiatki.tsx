import { DZIESIATKI_SIDE, DZIESIATKI_TARGET, type DziesiatkiView, dziesiatkiTake, type LobbyPlayer, QUIZ_DURATION_MS, type QuizMove } from "@kwadrans/games";
import { type CSSProperties, Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLive } from "../live.ts";
import { plural } from "../screens/format.ts";
import { calm } from "../screens/motion.ts";
import { decimal, Intro, Stats } from "../screens/ui.tsx";
import { celebrate, center, heat, miscount, pace } from "./dziesiatkiShow.ts";
import { Finale, freeze } from "./finale.tsx";
import { BLOCK_MS, Results } from "./Quiz.tsx";
import { VIBRATE } from "../vibrate.ts";
import { Art, Cell, FIRST } from "./art.tsx";

interface Props {
  view: DziesiatkiView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  winner?: string;
  onMove: (move: QuizMove) => void;
  /** Start rundy (ile ms potrwa) i jej koniec (null): nagłówek pokazuje wtedy czas rundy zamiast limitu platformy. */
  onRound?: (msLeft: number | null) => void;
}

/** Od tylu sekund do końca pod planszą stoi odliczanie. */
const LAST_SECONDS = 5;
/** Tyle ostatnich wybuchów naraz: szybka para nie ucina poprzedniego. */
const MAX_BURSTS = 3;
/** Fala po serii rusza ze środka pary; najdalsze pole po ok. 0,2 s. */
const WAVE_MS = 2;
/** Liczba par na końcu gry solo dobiega od zera. */
const COUNT_MS = 700;

type Burst = ReturnType<typeof celebrate> & { id: number };

type Phase = "intro" | "play" | "wrong" | "sent";

/** Kafel i ekran instrukcji: plansza liczb, zaznaczona para daje 10. */
export function Preview({ color }: { color?: string }) {
  return (
    <Art color={color}>
      {[3, 8, 5, 9, 7, 4].map((n, i) => {
        const [x, y] = [(i % 3) * 50 + 8, Math.floor(i / 3) * 47 + 5];
        return (
          <g key={n}>
            <Cell x={x} y={y} w={44} h={43} size={28}>
              {n}
            </Cell>
            {(n === 3 || n === 7) && (
              <g className={FIRST}>
                <Cell x={x} y={y} w={44} h={43} size={28} on>
                  {n}
                </Cell>
              </g>
            )}
          </g>
        );
      })}
    </Art>
  );
}

export function Dziesiatki({ view, me, players, ranking, winner, onMove, onRound }: Props) {
  const playing = view.players.includes(me) && !(me in view.results);
  const color = players.find((p) => p.id === me)?.color;
  const [phase, setPhase] = useState<Phase>("intro");
  const [board, setBoard] = useState(view.board);
  const [selected, setSelected] = useState<number | null>(null);
  /** Ostatnia pomyłka: te dwa pola drżą, a pod planszą stoi rachunek. */
  const [flash, setFlash] = useState<{ cells: number[]; text: string; id: number } | null>(null);
  const [last, setLast] = useState<number | null>(null);
  /** Ostatnia para: na tych polach wskakują nowe liczby, a po serii przez resztę idzie fala. */
  const [fresh, setFresh] = useState<{ cells: number[]; id: number; wave: Burst["mid"] | null } | null>(null);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [shout, setShout] = useState<{ word: string; id: number } | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  /** Ostatnie dotknięcie planszy: z tego pola rozchodzi się obwódka. */
  const [touch, setTouch] = useState<{ cell: number; id: number } | null>(null);
  const [finale, setFinale] = useState<HTMLElement | null>(null);
  const run = useRef({ start: 0, shownAt: 0, pairs: 0, times: [] as number[], errors: 0, streak: 0, timer: 0, accepting: false, blockedUntil: 0, sent: false });
  useLive(run.current.times.length);

  function start() {
    const t = Math.round(performance.now());
    run.current = { start: t, shownAt: t, pairs: 0, times: [], errors: 0, streak: 0, timer: 0, accepting: false, blockedUntil: 0, sent: false };
    setPhase("play");
  }

  useLayoutEffect(() => {
    run.current.accepting = phase === "play" && playing;
  }, [phase, selected, board, playing]);

  function finish() {
    const r = run.current;
    if (r.sent || !playing) return;
    r.sent = true;
    r.accepting = false;
    clearTimeout(r.timer);
    setPhase("sent");
    onMove({ type: "result", times: [...r.times], errors: r.errors });
    const tiles = boardRef.current;
    if (tiles && !calm())
      setFinale(
        freeze(tiles, {
          tiles: [...tiles.querySelectorAll("button")].map((b, i) => ({ text: b.textContent ?? "", delay: (Math.floor(i / DZIESIATKI_SIDE) + (i % DZIESIATKI_SIDE)) * 40 })),
          tileClass: "aspect-square text-3xl",
          texts: {},
          color,
        }),
      );
  }

  function tap(cell: number) {
    const r = run.current;
    if (phase !== "play" || !playing || !r.accepting || r.sent) return;
    const now = Math.round(performance.now());
    if (now - r.start >= QUIZ_DURATION_MS) return finish();
    if (now < r.blockedUntil) return;
    r.accepting = false;
    if (!calm()) setTouch((t) => ({ cell, id: (t?.id ?? 0) + 1 }));
    if (selected === null) {
      navigator.vibrate?.(VIBRATE.place);
      return setSelected(cell);
    }
    setSelected(null);
    if (selected === cell) return;
    const ok = board[selected] + board[cell] === DZIESIATKI_TARGET;
    if (ok) {
      const took = now - r.shownAt;
      r.times.push(took);
      r.streak++;
      r.shownAt = now;
      const at = (2 * r.pairs++) % view.refills.length;
      setBoard(dziesiatkiTake(board, selected, cell, view.refills[at], view.refills[at + 1]));
      const fx = celebrate(selected, cell, r.streak, took);
      const id = r.pairs;
      navigator.vibrate?.(VIBRATE[fx.big ? "lines" : "line"]);
      setFresh({ cells: [selected, cell], id, wave: fx.big ? fx.mid : null });
      if (fx.word) setShout({ word: fx.word, id });
      if (!calm()) setBursts((list) => [...list, { ...fx, id }].slice(-MAX_BURSTS));
    } else {
      setFlash((f) => ({ cells: [selected, cell], text: miscount(board[selected], board[cell], DZIESIATKI_TARGET), id: (f?.id ?? 0) + 1 }));
      setFresh(null);
      setShout(null);
      r.errors++;
      r.streak = 0;
      navigator.vibrate?.(VIBRATE.mistake);
      r.blockedUntil = now + BLOCK_MS;
      setPhase("wrong");
      r.timer = window.setTimeout(() => {
        if (Math.round(performance.now()) - r.start >= QUIZ_DURATION_MS) return finish();
        setPhase("play");
      }, BLOCK_MS);
    }
  }

  // Zegar gry: kończy partię po 30 s (czas do końca pokazuje nagłówek).
  useEffect(() => {
    if (phase === "intro" || phase === "sent" || !playing) return;
    const id = setInterval(() => {
      const r = run.current;
      const left = QUIZ_DURATION_MS - (Math.round(performance.now()) - r.start);
      if (left <= 0) return finish();
      if (left <= LAST_SECONDS * 1000) setLast(Math.ceil(left / 1000));
    }, 100);
    return () => clearInterval(id);
  }, [phase === "intro" || phase === "sent", playing]);

  useEffect(() => () => clearTimeout(run.current.timer), []);

  const idle = phase === "intro" || phase === "sent" || !playing;
  useEffect(() => onRound?.(idle ? null : QUIZ_DURATION_MS), [idle]);

  if (!playing || phase === "sent") {
    const solo = view.players.length === 1 ? view.players[0] : undefined;
    const id = solo ?? me;
    const mine = view.results[id];
    return (
      // Klucz: chwila nagrody i wykres ruszają dopiero, gdy pokaz odsłoni wynik.
      <Fragment key={finale ? "finale" : "result"}>
        {solo && mine ? (
          <section className="tile flex flex-col items-center gap-1 px-4 py-3">
            <span className="font-mono text-4xl font-semibold tabular-nums"><Pairs count={mine.times.length} run={run.current.sent} /></span>
            <span className="text-sm text-fg-muted">
              {mine.times.length > 0 && `Średnio ${decimal(average(mine.times) / 1000, 2)} s na parę · `}
              {mine.errors ? plural(mine.errors, "pomyłka", "pomyłki", "pomyłek") : "bez pomyłek"}
            </span>
          </section>
        ) : (
          <Results
            view={view}
            me={me}
            players={players}
            ranking={ranking}
            winner={winner}
            label="Pary"
            note="Wygrywa najwięcej par, przy remisie niższy średni czas. Błędy nie odejmują par, każdy kosztował sekundę blokady."
          />
        )}
        {mine && <Tempo times={mine.times} color={players.find((p) => p.id === id)?.color} />}
        {finale && createPortal(<Finale copy={finale} holdMs={500} onEnd={() => setFinale(null)} />, document.body)}
      </Fragment>
    );
  }

  if (phase === "intro") {
    return (
      <Intro
        preview={<Preview />}
        time={`${QUIZ_DURATION_MS / 1000} sekund`}
        task="Dotknij dwóch liczb, które razem dają 10. Znikają, a w ich miejsce wchodzą nowe"
        score="Liczą się pary, pomyłka blokuje na sekundę"
        onStart={start}
      />
    );
  }

  const { times, errors, streak } = run.current;
  const frame = heat(streak);
  // W ostatnich sekundach ramka jest zawsze, także bez serii.
  const width = last ? Math.max(2, frame.width) : frame.width;
  const tint = streak ? `color-mix(in srgb, ${color} ${frame.share}%, transparent)` : "var(--color-warning)";
  return (
    <div className="-mx-4 flex flex-1 flex-col gap-3 overflow-x-clip px-4">
      <Stats
        items={[
          { label: "Pary", value: <span key={times.length} className={times.length ? "animate-[dziesiatki-count_0.4s_var(--ease-settle)]" : ""} style={{ "--glow": color } as CSSProperties}>{times.length}</span> },
          { label: "Błędy", value: errors, warn: errors > 0 },
          { label: "Seria", value: streak && streak % 5 === 0 ? <span key={streak} className="animate-[dot-hop_0.35s_ease-out]" style={{ color }}>{streak}</span> : streak },
        ]}
      />
      <div ref={boardRef} className={`relative ${phase === "wrong" ? "animate-[shake_0.3s_ease-out]" : ""}`}>
        {width > 0 && (
          <span
            key={last ?? "frame"}
            className={`pointer-events-none absolute -inset-1 rounded-chip ${last ? "animate-[dziesiatki-pulse_0.6s_ease-out]" : ""}`}
            style={{ boxShadow: `0 0 0 ${width}px ${tint}, 0 0 ${frame.glow}px ${tint}` }}
            aria-hidden
          />
        )}
        <div className="relative grid gap-2" style={{ gridTemplateColumns: `repeat(${DZIESIATKI_SIDE}, minmax(0, 1fr))` }}>
          {board.map((n, i) => {
            const flashed = flash?.cells.includes(i);
            const isNew = fresh?.cells.includes(i);
            const wave = !isNew && fresh?.wave && !calm() ? fresh.wave : null;
            return (
              <button
                // Klucz z błysku: przycisk montuje się od nowa i animacja startuje jeszcze raz.
                key={flashed ? `${i}-${flash!.id}` : i}
                type="button"
                aria-pressed={i === selected}
                disabled={phase !== "play"}
                onPointerDown={() => tap(i)}
                className={`flex aspect-square touch-none select-none items-center justify-center rounded-chip border font-mono text-3xl font-semibold tabular-nums ${
                  phase !== "wrong" ? `border-transparent bg-raised ${i === selected ? "animate-[dziesiatki-tap_0.3s_var(--ease-settle)]" : ""}` : flashed ? "animate-[tile-miss_0.35s_ease-out] border-warning bg-warning-soft" : "border-transparent bg-raised opacity-40"
                }`}
                // Zaznaczenie jak w Sudoku i Zakupach: pierścień 2 px w kolorze gracza, od razu, bez przejścia.
                style={i === selected ? { borderColor: color, boxShadow: `0 0 0 2px ${color}`, backgroundColor: `color-mix(in srgb, ${color} 28%, var(--color-raised))` } : undefined}
              >
                <span
                  key={isNew || wave ? fresh!.id : 0}
                  className={`flex size-full items-center justify-center rounded-chip ${isNew ? "animate-[dziesiatki-in_0.3s_var(--ease-spring)]" : wave ? "animate-[sudoku-line_0.45s_ease-out]" : ""}`}
                  style={{ "--line": color, animationDelay: wave ? `${Math.round(Math.hypot(center(i).left - wave.left, center(i).top - wave.top) * WAVE_MS)}ms` : undefined } as CSSProperties}
                >
                  {n}
                </span>
              </button>
            );
          })}
        </div>
        {touch && (
          <span key={`t${touch.id}`} className="pointer-events-none absolute z-10 -translate-1/2" style={{ left: `${center(touch.cell).left}%`, top: `${center(touch.cell).top}%`, width: "23%", height: "23%" }} aria-hidden>
            <span className="block size-full animate-[dziesiatki-ring_0.4s_var(--ease-settle)_forwards] rounded-chip border-3 opacity-0" style={{ borderColor: color }} />
          </span>
        )}
        {bursts.map((b) => (
          <Sparks key={b.id} burst={b} color={color} />
        ))}
      </div>
      <p role="status" className={`flex h-8 items-center justify-center ${phase === "wrong" ? "font-semibold text-warning-text" : last ? "gap-2 font-semibold text-warning-text" : "text-fg-muted"}`}>
        {phase === "wrong" ? (
          flash?.text
        ) : last ? (
          <>
            {shout && <Shout key={shout.id} word={shout.word} color={color} onEnd={() => setShout(null)} />}
            Jeszcze <span key={last} className="animate-[dot-hop_0.35s_ease-out] font-mono text-2xl font-bold tabular-nums">{last}</span> s
          </>
        ) : shout ? (
          <Shout key={shout.id} word={shout.word} color={color} onEnd={() => setShout(null)} />
        ) : (
          "Dotknij dwóch liczb, które dają 10"
        )}
      </p>
    </div>
  );
}

/** Napis nagrody pod planszą, nigdy na liczbach. */
function Shout({ word, color, onEnd }: { word: string; color?: string; onEnd: () => void }) {
  return (
    <span className="animate-[klocki-shout_1.2s_ease-out_forwards] text-xl font-extrabold whitespace-nowrap" style={{ color }} onAnimationEnd={onEnd}>
      {word}
    </span>
  );
}

/** Odłamki trafionej pary nad planszą. Nie łapią dotyku. */
function Sparks({ burst, color }: { burst: Burst; color?: string }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-10" aria-hidden>
      {burst.splinters.map((s, i) => (
        <span
          key={i}
          className="absolute -mt-1.5 -ml-1.5 size-3 animate-[klocki-splinter_0.6s_ease-out_forwards] rounded-xs opacity-0"
          style={{ left: `calc(${s.left}% + ${s.x}px)`, top: `calc(${s.top}% + ${s.y}px)`, backgroundColor: i % 3 ? color : "var(--color-fg)", "--dx": `${s.dx}px`, "--dy": `${s.dy}px`, "--turn": `${s.turn}deg` } as CSSProperties}
        />
      ))}
    </div>
  );
}

/** Wynik solo dobiega od zera tylko po partii zagranej na tym ekranie; po odświeżeniu stoi od razu. */
function Pairs({ count, run }: { count: number; run: boolean }) {
  const [shown, setShown] = useState(run && !calm() ? 0 : count);
  useEffect(() => {
    if (shown === count) return;
    const start = performance.now();
    let raf = requestAnimationFrame(function frame(now) {
      const t = Math.min(1, Math.max(0, now - start) / COUNT_MS);
      setShown(Math.round(count * (1 - (1 - t) ** 3)));
      if (t < 1) raf = requestAnimationFrame(frame);
    });
    return () => cancelAnimationFrame(raf);
  }, [count]);
  return plural(shown, "para", "pary", "par");
}

const average = (list: number[]) => list.reduce((a, b) => a + b, 0) / (list.length || 1);

/** Czas każdej pary po kolei; najdłużej szukana jest jasna. */
function Tempo({ times, color }: { times: number[]; color?: string }) {
  const sentence = pace(times);
  if (!sentence) return null;
  const top = Math.max(...times);
  const slowest = times.indexOf(top);
  return (
    <section className="tile flex flex-col gap-2 px-4 py-3">
      <p className="text-center text-sm font-semibold">{sentence}</p>
      <div className="flex h-10 items-end gap-0.5" role="img" aria-label={`Czas kolejnych par, najdłużej para ${slowest + 1}: ${decimal(top / 1000, 1)} s`}>
        {times.map((t, i) => (
          <span
            key={i}
            className="min-w-0 flex-1 origin-bottom animate-[bar-grow_0.6s_ease-out_backwards] rounded-t-sm"
            style={{ height: `${Math.max(6, (t / top) * 100)}%`, backgroundColor: i === slowest ? "var(--color-fg)" : (color ?? "var(--color-fg-muted)"), animationDelay: `${i * 10}ms` }}
          />
        ))}
      </div>
    </section>
  );
}

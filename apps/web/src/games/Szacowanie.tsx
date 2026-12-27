import type { LobbyPlayer } from "@kwadrans/games";
import { Backspace, Check } from "@phosphor-icons/react";
import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useState } from "react";
import { formatBest } from "../screens/format.ts";
import { calm } from "../screens/motion.ts";
import { Intro, NO_ANSWER, RoundTable, Scores, Stats } from "../screens/ui.tsx";
import { habit, signed } from "./szacowanieShow.ts";

/** Wspólny ekran gier „zobacz przez chwilę, wpisz liczbę”: Policz kropki i Kąt. */
interface Props {
  /** Gra (`kropki`, `kat`): wynik w wierszu w jednostce rekordu. */
  gameId: string;
  view: { players: string[]; results: Record<string, number>; answers: Record<string, number[]> };
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  onMove: (move: { type: "result" | "progress"; answers: number[] }) => void;
  /** Prawdziwa wartość w każdej rundzie. */
  truths: number[];
  /** Zawartość kafla w rundzie `index`; `reveal` tylko przy porównaniu po odpowiedzi. */
  draw: (index: number, reveal: Reveal | null) => ReactNode;
  /** Skąd „Było” dobiega do prawdy: od zera (liczenie kropek) albo od odpowiedzi (obrót ramienia). */
  countFrom: "zero" | "answer";
  /** Zdanie o pomyłkach (odpowiedź minus prawda); domyślnie wspólne `habit`. */
  summary?: (diffs: number[], truths: number[]) => string | null;
  /** Pomyłka do `close` to „O włos!”, od `far` duża. */
  close: number;
  far: number;
  showMs: number;
  /** Największa odpowiedź, jaką przyjmie serwer. */
  maxAnswer: number;
  /** Dopisek do liczb, np. „°”. */
  unit?: string;
  question: string;
  preview: ReactNode;
  time: ReactNode;
  task: ReactNode;
  score: ReactNode;
}

/** Stan porównania: `value` to wartość w drodze do prawdy (także ułamek), `done` po dobiegnięciu. */
export interface Reveal {
  value: number;
  answer: number;
  done: boolean;
}

/** Pusta plansza przed pokazem, żeby wzrok zdążył wrócić z przycisku. */
const WAIT_MS = 800;

/** Tyle trwa doliczanie do prawdy; „Dalej” działa od początku. */
const COUNT_MS = 600;

/** Część drogi do prawdy (0-1), od nowa dla każdego `key`; bez ruchu i bez `on` od razu cała. */
function useCount(on: boolean, key: number): number {
  const [part, setPart] = useState(0);
  const run = on && !calm();
  // Przed malowaniem, żeby nie mignął koniec poprzedniej rundy.
  useLayoutEffect(() => {
    if (!run) return;
    setPart(0);
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const next = Math.min(1, Math.max(0, now - start) / COUNT_MS);
      setPart(next);
      if (next < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [run, key]);
  return run ? part : 1;
}

type Phase = "intro" | "wait" | "show" | "answer" | "reveal" | "sent";

export function Szacowanie({ gameId, view, me, players, ranking, onMove, truths, draw, showMs, maxAnswer, countFrom, summary, close, far, unit = "", question, preview, time, task, score }: Props) {
  const rounds = truths.length;
  const playing = view.players.includes(me) && !(me in view.results);
  const [phase, setPhase] = useState<Phase>("intro");
  const [answers, setAnswers] = useState<number[]>([]);
  const [input, setInput] = useState("");
  const index = phase === "reveal" ? answers.length - 1 : answers.length;
  const color = players.find((p) => p.id === me)?.color;
  const truth = truths[index] ?? 0;
  const answer = answers[index] ?? 0;
  // Trafienie nie ma czego dociągać od odpowiedzi, więc od razu się rozbłyska.
  const part = useCount(phase === "reveal" && (countFrom === "zero" || answer !== truth), index);
  const from = countFrom === "zero" ? 0 : answer;
  const value = from + (truth - from) * part;
  const tooBig = Number(input) > maxAnswer;
  const valid = input !== "" && !tooBig;

  useEffect(() => {
    if (phase !== "wait" && phase !== "show") return;
    const id = setTimeout(() => setPhase(phase === "wait" ? "show" : "answer"), phase === "wait" ? WAIT_MS : showMs);
    return () => clearTimeout(id);
  }, [phase]);

  const type = (digit: string) => setInput((v) => (v === "0" ? digit : v + digit).slice(0, String(maxAnswer).length));
  const erase = () => setInput((v) => v.slice(0, -1));

  // Fizyczna klawiatura, podpięta razem z pytaniem; „Dalej” ma fokus, więc Enter po odsłonie obsługuje sam przycisk.
  useLayoutEffect(() => {
    if (phase !== "answer") return;
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (/^\d$/.test(e.key)) type(e.key);
      else if (e.key === "Backspace") erase();
      else if (e.key === "Enter") submit();
      else return;
      e.preventDefault();
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });

  function submit() {
    if (phase !== "answer" || !valid) return;
    const all = [...answers, Number(input)];
    setAnswers(all);
    setInput("");
    setPhase("reveal");
    // Po limicie czasu serwer liczy wynik z ostatniego postępu, więc idzie też ostatnia runda.
    onMove({ type: "progress", answers: all });
  }

  function next() {
    if (answers.length < rounds) return setPhase("wait");
    setPhase("sent");
    onMove({ type: "result", answers });
  }

  const over = ranking !== undefined;
  const rows = (ranking ?? view.players).map((id) => {
    const p = players.find((pl) => pl.id === id);
    return { id, nick: p?.nick ?? "Gracz", color: p?.color, me: id === me, score: id in view.results ? formatBest(gameId, view.results[id]) : null };
  });

  if (!playing || phase === "sent") {
    // Na koniec odpowiedzi wszystkich; w trakcie tylko własne.
    const shown = (over ? (ranking ?? []) : [me]).filter((id) => view.answers[id]);
    const solo = view.players.length === 1 ? rows[0] : undefined;
    const mine = (view.answers[solo?.id ?? me] ?? []).map((a, i) => a - truths[i]);
    const sentence = summary?.(mine, truths) ?? habit(mine, unit);
    // Po limicie czasu ostatnie rundy nie mają odpowiedzi.
    const missing = mine.length ? rounds - mine.length : 0;
    const late = missing > 0 && <p className="text-sm text-fg-muted">Czas minął. Rundy bez odpowiedzi: {missing}, każda z największą możliwą pomyłką.</p>;
    if (solo)
      return (
        <>
          <section className="tile flex flex-col items-center px-4 py-2.5">
            <span className="font-mono text-4xl font-semibold tabular-nums">{solo.score ?? "gra…"}</span>
          </section>
          {sentence && (
            <section className="tile flex flex-col gap-1.5 px-4 py-2.5">
              <p className="text-center text-sm font-semibold">{sentence}</p>
              <Misses diffs={mine} truths={truths} unit={unit} close={close} color={solo.color} />
            </section>
          )}
          {late}
        </>
      );
    return (
      <>
        <Scores rows={rows} />
        <p className="text-sm text-fg-muted">
          Suma pomyłek z {rounds} rund, mniej znaczy lepiej.{sentence && ` ${view.players.includes(me) ? `U ciebie: ${sentence[0].toLowerCase()}${sentence.slice(1)}` : ""}`}
        </p>
        {late}
        {shown.length > 0 && (
          <RoundTable
            heads={truths.map((_, i) => i + 1)}
            goal={{ label: "Było", values: truths.map((n) => `${n}${unit}`) }}
            rows={shown.map((id) => {
              const r = rows.find((row) => row.id === id)!;
              return { id, nick: r.nick, color: r.color, me: r.me, errors: view.answers[id].length ? truths.map((n, i) => (i in view.answers[id] ? Math.abs(view.answers[id][i] - n) : Math.max(n, maxAnswer - n))) : [] };
            })}
            perfect={0}
            close={Infinity}
            unit={unit}
            shortUnit=""
            // Znak mówi, czy za dużo, czy za mało; w komórce sama różnica, bo prawdziwe wartości są w wierszu „Było”.
            format={(d, i, id) => (!(i in view.answers[id]) ? NO_ANSWER : d === 0 ? "0" : `${signed(view.answers[id][i] - truths[i])}${unit}`)}
            caption="Pomyłka w każdej rundzie: plus to za dużo, minus za mało. Zielony: dokładnie."
          />
        )}
      </>
    );
  }

  if (phase === "intro") {
    return <Intro preview={preview} time={time} task={task} score={score} onStart={() => setPhase("wait")} />;
  }

  const reveal = phase === "reveal";
  const done = reveal && part === 1;
  const diff = answer - truth;
  // Suma dolicza ostatnią pomyłkę dopiero razem z werdyktem, żeby go nie zdradzić.
  const sum = answers.slice(0, reveal && !done ? -1 : undefined).reduce((s, a, i) => s + Math.abs(a - truths[i]), 0);
  const miss = Math.abs(diff);

  // Kafel i pole pod nim stoją w tym samym miejscu we wszystkich fazach, żeby układ nie skakał.
  // Na niskim ekranie kafel maleje, żeby wszystko mieściło się bez przewijania (24rem = nagłówek gry + wiersze pod kaflem).
  return (
    <section className="flex flex-col gap-2">
      <Stats
        items={[
          { label: "Runda", value: `${index + 1}/${rounds}` },
          { label: "Suma błędów", value: sum },
        ]}
      />
      <div
        className={`tile relative mx-auto aspect-square w-full max-w-[calc(100dvh-24rem)] ${done && miss === 0 ? "animate-[set-glow_0.9s_ease-in-out]" : ""}`}
        style={{ "--glow": "var(--color-success)" } as CSSProperties}
      >
        {(phase === "show" || reveal) && draw(index, reveal ? { value, answer, done } : null)}
        {phase === "answer" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4">
            <span id="answer-label" className="text-sm text-fg-muted">{question}</span>
            <output
              className="flex h-18 min-w-32 items-center justify-center rounded-btn border-2 px-5 font-mono text-5xl font-semibold tabular-nums"
              style={{ borderColor: tooBig ? "var(--color-warning)" : color }}
              aria-labelledby="answer-label"
              aria-invalid={tooBig}
            >
              {input}
              {input && unit}
            </output>
            {/* Powód nieaktywnego „Zatwierdź”; miejsce zarezerwowane, żeby liczba nie skakała. */}
            <span role="alert" className={`text-sm ${tooBig ? "text-warning-text" : "invisible"}`}>
              Najwyżej {maxAnswer}
              {unit}
            </span>
          </div>
        )}
      </div>
      {reveal ? (
        <div className="flex h-29 flex-col justify-between">
          <div className="grid flex-1 grid-cols-[auto_auto_1fr] items-center gap-4">
            <Fact label="Było" value={`${done ? truth : Math.floor(value)}${unit}`} />
            <Fact label="Odpowiedź" value={`${answer}${unit}`} />
            {done && (
              <p className="animate-[stone-pop_0.35s_ease-out] text-right leading-tight whitespace-nowrap" role="status">
                {miss <= close && <span className={`block font-bold ${miss ? "text-base" : "text-2xl text-success"}`}>{miss ? "O włos!" : "Idealnie!"}</span>}
                {miss > 0 && <span className={`font-mono font-semibold tabular-nums ${miss <= close ? "text-lg" : "text-3xl"} ${miss >= far ? "text-warning-text" : ""}`}>{signed(diff)}{unit}</span>}
              </p>
            )}
          </div>
          {/* Szybkie drugie stuknięcie w „Zatwierdź” nie pomija odsłony. */}
          <button type="button" className="btn w-full btn-player" style={{ backgroundColor: color }} autoFocus onClick={(e) => e.detail < 2 && next()}>
            {answers.length < rounds ? "Dalej" : "Wyniki"}
          </button>
        </div>
      ) : (
        <div className="grid h-29 grid-cols-6 gap-1.5">
          {[..."12345<67890>"].map((k) =>
            k === "<" ? (
              <button key={k} type="button" className={KEY} disabled={!input} aria-label="Usuń" onPointerDown={erase}>
                <Backspace size={22} weight="bold" aria-hidden />
              </button>
            ) : k === ">" ? (
              <button key={k} type="button" className={`${KEY} text-bg`} style={{ backgroundColor: color }} disabled={phase !== "answer" || !valid} aria-label="Zatwierdź" onClick={submit}>
                <Check size={26} weight="bold" aria-hidden />
              </button>
            ) : (
              <button key={k} type="button" className={KEY} disabled={phase !== "answer"} onPointerDown={() => type(k)}>
                {k}
              </button>
            ),
          )}
        </div>
      )}
    </section>
  );
}

const KEY = "press relative flex touch-none select-none items-center justify-center rounded-chip bg-raised font-mono text-2xl font-semibold tabular-nums disabled:opacity-40";

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <p>
      <span className="block text-xs text-fg-muted">{label}</span>
      <span className="block min-w-[2ch] font-mono text-xl font-semibold tabular-nums">{value}</span>
    </p>
  );
}

/** Połowa wykresu: 16 px podpisu i słupek; maleje na niskim ekranie, żeby wynik solo mieścił się w 640 px. */
const HALF = "h-[clamp(2.1rem,5.3dvh,3.5rem)]";

/** Pomyłki runda po rundzie: słupek w górę to za dużo, w dół za mało, kropka to trafienie. Pod spodem prawdziwe wartości. */
function Misses({ diffs, truths, unit, close, color }: { diffs: number[]; truths: number[]; unit: string; close: number; color?: string }) {
  const top = Math.max(close, ...diffs.map(Math.abs));
  return (
    <figure className="m-0">
      <ol className="flex items-end gap-1">
        <li className="text-[11px] text-fg-muted" aria-hidden>Było</li>
        {diffs.map((d, i) => {
          const share = Math.abs(d) / top;
          const label = <span className={`block text-center text-xs leading-4 ${d ? "" : "font-bold text-success"}`}>{signed(d)}</span>;
          return (
            <li key={i} className="min-w-0 flex-1 font-mono tabular-nums" aria-label={`Runda ${i + 1}: było ${truths[i]}${unit}, pomyłka ${signed(d)}${unit}`}>
              <div className={`flex flex-col justify-end ${HALF}`} aria-hidden>
                {d >= 0 && label}
                {d > 0 && <Bar className="origin-bottom rounded-t-md" height={share} color={color} i={i} />}
              </div>
              <div className="h-px bg-line-2" />
              <div className={HALF} aria-hidden>
                {d < 0 && <Bar className="origin-top rounded-b-md" height={share} color={color} i={i} />}
                {d < 0 && label}
              </div>
              <span className="block text-center text-[11px] text-fg-muted" aria-hidden>{truths[i]}</span>
            </li>
          );
        })}
      </ol>
    </figure>
  );
}

function Bar({ className, height, color, i }: { className: string; height: number; color?: string; i: number }) {
  return <div className={`w-full animate-[bar-grow_0.6s_ease-out_backwards] ${className}`} style={{ height: `calc((100% - 1rem) * ${height})`, backgroundColor: color ?? "var(--color-fg)", animationDelay: `${i * 50}ms` }} />;
}

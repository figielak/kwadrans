import { type LobbyPlayer, SUDOKU_BLANKS, SUDOKU_PENALTY_MS, type SudokuView, sudokuTotal } from "@kwadrans/games";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { plural } from "../screens/format.ts";
import { calm } from "../screens/motion.ts";
import { decimal, Intro, Scores, Stats, tenth } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { Finale, freeze } from "./finale.tsx";
import { blockDelay, blockOf, cellAt, clashes, closedBy, peers, spread } from "./sudokuShow.ts";

interface Props {
  view: SudokuView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  onMove: (move: { type: "result"; ms: number; mistakes: number } | { type: "progress"; filled: number }) => void;
}

const seconds = (ms: number) => tenth(ms / 1000);
const whole = (ms: number) => `${decimal(ms / 1000, 0)} s`;
const breakdown = (r: SudokuView["results"][string]) => `${seconds(r.ms)} s + ${plural(r.mistakes, "pomyłka", "pomyłki", "pomyłek")} (${whole(sudokuTotal(r) - r.ms)})`;
const BLOCK = [0, 1, 2, 3];
/** Tyle stoi zła cyfra i pola, z którymi się kłóci; wpisywać można od razu. */
const WRONG_MS = 900;

/** Podgląd na ekranie instrukcji: trzy puste pola wypełniają się po kolei. */
export function Preview() {
  const cells = [1, 0, 3, 4, 0, 4, 1, 2, 2, 1, 4, 0, 4, 3, 2, 1];
  const filled = [4, 11, 1];
  return (
    <div className="grid grid-cols-4 gap-1">
      {cells.map((n, i) => {
        const blank = n === 0 || i === 2;
        const order = filled.indexOf(i);
        return (
          <span
            key={i}
            className={`relative flex size-6 items-center justify-center rounded-card bg-raised font-mono tabular-nums text-xs font-semibold ${i % 4 === 1 ? "mr-1" : ""} ${Math.floor(i / 4) === 1 ? "mb-1" : ""}`}
          >
            {!blank && n}
            {order >= 0 && (
              <span
                className="absolute inset-0 flex animate-[preview-quarter_2.4s_linear_infinite] items-center justify-center rounded-card bg-success text-bg opacity-0"
                style={{ animationDelay: `${order * 0.6 - 2.4}s` }}
              >
                {[2, 3, 2][order]}
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}

type Phase = "intro" | "run" | "sent";

export function Sudoku({ view, me, players, ranking, onMove }: Props) {
  const playing = view.players.includes(me) && !(me in view.results);
  const color = players.find((p) => p.id === me)?.color;
  const [phase, setPhase] = useState<Phase>("intro");
  const [cells, setCells] = useState(view.puzzle);
  const [selected, setSelected] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState(0);
  // Ostatnio wpisana cyfra; `id` rośnie, żeby błysk ruszył od nowa także przy tym samym polu.
  const [flash, setFlash] = useState<{ i: number; ok: boolean; id: number; closed: number[] } | null>(null);
  const [wrong, setWrong] = useState<{ i: number; digit: number; clash: number[] } | null>(null);
  const board = useRef<HTMLDivElement>(null);
  /** Kopia ekranu gry na czas rozbłysku po ostatniej cyfrze. */
  const [finale, setFinale] = useState<HTMLElement | null>(null);
  const [now, setNow] = useState(0);
  const start = useRef(0);

  useEffect(() => {
    if (phase !== "run") return;
    const id = setInterval(() => setNow(performance.now()), 100);
    return () => clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (!wrong) return;
    const id = setTimeout(() => setWrong(null), WRONG_MS);
    return () => clearTimeout(id);
  }, [wrong]);

  const left = cells.filter((v) => v === 0).length;

  function pick(i: number) {
    if (cells[i] === 0) setSelected(i);
  }

  function enter(digit: number) {
    if (selected === null || cells[selected] !== 0) return;
    const ok = digit === view.solution[selected];
    const next = cells.map((v, i) => (i === selected ? digit : v));
    setFlash((f) => ({ i: selected, ok, id: (f?.id ?? 0) + 1, closed: ok ? closedBy(next, selected) : [] }));
    setWrong(ok ? null : { i: selected, digit, clash: clashes(cells, selected, digit) });
    if (!ok) {
      setMistakes((m) => m + 1);
      navigator.vibrate?.(VIBRATE.mistake);
      return;
    }
    setCells(next);
    setSelected(null);
    if (left > 1) return onMove({ type: "progress", filled: SUDOKU_BLANKS - left + 1 });
    const ms = Math.round(performance.now() - start.current);
    setPhase("sent");
    onMove({ type: "result", ms, mistakes });
    if (board.current && !calm()) {
      setFinale(
        freeze(board.current, {
          tiles: BLOCK.flatMap((b) => BLOCK.map((k) => ({ text: String(next[cellAt(b, k)]), delay: blockDelay(b, blockOf(selected)) }))),
          tileClass: "aspect-square text-3xl",
          texts: { left: "0", clock: `${seconds(ms + mistakes * SUDOKU_PENALTY_MS)} s` },
          color,
        }),
      );
    }
  }

  const rows = (ranking ?? view.players).map((id) => {
    const p = players.find((pl) => pl.id === id);
    const res = view.results[id];
    return {
      id,
      nick: p?.nick ?? "Gracz",
      color: p?.color,
      me: id === me,
      score: res?.completed === false ? "Nieukończono" : res ? `${seconds(sudokuTotal(res))} s` : null,
    };
  });

  if (!playing || phase === "sent") {
    // Przewaga zwycięzcy nad drugim miejscem; przy remisie i w grze solo nie ma czego pokazywać.
    const [first, second] = (ranking ?? []).map((id) => view.results[id]);
    const lead = first && second && first.completed !== false && second.completed !== false
      ? sudokuTotal(second) - sudokuTotal(first)
      : 0;
    const solo = view.players.length === 1 ? rows[0] : undefined;
    const fined = rows.filter((r) => view.results[r.id]?.mistakes > 0);
    return (
      <>
        {solo ? (
          // Klucz: chwila nagrody (`record-pop` pierwszego kafla) rusza dopiero, gdy pokaz odsłoni wynik.
          <section key={finale ? "finale" : "result"} className="tile flex flex-col items-center gap-1 p-5">
            <span className="font-mono text-5xl font-semibold tabular-nums">{solo.score ?? "gra…"}</span>
            {fined.length > 0 && <span className="text-sm text-fg-muted">{breakdown(view.results[solo.id])}</span>}
          </section>
        ) : (
          <Scores rows={rows} />
        )}
        {finale && createPortal(<Finale copy={finale} onEnd={() => setFinale(null)} />, document.body)}
        {!solo && (lead > 0 || fined.length > 0) && (
          <section className="tile flex flex-col gap-1 p-4">
            {lead > 0 && <p className="text-lg font-semibold" style={{ color: rows[0].color }}>
              {rows[0].me ? "Wygrywasz" : `${rows[0].nick} wygrywa`} o {(lead / 1000).toFixed(lead < 100 ? 2 : 1).replace(".", ",")} s
            </p>}
            {fined.map((r) => (
              <p key={r.id} className="text-sm text-fg-muted">
                <span className="text-fg">{r.nick}</span>: {breakdown(view.results[r.id])}
              </p>
            ))}
          </section>
        )}
      </>
    );
  }

  if (phase === "intro") {
    return (
      <Intro
        preview={<Preview />}
        time="Stoper rusza po Starcie"
        task="Uzupełnij planszę 4×4: w każdym wierszu, kolumnie i bloku 2×2 cyfry 1-4"
        score={`Wygrywa najkrótszy czas, każda zła cyfra to +${whole(SUDOKU_PENALTY_MS)}`}
        onStart={() => {
          start.current = performance.now();
          setNow(start.current);
          setPhase("run");
        }}
      />
    );
  }

  const near = selected === null ? [] : peers(selected);

  return (
    <div className="flex flex-col gap-3">
      <Stats
        items={[
          { label: "Zostało", value: <span data-final="left">{left}</span> },
          { label: "Kara", value: `+${whole(mistakes * SUDOKU_PENALTY_MS)}`, warn: mistakes > 0 },
          { label: "Twój czas", value: <span key={mistakes} data-final="clock" className={mistakes ? "animate-[tile-miss_0.35s_ease-out] rounded-md" : ""}>{seconds(now - start.current + mistakes * SUDOKU_PENALTY_MS)} s</span> },
        ]}
      />
      <div ref={board} className="mx-auto grid w-full max-w-72 grid-cols-2 gap-2">
        {BLOCK.map((b) => (
          <div key={b} className="grid grid-cols-2 gap-1">
            {BLOCK.map((k) => {
              const i = cellAt(b, k);
              const n = cells[i];
              const hit = flash?.i === i;
              const closed = !!flash?.closed.includes(i);
              const bad = wrong?.i === i || wrong?.clash.includes(i);
              const given = view.puzzle[i] !== 0;
              const ground = near.includes(i) ? (given ? "bg-surface" : "bg-line") : given ? "" : "bg-raised";
              const tone = bad ? "border-warning bg-warning-soft text-warning-text" : `${given ? "border-line text-fg-muted" : "border-transparent"} ${ground}`;
              return (
                <button
                  // Klucz z błysku: pole montuje się od nowa i animacja startuje jeszcze raz.
                  key={hit || closed ? `${i}-${flash?.id}` : i}
                  type="button"
                  aria-pressed={selected === i}
                  aria-label={`Wiersz ${Math.floor(i / 4) + 1}, kolumna ${(i % 4) + 1}: ${n || "puste"}`}
                  disabled={given || n !== 0}
                  onPointerDown={() => pick(i)}
                  style={selected === i ? { borderColor: color, boxShadow: `0 0 0 2px ${color}` } : closed ? ({ "--line": color, animationDelay: `${spread(i, flash!.i)}ms` } as CSSProperties) : undefined}
                  className={`aspect-square touch-none select-none rounded-chip border font-mono tabular-nums text-3xl font-semibold ${tone} ${closed ? "animate-[sudoku-line_0.45s_ease-out]" : hit ? (flash.ok ? "animate-[tile-hit_0.35s_ease-out]" : "animate-[tile-miss_0.35s_ease-out]") : ""}`}
                >
                  {n || (wrong?.i === i ? wrong.digit : "")}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {/* Klawiatura bez wybranego pola nie udaje aktywnej; podpis stoi stale, żeby układ nie skakał. */}
      <p className="-my-1.5 text-center text-sm leading-4 text-fg-muted">{selected === null ? "Wybierz puste pole" : "Wpisz cyfrę"}</p>
      <div className="grid grid-cols-4 gap-2">
        {[1, 2, 3, 4].map((d) => (
          <button
            key={d}
            type="button"
            disabled={selected === null}
            onPointerDown={() => enter(d)}
            className="h-14 touch-none select-none rounded-chip bg-raised font-mono tabular-nums text-2xl font-semibold disabled:opacity-40"
          >
            {d}
          </button>
        ))}
      </div>
    </div>
  );
}

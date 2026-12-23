import { type LobbyPlayer, REFLEKS_COUNTED, REFLEKS_PENALTY_MS, REFLEKS_ROUNDS, refleksScore, type RefleksView } from "@kwadrans/games";
import { X } from "@phosphor-icons/react";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import * as clock from "../clock.ts";
import { markFrame, reaction } from "../stimulus.ts";
import { Intro, ScoreTable, Stats } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { barHeight, fastest, penaltyNote, summary, tapVerdict, worstRound } from "./refleksShow.ts";
import { Art, ArtText, FIRST, Tap } from "./art.tsx";

type Move = { type: "result"; times: number[] };

interface Props {
  view: RefleksView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  winner?: string;
  onMove: (move: Move) => void;
}

type Phase = "intro" | "wait" | "go" | "early" | "sent";

/** Werdykt ostatniej rundy; stoi w polu przez całe następne czekanie. */
interface Verdict {
  kind: "hit" | "early" | "late";
  ms: number;
  /** Koszt kary. */
  note?: string;
  /** Miejsce palca w polu, stąd rusza fala. */
  at?: { x: number; y: number };
}

/** Fala po trafieniu: im szybciej, tym większa i grubsza. */
const wave = (ms: number) => (ms < 250 ? { size: 640, line: 10 } : ms < 350 ? { size: 400, line: 6 } : { size: 220, line: 3 });

/**
 * Ślad rund: im szybciej, tym wyższy słupek, kara to krzyżyk, puste kreski to rundy do zagrania.
 * Po partii (`done`) najlepsza runda ma pełny kolor, a ta, która odpadła z wyniku, sam obrys.
 */
function Track({ times, color, done = false, className }: { times: number[]; color?: string; done?: boolean; className: string }) {
  const best = Math.min(...times);
  const worst = done ? worstRound(times) : -1;
  return (
    <div className={`flex items-end gap-1 ${className}`} aria-hidden>
      {Array.from({ length: REFLEKS_ROUNDS }, (_, i) => {
        const t = times[i];
        if (t === undefined) return <span key={i} className="h-1 flex-1 rounded-full bg-line" />;
        if (t === REFLEKS_PENALTY_MS) {
          return (
            <span key={i} className={`flex flex-1 justify-center text-warning-text ${i === worst ? "opacity-40" : ""}`}>
              <X size={16} weight="bold" />
            </span>
          );
        }
        return (
          <span
            key={i}
            className={`flex-1 origin-bottom rounded-xs ${done ? "" : "animate-[bar-grow_0.6s_ease-out]"} ${i === worst ? "border border-dashed border-line-2" : ""}`}
            style={{ height: `${barHeight(t)}%`, backgroundColor: i === worst ? undefined : done && t !== best ? `color-mix(in srgb, ${color} 45%, transparent)` : color }}
          />
        );
      })}
    </div>
  );
}

/** Wyniki: tabela (średnia, kary, najlepszy czas) i ślad rund każdego gracza. */
function Results({ view, me, players, ranking, winner }: Omit<Props, "onMove">) {
  const rows = (ranking ?? view.players).map((id) => {
    const p = players.find((pl) => pl.id === id);
    const times = view.times[id];
    return {
      id,
      nick: p?.nick ?? "Gracz",
      color: p?.color,
      me: id === me,
      times,
      avg: times?.length ? view.results[id] : null,
      penalties: times?.filter((t) => t === REFLEKS_PENALTY_MS).length,
      best: times?.length ? Math.min(...times) : null,
    };
  });
  // Remis (ta sama średnia) to to samo miejsce, jak w quizach.
  const places: number[] = [];
  rows.forEach((r, i) => places.push(i > 0 && rows[i - 1].avg === r.avg ? places[i - 1] : i + 1));

  const table = {
    heads: ["Średnio", "Kary", "Najlepszy"],
    winner,
    ranked: !!ranking,
    rows: rows.map((r, i) => ({
      ...r,
      place: places[i],
      cells: !r.times ? null : r.avg === null ? [{ value: "limit czasu", span: 3, muted: true }] : [{ value: `${r.avg} ms` }, { value: r.penalties }, { value: `${r.best} ms` }],
    })),
  };
  const played = rows.filter((r) => r.times?.length);

  // Solo: ślad w osobnym kaflu, od razu widoczny (ScoreTable z jednym graczem zwija szczegóły).
  if (rows.length === 1) {
    const { times, color } = rows[0];
    // Partie sprzed zmiany zasad mają średnią z 12 rund: przy nich nic nie odpadło.
    const line = times && rows[0].avg === refleksScore(times) ? summary(times) : null;
    return (
      <>
        <ScoreTable {...table} />
        {played.length > 0 && (
          // Niski kafel: z trzema wierszami rekordów ekran ma się zmieścić na 360×640.
          <section className="tile flex flex-col gap-1.5 p-3" aria-label="Rundy">
            <Track times={times!} color={color} done className="h-8" />
            {line && <p className="text-center text-sm text-fg-muted">{line}</p>}
          </section>
        )}
      </>
    );
  }
  return (
    <ScoreTable {...table}>
      {played.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="label">Rundy: im wyżej, tym szybciej</h3>
          {played.map((r) => (
            <div key={r.id} className="flex items-end gap-3">
              <span className="w-20 shrink-0 truncate text-sm" title={r.nick}>
                {r.nick}
              </span>
              <Track times={r.times!} color={r.color} done className="h-8 flex-1" />
            </div>
          ))}
        </div>
      )}
    </ScoreTable>
  );
}

/** Kafel i ekran instrukcji: pole zapala się na zielono i palec już na nim jest, potem znowu czekanie. */
export function Preview({ color }: { color?: string }) {
  return (
    <Art color={color}>
      <rect x={-200} y={-50} width={560} height={200} className="fill-raised" />
      <ArtText x={80} y={50} size={26} word className="fill-fg-muted">Czekaj…</ArtText>
      <g className={FIRST}>
        <rect x={-200} y={-50} width={560} height={200} className="fill-success" />
        <path d="M66 6 L30 56 H54 L44 94 L86 40 H61 Z" className="fill-bg" />
        <Tap x={118} y={50} className="fill-bg stroke-bg" />
      </g>
    </Art>
  );
}

/** Trafienie: czas wskakuje, a spod palca rozchodzi się fala w kolorze gracza. Wszystko gaśnie w 0,6 s, bodziec przychodzi najwcześniej po 1 s. */
function Hit({ verdict: { ms, at }, best, color }: { verdict: Verdict; best: boolean; color?: string }) {
  const { size, line } = wave(ms);
  return (
    <>
      <span
        aria-hidden
        className="pointer-events-none absolute animate-[refleks-wave_0.5s_var(--ease-settle)] rounded-full opacity-0"
        style={{ width: size, height: size, left: at!.x - size / 2, top: at!.y - size / 2, border: `${line}px solid ${color}` }}
      />
      <span className="animate-[stone-pop_0.35s_ease-out] font-mono text-5xl text-fg tabular-nums">{ms} ms</span>
      {/* Stałe miejsce, żeby czas nie skakał w pionie. */}
      <span className="h-6 text-base" style={{ color }}>
        {best && "Najszybciej!"}
      </span>
    </>
  );
}

/** Kara: co się stało i ile to kosztuje. */
const Penalty = ({ verdict }: { verdict: Verdict }) => (
  <>
    <span className="text-warning-text">{verdict.kind === "early" ? "Falstart!" : "Za wolno!"}</span>
    <span className="px-6 text-center text-base font-normal text-fg-muted">{verdict.note}</span>
  </>
);

export function Refleks({ view, me, players, ranking, winner, onMove }: Props) {
  const playing = view.players.includes(me) && !(me in view.results);
  const [phase, setPhase] = useState<Phase>("intro");
  const [last, setLast] = useState<Verdict | null>(null);
  const run = useRef({ goAt: 0, lateAt: null as number | null, times: [] as number[], timer: 0 });
  const color = players.find((p) => p.id === me)?.color;

  /** Zapisuje czas rundy i daje następną albo oddaje wynik po ostatniej. */
  function next(verdict: Verdict) {
    const r = run.current;
    r.times.push(verdict.ms);
    setLast(verdict);
    if (r.times.length < REFLEKS_ROUNDS) return wait();
    setPhase("sent");
    onMove({ type: "result", times: r.times });
  }

  const penalty = (kind: "early" | "late"): Verdict => ({ kind, ms: REFLEKS_PENALTY_MS, note: penaltyNote([...run.current.times, REFLEKS_PENALTY_MS]) });

  function late() {
    navigator.vibrate?.(VIBRATE.mistake);
    next(penalty("late"));
  }

  function wait() {
    const r = run.current;
    setPhase("wait");
    r.timer = window.setTimeout(() => {
      markFrame((t) => (r.goAt = t));
      clock.stimulus("refleks");
      setPhase("go");
      // Bez dotknięcia runda sama kończy się karą.
      r.timer = window.setTimeout(() => {
        r.lateAt = performance.now();
        late();
      }, REFLEKS_PENALTY_MS);
    }, view.delays[r.times.length]);
  }

  function start() {
    run.current = { goAt: 0, lateAt: null, times: [], timer: 0 };
    setLast(null);
    wait();
  }

  function tap(e: PointerEvent<HTMLElement>) {
    const r = run.current;
    const took = reaction(r.goAt, e);
    const verdict = tapVerdict({ phase, took, sinceLate: r.lateAt === null ? null : e.timeStamp - r.lateAt });
    if (verdict === "ignore") return;
    clearTimeout(r.timer);
    if (verdict === "early") {
      navigator.vibrate?.(VIBRATE.mistake);
      const missed = penalty("early");
      setLast(missed);
      setPhase("early");
      r.timer = window.setTimeout(() => next(missed), 800);
    } else if (took >= REFLEKS_PENALTY_MS) {
      late();
    } else {
      const box = e.currentTarget.getBoundingClientRect();
      next({ kind: "hit", ms: took, at: { x: e.clientX - box.left, y: e.clientY - box.top } });
    }
  }

  useEffect(() => () => clearTimeout(run.current.timer), []);

  if (!playing || phase === "sent") return <Results view={view} me={me} players={players} ranking={ranking} winner={winner} />;

  if (phase === "intro") {
    return (
      <Intro
        preview={<Preview />}
        time={`${REFLEKS_ROUNDS} zmian koloru`}
        task="Dotknij pola, gdy zmieni kolor"
        score={`Liczy się średnia z ${REFLEKS_COUNTED} najlepszych rund; falstart albo reakcja ponad 1 s to 1000 ms`}
        onStart={start}
      />
    );
  }

  const { times } = run.current;
  const penalties = times.filter((t) => t === REFLEKS_PENALTY_MS).length;
  return (
    <div className="flex flex-1 flex-col gap-3">
      <Stats
        items={[
          { label: "Runda", value: `${Math.min(times.length + 1, REFLEKS_ROUNDS)}/${REFLEKS_ROUNDS}` },
          { label: "Kary", value: penalties, warn: penalties > 0 },
          { label: "Średnia", value: times.length ? `${refleksScore(times)} ms` : "…" },
        ]}
      />
      <Track times={times} color={color} className="h-9" />
      <button
        // Klucz z falstartu: przycisk montuje się od nowa i animacja błędu startuje jeszcze raz (jak w Stój!).
        key={phase === "early" ? `early-${times.length}` : "field"}
        type="button"
        onPointerDown={(e) => {
          clock.input("refleks", e);
          tap(e);
        }}
        className={`relative flex min-h-64 flex-1 touch-none select-none flex-col items-center justify-center gap-1 overflow-hidden rounded-tile border border-line text-2xl font-semibold ${
          phase === "go" ? "bg-success text-bg" : phase === "early" ? "animate-[tile-miss_0.35s_ease-out] bg-surface text-warning-text" : "bg-surface text-fg-muted"
        }`}
      >
        {phase === "go" ? (
          "Teraz!"
        ) : (
          <>
            {phase === "wait" && times.length === REFLEKS_ROUNDS - 1 && <span className="absolute top-5 text-base text-fg">Ostatnia runda</span>}
            {last === null ? "Czekaj…" : last.kind === "hit" ? <Hit key={times.length} verdict={last} best={fastest(times)} color={color} /> : <Penalty verdict={last} />}
          </>
        )}
      </button>
    </div>
  );
}

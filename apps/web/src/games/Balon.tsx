import { BALON_BALLOONS, BALON_MAX_SAFE, BALON_MIN_SAFE, balonScore, balonSpare, type BalonView, type LobbyPlayer } from "@kwadrans/games";
import { CaretDown, X } from "@phosphor-icons/react";
import { type CSSProperties, useEffect, useState } from "react";
import { reducedMotion } from "../screens/results.ts";
import { Intro, NO_ANSWER, RoundTable, Scores, Stats } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { Art, FIRST, THEN } from "./art.tsx";

interface Props {
  view: BalonView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  onMove: (move: { type: "result" | "progress"; pumps: number[] }) => void;
}

type Phase = "intro" | "play" | "pause" | "sent";

/** Balon bez stuknięć po limicie czasu, w tabeli „brak”. */
const NO_TAPS = -1;
/** Tyle widać wynik balonu („+12” albo „Pękł!”), zanim pojawi się następny; po ostatnim dłużej, bo ekran się zmienia. */
const PAUSE_MS = 800;
const LAST_PAUSE_MS = 1200;
/** Wielkość balonu wobec największego: pusty i po `BALON_MAX_SAFE` stuknięciach. Zależy tylko od liczby stuknięć. */
const SCALE_MIN = 0.26;
const strain = (pumps: number) => Math.min(pumps, BALON_MAX_SAFE) / BALON_MAX_SAFE;
const scaleOf = (pumps: number) => SCALE_MIN + strain(pumps) * (1 - SCALE_MIN);

/** Strzępy pękniętego balonu: ruszają z jego brzegu na wszystkie strony, z większego jest ich więcej i lecą dalej. */
function shards(pumps: number) {
  const count = 10 + Math.round(strain(pumps) * 10);
  const size = 0.8 + strain(pumps) * 0.8;
  return Array.from({ length: count }, (_, i) => {
    const angle = ((i + (i % 3) * 0.25) / count) * 2 * Math.PI;
    const far = (55 + (i % 4) * 14) * (0.7 + strain(pumps) * 0.6);
    const edge = 26 * scaleOf(pumps);
    return {
      left: `${50 + Math.cos(angle) * edge}%`,
      top: `${46 + Math.sin(angle) * edge}%`,
      width: (9 + (i % 4) * 5) * size,
      height: (8 + (i % 3) * 4) * size,
      "--dx": `${Math.cos(angle) * far}px`,
      "--dy": `${Math.sin(angle) * far + 18}px`,
      "--turn": `${(i % 2 ? 1 : -1) * (120 + (i % 5) * 50)}deg`,
    } as CSSProperties;
  });
}

const BALLOON = "M50 119 C24 104 2 80 2 50 C2 22 23 2 50 2 C77 2 98 22 98 50 C98 80 76 104 50 119 Z";

/** Balon z połyskiem i supełkiem, w kolorze gracza. */
function BalloonShape({ color, className = "" }: { color?: string; className?: string }) {
  return (
    <svg viewBox="0 0 100 130" className={className} fill={color} aria-hidden>
      <path d="M50 116 l-8 12 h16 z" />
      <path d={BALLOON} />
      <path d="M20 46 C21 30 30 20 42 17" className="fill-none stroke-fg/45" strokeWidth={7} strokeLinecap="round" />
    </svg>
  );
}

/** Co wyszło z balonu, jednym zdaniem: ile przepadło albo ile by jeszcze wytrzymał. */
function verdict(limit: number, pumps: number) {
  const left = balonSpare(limit, pumps);
  if (left === null) return `Przepadło ${limit} pkt`;
  return left === 0 ? "W ostatniej chwili!" : `Wytrzymałby jeszcze ${left}`;
}

/** „1 pęknięty”, „3 pęknięte”, „7 pękniętych”. */
const poppedLabel = (n: number) => `${n} ${n === 1 ? "pęknięty" : n % 10 >= 2 && n % 10 <= 4 && (n < 12 || n > 14) ? "pęknięte" : "pękniętych"}`;

/** Kafel i ekran instrukcji: balon rośnie, a przerywany obrys to granica, której nikt nie zna. */
export function Preview({ color }: { color?: string }) {
  return (
    <Art color={color}>
      <path d={BALLOON} transform="translate(42 0) scale(0.76)" fill="none" className="stroke-fg-muted" strokeWidth={3} strokeDasharray="8 7" />
      {[
        [FIRST, "translate(50 9) scale(0.6)"],
        [THEN, "translate(46 5) scale(0.68)"],
      ].map(([when, transform]) => (
        <g key={transform} className={when} transform={transform}>
          <path d="M50 116 l-8 12 h16 z" className="fill-current" />
          <path d={BALLOON} className="fill-current" />
          <path d="M20 46 C21 30 30 20 42 17" fill="none" className="stroke-fg/60" strokeWidth={8} strokeLinecap="round" />
        </g>
      ))}
    </Art>
  );
}

export function Balon({ view, me, players, ranking, onMove }: Props) {
  const playing = view.players.includes(me) && !(me in view.results);
  const [phase, setPhase] = useState<Phase>("intro");
  /** Stuknięcia w zakończonych balonach; sumę liczy z nich ten sam wzór co serwer. */
  const [pumps, setPumps] = useState<number[]>([]);
  /** Stuknięcia w bieżącym balonie. */
  const [current, setCurrent] = useState(0);
  const color = players.find((p) => p.id === me)?.color;

  const total = balonScore(view.limits.slice(0, pumps.length), pumps).score;
  const last = pumps.at(-1) ?? 0;
  const lastPopped = pumps.length > 0 && last > view.limits[pumps.length - 1];

  function finish(n: number) {
    const next = [...pumps, n];
    setPumps(next);
    setCurrent(0);
    setPhase("pause");
    // Po limicie czasu serwer liczy wynik z ostatniego postępu, więc idzie też ostatni balon.
    onMove({ type: "progress", pumps: next });
  }

  function pump() {
    if (phase !== "play") return;
    if (current < view.limits[pumps.length]) return setCurrent(current + 1);
    navigator.vibrate?.(VIBRATE.mistake);
    finish(current + 1);
  }

  useEffect(() => {
    if (phase !== "pause") return;
    const id = setTimeout(() => {
      if (pumps.length < BALON_BALLOONS) return setPhase("play");
      setPhase("sent");
      onMove({ type: "result", pumps });
    }, pumps.length < BALON_BALLOONS ? PAUSE_MS : LAST_PAUSE_MS);
    return () => clearTimeout(id);
  }, [phase]);

  if (!playing || phase === "sent") {
    const all = (ranking ?? view.players).map((id) => {
      const p = players.find((pl) => pl.id === id);
      const r = view.results[id];
      const taps = view.pumps[id] ?? [];
      const detail = taps.length > 0 && r && <span className="text-xs text-fg-muted">{poppedLabel(r.popped)}</span>;
      return { id, nick: p?.nick ?? "Gracz", color: p?.color, me: id === me, taps, detail, score: r ? `${r.score}\u00a0pkt` : null };
    });
    const shown = all.filter((r) => r.score !== null);
    const solo = view.players.length === 1;
    // Po limicie czasu ostatnie balony nie mają stuknięć.
    const mine = all.find((r) => (solo ? true : r.me))?.taps.length;
    const missing = mine ? BALON_BALLOONS - mine : 0;
    const table = shown.length > 0 && (
      <RoundTable
        heads={view.limits.map((_, i) => i + 1)}
        goal={{ label: "Balon wytrzymywał", values: view.limits }}
        rows={shown.map((r) => ({ id: r.id, nick: r.nick, color: r.color, me: r.me, errors: r.taps.length ? view.limits.map((_, i) => r.taps[i] ?? NO_TAPS) : [] }))}
        perfect={0}
        close={0}
        unit=""
        best={false}
        format={(n) => (n === NO_TAPS ? NO_ANSWER : n)}
        // Stuknięcia, nie błąd: kolor mówi, czy balon pękł, nikt nie ma „najlepszego” w rundzie.
        tone={(n, i) =>
          n === NO_TAPS
            ? { className: "text-fg-muted", label: "bez odpowiedzi" }
            : n > view.limits[i]
              ? { className: "text-warning-text line-through", label: `pękł przy ${n}. stuknięciu` }
              : n === view.limits[i]
                ? { className: "font-semibold text-success" }
                : n === 0
                  ? { className: "text-fg-muted", label: "bez pompowania" }
                  : { className: "" }
        }
        caption="Stuknięcia w każdym balonie. Przekreślone: pękł i dał 0. Zielone: zgarnięty w ostatniej chwili."
      />
    );
    return (
      <>
        <Scores rows={all} />
        {!solo && <p className="text-sm text-fg-muted">Suma zgarniętych punktów z {BALON_BALLOONS} balonów. Przy remisie wygrywa ten, komu pękło mniej.</p>}
        {missing > 0 && <p className="text-sm text-fg-muted">Czas minął. Balony, które zostały: {missing}. Liczą się jak pęknięte.</p>}
        {/* W solo tabela jest zwinięta, żeby wynik i rekord mieściły się nad tacą; w pokoju zwija ją „Szczegóły”, a rekordowa partia (`me` puste) pokazuje ją od razu. */}
        {solo && me && table ? (
          <details className="group rounded-chip bg-surface px-3">
            <summary className="flex min-h-12 cursor-pointer list-none items-center gap-1.5 text-sm text-fg-muted">
              <CaretDown size={16} weight="bold" className="transition-transform duration-180 group-open:rotate-180" aria-hidden />
              Balon po balonie
            </summary>
            {table}
          </details>
        ) : (
          table
        )}
      </>
    );
  }

  if (phase === "intro") {
    return (
      <Intro
        preview={<Preview color={color} />}
        time={`${BALON_BALLOONS} balonów, bez pośpiechu`}
        task="Stukaj, żeby pompować: każde stuknięcie to punkt. Zgarnij punkty, zanim balon pęknie"
        score={`Każdy balon wytrzymuje inaczej, od ${BALON_MIN_SAFE} do ${BALON_MAX_SAFE} stuknięć. Pęknięty daje 0`}
        onStart={() => setPhase("play")}
      />
    );
  }

  const paused = phase === "pause";
  const popped = paused && lastPopped;
  // W pauzie zgarnięty balon odlatuje w swoim rozmiarze, a pęknięty znika od razu.
  const shown = paused ? last : current;

  return (
    <section className="flex flex-col gap-2">
      <Stats
        items={[
          { label: "Balon", value: `${Math.min(pumps.length + 1, BALON_BALLOONS)}/${BALON_BALLOONS}` },
          { label: "W balonie", value: current },
          {
            label: "Suma",
            value: (
              <span key={total} className={total ? "inline-block animate-[tile-hit_0.35s_ease-out] rounded-card px-1" : "px-1"}>
                {total}
              </span>
            ),
          },
        ]}
      />
      <button
        type="button"
        aria-label="Pompuj balon"
        className={`tile relative mx-auto aspect-square w-full max-w-[calc(var(--view-h)-25rem)] touch-none overflow-hidden select-none ${popped ? "animate-[kapsle-jolt_0.18s_ease-out]" : ""}`}
        style={{ "--jolt-x": "4px", "--jolt-y": "-5px" } as CSSProperties}
        onPointerDown={pump}
      >
        {!popped && (
          <span
            key={`balloon-${paused ? pumps.length - 1 : pumps.length}`}
            className={`absolute inset-0 flex items-center justify-center ${
              paused ? "animate-[balon-away_0.5s_var(--ease-travel)_forwards]" : pumps.length > 0 ? "animate-[stone-pop_0.35s_ease-out]" : ""
            }`}
            aria-hidden
          >
            <span className="flex h-[92%] transition-transform duration-100" style={{ transform: `scale(${scaleOf(shown)})` }}>
              {/* Klucz ze stuknięć: ugięcie rusza od nowa przy każdym, także w środku poprzedniego. */}
              <span key={shown} className={`flex h-full ${!paused && current ? "animate-[balon-tap_0.2s_ease-out]" : ""}`} style={{ "--strain": strain(shown) } as CSSProperties}>
                <BalloonShape color={color} className="h-full" />
              </span>
            </span>
          </span>
        )}
        {popped && !reducedMotion && (
          <span className="pointer-events-none absolute inset-0" aria-hidden>
            <span className="absolute inset-[8%] flex items-center justify-center">
              <span className="aspect-square animate-[kapsle-hit_0.35s_ease-out_forwards] rounded-full border-4 border-fg" style={{ width: `${Math.max(45, scaleOf(last) * 100)}%` }} />
            </span>
            {shards(last).map((style, i) => (
              <span key={i} className="absolute animate-[klocki-splinter_0.6s_var(--ease-settle)_forwards] rounded-pip" style={{ ...style, backgroundColor: color }} />
            ))}
          </span>
        )}
        {/* Werdykt ostatniego balonu nie zależy od fazy: przerwa trwa 0,8 s, a float-up 1,6 s i kończy niewidoczny. */}
        {pumps.length > 0 && (
          <span key={pumps.length} className="pointer-events-none absolute inset-x-0 top-[12%] flex animate-[float-up_1.6s_ease-out_forwards] justify-center">
            <span className="flex flex-col items-center rounded-card bg-bg/85 px-3 py-1 leading-tight">
              <b className={`font-mono text-3xl font-semibold tabular-nums ${lastPopped ? "text-warning-text" : "text-success"}`}>{lastPopped ? "Pękł!" : `+${last}`}</b>
              <span className="text-sm">{verdict(view.limits[pumps.length - 1], last)}</span>
            </span>
          </span>
        )}
      </button>
      <button type="button" className="btn btn-player" style={{ backgroundColor: color }} disabled={phase !== "play"} onClick={() => finish(current)}>
        {paused ? (pumps.length < BALON_BALLOONS ? "Następny balon" : "Koniec") : `Zgarnij ${current} pkt`}
      </button>
      <ol className="flex gap-1" aria-label="Twoje balony">
        {view.limits.map((limit, i) => {
          const n = pumps[i];
          const burst = n > limit;
          const label = n === undefined ? "jeszcze nie grany" : burst ? "pękł" : `${n} pkt`;
          return (
            <li key={i} aria-label={`Balon ${i + 1}: ${label}`} className="flex min-w-0 flex-1 justify-center">
              <span
                key={label}
                className={`flex h-9 w-full max-w-8 items-center justify-center rounded-oval font-mono text-xs font-bold tabular-nums ${
                  n === undefined ? "border border-line-2" : burst ? "animate-[stone-pop_0.35s_ease-out] bg-warning-soft text-warning-text" : "animate-[stone-pop_0.35s_ease-out] text-bg"
                }`}
                style={n === undefined ? (i === pumps.length ? { borderColor: color } : undefined) : burst ? undefined : { backgroundColor: color }}
                aria-hidden
              >
                {n === undefined ? "" : burst ? <X size={14} weight="bold" /> : n}
              </span>
            </li>
          );
        })}
      </ol>
      <p role="status" className="text-center text-sm text-fg-muted">
        {pumps.length ? `Balon ${pumps.length}: ${lastPopped ? "pękł. " : ""}${verdict(view.limits[pumps.length - 1], last)}` : "Stukaj w pole, żeby pompować"}
      </p>
    </section>
  );
}

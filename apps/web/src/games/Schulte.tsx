import { type LobbyPlayer, SCHULTE_PENALTY_MS, SCHULTE_SIZE, type SchulteView, schulteTotal } from "@kwadrans/games";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { plural } from "../screens/format.ts";
import { calm } from "../screens/motion.ts";
import { decimal, Intro, Scores, Stats, tenth } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { type Best, bestBefore, keepBest, parseBest, type Run, waveDelay } from "./schulteShow.ts";
import { Art, Cell } from "./art.tsx";

interface Props {
  view: SchulteView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  onMove: (move: { type: "result"; ms: number; mistakes: number; splits: number[]; misses: number[] } | { type: "progress"; found: number }) => void;
}

const LAST = SCHULTE_SIZE * SCHULTE_SIZE;
const seconds = (ms: number) => tenth(ms / 1000);
const whole = (ms: number) => `${decimal(ms / 1000, 0)} s`;

/** Najlepsza partia z tego telefonu: tylko do porównania na wykresie, poza rekordami. */
const BEST = "mg.schulte.best";
function readBest(): Best | null {
  try {
    return parseBest(localStorage.getItem(BEST), LAST);
  } catch {
    return null;
  }
}
function saveBest(best: Best | null) {
  try {
    if (best) localStorage.setItem(BEST, JSON.stringify(best));
  } catch {
    // Tryb prywatny: partia działa dalej, tylko bez porównania.
  }
}

/** Kafel i ekran instrukcji: liczby w siatce, 1, 2 i 3 zapalają się po kolei. */
export function Preview({ color }: { color?: string }) {
  return (
    <Art color={color}>
      {[14, 3, 22, 9, 17, 6, 25, 1, 12, 20, 11, 19, 8, 2, 5].map((n, i) => {
        const [x, y] = [(i % 5) * 31 + 4, Math.floor(i / 5) * 32 + 4];
        return (
          <g key={n}>
            <Cell x={x} y={y} w={28} size={17}>
              {n}
            </Cell>
            {n <= 3 && (
              <g className={n === 1 ? "" : `animate-[preview-half_2.4s_linear_infinite] ${n === 3 ? "opacity-0 [animation-delay:-1.2s]" : ""}`}>
                <Cell x={x} y={y} w={28} size={17} on>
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

type Phase = "intro" | "run" | "sent";

export function Schulte({ view, me, players, ranking, onMove }: Props) {
  const playing = view.players.includes(me) && !(me in view.results);
  const [phase, setPhase] = useState<Phase>("intro");
  const [target, setTarget] = useState(1);
  const [mistakes, setMistakes] = useState(0);
  // Ostatnio dotknięty kafelek; `id` rośnie, żeby błysk ruszył od nowa także przy tej samej liczbie.
  const [flash, setFlash] = useState<{ n: number; ok: boolean; id: number } | null>(null);
  const [now, setNow] = useState(0);
  const start = useRef(0);
  // Międzyczasy z zaokrąglonych znaczników, żeby ich suma była dokładnie równa wysłanemu czasowi.
  const splits = useRef<number[]>([]);
  /** Pomyłki przy szukaniu każdej liczby. */
  const misses = useRef<number[]>(Array(LAST).fill(0));
  const board = useRef<HTMLDivElement>(null);
  /** Kopia ekranu gry na czas fali po ostatniej liczbie. */
  const [finale, setFinale] = useState<HTMLElement | null>(null);
  const [best] = useState(() => bestBefore(readBest(), view.grid.join()));
  const color = players.find((p) => p.id === me)?.color;

  useEffect(() => {
    if (phase !== "run") return;
    const id = setInterval(() => setNow(performance.now()), 100);
    return () => clearInterval(id);
  }, [phase]);

  function press(n: number) {
    if (n < target) return;
    setFlash((f) => ({ n, ok: n === target, id: (f?.id ?? 0) + 1 }));
    if (n !== target) {
      misses.current[target - 1]++;
      setMistakes((m) => m + 1);
      navigator.vibrate?.(VIBRATE.mistake);
      return;
    }
    const ms = Math.round(performance.now() - start.current);
    splits.current.push(ms - splits.current.reduce((a, b) => a + b, 0));
    if (n < LAST) {
      onMove({ type: "progress", found: n });
      return setTarget(n + 1);
    }
    setPhase("sent");
    onMove({ type: "result", ms, mistakes, splits: splits.current, misses: misses.current });
    const grid = view.grid.join();
    saveBest(keepBest(readBest(), grid, { total: ms + mistakes * SCHULTE_PENALTY_MS, splits: splits.current }));
    if (board.current && !calm()) setFinale(freeze(board.current, view.grid.indexOf(LAST), `${seconds(ms + mistakes * SCHULTE_PENALTY_MS)} s`, color));
  }

  const rows = (ranking ?? view.players).map((id) => {
    const p = players.find((pl) => pl.id === id);
    const res = view.results[id];
    return {
      id,
      nick: p?.nick ?? "Gracz",
      color: p?.color,
      me: id === me,
      score: res?.completed === false ? "Nieukończono" : res ? `${seconds(schulteTotal(res))} s` : null,
    };
  });

  if (!playing || phase === "sent") {
    const series = rows.flatMap((r) => (view.results[r.id]?.splits.length ? [{ ...r, splits: view.results[r.id].splits, result: view.results[r.id] }] : []));
    // Przewaga zwycięzcy nad drugim miejscem; przy remisie i w grze solo nie ma czego pokazywać.
    const [first, second] = (ranking ?? []).map((id) => view.results[id]);
    const lead = first && second && first.completed !== false && second.completed !== false
      ? schulteTotal(second) - schulteTotal(first)
      : 0;
    const solo = view.players.length === 1 ? rows[0] : undefined;
    const mine = view.results[solo?.id ?? me];
    return (
      <>
        {solo ? (
          // Klucz: chwila nagrody (`record-pop` pierwszego kafla) rusza dopiero, gdy pokaz odsłoni wynik.
          <section key={finale ? "finale" : "result"} className="tile flex flex-col items-center gap-1 px-4 py-3">
            <span className="font-mono text-4xl font-semibold tabular-nums">{solo.score ?? "gra…"}</span>
            {mine?.mistakes > 0 && <span className="text-sm text-fg-muted">{breakdown(mine)}</span>}
          </section>
        ) : (
          <Scores rows={rows} />
        )}
        {finale && createPortal(<Finale copy={finale} onEnd={() => setFinale(null)} />, document.body)}
        {(lead > 0 || series.length > 0) && (
          <section className={`tile flex flex-col gap-3 ${solo ? "px-4 py-3" : "p-4"}`}>
            {lead > 0 && (
              <p className="text-lg font-semibold" style={{ color: rows[0].color }}>
                {rows[0].me ? "Wygrywasz" : `${rows[0].nick} wygrywa`} o {(lead / 1000).toFixed(lead < 100 ? 2 : 1).replace(".", ",")} s
              </p>
            )}
            {series.length > 0 && <SplitChart series={series} best={solo && me === solo.id ? best : null} solo={!!solo} />}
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
        task="Dotykaj liczby od 1 do 25 po kolei"
        score={`Wygrywa najkrótszy czas, każda pomyłka to +${whole(SCHULTE_PENALTY_MS)}`}
        onStart={() => {
          start.current = performance.now();
          setNow(start.current);
          setPhase("run");
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <Stats
        items={[
          { label: "Szukaj", value: mistakes ? <span key={mistakes} className="animate-[dot-hop_0.35s_ease-out]">{target}</span> : target },
          { label: "Kara", value: `+${whole(mistakes * SCHULTE_PENALTY_MS)}`, warn: mistakes > 0 },
          { label: "Twój czas", value: <span key={mistakes} data-clock="" className={mistakes ? "animate-[tile-miss_0.35s_ease-out] rounded-md" : ""}>{seconds(now - start.current + mistakes * SCHULTE_PENALTY_MS)} s</span> },
        ]}
      />
      <div ref={board} className="grid aspect-square grid-cols-5 gap-2">
        {view.grid.map((n) => (
          <button
            // Klucz z błysku: kafelek montuje się od nowa i animacja startuje jeszcze raz.
            key={n === flash?.n ? `${n}-${flash.id}` : n}
            type="button"
            onPointerDown={() => press(n)}
            className={`touch-none select-none rounded-chip border font-mono tabular-nums text-2xl font-semibold ${n < target ? "border-line text-fg-subtle" : "border-transparent bg-raised"} ${n === flash?.n ? (flash.ok ? "animate-[tile-hit_0.35s_ease-out]" : "animate-[tile-miss_0.35s_ease-out]") : ""}`}
          >
            {n}
          </button>
        ))}
      </div>
      {/* Postęp do 25 z podziałką co 5; liczbę mówi „Szukaj”. */}
      <div className="relative h-2 overflow-hidden rounded-full bg-surface" aria-hidden>
        <div data-bar="" className="h-full origin-left transition-transform duration-180 ease-out" style={{ backgroundColor: color, transform: `scaleX(${(target - 1) / LAST})` }} />
        {[5, 10, 15, 20].map((n) => (
          <span key={n} className="absolute inset-y-0 w-0.5 bg-bg" style={{ left: `${(n / LAST) * 100}%` }} />
        ))}
      </div>
    </div>
  );
}

const breakdown = (r: SchulteView["results"][string]) => `${seconds(r.ms)} s + ${plural(r.mistakes, "pomyłka", "pomyłki", "pomyłek")} (${whole(schulteTotal(r) - r.ms)})`;

/** Nieruchoma kopia ekranu gry z chwili ostatniego dotknięcia, z falą na polach od ostatniej liczby. */
function freeze(board: HTMLElement, from: number, total: string, color?: string): HTMLElement | null {
  const screen = board.closest<HTMLElement>(".screen");
  if (!screen) return null;
  const rect = screen.getBoundingClientRect();
  board.dataset.board = "";
  const copy = screen.cloneNode(true) as HTMLElement;
  // Kopia nie powtarza trwających animacji i pokazuje już pełny pasek i końcowy czas.
  for (const el of copy.querySelectorAll<HTMLElement>('[class*="animate-["]')) el.style.animation = "none";
  const clock = copy.querySelector("[data-clock]");
  if (clock) clock.textContent = total;
  copy.querySelector<HTMLElement>("[data-bar]")?.style.setProperty("transform", "none");
  [...(copy.querySelector("[data-board]")?.children ?? [])].forEach((tile, i) => {
    tile.className = "animate-[schulte-wave_0.4s_var(--ease-settle)_both] rounded-chip border border-transparent font-mono text-2xl font-semibold tabular-nums";
    tile.setAttribute("style", `animation-delay: ${waveDelay(i, from, SCHULTE_SIZE)}ms`);
  });
  Object.assign(copy.style, { position: "absolute", margin: "0", left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
  // Stary ekran gaśnie przed tłem, żeby jego napisy nie nakładały się na wynik.
  copy.classList.add("animate-[schulte-veil_0.65s_linear_both]");
  copy.style.setProperty("--wave", color ?? "var(--color-fg)");
  return copy;
}

/**
 * Pokaz po ostatniej liczbie: wynik jest już wysłany, a ekran wyniku gotowy pod spodem, więc układ nie skacze.
 * Kopia łapie dotyk, żeby rozpędzony palec nie trafił w niewidoczne przyciski; dotknięcie od razu ją wygasza.
 */
function Finale({ copy, onEnd }: { copy: HTMLElement; onEnd: () => void }) {
  const [skip, setSkip] = useState(false);
  return (
    <div
      ref={(el) => void el?.append(copy)}
      className={`fixed inset-0 z-20 touch-none overflow-hidden bg-bg ${skip ? "animate-[schulte-veil_0.2s_linear_both]" : "animate-[schulte-veil_0.95s_linear_both]"}`}
      onPointerDown={() => setSkip(true)}
      onAnimationEnd={(e) => e.target === e.currentTarget && onEnd()}
      aria-hidden
    />
  );
}

const W = 320;
const H = 108;
// Podpisy osi 12 jednostek: przy szerokości ok. 300 px na telefonie to ok. 11 px (minimum z DESIGN §2).
const PAD = { left: 34, right: 6, top: 8, bottom: 18 };

/**
 * Czas szukania kolejnych liczb: linia na gracza w jego kolorze, kropka na liczbie, której szukał najdłużej, X przy pomyłkach.
 * `best`: moja najlepsza partia z tego telefonu, blada linia pod spodem.
 */
function SplitChart({ series, best, solo }: { series: { id: string; nick: string; color?: string; splits: number[]; result: SchulteView["results"][string] }[]; best: Run | null; solo: boolean }) {
  const hi = Math.max(1000, Math.ceil(Math.max(...series.flatMap((s) => s.splits), ...(best?.splits ?? [])) / 1000) * 1000);
  const x = (i: number) => PAD.left + (i / (LAST - 1)) * (W - PAD.left - PAD.right);
  const y = (ms: number) => PAD.top + (1 - ms / hi) * (H - PAD.top - PAD.bottom);
  const slowest = (splits: number[]) => splits.indexOf(Math.max(...splits));
  return (
    <figure className="m-0">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full overflow-visible"
        role="img"
        aria-label={`Czas szukania kolejnych liczb. ${series.map((s) => `${s.nick}: najdłużej ${slowest(s.splits) + 1}, ${seconds(Math.max(...s.splits))} s${s.result.misses?.some(Boolean) ? `, pomyłki przy ${s.result.misses.flatMap((n, i) => (n ? [i + 1] : [])).join(", ")}` : ""}`).join("; ")}.`}
      >
        {[0, hi].map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--color-line)" />
            <text x={PAD.left - 4} y={y(t) + 3} textAnchor="end" className="fill-fg-muted font-mono text-[12px] tabular-nums">
              {decimal(t / 1000, t % 1000 ? 1 : 0)} s
            </text>
          </g>
        ))}
        {[1, 5, 10, 15, 20, 25].map((n) => (
          <text key={n} x={x(n - 1)} y={H - 4} textAnchor="middle" className="fill-fg-muted font-mono text-[12px] tabular-nums">
            {n}
          </text>
        ))}
        {best && (
          <polyline points={best.splits.map((ms, i) => `${x(i)},${y(ms)}`).join(" ")} fill="none" className="stroke-fg-subtle" strokeWidth={1.5} strokeDasharray="4 3" strokeLinejoin="round" />
        )}
        {series.map((s) => (
          <polyline
            key={s.id}
            points={s.splits.map((ms, i) => `${x(i)},${y(ms)}`).join(" ")}
            fill="none"
            stroke={s.color}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
        {series.map((s) => (
          <circle key={s.id} cx={x(slowest(s.splits))} cy={y(Math.max(...s.splits))} r={4} fill={s.color} stroke="var(--color-surface)" strokeWidth={2} />
        ))}
        {series.flatMap((s) =>
          (s.result.misses ?? []).map((n, i) => {
            const [cx, cy] = [x(i), y(s.splits[i])];
            return n > 0 && <path key={`${s.id}-${i}`} d={`M${cx - 4},${cy - 4}l8,8m0,-8l-8,8`} className="stroke-warning-text" strokeWidth={2.5} strokeLinecap="round" />;
          }),
        )}
      </svg>
      <figcaption className="mt-2 flex flex-col gap-1 text-sm text-fg-muted">
        {solo ? (
          // Jedna linia: z celem w panelu rekordu ekran solo ma się zmieścić w 640 px.
          <span className="flex flex-wrap justify-between gap-x-3 text-xs">
            <span>
              Najdłużej szukana: <b className="font-mono text-fg tabular-nums">{slowest(series[0].splits) + 1}</b> ({seconds(Math.max(...series[0].splits))} s)
            </span>
            {best && (
              <span className="flex items-center gap-1.5">
                <svg width="16" height="2" aria-hidden>
                  <line x2="16" y1="1" y2="1" className="stroke-fg-subtle" strokeWidth={2} strokeDasharray="4 3" />
                </svg>
                twoja najlepsza
              </span>
            )}
          </span>
        ) : (
          // Legenda w pokoju zawsze (kolor nie może być jedynym nośnikiem tożsamości).
          series.map((s) => (
            <span key={s.id} className="flex flex-wrap items-center gap-x-2">
              <span className="h-0.5 w-3 rounded-full" style={{ backgroundColor: s.color }} aria-hidden />
              <span className="flex-1 text-fg">{s.nick}</span>
              <span className="font-mono text-xs tabular-nums">
                najdłużej {slowest(s.splits) + 1} ({seconds(Math.max(...s.splits))} s)
              </span>
              {s.result.mistakes > 0 && <span className="w-full pl-5 text-xs">{breakdown(s.result)}</span>}
            </span>
          ))
        )}
      </figcaption>
    </figure>
  );
}

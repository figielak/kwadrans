import { initials, type LobbyPlayer, WIEZA_BASE, WIEZA_GROW_FROM, WIEZA_LEVELS, WIEZA_MAX_STOP_MS, WIEZA_MIN_WIDTH, wiezaBuild, wiezaLeft, type WiezaView } from "@kwadrans/games";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import * as clock from "../clock.ts";
import { Intro, Scores, Stats, tenth } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { Art, FIRST, THEN } from "./art.tsx";

interface Props {
  view: WiezaView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  onMove: (move: { type: "result"; stops: number[] } | { type: "progress"; height: number }) => void;
}

type Phase = "intro" | "play" | "over" | "sent";

/** Tyle pięter widać naraz; wyższa wieża zjeżdża w dół. */
const VISIBLE = 8;
const ROW = 100 / VISIBLE;
/** Tyle widać koniec partii (pudło albo ostatnie piętro), zanim pojawi się wynik. */
const OVER_MS = 1000;
/** Tyle klocek z pudła stoi obok wieży, żeby było widać lukę, zanim spadnie. */
const MISS_HOLD_MS = 350;
/** Tyle pola wystarczy na krótką ocenę cięcia („−8%”). */
const NOTE_ROOM = 0.18;
/** Fala po idealnym trafieniu schodzi w dół wieży tyle ms na piętro. */
const WAVE_MS = 40;
/** Co tyle pięter jest linia z numerem i zmienia się niebo. */
const STAGE = 10;

const mix = (color: string, part: number) => `color-mix(in srgb, var(--color-${color}) ${part}%, var(--color-bg))`;
const STARS = [[12, 20], [28, 55], [41, 12], [63, 34], [78, 16], [90, 48], [8, 72], [85, 78]].map(([x, y]) => `radial-gradient(circle at ${x}% ${y}%, var(--color-fg-muted) 0 1px, transparent 1.5px)`).join(", ");
/** Niebo od 10., 20., 30. i 40. piętra: zachód, zmierzch, noc, gwiazdy. Niżej zostaje zwykły kafel. */
const SKY = [
  `linear-gradient(to top, ${mix("accent", 34)}, ${mix("accent", 8)})`,
  `linear-gradient(to top, ${mix("accent", 22)}, ${mix("water", 55)})`,
  `linear-gradient(to top, ${mix("water", 60)}, ${mix("water", 12)})`,
  `${STARS}, linear-gradient(to top, ${mix("water", 38)}, ${mix("water", 18)})`,
];

/** „1 piętro”, „3 piętra”, „7 pięter”. */
const levelsLabel = (n: number) => `${n} ${n === 1 ? "piętro" : n % 10 >= 2 && n % 10 <= 4 && (n < 12 || n > 14) ? "piętra" : "pięter"}`;
const percent = (width: number) => `${Math.round(width * 100)}%`;
/** Zmiana szerokości klocka w procentach pola, jak w kaflu „Szerokość”. */
const change = (width: number) => `${width < 0 ? "−" : "+"}${Math.max(1, Math.round(Math.abs(width) * 100))}%`;

/** Kafel i ekran instrukcji: wieża z coraz węższych klocków, następny nadjeżdża z boku. */
export function Preview({ color }: { color?: string }) {
  return (
    <Art color={color}>
      <rect x={34} y={86} width={92} height={12} className="fill-fg-muted" />
      {[[40, 80], [40, 72], [46, 66], [46, 58]].map(([x, w], i) => (
        <rect key={i} x={x} y={71 - i * 15} width={w} height={14} className="fill-current" opacity={i % 2 ? 0.75 : 1} />
      ))}
      <rect x={72} y={8} width={58} height={14} className={`fill-current ${FIRST}`} />
      <rect x={46} y={11} width={58} height={14} className={`fill-current ${THEN}`} />
      <path d="M46 4 V24" className="stroke-fg" strokeWidth={2} strokeDasharray="4 3" />
      <path d="M104 4 V24" className="stroke-fg" strokeWidth={2} strokeDasharray="4 3" />
    </Art>
  );
}

/** Całe wieże obok siebie, w jednej skali: widać, na którym piętrze partia się zepsuła. Klocek z pudła to pusty obrys. */
function Towers({ sides, rows }: { sides: boolean[]; rows: { id: string; label: string; color?: string; stops: number[] }[] }) {
  const towers = rows.map((r) => {
    const { blocks, height, width } = wiezaBuild(sides, r.stops);
    const missed = height < Math.min(r.stops.length, WIEZA_LEVELS) ? { left: wiezaLeft(sides[height], height, width, r.stops[height]), width } : null;
    return { ...r, blocks, missed, all: [WIEZA_BASE, ...blocks, ...(missed ? [missed] : [])] };
  });
  const all = towers.flatMap((t) => t.all);
  const from = Math.min(...all.map((b) => b.left));
  const span = Math.max(...all.map((b) => b.left + b.width)) - from;
  const floors = Math.max(STAGE, ...towers.map((t) => t.all.length));
  const at = (row: number, b: { left: number; width: number }) => ({ bottom: `${(row / floors) * 100}%`, height: `${100 / floors}%`, left: `${((b.left - from) / span) * 100}%`, width: `${(b.width / span) * 100}%` });
  // Najgorsze cięcie ma sens tylko przy jednej wieży; w pokoju porównuje się kształty.
  const only = towers.length === 1 ? towers[0] : null;
  const cuts = only ? only.blocks.map((b, i) => (only.blocks[i - 1] ?? WIEZA_BASE).width - b.width) : [];
  const worst = Math.max(0, ...cuts);
  return (
    <section className="tile flex flex-col gap-2 p-4" aria-label="Wieże">
      <div className="relative flex justify-center gap-3 pl-6" aria-hidden>
        {Array.from({ length: Math.floor((floors - 1) / STAGE) }, (_, i) => (i + 1) * STAGE).map((n) => (
          <span key={n} className="absolute inset-x-0 border-t border-dashed border-line-2 font-mono text-[11px] leading-none tabular-nums text-fg-muted" style={{ bottom: `${((n + 1) / floors) * 100}%` }}>
            <span className="absolute top-1 left-0">{n}</span>
          </span>
        ))}
        {towers.map((t) => (
          <div key={t.id} className="relative h-32 max-w-40 flex-1">
            <span className="absolute bg-fg-muted" style={at(0, WIEZA_BASE)} />
            {t.blocks.map((b, i) => (
              <span key={i} className={`absolute ${i % 2 ? "opacity-80" : ""}`} style={{ ...at(i + 1, b), backgroundColor: t.color ?? "var(--color-fg)" }} />
            ))}
            {t.missed && <span className="absolute border border-warning" style={at(t.blocks.length + 1, t.missed)} />}
          </div>
        ))}
      </div>
      {towers.length > 1 && (
        <div className="flex justify-center gap-3 pl-6">
          {towers.map((t) => (
            <span key={t.id} className="max-w-40 flex-1 text-center text-sm font-semibold" style={{ color: t.color }}>
              {t.label}
            </span>
          ))}
        </div>
      )}
      {worst > 0 && (
        <p className="text-center text-sm text-fg-muted">
          Najwięcej ucięte: {cuts.indexOf(worst) + 1}. piętro, <span className="font-mono text-[13px] tabular-nums text-warning-text">{change(-worst)}</span>
        </p>
      )}
    </section>
  );
}

export function Wieza({ view, me, players, ranking, onMove }: Props) {
  const playing = view.players.includes(me) && !(me in view.results);
  const [phase, setPhase] = useState<Phase>("intro");
  /** Czasy zatrzymania kolejnych klocków; wieżę liczy z nich ten sam wzór co serwer. */
  const [stops, setStops] = useState<number[]>([]);
  const moving = useRef<HTMLSpanElement | null>(null);
  const started = useRef(0);
  const color = players.find((p) => p.id === me)?.color;

  const tower = wiezaBuild(view.sides, stops);
  const level = stops.length;
  const missed = tower.height < stops.length;

  function drop(t: number) {
    const next = [...stops, t];
    const built = wiezaBuild(view.sides, next);
    setStops(next);
    if (built.height < next.length) navigator.vibrate?.(VIBRATE.mistake);
    else navigator.vibrate?.(VIBRATE.place);
    if (built.height === next.length && next.length < WIEZA_LEVELS) onMove({ type: "progress", height: built.height });
    if (built.height < next.length || next.length >= WIEZA_LEVELS) setPhase("over");
  }

  // Ruch ustawia pozycję wprost w DOM (bez stanu Reacta na klatkę), z tego samego wzoru co serwer. Jazda klocka jest zadaniem,
  // więc nie zależy od przejść CSS i działa tak samo przy prefers-reduced-motion.
  useEffect(() => {
    if (phase !== "play") return;
    started.current = performance.now();
    clock.stimulus("wieza");
    let id = requestAnimationFrame(function frame(now) {
      const t = now - started.current;
      if (t >= WIEZA_MAX_STOP_MS) return drop(WIEZA_MAX_STOP_MS);
      if (moving.current) moving.current.style.left = `${wiezaLeft(view.sides[level], level, tower.width, t) * 100}%`;
      id = requestAnimationFrame(frame);
    });
    return () => cancelAnimationFrame(id);
  }, [phase, level]);

  useEffect(() => {
    if (phase !== "over") return;
    const id = setTimeout(() => {
      setPhase("sent");
      onMove({ type: "result", stops });
    }, OVER_MS);
    return () => clearTimeout(id);
  }, [phase]);

  if (!playing || phase === "sent") {
    const order = ranking ?? view.players;
    const labels = initials(order.map((id) => players.find((pl) => pl.id === id)?.nick ?? "Gracz"));
    const rows = order.map((id, i) => {
      const p = players.find((pl) => pl.id === id);
      const r = view.results[id];
      return { id, nick: p?.nick ?? "Gracz", label: labels[i], color: p?.color, me: id === me, score: r ? `${levelsLabel(r.height)} (${percent(r.width)})` : null };
    });
    // Rekordy sprzed zapisu czasów nie mają `stops`: wtedy zostaje sam wynik. Własną wieżę widać od razu, zanim wróci serwer.
    const built = rows.flatMap((r) => {
      const own = view.stops?.[r.id] ?? (r.me && phase === "sent" ? stops : []);
      return own.length > 0 ? [{ ...r, stops: own }] : [];
    });
    return (
      <>
        <Scores rows={rows} />
        {built.length > 0 && <Towers sides={view.sides} rows={built} />}
        {rows.length > 1 && <p className="text-sm text-fg-muted">Przy równej wysokości wygrywa szerszy ostatni klocek (procent w nawiasie).</p>}
      </>
    );
  }

  if (phase === "intro") {
    return (
      <Intro
        preview={<Preview color={color} />}
        time={`Do ${WIEZA_LEVELS} pięter, klocek jedzie coraz szybciej`}
        task="Dotknij, gdy klocek jest nad poprzednim. To, co wystaje, zostaje ucięte"
        score={`Liczy się wysokość, pudło kończy partię. ${WIEZA_GROW_FROM} idealne z rzędu poszerzają klocek`}
        onStart={() => setPhase("play")}
      />
    );
  }

  // Ostatnio zatrzymany klocek: `under` to ten, na który spadał, `at` to miejsce, w którym stanął.
  const under = tower.blocks[level - 2] ?? WIEZA_BASE;
  const x = (t: number) => wiezaLeft(view.sides[level - 1], level - 1, under.width, t);
  const at = level > 0 ? x(stops[level - 1]) : under.left;
  const off = at - under.left;
  const streak = missed ? 0 : (tower.streaks.at(-1) ?? 0);
  const cut = level > 0 && !missed && streak === 0 ? { left: off < 0 ? at : under.left + under.width, width: Math.abs(off) } : null;
  // Pudło: ile zabrakło do najwęższego klocka i czy klocek minął już wieżę (jechał w stronę, w którą odstaje).
  const lacking = Math.max(0.001, Math.abs(off) - under.width + WIEZA_MIN_WIDTH);
  const late = missed && (x(stops[level - 1]) - x(stops[level - 1] - 1)) * off > 0;
  const grown = tower.width - under.width;
  const note = missed
    ? { text: stops[level - 1] >= WIEZA_MAX_STOP_MS ? "Czas minął" : late ? "Za późno" : "Za wcześnie", detail: `brakło ${tenth(lacking * 100)}%`, tone: "text-warning-text" }
    : streak > 0
      ? { text: streak === 1 ? "Idealnie!" : `Idealnie ×${streak}`, detail: grown > 0 ? change(grown) : null, tone: "text-success" }
      : { text: change(-Math.abs(off)), detail: null, tone: "font-mono tabular-nums" };
  // Ocena stoi na piętrze położonego klocka, nigdy na torze następnego: po stronie bez odpadającego kawałka, a gdy tam ciasno, po drugiej.
  // Po pudle zaczyna się za luką albo za klockiem, tam gdzie jest więcej miejsca.
  const placed = tower.blocks[level - 1] ?? under;
  const roomLeft = missed ? (off < 0 ? at : under.left + under.width) : placed.left;
  const roomRight = 1 - (missed ? (off < 0 ? under.left : at + under.width) : placed.left + placed.width);
  const onLeft = cut && Math.min(roomLeft, roomRight) >= NOTE_ROOM ? off > 0 : roomLeft >= roomRight;

  const block = (row: number, left: number, width: number) => ({ bottom: `${row * ROW}%`, left: `${left * 100}%`, width: `${width * 100}%`, height: `${ROW}%` });
  // Jadący klocek stoi najwyżej na przedostatnim widocznym piętrze.
  const shift = Math.max(0, tower.height + 1 - (VISIBLE - 2));

  return (
    <section className="flex flex-col gap-2">
      <Stats
        items={[
          { label: "Wysokość", value: `${tower.height}/${WIEZA_LEVELS}` },
          { label: "Szerokość", value: percent(tower.width) },
          { label: "Seria", value: streak },
        ]}
      />
      <div
        className="tile relative mx-auto aspect-square w-full max-w-[calc(100dvh-22rem)] touch-none select-none overflow-hidden"
        onPointerDown={(e) => {
          if (phase !== "play") return;
          clock.input("wieza", e);
          drop(Math.min(WIEZA_MAX_STOP_MS, Math.round(performance.now() - started.current)));
        }}
      >
        {SKY.map((background, i) => (
          <span key={i} className={`absolute inset-0 transition-opacity duration-[600ms] ${tower.height >= (i + 1) * STAGE ? "" : "opacity-0"}`} style={{ background }} aria-hidden />
        ))}
        <div className="absolute inset-0 transition-transform duration-[180ms]" style={{ transform: `translateY(${shift * ROW}%)` }} aria-hidden>
          {Array.from({ length: WIEZA_LEVELS / STAGE }, (_, i) => (i + 1) * STAGE).map((n) => (
            <span key={n} className="absolute inset-x-0 border-t border-dashed border-fg-subtle" style={{ bottom: `${(n + 1) * ROW}%`, borderColor: tower.height >= n ? color : undefined }}>
              {/* Numer znika, gdy wieża go mija: nad linią stoi wtedy ocena następnego piętra. */}
              {tower.height <= n && (
                <span
                  key={tower.height === n ? "done" : "ahead"}
                  className={`absolute bottom-1 left-3 font-mono text-[13px] leading-none font-semibold tabular-nums ${tower.height === n ? "origin-left animate-[stone-pop_0.35s_ease-out]" : "text-fg-muted"}`}
                  style={{ color: tower.height === n ? color : undefined }}
                >
                  {n}
                </span>
              )}
            </span>
          ))}
          <span className="absolute bg-fg-muted" style={block(0, WIEZA_BASE.left, WIEZA_BASE.width)} />
          {tower.blocks.map((b, i) => {
            const below = tower.blocks[i - 1] ?? WIEZA_BASE;
            // Osiada od dołu; poszerzony rozchodzi się z poprzedniej szerokości, ucięty nie rusza krawędzi, żeby było widać cięcie.
            const wide = tower.streaks[i] === 0 ? 1 : b.width > below.width ? below.width / b.width : 1.06;
            return (
              <span
                key={i}
                className={`absolute origin-bottom animate-[wieza-land_0.18s_var(--ease-settle)] ${i % 2 ? "opacity-80" : ""}`}
                style={{ ...block(i + 1, b.left, b.width), backgroundColor: color, "--wide": wide } as CSSProperties}
              />
            );
          })}
          {/* Fala idealnego trafienia: im dłuższa seria, tym więcej pięter obejmuje. */}
          {streak > 0 &&
            tower.blocks.slice(-Math.min(streak, VISIBLE)).reverse().map((b, i) => (
              <span
                key={`wave${level}-${i}`}
                className="absolute animate-[wieza-wave_0.4s_ease-out_both] bg-success"
                style={{ ...block(tower.height - i, b.left, b.width), animationDelay: `${i * WAVE_MS}ms` }}
              />
            ))}
          {cut && (
            <span
              key={`cut${level}`}
              className="absolute animate-[piece-fall_0.5s_ease-in_forwards] bg-warning"
              style={{ ...block(level, cut.left, cut.width), "--out": off < 0 ? -1 : 1 } as CSSProperties}
            />
          )}
          {missed && (
            <>
              {/* Luka między wieżą a klockiem. */}
              {Math.abs(off) > under.width && (
                <span
                  className="absolute border-x-2 border-b-2 border-warning-text"
                  style={{ ...block(level, off < 0 ? at + under.width : under.left + under.width, Math.abs(off) - under.width), height: `${ROW / 4}%` }}
                />
              )}
              <span
                className="absolute animate-[piece-fall_0.5s_ease-in_forwards] bg-warning"
                style={{ ...block(level, at, under.width), animationDelay: `${MISS_HOLD_MS}ms`, "--out": off < 0 ? -1 : 1 } as CSSProperties}
              />
            </>
          )}
          {level > 0 && (
            <span
              key={`note${level}`}
              className={`pointer-events-none absolute flex animate-[wieza-note_1.2s_ease-out_forwards] flex-col justify-center text-sm leading-tight font-bold whitespace-nowrap ${onLeft ? "items-end pr-2" : "items-start pl-2"} ${note.tone}`}
              style={{ bottom: `${level * ROW}%`, height: `${ROW}%`, ...(onLeft ? { right: `${(1 - roomLeft) * 100}%` } : { left: `${(1 - roomRight) * 100}%` }) }}
            >
              <span>{note.text}</span>
              {note.detail && <span className="font-mono text-xs tabular-nums">{note.detail}</span>}
            </span>
          )}
          {phase === "play" && (
            <span
              key={`move${level}`}
              ref={moving}
              className="absolute"
              style={{ ...block(level + 1, wiezaLeft(view.sides[level], level, tower.width, 0), tower.width), backgroundColor: color }}
            />
          )}
        </div>
      </div>
      <p className="text-center text-sm text-fg-muted">{WIEZA_GROW_FROM} idealne z rzędu poszerzają klocek.</p>
    </section>
  );
}

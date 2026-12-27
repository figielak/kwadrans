import {
  createSloikJar,
  dropSloikFruit,
  isSloikSettled,
  type LobbyPlayer,
  SLOIK_DROP_Y,
  SLOIK_JAR_WIDTH,
  SLOIK_MAX_TICKS,
  SLOIK_MIN_GAP,
  SLOIK_OVERFLOW,
  SLOIK_QUEUE_LENGTH,
  SLOIK_RADII,
  SLOIK_TICKS_PER_SECOND,
  SLOIK_WALL_MS,
  type SloikBody,
  sloikClearHeight,
  type SloikDrop,
  type SloikView,
  stepSloik,
} from "@kwadrans/games";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { useLive } from "../live.ts";
import { formatBest, formatTie } from "../screens/format.ts";
import { Intro, Scores, Stats } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { SLOIK_FRUITS } from "./colors.ts";
import { type Drop as JuiceDrop, drawIcon, drawScene, fitCanvas, FRAME, inkOf, type Label } from "./sloikDraw.ts";

interface Props {
  view: SloikView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  onMove: (move: { type: "result"; drops: SloikDrop[] }) => void;
  onRound?: (msLeft: number | null) => void;
}

const TICK = 1000 / SLOIK_TICKS_PER_SECOND;
/** Dłuższa przerwa między klatkami (zwis, ukryta karta) nie jest nadrabiana, tylko przepada. */
const MAX_FRAME_MS = 100;
/** Tyle widać pełny słoik, zanim pojawi się wynik. */
const OVER_MS = 1500;
const SQUASH_MS = 180;
const POP_MS = 220;
const JUICE_MS = 550;
const LABEL_MS = 1000;
const JOLT_MS = 180;
const MAX_JUICE = 90;
/** Od ananasa w górę połączenie szarpie słoikiem. */
const JOLT_KIND = 7;
const LAST_KIND = SLOIK_RADII.length - 1;

const reducedMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Podgląd na ekranie instrukcji: dwa jednakowe owoce, a po nich jeden większy. */
export function Preview() {
  const fruit = (kind: number) => ({ backgroundColor: SLOIK_FRUITS[kind].body });
  return (
    <span className="relative h-[82%] w-[38%] min-w-24 rounded-b-btn border-2 border-t-0 border-fg-muted">
      <span className="absolute bottom-0 left-0 size-9 rounded-full" style={fruit(5)} />
      <span className="absolute right-0 bottom-0 size-7 rounded-full" style={fruit(2)} />
      <span className="absolute bottom-8 left-3 size-6 animate-[preview-half_2.4s_linear_infinite] rounded-full" style={fruit(3)} />
      <span className="absolute bottom-7 left-9 size-6 animate-[preview-half_2.4s_linear_infinite] rounded-full" style={fruit(3)} />
      <span className="absolute bottom-7 left-5 size-9 animate-[preview-half_2.4s_linear_-1.2s_infinite] rounded-full opacity-0" style={fruit(4)} />
    </span>
  );
}

/** Płótno, które rysuje się od nowa przy zmianie rozmiaru albo `deps`. */
function useCanvas(draw: (canvas: HTMLCanvasElement, c: CanvasRenderingContext2D) => void, deps: unknown[]) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    const c = canvas?.getContext("2d");
    if (!canvas || !c) return;
    const watch = new ResizeObserver(() => {
      fitCanvas(canvas);
      // Odmontowywany element dostaje na chwilę rozmiar 0, a z pustego płótna nie da się kopiować.
      if (canvas.width && canvas.height) draw(canvas, c);
    });
    watch.observe(canvas);
    return () => watch.disconnect();
  }, deps);
  return ref;
}

function FruitIcon({ kind }: { kind: number }) {
  const ref = useCanvas((_, c) => drawIcon(c, kind), [kind]);
  return <canvas ref={ref} className="-my-1 size-7.5" role="img" aria-label={kind ? formatTie("sloik", kind) ?? undefined : "wiśnia"} />;
}

/** Słoik na koniec próby, z zapisanych położeń. */
function FinalJar({ bodies, className }: { bodies: SloikBody[]; className: string }) {
  const ref = useCanvas((canvas, c) => drawScene(c, { fruits: bodies.map(([kind, x, y, angle]) => ({ kind, x, y, angle })) }, inkOf(canvas)), [bodies]);
  return <canvas ref={ref} className={className} style={{ aspectRatio: `${FRAME.width} / ${FRAME.height}` }} aria-hidden />;
}

interface Hud {
  score: number;
  used: number;
}

function Play({ queue: received, color, onScore, onRound, onEnd }: { queue: number[]; color?: string; onScore: (score: number) => void; onRound?: Props["onRound"]; onEnd: (drops: SloikDrop[]) => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // Każda wiadomość z serwera (np. cudzy wynik) niesie nową kopię tej samej kolejki. Bez zapamiętania zaczynałaby słoik od nowa.
  const [queue] = useState(received);
  const [hud, setHud] = useState<Hud>({ score: 0, used: 0 });
  const [ended, setEnded] = useState<string | null>(null);
  /** Palec: gdzie celuje i czy puścił, a zrzut czeka na odstęp. Pętla gry czyta to bez stanu Reacta. */
  const hand = useRef<{ x: number; down: boolean; release: number | null }>({ x: SLOIK_JAR_WIDTH / 2, down: false, release: null });
  const calls = useRef({ onScore, onRound, onEnd });
  calls.current = { onScore, onRound, onEnd };

  useEffect(() => {
    const canvas = canvasRef.current;
    const c = canvas?.getContext("2d");
    if (!canvas || !c) return;
    const ink = inkOf(canvas, color);
    const resize = new ResizeObserver(() => fitCanvas(canvas));
    resize.observe(canvas);
    fitCanvas(canvas);

    const jar = createSloikJar();
    const drops: SloikDrop[] = [];
    // Efekty czytają zdarzenia symulacji i nigdy jej nie zmieniają.
    const hits = new Map<number, { at: number; amount: number }>();
    const pops = new Map<number, number>();
    let juice: (JuiceDrop & { vx: number; vy: number })[] = [];
    let labels: (Label & { at: number })[] = [];
    let joltAt = -JOLT_MS;
    /** Pierwszy arbuz próby ma własny napis i pełny wybuch soku. */
    let grown = false;
    let rest = 0;
    let last = performance.now();
    let seconds = -1;
    let shown = { score: 0, used: 0 };
    let done = false;
    let raf = 0;
    let after: ReturnType<typeof setTimeout> | undefined;
    hand.current = { x: SLOIK_JAR_WIDTH / 2, down: false, release: null };

    const clamp = (x: number, kind: number) => Math.min(SLOIK_JAR_WIDTH - SLOIK_RADII[kind], Math.max(SLOIK_RADII[kind], x));
    const ready = () => drops.length < queue.length && (drops.length === 0 || jar.tick - drops[drops.length - 1][1] >= SLOIK_MIN_GAP);

    function finish(reason: string) {
      if (done) return;
      done = true;
      setEnded(reason);
      if (jar.over) navigator.vibrate?.(VIBRATE.mistake);
      after = setTimeout(() => calls.current.onEnd(drops), OVER_MS);
    }

    function react(now: number) {
      for (const e of jar.events) {
        if (e.type === "hit") {
          const amount = Math.min(0.2, e.speed / 1600);
          if ((hits.get(e.id)?.amount ?? 0) <= amount) hits.set(e.id, { at: now, amount });
          continue;
        }
        pops.set(e.id, now);
        const size = Math.min(11, 5 + e.kind * 0.35 + e.chain * 0.8);
        labels.push({ x: Math.min(88, Math.max(12, e.x)), y: e.y + 3, text: e.chain > 1 ? `+${e.points} ×${e.chain}` : `+${e.points}`, size, life: 1, at: now });
        const first = e.kind === LAST_KIND && !grown;
        if (first) {
          grown = true;
          labels.push({ x: 50, y: 100, text: "Arbuz!", size: 15, life: 1, at: now });
        }
        if (reducedMotion) continue;
        if (e.kind >= JOLT_KIND) joltAt = now;
        const count = Math.min(MAX_JUICE - juice.length, first ? MAX_JUICE : 6 + e.kind);
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + e.x;
          const speed = 25 + ((i * 7) % 5) * 9;
          juice.push({ x: e.x, y: e.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed + 20, r: 0.8 + (i % 3) * 0.5, kind: e.kind - 1, life: 1 });
        }
      }
    }

    function draw(now: number, dt: number) {
      const part = rest / TICK;
      const fruits = Array.from({ length: jar.n }, (_, i) => {
        const hit = reducedMotion ? undefined : hits.get(jar.id[i]);
        const t = hit ? (now - hit.at) / SQUASH_MS : 1;
        const pop = reducedMotion ? 1 : Math.min(1, (now - (pops.get(jar.id[i]) ?? -POP_MS)) / POP_MS);
        return {
          kind: jar.kind[i],
          x: jar.px[i] + (jar.x[i] - jar.px[i]) * part,
          y: jar.py[i] + (jar.y[i] - jar.py[i]) * part,
          angle: jar.angle[i],
          r: jar.r[i] * (1 + 0.12 * Math.sin(Math.PI * pop)),
          squash: hit && t < 1 ? hit.amount * Math.sin(Math.PI * t) : 0,
        };
      });
      for (const drop of juice) {
        drop.x += (drop.vx * dt) / 1000;
        drop.y += (drop.vy * dt) / 1000;
        drop.vy -= (160 * dt) / 1000;
        drop.life -= dt / JUICE_MS;
      }
      juice = juice.filter((d) => d.life > 0);
      labels = labels.filter((l) => now - l.at < LABEL_MS);
      for (const l of labels) {
        l.life = 1 - (now - l.at) / LABEL_MS;
        if (!reducedMotion) l.y += (9 * dt) / 1000;
      }
      let above = 0;
      for (let i = 0; i < jar.n; i++) above = Math.max(above, jar.above[i]);
      const kind = queue[drops.length];
      const x = kind === undefined ? 0 : clamp(hand.current.release ?? hand.current.x, kind);
      const jolt = (now - joltAt) / JOLT_MS;
      drawScene(
        c!,
        {
          fruits,
          drops: juice,
          labels,
          jolt: jolt < 1 ? Math.sin(jolt * Math.PI * 3) * (1 - jolt) : 0,
          danger: above > 10 ? above / SLOIK_OVERFLOW : 0,
          hanging: done || kind === undefined ? undefined : { kind, x, y: SLOIK_DROP_Y, angle: 0, floor: sloikClearHeight(jar, x, SLOIK_RADII[kind], SLOIK_RADII[kind]), ready: ready() },
        },
        ink,
      );
    }

    raf = requestAnimationFrame(function frame(now) {
      const dt = Math.min(MAX_FRAME_MS, Math.max(0, now - last));
      last = now;
      if (!done) rest += dt;
      while (rest >= TICK && !done) {
        rest -= TICK;
        if (hand.current.release !== null && ready()) {
          const kind = queue[drops.length];
          const x = Math.round(clamp(hand.current.release, kind) * 10);
          drops.push([x, jar.tick]);
          dropSloikFruit(jar, kind, x);
          hand.current.release = null;
        }
        stepSloik(jar);
        react(now);
        if (jar.over) finish("Słoik się przepełnił");
        else if (jar.tick >= SLOIK_MAX_TICKS) finish("Koniec czasu");
        else if (drops.length === queue.length && isSloikSettled(jar)) finish("Wszystkie owoce w słoiku!");
      }
      if (canvas.width && canvas.height) draw(now, dt);
      if (shown.score !== jar.score || shown.used !== drops.length) {
        shown = { score: jar.score, used: drops.length };
        setHud(shown);
        calls.current.onScore(jar.score);
      }
      const left = Math.ceil((SLOIK_MAX_TICKS - jar.tick) / SLOIK_TICKS_PER_SECOND);
      if (left !== seconds && !done) {
        seconds = left;
        calls.current.onRound?.(left * 1000);
      }
      raf = requestAnimationFrame(frame);
    });
    // Ukryta karta nie rysuje klatek, a limit platformy biegnie: oddajemy to, co jest, zanim wpisze zero.
    const wall = setTimeout(() => finish("Koniec czasu"), SLOIK_WALL_MS);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(wall);
      clearTimeout(after);
      resize.disconnect();
      calls.current.onRound?.(null);
    };
  }, []);

  function aim(e: PointerEvent<HTMLElement>) {
    const box = canvasRef.current!.getBoundingClientRect();
    hand.current.x = FRAME.left + ((e.clientX - box.left) / box.width) * FRAME.width;
  }

  const next = queue[hud.used + 1];
  return (
    <section className="flex flex-col gap-2">
      <Stats
        items={[
          { label: "Punkty", value: hud.score },
          { label: "Zostało", value: SLOIK_QUEUE_LENGTH - hud.used },
          { label: "Następny", value: next === undefined ? "brak" : <FruitIcon kind={next} /> },
        ]}
      />
      <div
        className="tile relative flex touch-none justify-center p-2 select-none"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          hand.current.down = true;
          aim(e);
        }}
        onPointerMove={(e) => hand.current.down && aim(e)}
        onPointerUp={(e) => {
          if (!hand.current.down) return;
          aim(e);
          hand.current.down = false;
          hand.current.release = hand.current.x;
        }}
        onPointerCancel={() => (hand.current.down = false)}
      >
        <canvas ref={canvasRef} className="w-full max-w-[calc((var(--view-h)-17.75rem)*0.7)] font-mono tabular-nums" style={{ aspectRatio: `${FRAME.width} / ${FRAME.height}` }} role="img" aria-label="Słoik z owocami" />
        {ended && (
          <p className="absolute inset-x-4 top-[38%] rounded-card bg-bg/85 p-3 text-center text-lg font-bold" role="status">
            {ended}
          </p>
        )}
      </div>
    </section>
  );
}

export function Sloik({ view, me, players, ranking, onMove, onRound }: Props) {
  const playing = view.players.includes(me) && !(me in view.results);
  const [phase, setPhase] = useState<"intro" | "play" | "sent">("intro");
  const [score, setScore] = useState(0);
  useLive(score);
  const color = players.find((p) => p.id === me)?.color;

  if (!playing || phase === "sent") {
    const order = ranking ?? view.players;
    const person = (id: string) => players.find((p) => p.id === id);
    const rows = order.map((id) => {
      const r = view.results[id];
      return { id, nick: person(id)?.nick ?? "Gracz", color: person(id)?.color, me: id === me, score: r ? `${formatBest("sloik", r.score)}${r.top ? ` (${formatTie("sloik", r.top)})` : ""}` : null };
    });
    // Własny słoik duży, reszta małe; obserwator i rekordowa partia dostają na górze pierwszego z listy.
    const done = order.filter((id) => id in view.results);
    const main = done.includes(me) ? me : done[0];
    return (
      <>
        {main && <FinalJar bodies={view.results[main].bodies} className="mx-auto h-[clamp(9rem,calc(var(--view-h)-29.75rem),18rem)]" />}
        <Scores rows={rows} />
        {done.length > 1 && (
          <ul className="grid grid-cols-3 gap-2">
            {done
              .filter((id) => id !== main)
              .map((id) => (
                <li key={id} className="tile min-w-0 p-2">
                  <FinalJar bodies={view.results[id].bodies} className="w-full" />
                  <p className="truncate text-center text-sm font-semibold" style={{ color: person(id)?.color }}>
                    {person(id)?.nick ?? "Gracz"}
                  </p>
                </li>
              ))}
          </ul>
        )}
      </>
    );
  }

  if (phase === "intro") {
    return (
      <Intro
        preview={<Preview />}
        time={`${SLOIK_QUEUE_LENGTH} owoców, najwyżej 5 minut`}
        task="Przeciągnij i puść owoc. Dwa jednakowe łączą się w większy"
        score="Im większe połączysz, tym więcej punktów. Pełny słoik kończy grę"
        onStart={() => setPhase("play")}
      />
    );
  }

  return (
    <Play
      queue={view.queue}
      color={color}
      onScore={setScore}
      onRound={onRound}
      onEnd={(drops) => {
        setPhase("sent");
        onMove({ type: "result", drops });
      }}
    />
  );
}

import {
  createRng,
  createWyscigRun,
  createWyscigTrack,
  PLAYER_COLORS,
  replayWyscigRun,
  shuffle,
  stepWyscigRun,
  WYSCIG_FINALS,
  WYSCIG_RUN_TICKS,
  WYSCIG_STUN,
  WYSCIG_TICKS_PER_SECOND,
  type WyscigCourse,
  wyscigCourseOf,
  type WyscigZone,
} from "@kwadrans/games";
import { type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { decimal, Screen, StickyBar, TimePill } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { fitCanvas } from "./sloikDraw.ts";
import { botTrace, LEVELS } from "./wyscigBots.ts";
import { type Chicken, drawScene, type Feather, themeOf } from "./wyscigDraw.ts";
import { closeCall, FLY_TICKS, newTrace, poseAt, record, type Trace } from "./wyscigShow.ts";

// Bieg Wyścigu kurczaków z botami, tylko pod /dev/kurczaki w trybie dev (faza 29, do decyzji w 29-06).

const TICK = 1000 / WYSCIG_TICKS_PER_SECOND;
/** Dłuższa przerwa między klatkami (zwis, ukryta karta) nie jest nadrabiana, tylko przepada. */
const MAX_FRAME_MS = 100;
const COUNT_TICKS = 3 * WYSCIG_TICKS_PER_SECOND;
/** Tyle widać siebie za metą, zanim pojawi się wynik. */
const DONE_MS = 1100;
const LABEL_MS = 900;
const FEATHER_MS = 900;
const FEATHERS = 14;
const JOLT_MS = 200;
const HEATS = 5;

const reducedMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Co mnie trafiło, jednym słowem. */
const HIT_WORD: Record<WyscigZone["kind"], string> = { hammer: "Młot!", gate: "Bramka!", road: "Auto!", bigHammer: "Wielki młot!", bigGate: "Brama!", highway: "Ciężarówka!" };

/** Tory rywali; mój jest pośrodku. */
const LANES = [-2.7, -1.85, -1, 1, 1.85];
const ME = PLAYER_COLORS[1];
const BOTS = [
  { nick: "Ala", color: PLAYER_COLORS[0], level: LEVELS.good },
  { nick: "Bartek", color: PLAYER_COLORS[2], level: LEVELS.average },
  { nick: "Celina", color: PLAYER_COLORS[3], level: LEVELS.average },
  { nick: "Darek", color: PLAYER_COLORS[4], level: LEVELS.average },
  { nick: "Ela", color: PLAYER_COLORS[5], level: LEVELS.weak },
];

interface Row {
  nick: string;
  color: string;
  me: boolean;
  finish: number | null;
  x: number;
}

const byResult = (a: Row, b: Row) => (a.finish ?? Infinity) - (b.finish ?? Infinity) || b.x - a.x;
const seconds = (ticks: number) => `${decimal(ticks / WYSCIG_TICKS_PER_SECOND, 2)} s`;

function Run({ course, bots, onDone }: { course: WyscigCourse; bots: Trace[]; onDone: (me: Trace) => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const finger = useRef<number | null>(null);
  const hold = useRef(false);
  const [left, setLeft] = useState(COUNT_TICKS / WYSCIG_TICKS_PER_SECOND + WYSCIG_RUN_TICKS / WYSCIG_TICKS_PER_SECOND);
  const [ended, setEnded] = useState<string | null>(null);
  const done = useRef(onDone);
  done.current = onDone;

  const release = () => {
    finger.current = null;
    hold.current = false;
  };

  // Utrata karty, okna albo palca zawsze puszcza; spacja działa jak palec.
  useEffect(() => {
    const space = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      e.preventDefault();
      if (e.type === "keyup") release();
      else if (!e.repeat && finger.current === null) hold.current = true;
    };
    const hidden = () => document.hidden && release();
    window.addEventListener("keydown", space);
    window.addEventListener("keyup", space);
    window.addEventListener("blur", release);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("keydown", space);
      window.removeEventListener("keyup", space);
      window.removeEventListener("blur", release);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const c = canvas?.getContext("2d");
    if (!canvas || !c) return;
    const theme = themeOf(canvas);
    const watch = new ResizeObserver(() => fitCanvas(canvas));
    watch.observe(canvas);
    fitCanvas(canvas);

    const run = createWyscigRun(course);
    const me = newTrace();
    const input: number[] = [];
    const finalAt = Math.min(...course.zones.filter((z) => z.kind === "bigHammer" || z.kind === "bigGate" || z.kind === "highway").map((z) => z.at)) / 1000 - 60;
    let applied = false;
    /** Zegar świata w tyknięciach: od -180 przez odliczanie, biegnie także po mojej mecie. */
    let clock = -COUNT_TICKS;
    let rest = 0;
    let last = performance.now();
    let shown = -1;
    let over = false;
    let dim = 0;
    let raf = 0;
    let after: ReturnType<typeof setTimeout> | undefined;
    let feathers: (Feather & { vx: number; vy: number; spin: number })[] = [];
    /** `x: null` jedzie przed moim kurczakiem. */
    let labels: { text: string; x: number | null; at: number }[] = [];
    let joltAt = -JOLT_MS;

    function finish() {
      over = true;
      // Serwer policzy ten sam bieg z listy; różnica znaczyłaby błąd w kroku albo w zapisie palca.
      const again = replayWyscigRun(course, input);
      if (again.finish !== run.finish || again.x !== run.x || again.hits !== run.hits) console.error("Bieg z zapisu palca różni się od biegu na ekranie", again, run);
      setEnded(run.finish === null ? "Koniec czasu" : "Meta!");
      after = setTimeout(() => done.current(me), DONE_MS);
    }

    function tick(now: number) {
      clock++;
      if (clock <= 0 || over) return;
      if (hold.current !== applied) {
        applied = hold.current;
        input.push(run.tick);
      }
      const before = run.x;
      stepWyscigRun(run, applied);
      record(me, run, before);
      const hit = me.hits.at(-1);
      if (hit?.tick === run.tick) {
        navigator.vibrate?.(VIBRATE.mistake);
        const zone = course.zones.find((z) => z.at - z.knock === hit.to)!;
        labels.push({ text: HIT_WORD[zone.kind], x: before / 1000 + 12, at: now });
        if (!reducedMotion) {
          joltAt = now;
          for (let i = 0; i < FEATHERS; i++) {
            const a = (i / FEATHERS) * Math.PI * 2;
            const speed = 14 + ((i * 7) % 5) * 5;
            feathers.push({ x: 0, y: before / 1000, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, angle: a, spin: i % 2 ? 5 : -5, life: 1, color: ME });
          }
        }
      } else if (closeCall(course.zones, before, run.x, run.tick - 1)) labels.push({ text: "Na styk!", x: null, at: now });
      if (run.finish !== null || run.tick >= WYSCIG_RUN_TICKS) finish();
    }

    /** Kurczak w chwili `time`; otrzepuje się po locie do końca ogłuszenia. */
    function chicken(trace: Trace, time: number, lane: number, color: string, mine: boolean): Chicken {
      const pose = poseAt(trace, time);
      const hit = trace.hits.findLast((h) => h.tick <= time);
      const shaking = hit && !reducedMotion ? 1 - (time - hit.tick - FLY_TICKS) / (WYSCIG_STUN - FLY_TICKS) : 0;
      return { x: pose.x / 1000, v: pose.v, fly: pose.fly, lane, color, me: mine, shake: shaking > 0 && shaking <= 1 ? shaking : 0 };
    }

    raf = requestAnimationFrame(function frame(now) {
      const dt = Math.min(MAX_FRAME_MS, Math.max(0, now - last));
      last = now;
      rest += dt;
      while (rest >= TICK) {
        rest -= TICK;
        tick(now);
      }
      // Rysujemy o tyknięcie wstecz, płynnie między dwoma policzonymi.
      const time = clock - 1 + rest / TICK;
      const mine = chicken(me, time, 0, ME, true);
      for (const p of feathers) {
        p.x += (p.vx * dt) / 1000;
        p.y += (p.vy * dt) / 1000;
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.angle += (p.spin * dt) / 1000;
        p.life -= dt / FEATHER_MS;
      }
      feathers = feathers.filter((p) => p.life > 0);
      labels = labels.filter((l) => now - l.at < LABEL_MS);
      dim += ((mine.x > finalAt && !over ? 1 : 0) - dim) * Math.min(1, dt / 250);
      const jolt = (now - joltAt) / JOLT_MS;
      if (canvas.width && canvas.height) {
        drawScene(
          canvas,
          c,
          {
            course,
            // Położenie po tyknięciu t pasuje do strefy z tyknięcia t, stąd jedno wstecz.
            time: time - 1,
            camera: mine.x,
            chickens: [...bots.map((b, i) => chicken(b, time, LANES[i], BOTS[i].color, false)), mine],
            feathers,
            labels: labels.map((l) => ({ text: l.text, x: l.x ?? mine.x + 12, life: 1 - (now - l.at) / LABEL_MS })),
            jolt: jolt < 1 ? Math.sin(jolt * Math.PI * 3) * (1 - jolt) * 1.2 : 0,
            dim,
            finalAt,
          },
          theme,
        );
      }
      const whole = Math.ceil((WYSCIG_RUN_TICKS - Math.max(clock, -COUNT_TICKS)) / WYSCIG_TICKS_PER_SECOND);
      if (whole !== shown && !over) {
        shown = whole;
        setLeft(Math.max(0, whole));
      }
      raf = requestAnimationFrame(frame);
    });
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(after);
      watch.disconnect();
    };
  }, []);

  const total = WYSCIG_RUN_TICKS / WYSCIG_TICKS_PER_SECOND;
  const count = left - total;
  const drop = (e: PointerEvent) => finger.current === e.pointerId && release();
  return (
    <>
      <div className="absolute top-6 right-4">
        <TimePill seconds={Math.min(total, left)} />
      </div>
      <div
        className="relative min-h-0 grow touch-none overflow-hidden rounded-tile select-none [-webkit-touch-callout:none]"
        role="application"
        aria-label="Tor: przytrzymaj, żeby biec, puść, żeby stanąć"
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (finger.current !== null || (e.pointerType === "mouse" && e.button !== 0)) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          finger.current = e.pointerId;
          hold.current = true;
        }}
        onPointerUp={drop}
        onPointerCancel={drop}
        onLostPointerCapture={drop}
      >
        <canvas ref={canvasRef} className="absolute inset-0 size-full" aria-hidden />
        {count > 0 && (
          <div className="pointer-events-none absolute inset-x-0 top-[22%] text-center" role="status">
            <p key={count} className="intro-count font-mono text-7xl font-bold tabular-nums">
              {count}
            </p>
            <p className="mx-auto mt-4 w-fit rounded-full bg-bg px-4 py-2 font-bold">Trzymaj: biegnie. Puść: staje</p>
          </div>
        )}
        {ended && (
          <p className="pointer-events-none absolute inset-x-0 top-[22%] mx-auto w-fit animate-[stone-pop_0.35s_ease-out] rounded-full bg-bg px-5 py-2 text-3xl font-extrabold" role="status">
            {ended}
          </p>
        )}
      </div>
    </>
  );
}

/** `?seed=` powtarza te same tory przy każdym wejściu na stronę. */
const firstSeed = () => Number(new URLSearchParams(location.search).get("seed")) || Math.floor(Math.random() * 1e9);

export function WyscigKurczakow() {
  const [seed] = useState(firstSeed);
  const [game, setGame] = useState(0);
  const [result, setResult] = useState<Trace | null>(null);
  const heat = (game % HEATS) + 1;
  const { course, bots } = useMemo(() => {
    const rng = createRng(seed + game);
    const final = shuffle(Object.keys(WYSCIG_FINALS), createRng(seed + Math.floor(game / 3)))[game % 3];
    const course = wyscigCourseOf(createWyscigTrack(rng, heat, final));
    return { course, bots: BOTS.map((b) => botTrace(course, b.level, rng)) };
  }, [seed, game]);

  const rows: Row[] = result
    ? [...bots.map((t, i) => ({ nick: BOTS[i].nick, color: BOTS[i].color as string, me: false, trace: t })), { nick: "Ty", color: ME as string, me: true, trace: result }]
        .map(({ trace, ...who }) => ({ ...who, finish: trace.finish, x: trace.xs.at(-1)! }))
        .sort(byResult)
    : [];
  const place = rows.findIndex((r) => r.me) + 1;

  return (
    <Screen dropped={false} glow={ME}>
      {/* Tor nie może urosnąć ponad ekran, więc kolumna ma stałą wysokość. */}
      <div className={`flex flex-col gap-3.5 ${result ? "grow" : "h-[calc(100dvh-3rem)]"}`}>
        <header className="flex min-h-10 items-center">
          <h1 className="text-lg font-bold">
            Gonitwa <span className="font-mono tabular-nums">{heat}/{HEATS}</span>
          </h1>
        </header>
        {result ? (
          <section className="flex grow flex-col gap-3.5" aria-live="polite">
            <h2 className="screen-title">{result.finish === null ? "Koniec czasu" : "Meta!"} {place}. miejsce</h2>
            <ol className="tile flex flex-col gap-1 p-3">
              {rows.map((r, i) => (
                <li key={r.nick} className={`flex min-h-11 items-center gap-3 rounded-chip px-3 ${r.me ? "bg-raised font-bold" : ""}`}>
                  <span className="w-6 font-mono tabular-nums">{i + 1}.</span>
                  <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: r.color }} aria-hidden />
                  <span className="grow truncate">{r.nick}</span>
                  <span className="font-mono text-sm tabular-nums">{r.finish === null ? `${Math.floor((100 * r.x) / course.length)}% toru` : seconds(r.finish)}</span>
                </li>
              ))}
            </ol>
            <p className="text-fg-muted">
              Trafienia: <span className="font-mono tabular-nums">{result.hits.length}</span>
            </p>
          </section>
        ) : (
          <Run key={game} course={course} bots={bots} onDone={setResult} />
        )}
      </div>
      {result && (
        <StickyBar>
          <button
            type="button"
            className="btn btn-player w-full"
            style={{ backgroundColor: ME }}
            onClick={() => {
              setResult(null);
              setGame(game + 1);
            }}
          >
            Jeszcze raz
          </button>
        </StickyBar>
      )}
    </Screen>
  );
}

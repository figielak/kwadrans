import {
  createRng,
  createWyscigRun,
  createWyscigTrack,
  PLAYER_COLORS,
  replayWyscigRun,
  stepWyscigRun,
  WYSCIG_MAX_STREAK,
  WYSCIG_RUN_TICKS,
  WYSCIG_STUN,
  WYSCIG_TICKS_PER_SECOND,
  type WyscigCourse,
  wyscigCourseOf,
  type WyscigHitKind,
  wyscigJumpLength,
} from "@kwadrans/games";
import { type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { decimal, Screen, StickyBar, TimePill } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { fitCanvas } from "./sloikDraw.ts";
import { botTrace, LEVELS } from "./wyscigBots.ts";
import { WYSCIG as K } from "./colors.ts";
import { type Chicken, drawScene, type Particle, themeOf } from "./wyscigDraw.ts";
import { FLY_TICKS, newTrace, placesAt, poseAt, record, type Trace } from "./wyscigShow.ts";

// Bieg Wyścigu kurczaków z botami, tylko pod /dev/kurczaki w trybie dev (faza 29, do decyzji w 29-06).

const TICK = 1000 / WYSCIG_TICKS_PER_SECOND;
/** Dłuższa przerwa między klatkami (zwis, ukryta karta) nie jest nadrabiana, tylko przepada. */
const MAX_FRAME_MS = 100;
const COUNT_TICKS = 3 * WYSCIG_TICKS_PER_SECOND;
/** Tyle widać siebie za metą, zanim pojawi się wynik. */
const DONE_MS = 1100;
const LABEL_MS = 900;
const PARTICLE_MS = 700;
const MAX_PARTICLES = 140;
/** Drgnięcie obrazu gaśnie w tyle ms, przybliżenie po czystym lądowaniu też. */
const JOLT_MS = 320;
const PUNCH_MS = 220;
/** Wpadka zatrzymuje obraz na tyle tyknięć. Bieg i palec idą dalej, a obraz potem dogania. */
const FREEZE_TICKS = 5;
/** Tyle j. przewagi trzeba, żeby wyprzedzenie się liczyło; mniejsze różnice migałyby. */
const PASS = 3;
const HEATS = 5;

const reducedMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

const HIT_WORD: Record<WyscigHitKind, string> = { water: "Plusk!", fence: "Płotek!", hammer: "Młot!", bridge: "W przepaść!" };
const cleanWord = (streak: number) => (streak >= WYSCIG_MAX_STREAK ? "Pełny zryw!" : streak > 1 ? `Czysto! ×${streak}` : "Czysto!");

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
  /** Stuknięcie krótsze niż klatka też ma być skokiem. */
  const tapped = useRef(false);
  const [left, setLeft] = useState(COUNT_TICKS / WYSCIG_TICKS_PER_SECOND + WYSCIG_RUN_TICKS / WYSCIG_TICKS_PER_SECOND);
  const [hud, setHud] = useState({ place: 1, streak: 0 });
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
      else if (!e.repeat && finger.current === null) hold.current = tapped.current = true;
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
    const finalAt = course.bridge!.from / 1000;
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
    let particles: (Particle & { vx: number; vy: number; spin: number })[] = [];
    /** `x: null` jedzie przed moim kurczakiem, `lead` ustala, o ile. */
    let labels: { text: string; x: number | null; lead: number; size: number; at: number }[] = [];
    let joltAt = -JOLT_MS;
    let punchAt = -PUNCH_MS;
    /** O ile tyknięć obraz jest za biegiem po zatrzymaniu. */
    let lag = 0;
    let freeze = 0;
    let shownHud = { place: 1, streak: 0 };
    let warned = false;
    const everyone = [...bots, me];
    const ahead = bots.map(() => false);
    const rivalHits = bots.map(() => 0);

    /** Rozbryzg z jednego miejsca; `lane` w jednostkach od środka toru. */
    function burst(count: number, x: number, y: number, color: string, speed: number, size = 1) {
      if (reducedMotion) return;
      for (let i = 0; i < count && particles.length < MAX_PARTICLES; i++) {
        const a = (i / count) * Math.PI * 2 + y;
        const v = speed * (0.6 + ((i * 7) % 5) * 0.16);
        particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, angle: a, spin: i % 2 ? 5 : -5, life: 1, color, size });
      }
    }
    const say = (now: number, text: string, x: number | null, size = 8, lead = 13) => {
      labels = labels.filter((l) => l.lead !== lead || l.x !== null || x !== null);
      labels.push({ text, x, lead, size, at: now });
    };

    function finish() {
      over = true;
      // Serwer policzy ten sam bieg z listy; różnica znaczyłaby błąd w kroku albo w zapisie palca.
      const again = replayWyscigRun(course, input);
      if (again.finish !== run.finish || again.x !== run.x || again.hits !== run.hits) console.error("Bieg z zapisu palca różni się od biegu na ekranie", again, run);
      setEnded(run.finish === null ? "Koniec czasu" : "Meta!");
      after = setTimeout(() => done.current(me), DONE_MS);
    }

    /** Odstęp torów w jednostkach, jak w `drawChicken`. */
    const laneWidth = () => ((canvas!.width * 0.84 * 0.155) / canvas!.height) * 130;

    function tick(now: number) {
      clock++;
      if (clock <= 0 || over) return;
      // Stuknięcie, które zaczęło się i skończyło między tyknięciami, trwa jedno.
      const wanted = hold.current || tapped.current;
      tapped.current = false;
      if (wanted !== applied) {
        applied = wanted;
        input.push(run.tick);
      }
      const before = run.x;
      const front = run.front;
      stepWyscigRun(run, applied);
      record(me, run, before);
      const at = run.x / 1000;
      const e = run.event;
      if (e?.type === "hit") {
        navigator.vibrate?.(VIBRATE.mistake);
        const fell = e.kind === "bridge" && front !== null && before <= front + 1000;
        say(now, fell ? "Most runął!" : HIT_WORD[e.kind], before / 1000 + 12);
        burst(e.kind === "water" ? 26 : 16, 0, before / 1000, e.kind === "water" ? K.foam : ME, 26);
        if (e.kind === "water") burst(8, 0, before / 1000, ME, 16);
        if (!reducedMotion) {
          joltAt = now;
          freeze = FREEZE_TICKS;
        }
      } else if (e?.type === "clean" || (e?.type === "bounce" && e.clean)) {
        navigator.vibrate?.(VIBRATE.cup);
        say(now, e.type === "bounce" ? "W sam środek!" : cleanWord(run.streak), null, 7 + run.streak * 0.5);
        burst(8 + run.streak * 3, 0, at, run.streak >= WYSCIG_MAX_STREAK ? K.grain : theme.success, 18 + run.streak * 3, 0.9);
        if (!reducedMotion) punchAt = now;
      } else if (e?.type === "land" || e?.type === "bounce") burst(7, 0, at - 1.5, theme.fg, 9, 0.7);
      else if (e?.type === "grain") {
        burst(14, 0, at, K.grain, 20, 0.9);
        say(now, "Ziarno!", null, 6.5);
      } else if (e?.type === "jump") burst(5, 0, at - 2, theme.fg, 7, 0.6);
      if (!warned && run.front !== null) {
        warned = true;
        say(now, "Most się wali!", null, 9, 60);
      }

      // Wpadki rywali też widać, ale skromniej.
      bots.forEach((b, i) => {
        const hit = b.hits[rivalHits[i]];
        if (hit?.tick !== clock) return;
        rivalHits[i]++;
        if (Math.abs(hit.from / 1000 - at) < 100) burst(8, LANES[i] * laneWidth(), hit.from / 1000, hit.kind === "water" ? K.foam : BOTS[i].color, 14, 0.8);
      });
      const passed: string[] = [];
      bots.forEach((b, i) => {
        const gap = (run.x - b.xs[Math.min(b.xs.length - 1, clock)]) / 1000;
        if (gap > PASS && !ahead[i]) {
          ahead[i] = true;
          // Tuż po starcie wszyscy mijają się w tłumie.
          if (clock > 90) passed.push(BOTS[i].nick);
        } else if (gap < -PASS) ahead[i] = false;
      });
      if (passed.length) say(now, passed.length > 1 ? `${passed.length} naraz za tobą!` : `${passed[0]} za tobą!`, null, 6.5, 60);
      if (clock % 6 === 0 || e) {
        const next = { place: placesAt(everyone, clock).at(-1)!, streak: run.streak };
        if (next.place !== shownHud.place || next.streak !== shownHud.streak) {
          shownHud = next;
          setHud(next);
        }
      }
      if (run.finish !== null || run.tick >= WYSCIG_RUN_TICKS) finish();
    }

    /** Kurczak w chwili `time`; otrzepuje się po locie do końca ogłuszenia. */
    function chicken(trace: Trace, time: number, lane: number, who: { nick: string; color: string }, mine: boolean): Chicken {
      const pose = poseAt(trace, time);
      const hit = trace.hits.findLast((h) => h.tick <= time);
      const shaking = hit && !reducedMotion ? 1 - (time - hit.tick - FLY_TICKS) / (WYSCIG_STUN - FLY_TICKS) : 0;
      return { ...who, ...pose, x: pose.x / 1000, height: pose.height / 1000, lane, me: mine, shake: shaking > 0 && shaking <= 1 ? shaking : 0, time };
    }

    raf = requestAnimationFrame(function frame(now) {
      const dt = Math.min(MAX_FRAME_MS, Math.max(0, now - last));
      last = now;
      rest += dt;
      while (rest >= TICK) {
        rest -= TICK;
        tick(now);
      }
      // Zatrzymanie po wpadce: obraz stoi, a potem dogania bieg.
      const passedTicks = dt / TICK;
      if (freeze > 0) {
        lag += passedTicks;
        freeze -= passedTicks;
      } else lag = Math.max(0, lag - passedTicks * 0.35);
      // Rysujemy o tyknięcie wstecz, płynnie między dwoma policzonymi.
      const time = clock - 1 + rest / TICK - lag;
      const mine = chicken(me, time, 0, { nick: "Ty", color: ME }, true);
      for (const p of particles) {
        p.x += (p.vx * dt) / 1000;
        p.y += (p.vy * dt) / 1000;
        p.vx *= 0.95;
        p.vy *= 0.95;
        p.angle += (p.spin * dt) / 1000;
        p.life -= dt / PARTICLE_MS;
      }
      particles = particles.filter((p) => p.life > 0);
      labels = labels.filter((l) => now - l.at < LABEL_MS);
      dim += ((mine.x > finalAt && !over ? 1 : 0) - dim) * Math.min(1, dt / 250);
      const trauma = Math.max(0, 1 - (now - joltAt) / JOLT_MS) ** 2;
      const punch = Math.max(0, 1 - (now - punchAt) / PUNCH_MS);
      if (canvas.width && canvas.height) {
        drawScene(
          canvas,
          c,
          {
            course,
            // Położenie po tyknięciu t pasuje do przeszkód z tyknięcia t, stąd jedno wstecz.
            time: time - 1,
            camera: mine.x,
            chickens: [...bots.map((b, i) => chicken(b, time, LANES[i], BOTS[i], false)), mine],
            particles,
            labels: labels.map((l) => ({ text: l.text, x: l.x ?? mine.x + l.lead, size: l.size, life: 1 - (now - l.at) / LABEL_MS })),
            target: mine.charge > 0 ? mine.x + wyscigJumpLength(mine.charge) / 1000 : null,
            eaten: run.eaten,
            front: run.front,
            jolt: { x: Math.sin(now / 13) * trauma * 1.6, y: Math.sin(now / 17) * trauma * 2 },
            zoom: 1 + 0.035 * punch * punch,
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
      <div className="absolute top-6 right-4 flex items-center gap-3">
        {count <= 0 && (
          <p key={hud.place} className="animate-[stone-pop_0.35s_ease-out] font-mono text-xl font-bold tabular-nums" aria-label={`${hud.place}. miejsce`}>
            {hud.place}.
          </p>
        )}
        <TimePill seconds={Math.min(total, left)} />
      </div>
      <div
        className="relative min-h-0 grow touch-none overflow-hidden rounded-tile select-none [-webkit-touch-callout:none]"
        role="application"
        aria-label="Tor: przytrzymaj, żeby naładować skok, puść, żeby skoczyć"
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (finger.current !== null || (e.pointerType === "mouse" && e.button !== 0)) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          finger.current = e.pointerId;
          hold.current = tapped.current = true;
        }}
        onPointerUp={drop}
        onPointerCancel={drop}
        onLostPointerCapture={drop}
      >
        <canvas ref={canvasRef} className="absolute inset-0 size-full" aria-hidden />
        <div className="pointer-events-none absolute top-3 left-3 flex gap-1 rounded-full bg-bg/80 p-1.5" role="img" aria-label={`Zryw: ${hud.streak} z ${WYSCIG_MAX_STREAK}`}>
          {Array.from({ length: WYSCIG_MAX_STREAK }, (_, i) => (
            <span
              key={`${i}:${i < hud.streak}`}
              className={`h-2.5 w-5 rounded-full ${i < hud.streak ? "animate-[stone-pop_0.35s_ease-out]" : "bg-raised"}`}
              style={i < hud.streak ? { backgroundColor: ME } : undefined}
            />
          ))}
        </div>
        {count > 0 && (
          <div className="pointer-events-none absolute inset-x-0 top-[22%] text-center" role="status">
            <p key={count} className="intro-count font-mono text-7xl font-bold tabular-nums">
              {count}
            </p>
            <p className="mx-auto mt-4 w-fit rounded-full bg-bg px-4 py-2 font-bold">Trzymaj: ładujesz. Puść: skok</p>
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
    const course = wyscigCourseOf(createWyscigTrack(rng, heat));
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
              Wpadki: <span className="font-mono tabular-nums">{result.hits.length}</span>, najlepszy zryw: <span className="font-mono tabular-nums">{Math.max(...result.streaks)}</span>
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

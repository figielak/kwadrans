import {
  createWyscigRun,
  stepWyscigRun,
  WYSCIG_MAX_STREAK,
  WYSCIG_RUN_SECONDS,
  WYSCIG_RUN_TICKS,
  WYSCIG_STUN,
  WYSCIG_TICKS_PER_SECOND,
  type WyscigCourse,
  wyscigCourseOf,
  type WyscigHitKind,
  wyscigJumpLength,
  wyscigLiveValue,
  type WyscigMove,
  type WyscigView,
} from "@kwadrans/games";
import { type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { type LiveStore, useLive } from "../live.ts";
import { plural } from "../screens/format.ts";
import type { Person } from "../screens/left.ts";
import { waitingTitle } from "../screens/header.ts";
import { decimal, RoundTable, StickyBar, TrayNote, WaitingNote } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { WYSCIG as K } from "./colors.ts";
import { fitCanvas } from "./sloikDraw.ts";
import { type Chicken, drawScene, type Particle, themeOf } from "./wyscigDraw.ts";
import { createRivals, DELAY_MS, FLY_TICKS, livePlace, newTrace, type Pose, poseAt, record } from "./wyscigShow.ts";

interface Props {
  view: WyscigView;
  me: string;
  players: Person[];
  waitingFor: string[];
  dropped: boolean;
  /** Ile ms zostało do końca fazy w chwili ostatniej wiadomości. */
  msLeft: number | null;
  live: LiveStore;
  onMove: (move: WyscigMove) => void;
  /** Czas biegu do nagłówka zamiast limitu z zapasem na sieć. */
  onRound: (msLeft: number | null) => void;
  /** Wpadka w finale: przycisk reakcji podsuwa emotki. */
  onHighlight: () => void;
}

const TICK = 1000 / WYSCIG_TICKS_PER_SECOND;
const RUN_MS = WYSCIG_RUN_TICKS * TICK;
const COUNT_MS = 3000;
/** Tyle widać siebie za metą, zanim kamera ruszy za rywalami albo pojawi się tabela. */
const DONE_MS = 1200;
/** Dłużej niż tyle tyknięć naraz (ukryta karta, powrót po odświeżeniu) nadrabia się bez efektów. */
const QUIET_TICKS = 20;
const LIVE_TICKS = 30;
const RESEND_MS = 2000;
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
const DELAY_TICKS = Math.round(DELAY_MS / TICK);

const reducedMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Co mnie trafiło, jednym słowem. */
const HIT_WORD: Record<WyscigHitKind, string> = { water: "Plusk!", fence: "Płotek!", hammer: "Młot!", bridge: "W przepaść!" };
const cleanWord = (streak: number) => (streak >= WYSCIG_MAX_STREAK ? "Pełny zryw!" : streak > 1 ? `Czysto! ×${streak}` : "Czysto!");

/** Tory rywali; mój jest pośrodku. Obserwator widzi wszystkich równo. */
const LANES = [-1, 1, -1.85, 1.85, -2.7];
const WATCHER_LANES = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5];

const seconds = (ticks: number) => `${decimal(ticks / WYSCIG_TICKS_PER_SECOND, 2)} s`;

/** Bieg w pamięci karty: odświeżenie wraca do tej samej gonitwy z tym, co palec już zrobił. */
interface Saved {
  key: string;
  start: number;
  input: number[];
}
const slot = (me: string) => `wyscig:${me}`;
function load(me: string, key: string, msLeft: number | null): Saved {
  try {
    const saved = JSON.parse(sessionStorage.getItem(slot(me)) ?? "null") as Saved | null;
    if (saved?.key === key) return saved;
  } catch {
    // Uszkodzony wpis albo brak pamięci: bieg liczy się od nowa.
  }
  // Limit fazy to odliczanie, bieg i zapas na sieć; start liczony raz, od pierwszej wiadomości gonitwy.
  return { key, start: Date.now() + (msLeft ?? 0) - (WYSCIG_RUN_SECONDS * 1000 - COUNT_MS), input: [] };
}
function save(me: string, saved: Saved) {
  try {
    sessionStorage.setItem(slot(me), JSON.stringify(saved));
  } catch {
    // Bez pamięci karty odświeżenie po prostu straci zapis palca.
  }
}

function Race({ view, me, players, live, msLeft, onMove, onRound, onHighlight, onDone }: Props & { onDone: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const finger = useRef<number | null>(null);
  const hold = useRef(false);
  /** Stuknięcie krótsze niż klatka też ma być skokiem. */
  const tapped = useRef(false);
  const seated = view.players.includes(me);
  const [saved] = useState(() => load(me, `${view.nonce}:${view.heat}`, msLeft));
  const [count, setCount] = useState(() => Math.ceil((saved.start - Date.now()) / 1000));
  const [hud, setHud] = useState({ place: 1, streak: 0 });
  const [ended, setEnded] = useState<string | null>(null);
  const [position, setPosition] = useState(() => wyscigLiveValue(view.heat, 0));
  useLive(position);
  const latest = useRef({ view, players, onMove, onHighlight, onDone });
  latest.current = { view, players, onMove, onHighlight, onDone };

  const release = () => {
    finger.current = null;
    hold.current = false;
  };

  useEffect(() => {
    onRound(Math.max(0, saved.start + RUN_MS - Date.now()));
    return () => onRound(null);
  }, []);

  // Utrata karty, okna albo palca zawsze puszcza; spacja działa jak palec.
  useEffect(() => {
    if (!seated) return;
    const space = (e: KeyboardEvent) => {
      if (e.code !== "Space" || (e.target as HTMLElement).closest?.("button, input, [role=dialog]")) return;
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
  }, [seated]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const c = canvas?.getContext("2d");
    if (!canvas || !c) return;
    const theme = themeOf(canvas);
    const watch = new ResizeObserver(() => fitCanvas(canvas));
    watch.observe(canvas);
    fitCanvas(canvas);

    const { nonce, heat } = view;
    const course: WyscigCourse = wyscigCourseOf(view.track);
    const { start, input } = saved;
    /** To, co palec zrobił przed odświeżeniem: do tej chwili bieg idzie z zapisu, nie z palca. */
    const past = [...input];
    const until = (Date.now() - start) / TICK;
    const who = (id: string) => players.find((p) => p.id === id);
    const color = who(me)?.color ?? theme.fg;
    const others = view.players.filter((id) => id !== me);
    const crew = others.map((id, i) => ({ id, nick: who(id)?.nick ?? "Gracz", color: who(id)?.color ?? theme.fg, lane: seated ? LANES[i] : WATCHER_LANES[i] }));
    /** Kto wyszedł, znika z toru. Po powrocie ma nowe id i biegnie dopiero w następnej gonitwie. */
    const onTrack = (id: string) => latest.current.view.players.includes(id) && !latest.current.players.find((p) => p.id === id)?.left;
    const rivals = createRivals(course, heat, start);
    const hear = () => {
      const values = live.get();
      for (const { id } of crew) if (id in values) rivals.push(id, values[id], Date.now());
    };
    const unhear = live.subscribe(hear);
    hear();

    const run = createWyscigRun(course);
    const trace = newTrace();
    const finalAt = course.bridge!.from / 1000;
    let applied = false;
    /** Następne tyknięcie świata; ujemne w odliczaniu, biegnie także po mojej mecie. */
    let clock = Math.floor((Date.now() - start) / TICK);
    if (clock > 0) clock = 0;
    let last = performance.now();
    let counted = -1;
    // Obserwator i ktoś, kogo wynik serwer już ma, tylko patrzą.
    let over = !seated || me in view.results;
    let overAt = over ? -Infinity : Infinity;
    let dim = 0;
    let raf = 0;
    const timers: ReturnType<typeof setTimeout>[] = [];
    let particles: (Particle & { vx: number; vy: number; spin: number })[] = [];
    /** `x: null` jedzie przed moim kurczakiem, `lead` ustala, o ile. */
    let labels: { text: string; x: number | null; lead: number; size: number; at: number }[] = [];
    let joltAt = -JOLT_MS;
    let punchAt = -PUNCH_MS;
    /** O ile tyknięć obraz jest za biegiem po zatrzymaniu. */
    let lag = 0;
    let freeze = 0;
    /** Oglądanie rywali: przeszkody cofają się w czasie do ich spóźnionego obrazu. */
    let behind = over ? DELAY_TICKS : 0;
    let camera = 0;
    let shownHud = { place: 1, streak: 0 };
    let warned = false;
    const ahead = crew.map(() => false);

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
      overAt = performance.now();
      const move: WyscigMove = { type: "result", input, nonce, heat };
      const send = () => {
        const now = latest.current.view;
        if (now.heat !== heat || now.nonce !== nonce || me in now.results) return;
        latest.current.onMove(move);
        // Bez połączenia wiadomość przepada, więc powtarzamy, aż serwer ma wynik; drugi taki sam odrzuci.
        timers.push(setTimeout(send, RESEND_MS));
      };
      send();
      setPosition(wyscigLiveValue(heat, run.x));
      setEnded(run.finish === null ? "Koniec czasu" : "Meta!");
      timers.push(setTimeout(() => latest.current.onDone(), DONE_MS));
    }

    function tick(now: number, quiet: boolean) {
      clock++;
      if (clock <= 0 || over) return;
      const t = run.tick;
      let wanted: boolean;
      if (t < until) {
        wanted = applied !== (past[0] === t);
        if (past[0] === t) past.shift();
        applied = wanted;
      } else {
        // Stuknięcie, które zaczęło się i skończyło między tyknięciami, trwa jedno.
        wanted = hold.current || tapped.current;
        tapped.current = false;
        if (wanted !== applied) {
          applied = wanted;
          input.push(t);
          save(me, saved);
        }
      }
      const before = run.x;
      const front = run.front;
      stepWyscigRun(run, applied);
      record(trace, run, before);
      if (clock % LIVE_TICKS === 0 && !quiet) setPosition(wyscigLiveValue(heat, run.x));
      if (run.finish !== null || run.tick >= WYSCIG_RUN_TICKS) finish();
      if (quiet) return;

      const at = run.x / 1000;
      const e = run.event;
      if (e?.type === "hit") {
        navigator.vibrate?.(VIBRATE.mistake);
        const fell = e.kind === "bridge" && front !== null && before <= front + 1000;
        say(now, fell ? "Most runął!" : HIT_WORD[e.kind], before / 1000 + 12);
        burst(e.kind === "water" ? 26 : 16, 0, before / 1000, e.kind === "water" ? K.foam : color, 26);
        if (e.kind === "water") burst(8, 0, before / 1000, color, 16);
        if (e.kind === "bridge") latest.current.onHighlight();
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

      if (clock % 6 && !e) return;
      // Rywale są spóźnieni, więc porównuję ich ze sobą sprzed tej samej chwili.
      const mine = { x: trace.xs[Math.max(0, trace.xs.length - 1 - DELAY_TICKS)], finish: run.finish };
      const { results } = latest.current.view;
      const field = crew.map(({ id }) => ({ x: onTrack(id) ? rivals.poseAt(id, Date.now(), clock).x : -Infinity, finish: results[id]?.finish ?? null }));
      const passed: string[] = [];
      field.forEach((r, i) => {
        if (r.x === -Infinity) return;
        const gap = r.finish !== null ? -Infinity : (mine.x - r.x) / 1000;
        if (gap > PASS && !ahead[i]) {
          ahead[i] = true;
          // Tuż po starcie wszyscy mijają się w tłumie.
          if (clock > 120) passed.push(crew[i].nick);
        } else if (gap < -PASS) ahead[i] = false;
      });
      if (passed.length) say(now, passed.length > 1 ? `${passed.length} naraz za tobą!` : `${passed[0]} za tobą!`, null, 6.5, 60);
      const next = { place: livePlace(mine, field), streak: run.streak };
      if (next.place !== shownHud.place || next.streak !== shownHud.streak) {
        shownHud = next;
        setHud(next);
      }
    }

    /** Dogania zegar ściany. Ukryta karta nie rysuje klatek, a czas gonitwy biegnie dalej. */
    function advance(now: number) {
      const target = Math.floor((Date.now() - start) / TICK);
      const quiet = target - clock > QUIET_TICKS;
      while (clock < target) tick(now, quiet);
    }

    const chicken = (pose: Pose, lane: number, bird: { nick: string; color: string }, mine: boolean, shake: number, time: number): Chicken => ({
      nick: bird.nick, color: bird.color, x: pose.x / 1000, v: pose.v, height: pose.height / 1000, charge: pose.charge, streak: pose.streak, fly: pose.fly, lane, me: mine, shake, time,
    });

    raf = requestAnimationFrame(function frame(now) {
      const dt = Math.min(100, Math.max(0, now - last));
      last = now;
      advance(now);
      const passedTicks = dt / TICK;
      // Zatrzymanie po wpadce: obraz stoi, a potem dogania bieg.
      if (freeze > 0) {
        lag += passedTicks;
        freeze -= passedTicks;
      } else lag = Math.max(0, lag - passedTicks * 0.35);
      const part = (Date.now() - start) / TICK - clock;
      // Rysujemy o tyknięcie wstecz, płynnie między dwoma policzonymi.
      const time = clock - 1 + part - lag;
      const watching = over && now - overAt > DONE_MS;
      behind = Math.max(0, Math.min(DELAY_TICKS, behind + (watching ? passedTicks * 0.5 : 0)));
      const world = time - 1 - behind;

      const { results } = latest.current.view;
      for (const { id } of crew) if (id in results) rivals.end(id, results[id], Date.now());
      const poses = crew.map(({ id }) => rivals.poseAt(id, Date.now(), Math.max(0, clock - DELAY_TICKS)));
      const birds = crew.flatMap((r, i) => (onTrack(r.id) ? [{ id: r.id, ...chicken(poses[i], r.lane, r, false, 0, time) }] : []));
      const own = seated && !(over && trace.xs.length === 1) ? poseAt(trace, time) : null;
      const hit = own && trace.hits.findLast((h) => h.tick <= time);
      const shaking = hit && !reducedMotion ? 1 - (time - hit.tick - FLY_TICKS) / (WYSCIG_STUN - FLY_TICKS) : 0;
      const mine = own && chicken(own, 0, { nick: "", color }, true, shaking > 0 && shaking <= 1 ? shaking : 0, time);
      if (mine) birds.push({ id: me, ...mine });
      // Po swojej mecie kamera płynie do prowadzącego z tych, którzy jeszcze biegną.
      if (mine && !watching) camera = mine.x;
      else {
        const running = birds.filter((b) => b.id !== me && !(b.id in results));
        const lead = running.length ? Math.max(...running.map((b) => b.x)) : camera;
        camera += (lead - camera) * Math.min(1, dt / 400);
      }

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
      dim += ((camera > finalAt && !over ? 1 : 0) - dim) * Math.min(1, dt / 250);
      const trauma = Math.max(0, 1 - (now - joltAt) / JOLT_MS) ** 2;
      const punch = Math.max(0, 1 - (now - punchAt) / PUNCH_MS);
      if (canvas.width && canvas.height) {
        drawScene(
          canvas,
          c,
          {
            course,
            // Położenie po tyknięciu t pasuje do przeszkód z tyknięcia t, stąd jedno wstecz.
            time: world,
            camera,
            chickens: birds,
            particles,
            labels: labels.map((l) => ({ text: l.text, x: l.x ?? camera + l.lead, size: l.size, life: 1 - (now - l.at) / LABEL_MS })),
            target: mine && mine.charge > 0 ? mine.x + wyscigJumpLength(mine.charge) / 1000 : null,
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
      const whole = Math.max(0, Math.ceil((start - Date.now()) / 1000));
      if (whole !== counted) {
        counted = whole;
        setCount(whole);
      }
      raf = requestAnimationFrame(frame);
    });
    // Ukryta karta nie dostaje klatek, a wynik i tak musi wyjść przed limitem.
    const pulse = setInterval(() => document.hidden && advance(performance.now()), 500);
    if (!over) save(me, saved);
    else timers.push(setTimeout(() => latest.current.onDone(), 0));

    return () => {
      cancelAnimationFrame(raf);
      clearInterval(pulse);
      timers.forEach(clearTimeout);
      unhear();
      watch.disconnect();
    };
  }, []);

  const drop = (e: PointerEvent) => finger.current === e.pointerId && release();
  const mine = players.find((p) => p.id === me);
  const running = view.players.filter((id) => id !== me && !(id in view.results));
  return (
    <div className="flex flex-1 flex-col gap-2">
      <div className="flex min-h-7 items-center justify-between gap-3">
        <HeatLabel view={view} />
        {seated && count <= 0 && !ended && (
          <p key={hud.place} className="animate-[stone-pop_0.35s_ease-out] font-mono text-xl font-bold tabular-nums" aria-label={`Teraz ${hud.place}. miejsce`}>
            {hud.place}.
          </p>
        )}
        {!seated && <span className="text-sm text-fg-muted">Oglądasz na żywo</span>}
      </div>
      <div
        className="relative min-h-80 flex-1 touch-none overflow-hidden rounded-tile select-none [-webkit-touch-callout:none]"
        role="application"
        aria-label={seated ? "Tor: przytrzymaj, żeby naładować skok, puść, żeby skoczyć" : "Tor"}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (!seated || finger.current !== null || (e.pointerType === "mouse" && e.button !== 0)) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          finger.current = e.pointerId;
          hold.current = tapped.current = true;
        }}
        onPointerUp={drop}
        onPointerCancel={drop}
        onLostPointerCapture={drop}
      >
        <canvas ref={canvasRef} className="absolute inset-0 size-full" aria-hidden />
        {seated && !ended && (
          <div className="pointer-events-none absolute top-3 left-3 flex gap-1 rounded-full bg-bg/80 p-1.5" role="img" aria-label={`Zryw: ${hud.streak} z ${WYSCIG_MAX_STREAK}`}>
            {Array.from({ length: WYSCIG_MAX_STREAK }, (_, i) => (
              <span
                key={`${i}:${i < hud.streak}`}
                className={`h-2.5 w-5 rounded-full ${i < hud.streak ? "animate-[stone-pop_0.35s_ease-out]" : "bg-raised"}`}
                style={i < hud.streak ? { backgroundColor: mine?.color } : undefined}
              />
            ))}
          </div>
        )}
        {count > 0 && (
          <div className="pointer-events-none absolute inset-x-0 top-[22%] text-center" role="status">
            <p key={count} className="intro-count font-mono text-7xl font-bold tabular-nums">
              {Math.min(3, count)}
            </p>
            <p className="mx-auto mt-4 w-fit rounded-full bg-bg px-4 py-2 font-bold">{view.heat === view.count ? "Ostatnia gonitwa: punkty ×2" : "Trzymaj: ładujesz. Puść: skok"}</p>
          </div>
        )}
        {ended && (
          <div className="pointer-events-none absolute inset-x-0 top-[16%] flex flex-col items-center gap-2" role="status">
            <p className="animate-[stone-pop_0.35s_ease-out] rounded-full bg-bg px-5 py-2 text-3xl font-extrabold">{ended}</p>
            {running.length > 0 && <p className="rounded-full bg-bg px-4 py-2 text-sm font-semibold">{waitingTitle(running.length)}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

function HeatLabel({ view }: { view: WyscigView }) {
  return (
    <span className="label">
      Gonitwa <span className="font-mono tabular-nums">{view.heat}/{view.count}</span>
      {view.heat === view.count && " · punkty ×2"}
    </span>
  );
}

/** Tabela po gonitwie: miejsca, czasy, punkty i suma. */
function Reveal({ view, me, players, waitingFor, dropped, onMove }: Props) {
  const nick = (id: string) => players.find((p) => p.id === id)?.nick ?? "Gracz";
  const points = view.points[view.points.length - 1];
  const away = new Set(players.filter((p) => p.left).map((p) => p.id));
  const rows = view.players
    .map((id) => ({ id, ...view.results[id], points: points[id], total: view.total[id] }))
    .sort((a, b) => b.points - a.points || b.x - a.x);
  const place = (n: number) => 1 + rows.filter((r) => r.points > n).length;
  const mine = rows.find((r) => r.id === me);
  const length = wyscigCourseOf(view.track).length;
  const title = mine ? `${mine.finish === null ? "Bez mety ·" : "Meta!"} ${place(mine.points)}. miejsce` : rows[0].points > rows[1].points ? `Gonitwę wygrywa ${nick(rows[0].id)}` : "Remis w gonitwie";
  const color = players.find((p) => p.id === me)?.color;
  return (
    <>
      <div className="flex flex-col gap-2" aria-live="polite">
        <HeatLabel view={view} />
        <h2 className="origin-left animate-[stone-pop_0.35s_ease-out] text-xl leading-tight font-extrabold" style={{ color }}>{title}</h2>
        <ol className="tile flex flex-col gap-0.5 p-2">
          {rows.map((r) => (
            <li key={r.id} className={`flex min-h-10 items-center gap-2 rounded-chip px-2.5 ${r.id === me ? "bg-raised font-bold" : ""}`}>
              <span className="w-6 shrink-0 font-mono text-sm tabular-nums">{place(r.points)}.</span>
              <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: players.find((p) => p.id === r.id)?.color }} aria-hidden />
              <span className="min-w-0 grow truncate">{nick(r.id)}</span>
              <span className="shrink-0 font-mono text-xs text-fg-muted tabular-nums">{away.has(r.id) && r.finish === null ? "poza grą" : r.finish === null ? `${Math.floor((100 * r.x) / length)}% toru` : seconds(r.finish)}</span>
              <span className="w-8 shrink-0 text-right font-mono text-sm tabular-nums">+{r.points}</span>
              <span className="w-8 shrink-0 text-right font-mono text-sm font-bold tabular-nums" aria-label={`razem ${r.total}`} role="img">{r.total}</span>
            </li>
          ))}
        </ol>
      </div>
      <StickyBar className="mt-auto">
        {dropped ? <TrayNote>Czekamy na połączenie</TrayNote> : !mine ? <TrayNote>Oglądasz tabelę</TrayNote> : waitingFor.includes(me) ? (
          <button type="button" className="btn btn-player w-full" style={{ backgroundColor: color }} onClick={() => onMove({ type: "next", nonce: view.nonce, heat: view.heat })}>
            {view.heat === view.count ? "Wyniki" : "Dalej"}
          </button>
        ) : <WaitingNote nicks={waitingFor.map(nick)} />}
      </StickyBar>
    </>
  );
}

export function WyscigKurczakow(props: Props) {
  const { view, me, players } = props;
  const heat = `${view.nonce}:${view.heat}`;
  // Ostatni kończący ma chwilę na swoją metę, zanim serwerowa odsłona zakryje tor.
  const [done, setDone] = useState<string | null>(null);
  const [late] = useState(view.phase !== "run" ? heat : null);
  const racing = view.phase === "run" || (view.phase === "reveal" && done !== heat && late !== heat);
  const rows = useMemo(() => view.players.map((id) => ({ id, nick: players.find((p) => p.id === id)?.nick ?? "Gracz", color: players.find((p) => p.id === id)?.color, me: id === me, errors: view.points.map((p) => p[id]) })).sort((a, b) => view.total[b.id] - view.total[a.id]), [view, players, me]);
  if (view.phase === "over") {
    return (
      <RoundTable heads={view.points.map((_, i) => i + 1)} rows={rows} perfect={0} close={0} unit="pkt" format={String} best={false}
        tone={(n, i) => ({ className: n ? "text-fg" : "text-fg-muted", label: `Gonitwa ${i + 1}: ${plural(n, "punkt", "punkty", "punktów")}` })}
        caption="Punkty za każdą gonitwę, ostatnia liczy się podwójnie" />
    );
  }
  return racing ? <Race key={heat} {...props} onDone={() => setDone(heat)} /> : <Reveal {...props} />;
}

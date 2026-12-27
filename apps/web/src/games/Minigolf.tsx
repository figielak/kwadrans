import { Check, HandSwipeRight } from "@phosphor-icons/react";
import {
  initials, type LobbyPlayer, MINIGOLF_BALL_RADIUS, MINIGOLF_COURSE_HEIGHT, MINIGOLF_COURSE_WIDTH, MINIGOLF_CUP_RADIUS, MINIGOLF_CYCLE_TICKS, MINIGOLF_FAILED,
  MINIGOLF_HOLES, MINIGOLF_MAX_POWER, MINIGOLF_MAX_STROKES, MINIGOLF_PORTAL_RADIUS, MINIGOLF_TICKS_PER_SECOND, type MinigolfCourse, type MinigolfGate, minigolfGateClosed, type MinigolfMove, type MinigolfPoint, type MinigolfRoll, type MinigolfShot, minigolfShotFromDrag, type MinigolfView,
} from "@kwadrans/games";
import { type CSSProperties, type ReactNode, type Ref, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createMomentStore } from "../moments.ts";
import { plural } from "../screens/format.ts";
import { Moment, RoundTable, StickyBar, TrayNote, WaitingNote } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { aimHandlers, type Drag } from "./Kapsle.tsx";
import { aroundCup, bladeTurn, bladeWidth, type Effect, firstWall, holeSummary, joltOf, nearMiss, rollEffects, rollFrames, strokesShown } from "./minigolfShow.ts";

interface Props {
  view: MinigolfView;
  me: string;
  players: LobbyPlayer[];
  waitingFor: string[];
  dropped?: boolean;
  onMove: (move: MinigolfMove) => void;
  /** Toczy się jeszcze jakaś piłka: nagłówek trzyma sumy sprzed dołka. */
  onRolling?: (rolling: boolean) => void;
  /** Po dołku, na którym ktoś trafił od razu albo nie trafił wcale. */
  onHighlight?: () => void;
}

const canAnimate = () => typeof Element !== "undefined" && "animate" in Element.prototype && !matchMedia("(prefers-reduced-motion: reduce)").matches && !document.hidden;
const BALL = MINIGOLF_BALL_RADIUS;
const COURSE = MINIGOLF_COURSE_WIDTH;
/** Margines na grubość ścian. */
const PAD = 2;
const points = (polygon: MinigolfPoint[]) => polygon.map((p) => p.join()).join(" ");

function seatsOf(view: MinigolfView, players: LobbyPlayer[]) {
  const seats = view.players.map((id) => players.find((p) => p.id === id));
  const labels = initials(seats.map((s) => s?.nick ?? "?"));
  return view.players.map((id, i) => ({ id, label: labels[i], nick: seats[i]?.nick ?? "?", color: seats[i]?.color ?? "var(--color-fg-muted)" }));
}
type Seat = ReturnType<typeof seatsOf>[number];

/** Przyspieszacz: strzałki w kierunku pchania. */
function BoosterStrip({ x, y, w, h, angle }: { x: number; y: number; w: number; h: number; angle: number }) {
  const along = angle % 180 === 0 ? w : h;
  const n = Math.max(2, Math.round(along / 9));
  return (
    <g data-booster="">
      <rect x={x} y={y} width={w} height={h} className="fill-accent/15" />
      <g transform={`translate(${x + w / 2} ${y + h / 2}) rotate(${angle})`} fill="none" className="stroke-accent/70" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
        {Array.from({ length: n }, (_, i) => <path key={i} d={`M${(i + 0.5 - n / 2) * (along / n) - 1.5} -4 l3 4 l-3 4`} />)}
      </g>
    </g>
  );
}

const HUB = 11;
const SAIL = 9.5;
/** Klin skrzydła skierowany w dół, do przejścia. */
function blade(width: number) {
  const half = (width / 2) * Math.PI / 180;
  const [dx, dy] = [Math.sin(half) * SAIL, Math.cos(half) * SAIL];
  return `M0 0 L${-dx} ${dy} A${SAIL} ${SAIL} 0 0 0 ${dx} ${dy} Z`;
}

/** Zegar wiatraka: chwila cyklu, którą gracz widzi. Po puszczeniu stoi do odpowiedzi serwera, żeby obraz nie cofnął się przy starcie piłki. */
function createMillClock() {
  let [from, base] = [0, performance.now()];
  let held = 0;
  const HOLD_MS = 1500;
  const now = () => (performance.now() < held ? from : (from + ((performance.now() - base) / 1000) * MINIGOLF_TICKS_PER_SECOND) % MINIGOLF_CYCLE_TICKS);
  return {
    now,
    /** Tyknięcie wysyłane z uderzeniem. */
    hold() {
      from = Math.floor(now());
      held = performance.now() + HOLD_MS;
      base = held;
      return from;
    },
    /** Piłka rusza: wiatrak idzie od chwili uderzenia. */
    start(tick: number) {
      [from, base, held] = [tick, performance.now(), 0];
    },
  };
}
type MillClock = ReturnType<typeof createMillClock>;

/** Wiatrak: różowa belka to zamknięte przejście. `clock` null: cudze uderzenia padły w różnych chwilach, więc stoi otwarty i blady. */
function Mill({ gate, clock }: { gate: MinigolfGate; clock: MillClock | null }) {
  const [x1, y1, x2, y2] = gate.wall;
  const sails = useRef<SVGGElement>(null);
  const bar = useRef<SVGLineElement>(null);
  // Ruch jest częścią zadania, więc zostaje także przy ograniczonym ruchu.
  useEffect(() => {
    if (!clock) return;
    let frame = 0;
    const draw = () => {
      const ticks = clock.now();
      sails.current?.setAttribute("transform", `rotate(${bladeTurn(gate, ticks)})`);
      bar.current?.setAttribute("visibility", minigolfGateClosed(gate, ticks) ? "visible" : "hidden");
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [clock, gate]);
  return (
    <g data-mill="" aria-hidden="true" pointerEvents="none" opacity={clock ? 1 : 0.35}>
      <line x1={x1} y1={y1} x2={x2} y2={y2} className="stroke-fg/40" strokeWidth="0.7" strokeDasharray="1.5 1.5" />
      {clock && <line ref={bar} data-closed="" x1={x1} y1={y1} x2={x2} y2={y2} className="stroke-warning-text" strokeWidth="2.4" />}
      <g transform={`translate(${(x1 + x2) / 2} ${(y1 + y2) / 2 - HUB})`}>
        <g ref={sails} transform={`rotate(${bladeTurn(gate, gate.closed[1] % MINIGOLF_CYCLE_TICKS)})`}>
          {[0, 90, 180, 270].map((a) => <path key={a} d={blade(bladeWidth(gate))} transform={`rotate(${a})`} className="fill-fg/30" />)}
        </g>
        <circle r="1.6" className="fill-fg-muted" />
      </g>
    </g>
  );
}

const EFFECT_CLASS: Record<Effect["kind"], string> = {
  hit: "kapsle-hit fill-none stroke-fg", cup: "kapsle-hit fill-none stroke-success", near: "kapsle-hit fill-none stroke-accent",
  water: "golf-splash fill-fg/50", sand: "golf-splash fill-accent/40",
};
/** Pierścienie odbić, plusk i pył. Tylko obraz: czas bierze z próbek serwera. */
function Effects({ list }: { list: Effect[] }) {
  return list.map(({ kind, t, at, size }, i) => (
    <g key={i} data-effect={kind} transform={`translate(${at})`} aria-hidden="true" pointerEvents="none">
      <circle r={size} strokeWidth="0.9" className={EFFECT_CLASS[kind]} style={{ animationDelay: `${t * 1000}ms` }} />
    </g>
  ));
}

/** Konfetti z dołka: skrawki rozlatują się równo dookoła, na zmianę w kolorze gracza i jasne. `far` to zasięg w jednostkach toru. */
function Confetti({ at, color, pieces, far, delay }: { at: MinigolfPoint; color: string; pieces: number; far: number; delay: number }) {
  return (
    <g data-confetti={pieces} transform={`translate(${at})`} aria-hidden="true" pointerEvents="none">
      {Array.from({ length: pieces }, (_, i) => (
        <g key={i} transform={`rotate(${(i * 360) / pieces + (i % 3) * 7})`}>
          <rect x="-1" y="-0.7" width="2" height="1.4" rx="0.3" fill={i % 3 === 2 ? "var(--color-fg)" : color} className="golf-confetti"
            style={{ "--far": `${far * (0.6 + 0.2 * (i % 3))}px`, animationDelay: `${delay}ms` } as CSSProperties} />
        </g>
      ))}
    </g>
  );
}

/** Krótkie słowo przy dołku o moim uderzeniu; pod chorągiewką, w granicach toru. */
function Shout({ cup: [x, y], text, color, delay }: { cup: MinigolfPoint; text: string; color: string; delay: number }) {
  return (
    <text x={Math.min(COURSE - 24, Math.max(24, x))} y={y + 14} fontSize="7" textAnchor="middle" fill={color} strokeWidth="2" paintOrder="stroke" strokeLinejoin="round"
      className="golf-shout stroke-bg font-extrabold" style={{ animationDelay: `${delay}ms` }} aria-hidden="true" pointerEvents="none">{text}</text>
  );
}

function BallFace({ seat, mine, small }: { seat: Seat; mine: boolean; small?: boolean }) {
  return (
    <>
      {mine && !small && <circle r={BALL + 1.1} fill="none" className="stroke-fg" strokeWidth="0.7" />}
      <circle r={BALL} fill={seat.color} className="stroke-bg" strokeWidth="0.5" />
      <text className="fill-bg font-extrabold" fontSize={seat.label.length > 1 ? 2.4 : 3.4} textAnchor="middle" dominantBaseline="central">{seat.label}</text>
    </>
  );
}

/** Nieruchome części dołka. */
function Ground({ course }: { course: MinigolfCourse }) {
  const [x, y] = course.cup;
  return (
    <g aria-hidden="true">
      <polygon points={points(course.outline)} className="fill-grass" />
      {course.sand?.map((p, i) => <polygon key={i} data-sand="" points={points(p)} className="fill-sand" />)}
      {course.boosters?.map((b, i) => <BoosterStrip key={i} {...b} />)}
      {course.water?.map((p, i) => <polygon key={i} data-water="" points={points(p)} className="fill-water stroke-fg/25" strokeWidth="0.6" />)}
      {course.portals?.map(({ from, to, angle }, i) => (
        <g key={i} data-portal="" fill="none" className="stroke-success">
          <g transform={`translate(${from})`}>
            <circle r={MINIGOLF_PORTAL_RADIUS} className="fill-bg" strokeWidth="1.2" />
            <circle r={MINIGOLF_PORTAL_RADIUS / 2} strokeWidth="0.8" />
          </g>
          <g transform={`translate(${to}) rotate(${angle})`} strokeWidth="1.2">
            <circle r={MINIGOLF_PORTAL_RADIUS} strokeDasharray="2 1.6" />
            <path d="M6 -2.6 L9 0 L6 2.6" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </g>
      ))}
      <circle cx={course.tee[0]} cy={course.tee[1]} r={BALL + 1.5} fill="none" className="stroke-fg/30" strokeWidth="0.6" strokeDasharray="1.5 1.5" />
      <circle cx={x} cy={y} r={MINIGOLF_CUP_RADIUS} className="fill-bg stroke-fg/60" strokeWidth="0.7" />
      <polygon points={points(course.outline)} fill="none" className="stroke-fg-muted" strokeWidth="2" strokeLinejoin="round" />
      {course.walls?.map((w, i) => <line key={i} x1={w[0]} y1={w[1]} x2={w[2]} y2={w[3]} className="stroke-fg-muted" strokeWidth="2" strokeLinecap="round" />)}
    </g>
  );
}

/** Chorągiewka stoi nad piłkami, żeby dołek było widać z daleka, i nie zasłania samego otworu. */
function Flag({ at: [x, y], hop }: { at: MinigolfPoint; hop: number }) {
  return (
    <g transform={`translate(${x} ${y})`} aria-hidden="true" pointerEvents="none">
      <g key={hop} className={hop ? "golf-flag" : undefined}>
        <path d="M0 0 V-13" className="stroke-fg" strokeWidth="0.8" strokeLinecap="round" />
        <path d="M0.4 -13 L8 -10.5 L0.4 -8 Z" className="fill-accent" />
      </g>
    </g>
  );
}

/** Smuga: kopie piłki spóźnione o tyle ms, więc sama rośnie z prędkością. */
const TRAIL = [150, 100, 50];
/** Kierunek startu w stopniach: wzdłuż niego piłka ściska się przy uderzeniu. */
const launchAngle = ({ frames: [[, x1, y1], [, x2, y2]] }: MinigolfRoll) => (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;

type Progress = { landed: number; rolling: boolean };

/**
 * Piłka gracza. Tory, które przyszły już po zamontowaniu, odtwarza po kolei w prawdziwym czasie; zastane (odświeżenie) od razu stoją.
 * `hidden`: w odsłonie piłki rysuje `Final`, a tutaj wybrzmiewają tylko efekty.
 */
function Ball({ seat, mine, faded = false, at, rolls, course, hidden = false, onProgress, onRoll, onLanded }: {
  seat: Seat; mine: boolean; faded?: boolean; at: MinigolfPoint; rolls: MinigolfRoll[]; course: MinigolfCourse; hidden?: boolean;
  onProgress: (progress: Progress) => void; onRoll?: (roll: MinigolfRoll) => void; onLanded: (roll: MinigolfRoll, n: number) => void;
}) {
  const [shown, setShown] = useState(rolls.length);
  /** Ostatni tor odtworzony na ekranie: jego efekty wybrzmiewają jeszcze po zatrzymaniu. */
  const [played, setPlayed] = useState(-1);
  const root = useRef<SVGGElement>(null);
  const current = rolls[shown] as MinigolfRoll | undefined;
  // Przed malowaniem, żeby piłka i wynik nie mignęły w miejscu, do którego dopiero się toczą.
  useLayoutEffect(() => {
    onProgress({ landed: shown, rolling: !!current });
    if (!current) return;
    const done = () => {
      setShown((n) => n + 1);
      onLanded(current, shown + 1);
    };
    onRoll?.(current);
    if (!canAnimate() || !root.current) return done();
    setPlayed(shown);
    const duration = current.seconds * 1000;
    const running = [...root.current.querySelectorAll<SVGGElement>("[data-late]")].map((node) =>
      node.animate(rollFrames(current), { duration, delay: Number(node.dataset.late), fill: "both" }));
    // Sama piłka jest ostatnia, bez opóźnienia.
    const ball = running.at(-1)!;
    ball.onfinish = done;
    const skip = () => document.hidden && ball.finish();
    document.addEventListener("visibilitychange", skip);
    return () => {
      document.removeEventListener("visibilitychange", skip);
      ball.onfinish = null;
      for (const a of running) a.cancel();
    };
  }, [shown, !!current]);
  const [x, y] = current ? current.frames[0].slice(1) : at;
  const place = { transform: `translate(${x}px, ${y}px)` };
  const holed = !current && rolls.at(-1)?.outcome === "holed";
  const last = rolls[played] as MinigolfRoll | undefined;
  const near = last && mine && nearMiss(course, last);
  const ace = played === 0;
  const angle = current ? launchAngle(current) : 0;
  const face = <BallFace seat={seat} mine={mine} small={holed} />;
  return (
    <g opacity={faded ? 0.8 : undefined}>
      {last && (
        <g key={played}>
          {/* Cudze odbicia i pudła byłyby szumem w trakcie mojego celowania. */}
          <Effects list={rollEffects(course, last).filter((e) => mine || e.kind === "cup" || e.kind === "water")} />
          {last.outcome === "holed" && (
            <Confetti at={course.cup} color={seat.color} delay={last.seconds * 1000} pieces={faded ? 8 : ace ? 30 : 16} far={faded ? 12 : ace ? 42 : 24} />
          )}
          {mine && last.outcome === "holed" && <Shout cup={course.cup} text={ace ? "Za pierwszym!" : "W dołku!"} color={seat.color} delay={last.seconds * 1000} />}
          {near && <Shout cup={course.cup} text={near.over ? "Za mocno!" : "O włos!"} color="var(--color-accent)" delay={near.t * 1000} />}
        </g>
      )}
      <g ref={root} visibility={hidden ? "hidden" : undefined}>
        {current && TRAIL.map((late, n) => (
          <circle key={late} data-late={late} r={BALL * (0.5 + 0.15 * n)} fill={seat.color} opacity={0.2 + 0.12 * n} style={place} aria-hidden="true" />
        ))}
        <g data-late="0" data-ball={seat.nick} style={place} role="img" aria-label={`${seat.nick}${mine ? " (ty)" : ""}${holed ? ", w dołku" : ""}`}>
          <g transform={holed ? "scale(0.75)" : undefined}>
            <g className={holed && played >= 0 ? "golf-drop" : undefined}>
              {current ? (
                <g key={shown} transform={`rotate(${angle})`}><g className="kapsle-squash"><g transform={`rotate(${-angle})`}>{face}</g></g></g>
              ) : face}
            </g>
          </g>
        </g>
      </g>
    </g>
  );
}

type Entry = { seat: Seat; rolls: MinigolfRoll[] };

/** Koniec dołka: drogi wszystkich i piłki tam, gdzie skończyły. */
function Final({ entries, course, me, at }: { entries: Entry[]; course: MinigolfCourse; me: string; at: MinigolfView["balls"] }) {
  const holed = entries.filter((e) => e.rolls.at(-1)?.outcome === "holed");
  return (
    <>
      {entries.flatMap(({ seat, rolls }) => rolls.map((r, n) => (
        // Skok przez portal to dwie próbki w tej samej chwili: linia się tam urywa.
        <path key={`${seat.id}:${n}`} data-path="" d={r.frames.map(([t, x, y], i) => `${i === 0 || r.frames[i - 1][0] === t ? "M" : "L"}${x} ${y}`).join(" ")}
          fill="none" stroke={seat.color} strokeOpacity="0.45" strokeWidth="0.8" strokeLinejoin="round" aria-hidden="true" />
      )))}
      {entries.map(({ seat }) => {
        const slot = holed.findIndex((e) => e.seat.id === seat.id);
        const [x, y] = slot >= 0 ? aroundCup(course.cup, slot, holed.length) : at[seat.id].at;
        return (
          <g key={seat.id} data-ball={seat.nick} transform={`translate(${x} ${y})`} role="img" aria-label={`${seat.nick}${slot >= 0 ? ", w dołku" : ", bez trafienia"}`}>
            <BallFace seat={seat} mine={seat.id === me} small={slot >= 0} />
          </g>
        );
      })}
    </>
  );
}

/** Proca: guma za piłką i krótka strzałka kierunku. Długość rośnie z siłą, ale celowo nie jest zasięgiem: siłę trzeba wyczuć. */
function Aim({ course, at, shot, color }: { course: MinigolfCourse; at: MinigolfPoint; shot: MinigolfShot; color: string }) {
  const wall = firstWall(course, at, shot.angle);
  const share = shot.power / MINIGOLF_MAX_POWER;
  const end = Math.min(Math.hypot(wall[0] - at[0], wall[1] - at[1]), BALL + 6 + 24 * share);
  return (
    <g data-aim="" transform={`translate(${at}) rotate(${shot.angle / 10})`} aria-hidden="true">
      <path d={`M${-BALL} 0 H${-BALL - 3 - 12 * share}`} stroke={color} strokeOpacity={0.5 + 0.4 * share} strokeWidth={1.4 + 2.6 * share} strokeLinecap="round" />
      <path d={`M${BALL + 1.5} 0 H${end - 3}`} stroke={color} strokeWidth="1.4" strokeLinecap="round" />
      <path d={`M${end} 0 l-3.6 -2.2 v4.4 Z`} fill={color} />
    </g>
  );
}

/** `table`: cały tor bez samego SVG, żeby drgnięcie nie ruszało pola dotyku. */
function Board({ course, handlers, table, children }: { course: MinigolfCourse; handlers?: ReturnType<typeof aimHandlers>; table: Ref<SVGGElement>; children: ReactNode }) {
  return (
    <svg viewBox={`${-PAD} ${-PAD} ${MINIGOLF_COURSE_WIDTH + 2 * PAD} ${MINIGOLF_COURSE_HEIGHT + 2 * PAD}`} aria-label={`Dołek ${course.name}`}
      className={`mx-auto block w-full max-w-[var(--board-limit)] select-none ${handlers ? "touch-none cursor-crosshair" : ""}`} {...handlers}>
      <g ref={table}>
        <Ground course={course} />
        {children}
      </g>
    </svg>
  );
}

/** Uderzenia każdego na tym dołku. Kto skończył, ma znak przy liczbie; wynik toczącej się piłki czeka, aż stanie. */
function Strokes({ seats, view, progress }: { seats: Seat[]; view: MinigolfView; progress: Record<string, Progress> }) {
  return (
    <div className={`flex min-h-6 items-center justify-center ${seats.length > 4 ? "gap-1" : "gap-2"}`} aria-label="Uderzenia na tym dołku">
      {seats.map((s) => {
        const { score, rolls } = view.balls[s.id];
        const { landed, rolling } = progress[s.id] ?? { landed: rolls.length, rolling: false };
        const done = !rolling && landed >= rolls.length && score !== null;
        const value = done ? score : strokesShown(rolls, landed, rolling);
        return (
          <span key={s.id} role="img" data-strokes={value} title={s.nick} aria-label={`${s.nick}, ${done ? (score === MINIGOLF_FAILED ? "bez trafienia, 7" : `w dołku, ${value}`) : `uderzenia: ${value}`}`} className="flex items-center gap-0.5">
            <b className="flex size-5.5 items-center justify-center rounded-full text-xs text-bg" style={{ backgroundColor: s.color }}>{s.label}</b>
            <span className={`font-mono text-xs font-semibold tabular-nums ${done ? "text-fg" : "text-fg-muted"}`}>{value}</span>
            {done && score !== MINIGOLF_FAILED && <Check size={12} weight="bold" className="text-success" aria-hidden />}
          </span>
        );
      })}
    </div>
  );
}

function Hole({ view, me, players, waitingFor, dropped, onMove, onRolling, onHighlight }: Props) {
  const seats = seatsOf(view, players);
  const course = MINIGOLF_HOLES[view.course];
  const mine = seats.find((s) => s.id === me);
  const ball = mine && view.balls[me];
  const rolls = ball?.rolls ?? [];
  const [progress, setProgress] = useState<Record<string, Progress>>({});
  const rolling = !!progress[me]?.rolling;
  // Odsłona czeka, aż staną wszystkie piłki, także ta, której tor właśnie przyszedł.
  const settled = seats.every((s) => !progress[s.id]?.rolling && (progress[s.id]?.landed ?? 0) >= view.balls[s.id].rolls.length);
  const [late] = useState(view.phase !== "play");
  const [sunk, setSunk] = useState(0);
  const table = useRef<SVGGElement>(null);
  const [moments] = useState(createMomentStore);
  const [clock] = useState(createMillClock);
  const [preview, setPreview] = useState<MinigolfShot | null>(null);
  const drag = useRef<Drag | null>(null);
  const active = view.phase === "play" && !!ball && ball.score === null && !rolling && !dropped;
  const shot = active ? preview : null;
  useEffect(() => {
    if (active) return;
    drag.current = null;
    setPreview(null);
  }, [active]);
  const handlers = aimHandlers(drag, (value, commit) => {
    setPreview(commit ? null : value);
    // Puszczenie palca uderza. Drugie puszczenie przed odpowiedzią serwera ma ten sam numer uderzenia, więc odpada.
    if (commit && value && ball) onMove({ type: "stroke", ...value, tick: course.gates ? clock.hold() : 0, nonce: view.nonce, hole: view.hole, stroke: ball.strokes + 1 });
  }, minigolfShotFromDrag);
  const reveal = view.phase === "reveal" && settled;
  // Przed malowaniem, żeby suma z tego dołka nie mignęła w nagłówku, zanim staną piłki.
  useLayoutEffect(() => {
    onRolling?.(!settled);
    return () => onRolling?.(false);
  }, [settled]);
  useEffect(() => {
    if (reveal && !late && seats.some((s) => [1, MINIGOLF_FAILED].includes(view.balls[s.id].score!))) onHighlight?.();
  }, [reveal]);
  /** Na starcie wszyscy stoją w jednym punkcie, więc cudze piłki czekają wokół niego, żeby każdego było widać. Toczą się już z prawdziwego miejsca. */
  const restingAt = (s: Seat): MinigolfPoint => {
    const { at } = view.balls[s.id];
    if (s.id === me || at[0] !== course.tee[0] || at[1] !== course.tee[1]) return at;
    const others = seats.filter((o) => o.id !== me);
    return aroundCup(at, others.indexOf(s), Math.max(2, others.length));
  };
  const summary = reveal ? holeSummary(view, me, (id) => seats.find((s) => s.id === id)?.nick ?? "?") : null;
  const last = rolls.at(-1)?.outcome;
  const near = active && rolls.length ? nearMiss(course, rolls.at(-1)!) : null;
  const count = ball ? strokesShown(rolls, progress[me]?.landed ?? rolls.length, rolling) : 0;
  const waiting = seats.filter((s) => s.id !== me && waitingFor.includes(s.id));
  const wait = waiting.length === 1 ? `Czekamy na: ${waiting[0].nick}` : `Czekamy na ${plural(waiting.length, "osobę", "osoby", "osób")}`;
  const status = dropped ? "Czekamy na połączenie"
    : rolling ? "Piłka się toczy"
    : view.phase === "reveal" ? "Ostatnia piłka się toczy"
    : !ball ? "Oglądasz dołek na żywo"
    : ball.score === MINIGOLF_FAILED ? `Bez trafienia: ${MINIGOLF_FAILED}. ${wait}`
    : ball.score !== null ? `${ball.score === 1 ? "Za pierwszym razem!" : "W dołku!"} ${wait}`
    : last === "water" && !shot ? "Woda: +1, wracasz na miejsce"
    : near && !shot ? (near.over ? "Za mocno! Piłka przeleciała nad dołkiem." : "O włos! Piłka minęła dołek.")
    : shot ? "Puść, żeby uderzyć. Wróć palcem, żeby anulować." : "Odciągnij palec do tyłu i puść.";
  // Tor jest wyższy niż szerszy. Szerokość liczymy z wysokości wolnej po nagłówku, wierszach i tacy, żeby całość mieściła się bez przewijania;
  // obserwator ma w nagłówku dodatkowy wiersz.
  const taken = (reveal ? 356 : 270) + (mine ? 0 : 42);
  function landed(s: Seat, { outcome }: MinigolfRoll, n: number) {
    if (outcome === "holed") setSunk((k) => k + 1);
    if (s.id === me) {
      if (outcome === "water") navigator.vibrate?.(VIBRATE.mistake);
      if (outcome === "holed") navigator.vibrate?.(VIBRATE.cup);
    } else if (outcome === "holed") moments.show({ text: n === 1 ? `${s.nick}: za pierwszym razem!` : `${s.nick}: w dołku za ${view.balls[s.id].score}`, playerId: s.id });
  }
  const limit = `calc((var(--view-h) - ${taken}px) * ${(MINIGOLF_COURSE_WIDTH + 2 * PAD) / (MINIGOLF_COURSE_HEIGHT + 2 * PAD)})`;
  return (
    <div className="flex flex-1 flex-col gap-2" style={{ "--board-limit": limit } as CSSProperties}>
      <div className="flex min-h-6 items-center justify-between gap-3">
        <span className="label">Dołek <span className="font-mono tabular-nums">{view.hole}/{view.count}</span> · {course.name}</span>
        {ball && (active || rolling) && (
          <span className="text-sm text-fg-muted">
            {shot ? "Siła" : "Uderzenie"} <span className="font-mono tabular-nums text-fg">{shot ? shot.power : `${Math.min(MINIGOLF_MAX_STROKES, rolling ? count : ball.strokes + 1)}/${MINIGOLF_MAX_STROKES}`}</span>
          </span>
        )}
      </div>
      <Moment store={moments} color={(id) => seats.find((s) => s.id === id)?.color} />
      <Board course={course} handlers={active ? handlers : undefined} table={table}>
        {course.gates?.map((g, i) => <Mill key={i} gate={g} clock={rolling || (view.phase === "play" && ball?.score === null) ? clock : null} />)}
        {reveal && <Final entries={seats.map((seat) => ({ seat, rolls: view.balls[seat.id].rolls }))} course={course} me={me} at={view.balls} />}
        {/* Moja piłka na wierzchu. */}
        {seats.toSorted((a, b) => Number(a.id === me) - Number(b.id === me)).map((s) => (
          <Ball key={s.id} seat={s} mine={s.id === me} faded={!!mine && s.id !== me} at={restingAt(s)} rolls={view.balls[s.id].rolls} course={course} hidden={reveal}
            onProgress={(value) => setProgress((all) => ({ ...all, [s.id]: value }))}
            onRoll={s.id === me ? (roll) => {
              clock.start(roll.tick);
              const jolt = joltOf(roll);
              if (!jolt || !canAnimate()) return;
              const [x, y] = jolt.by;
              table.current?.animate([{ transform: "none" }, { transform: `translate(${x}px, ${y}px)`, offset: 0.25 }, { transform: `translate(${-x * 0.4}px, ${-y * 0.4}px)`, offset: 0.6 }, { transform: "none" }], { duration: 180, delay: jolt.t * 1000 });
            } : undefined}
            onLanded={(roll, n) => landed(s, roll, n)} />
        ))}
        {shot && ball && <Aim course={course} at={ball.at} shot={shot} color={mine!.color} />}
        <Flag at={course.cup} hop={sunk} />
      </Board>
      <Strokes seats={seats} view={view} progress={progress} />
      {summary ? (
        <div className="min-w-0 text-center" aria-live="polite">
          <p className="animate-[stone-pop_0.35s_ease-out] truncate text-lg font-extrabold leading-tight" style={{ color: seats.find((s) => s.id === summary.winner)?.color }}>{summary.title}</p>
          <p className={`truncate text-sm ${summary.taken ? "font-semibold text-fg" : "text-fg-muted"}`}>{summary.standing}</p>
        </div>
      ) : (
        <p className="flex min-h-5 items-center justify-center gap-2 text-center text-sm text-fg-muted" aria-live="polite">
          {active && !shot && last !== "water" && !near && <HandSwipeRight size={20} aria-hidden />}
          {status}
        </p>
      )}
      {/* W trakcie gry nie ma przycisku, więc nie ma też tacy: jej miejsce dostaje tor. */}
      {reveal && (
        <StickyBar className="mt-auto">
          {dropped ? <TrayNote>Czekamy na połączenie</TrayNote> : !mine ? <TrayNote>Oglądasz odsłonę</TrayNote> : waitingFor.includes(me) ? (
            <button key="next" type="button" className="btn btn-player w-full" style={{ backgroundColor: mine.color }}
              onClick={() => onMove({ type: "next", nonce: view.nonce, hole: view.hole })}>
              {view.hole === view.count ? "Wyniki" : "Dalej"}
            </button>
          ) : <WaitingNote nicks={waiting.map((s) => s.nick)} />}
        </StickyBar>
      )}
    </div>
  );
}

export function Minigolf(props: Props) {
  const { view, me, players } = props;
  if (view.phase === "over") {
    const rows = seatsOf(view, players).toSorted((a, b) => view.total[a.id] - view.total[b.id]).map((s) => ({ ...s, me: s.id === me, errors: view.scores[s.id] }));
    return (
      <RoundTable heads={Array.from({ length: view.count }, (_, i) => i + 1)} rows={rows} perfect={1} close={2} unit="uderzeń" format={String} best={false}
        tone={(n, i) => ({ className: n === MINIGOLF_FAILED ? "text-fg-muted" : "text-fg", label: `Dołek ${i + 1}, ${n === MINIGOLF_FAILED ? "bez trafienia, 7" : `uderzenia: ${n}`}` })}
        caption={`Uderzenia na każdym dołku, ${MINIGOLF_FAILED} to dołek bez trafienia`} />
    );
  }
  // Ten sam klucz w grze i w odsłonie: ostatnia piłka dotacza się, zanim pokażą się wyniki.
  return <Hole key={`${view.nonce}:${view.hole}`} {...props} />;
}

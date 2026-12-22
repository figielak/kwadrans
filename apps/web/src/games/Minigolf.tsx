import { Check, HandSwipeRight } from "@phosphor-icons/react";
import {
  initials, type LobbyPlayer, MINIGOLF_BALL_RADIUS, MINIGOLF_COURSE_HEIGHT, MINIGOLF_COURSE_WIDTH, MINIGOLF_CUP_RADIUS, MINIGOLF_CYCLE_TICKS, MINIGOLF_FAILED,
  MINIGOLF_HOLES, MINIGOLF_MAX_POWER, MINIGOLF_MAX_STROKES, MINIGOLF_PORTAL_RADIUS, MINIGOLF_TICKS_PER_SECOND, type MinigolfCourse, type MinigolfGate, minigolfGateClosed, type MinigolfMove, type MinigolfPoint, type MinigolfRoll, type MinigolfShot, minigolfShotFromDrag, type MinigolfView,
} from "@kwadrans/games";
import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createMomentStore } from "../moments.ts";
import { plural } from "../screens/format.ts";
import { Moment, RoundTable, StickyBar, TrayNote, WaitingNote } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { aimHandlers, type Drag } from "./Kapsle.tsx";
import { aroundCup, bladeTurn, bladeWidth, type Effect, firstWall, replayTime, replayTrack, rollEffects, rollFrames } from "./minigolfShow.ts";

interface Props {
  view: MinigolfView;
  me: string;
  players: LobbyPlayer[];
  waitingFor: string[];
  dropped?: boolean;
  onMove: (move: MinigolfMove) => void;
  /** Toczy się moja piłka albo trwa powtórka: nagłówek trzyma jeszcze sumy sprzed dołka. */
  onRolling?: (rolling: boolean) => void;
  /** Po powtórce, w której ktoś trafił od razu albo nie trafił wcale. */
  onHighlight?: () => void;
}

const canAnimate = () => typeof Element !== "undefined" && "animate" in Element.prototype && !matchMedia("(prefers-reduced-motion: reduce)").matches && !document.hidden;
const BALL = MINIGOLF_BALL_RADIUS;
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
  hit: "kapsle-hit fill-none stroke-fg", cup: "kapsle-hit fill-none stroke-success", water: "golf-splash fill-fg/50", sand: "golf-splash fill-accent/40",
};
/** Pierścienie odbić, plusk i pył. Tylko obraz: czas bierze z próbek serwera. */
function Effects({ list, delay = (t) => t * 1000 }: { list: Effect[]; delay?: (t: number) => number }) {
  return list.map(({ kind, t, at, size }, i) => (
    <g key={i} data-effect={kind} transform={`translate(${at})`} aria-hidden="true" pointerEvents="none">
      <circle r={size} strokeWidth="0.9" className={EFFECT_CLASS[kind]} style={{ animationDelay: `${delay(t)}ms` }} />
    </g>
  ));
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
function Flag({ at: [x, y] }: { at: MinigolfPoint }) {
  return (
    <g transform={`translate(${x} ${y})`} aria-hidden="true" pointerEvents="none">
      <path d="M0 0 V-13" className="stroke-fg" strokeWidth="0.8" strokeLinecap="round" />
      <path d="M0.4 -13 L8 -10.5 L0.4 -8 Z" className="fill-accent" />
    </g>
  );
}

/**
 * Piłka gracza. Tory, które przyszły już po zamontowaniu, odtwarza po kolei w prawdziwym czasie; zastane (odświeżenie, odsłona) od razu stoją.
 */
function Ball({ seat, mine, at, rolls, course, hidden = false, onRolling, onLanded }: {
  seat: Seat; mine: boolean; at: MinigolfPoint; rolls: MinigolfRoll[]; course: MinigolfCourse; hidden?: boolean;
  onRolling?: (roll: MinigolfRoll | null) => void; onLanded?: (roll: MinigolfRoll, n: number) => void;
}) {
  const [shown, setShown] = useState(rolls.length);
  /** Ostatni tor odtworzony na ekranie: jego efekty wybrzmiewają jeszcze po zatrzymaniu. */
  const [played, setPlayed] = useState(-1);
  const node = useRef<SVGGElement>(null);
  const current = rolls[shown] as MinigolfRoll | undefined;
  // Przed malowaniem, żeby piłka i wynik nie mignęły w miejscu, do którego dopiero się toczą.
  useLayoutEffect(() => {
    onRolling?.(current ?? null);
    if (!current) return;
    const done = () => {
      setShown((n) => n + 1);
      onLanded?.(current, shown + 1);
    };
    if (!canAnimate() || !node.current) return done();
    if (mine) setPlayed(shown);
    const animation = node.current.animate(rollFrames(current), { duration: current.seconds * 1000, fill: "forwards" });
    animation.onfinish = done;
    const skip = () => document.hidden && animation.finish();
    document.addEventListener("visibilitychange", skip);
    return () => {
      document.removeEventListener("visibilitychange", skip);
      animation.onfinish = null;
      animation.cancel();
    };
  }, [shown, !!current]);
  useEffect(() => () => onRolling?.(null), []);
  const [x, y] = current ? current.frames[0].slice(1) : at;
  const holed = !current && rolls.at(-1)?.outcome === "holed";
  return (
    <g visibility={hidden ? "hidden" : undefined}>
      {played >= 0 && rolls[played] && !hidden && <Effects key={played} list={rollEffects(course, rolls[played])} />}
      <g ref={node} data-ball={seat.nick} style={{ transform: `translate(${x}px, ${y}px)` }} role="img" aria-label={`${seat.nick}${mine ? " (ty)" : ""}${holed ? ", w dołku" : ""}`}>
        <g transform={holed ? "scale(0.75)" : undefined}>
          <g className={holed && played >= 0 ? "golf-drop" : undefined}><BallFace seat={seat} mine={mine} small={holed} /></g>
        </g>
      </g>
    </g>
  );
}

type Entry = { seat: Seat; rolls: MinigolfRoll[]; score: number | null };
/** Smuga: kopie piłki spóźnione o tyle ms. */
const TRAIL = [150, 100, 50];

/** Wspólna powtórka: wszystkie piłki ruszają razem ze startu i grają swoje uderzenia po kolei. */
function Replay({ entries, course, me, onAce, onDone }: { entries: Entry[]; course: MinigolfCourse; me: string; onAce: (seat: Seat) => void; onDone: () => void }) {
  const root = useRef<SVGGElement>(null);
  const [{ seconds, ms }] = useState(() => replayTime(entries.map((e) => e.rolls)));
  const pace = seconds > 0 ? ms / seconds : 0;
  useLayoutEffect(() => {
    if (!ms || !canAnimate() || !root.current) return onDone();
    const running: Animation[] = [];
    entries.forEach(({ rolls }, i) => {
      if (!rolls.length) return;
      const track = replayTrack(rolls);
      for (const node of root.current!.querySelectorAll<SVGGElement>(`[data-track="${i}"]`)) {
        running.push(node.animate(rollFrames(track), { duration: track.seconds * pace, delay: Number(node.dataset.late), fill: "both" }));
      }
    });
    const timers = [setTimeout(onDone, ms + 400)];
    for (const { seat, rolls, score } of entries) if (score === 1) timers.push(setTimeout(() => onAce(seat), rolls[0].seconds * pace));
    document.addEventListener("visibilitychange", onDone);
    return () => {
      timers.forEach(clearTimeout);
      document.removeEventListener("visibilitychange", onDone);
      for (const a of running) a.cancel();
    };
  }, []);
  const place = { transform: `translate(${course.tee[0]}px, ${course.tee[1]}px)` };
  return (
    <g ref={root} data-replay="">
      {entries.map(({ seat, rolls }, i) => {
        const { starts } = replayTrack(rolls);
        return (
          <g key={seat.id}>
            {rolls.map((r, n) => <Effects key={n} list={rollEffects(course, r).filter((e) => e.kind !== "hit")} delay={(t) => (starts[n] + t) * pace} />)}
            {TRAIL.map((late, n) => (
              <circle key={late} data-track={i} data-late={late} r={BALL * (0.5 + 0.15 * n)} fill={seat.color} opacity={0.2 + 0.12 * n} style={place} aria-hidden="true" />
            ))}
          </g>
        );
      })}
      {/* Wszystkie piłki nad smugami, moja na wierzchu. */}
      {entries.map((e, i) => ({ ...e, i })).toSorted((a, b) => Number(a.seat.id === me) - Number(b.seat.id === me)).map(({ seat, i }) => (
        <g key={seat.id} data-track={i} data-late="0" style={place} role="img" aria-label={seat.nick}><BallFace seat={seat} mine={seat.id === me} /></g>
      ))}
    </g>
  );
}

/** Koniec dołka. `paths`: bez powtórki (odświeżenie, ograniczony ruch) całą drogę pokazują linie. */
function Final({ entries, course, me, at, paths }: { entries: Entry[]; course: MinigolfCourse; me: string; at: MinigolfView["balls"]; paths: boolean }) {
  const holed = entries.filter((e) => e.rolls.at(-1)?.outcome === "holed");
  return (
    <>
      {paths && entries.flatMap(({ seat, rolls }) => rolls.map((r, n) => (
        // Skok przez portal to dwie próbki w tej samej chwili: linia się tam urywa.
        <path key={`${seat.id}:${n}`} data-path="" d={r.frames.map(([t, x, y], i) => `${i === 0 || r.frames[i - 1][0] === t ? "M" : "L"}${x} ${y}`).join(" ")}
          fill="none" stroke={seat.color} strokeOpacity="0.45" strokeWidth="0.8" strokeLinejoin="round" aria-hidden="true" />
      )))}
      {entries.map(({ seat }) => {
        const slot = holed.findIndex((e) => e.seat.id === seat.id);
        const [x, y] = slot >= 0 ? aroundCup(course.cup, slot, holed.length) : at[seat.id].at!;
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
      <path d={`M${-BALL} 0 H${-BALL - 3 - 12 * share}`} stroke={color} strokeOpacity="0.6" strokeWidth="2.4" strokeLinecap="round" />
      <path d={`M${BALL + 1.5} 0 H${end - 3}`} stroke={color} strokeWidth="1.4" strokeLinecap="round" />
      <path d={`M${end} 0 l-3.6 -2.2 v4.4 Z`} fill={color} />
    </g>
  );
}

function Board({ course, handlers, children }: { course: MinigolfCourse; handlers?: ReturnType<typeof aimHandlers>; children: ReactNode }) {
  return (
    <svg viewBox={`${-PAD} ${-PAD} ${MINIGOLF_COURSE_WIDTH + 2 * PAD} ${MINIGOLF_COURSE_HEIGHT + 2 * PAD}`} aria-label={`Dołek ${course.name}`}
      className={`mx-auto block w-full max-w-[var(--board-limit)] select-none transition-[max-width] duration-180 ${handlers ? "touch-none cursor-crosshair" : ""}`} {...handlers}>
      <Ground course={course} />
      {children}
    </svg>
  );
}

/** Uderzenia każdego na tym dołku. Kto skończył, ma znak przy liczbie; cudzych piłek w trakcie gry nie widać. */
function Strokes({ seats, view, mine, count }: { seats: Seat[]; view: MinigolfView; mine: string; count: number | null }) {
  return (
    <div className={`flex min-h-6 items-center justify-center ${seats.length > 4 ? "gap-1" : "gap-2"}`} aria-label="Uderzenia na tym dołku">
      {seats.map((s) => {
        const rolling = s.id === mine && count !== null;
        const { strokes, score } = view.balls[s.id];
        const value = rolling ? count : (score ?? strokes);
        const done = !rolling && score !== null;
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
  const [rolling, setRolling] = useState(false);
  // Powtórkę ogląda ten, kto był przy dołku przed odsłoną; po odświeżeniu od razu stoi wynik.
  const [replay, setReplay] = useState<"todo" | "seen" | "skipped">(view.phase === "play" ? "todo" : "skipped");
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
  const reveal = view.phase === "reveal" && !rolling;
  const replaying = reveal && replay === "todo";
  const entries: Entry[] = reveal ? seats.map((seat) => ({ seat, rolls: view.balls[seat.id].rolls ?? [], score: view.balls[seat.id].score })) : [];
  // Przed malowaniem, żeby suma z tego dołka nie mignęła w nagłówku przed powtórką.
  useLayoutEffect(() => {
    onRolling?.(rolling || replaying);
    return () => onRolling?.(false);
  }, [rolling, replaying]);
  const seen = () => {
    setReplay(canAnimate() ? "seen" : "skipped");
    if (entries.some((e) => e.score === 1 || e.score === MINIGOLF_FAILED)) onHighlight?.();
  };
  const last = rolls.at(-1)?.outcome;
  // Karę za wodę widać dopiero, gdy piłka do niej wpadnie.
  const count = rolling && ball ? Math.max(1, ball.strokes - (last === "water" ? 1 : 0)) : null;
  const waiting = seats.filter((s) => s.id !== me && waitingFor.includes(s.id));
  const wait = waiting.length === 1 ? `Czekamy na: ${waiting[0].nick}` : `Czekamy na ${plural(waiting.length, "osobę", "osoby", "osób")}`;
  const status = dropped ? "Czekamy na połączenie"
    : rolling ? "Piłka się toczy"
    : replaying ? "Powtórka"
    : reveal ? "Uderzenia na dołku"
    : !ball ? "Piłki zobaczysz po dołku"
    : ball.score === MINIGOLF_FAILED ? `Bez trafienia: ${MINIGOLF_FAILED}. ${wait}`
    : ball.score !== null ? `${ball.score === 1 ? "Za pierwszym razem!" : "W dołku!"} ${wait}`
    : last === "water" && !shot ? "Woda: +1, wracasz na miejsce"
    : shot ? "Puść, żeby uderzyć. Wróć palcem, żeby anulować." : "Odciągnij palec do tyłu i puść.";
  // Tor jest wyższy niż szerszy. Szerokość liczymy z wysokości wolnej po nagłówku, wierszach i tacy, żeby całość mieściła się bez przewijania;
  // obserwator ma w nagłówku dodatkowy wiersz.
  const taken = (reveal ? 330 : 270) + (mine ? 0 : 42);
  const limit = `calc((100dvh - ${taken}px) * ${(MINIGOLF_COURSE_WIDTH + 2 * PAD) / (MINIGOLF_COURSE_HEIGHT + 2 * PAD)})`;
  return (
    <div className="flex flex-1 flex-col gap-2" style={{ "--board-limit": limit } as CSSProperties}>
      <div className="flex min-h-6 items-center justify-between gap-3">
        <span className="label">Dołek <span className="font-mono tabular-nums">{view.hole}/{view.count}</span> · {course.name}</span>
        {ball && (active || rolling) && (
          <span className="text-sm text-fg-muted">
            {shot ? "Siła" : "Uderzenie"} <span className="font-mono tabular-nums text-fg">{shot ? shot.power : `${Math.min(MINIGOLF_MAX_STROKES, count ?? ball.strokes + 1)}/${MINIGOLF_MAX_STROKES}`}</span>
          </span>
        )}
      </div>
      <Moment store={moments} color={(id) => seats.find((s) => s.id === id)?.color} />
      <Board course={course} handlers={active ? handlers : undefined}>
        {course.gates?.map((g, i) => <Mill key={i} gate={g} clock={rolling || (view.phase === "play" && ball?.score === null) ? clock : null} />)}
        {/* Cudze piłki pod moją i dopiero, gdy moja stanęła: inaczej odsłona wyprzedzałaby moje uderzenie. */}
        {!rolling && !reveal && seats.map((s) => {
          const { at, rolls } = view.balls[s.id];
          return s.id !== me && at && rolls && <Ball key={s.id} seat={s} mine={false} at={at} rolls={rolls} course={course} />;
        })}
        {shot && ball?.at && <Aim course={course} at={ball.at} shot={shot} color={mine!.color} />}
        {ball?.at && (
          <Ball seat={mine!} mine at={ball.at} rolls={rolls} course={course} hidden={reveal}
            onRolling={(roll) => {
              if (roll) clock.start(roll.tick);
              setRolling(!!roll);
            }}
            onLanded={(roll, n) => {
              if (roll.outcome === "water") navigator.vibrate?.(VIBRATE.mistake);
              if (roll.outcome === "holed" && n === 1) moments.show({ text: "Za pierwszym razem!", playerId: me });
            }} />
        )}
        {replaying && <Replay entries={entries} course={course} me={me} onDone={seen} onAce={(s) => s.id !== me && moments.show({ text: `${s.nick}: za pierwszym razem!`, playerId: s.id })} />}
        {reveal && !replaying && <Final entries={entries} course={course} me={me} at={view.balls} paths={replay === "skipped"} />}
        <Flag at={course.cup} />
      </Board>
      <Strokes seats={seats} view={view} mine={me} count={count} />
      <p className="flex min-h-5 items-center justify-center gap-2 text-center text-sm text-fg-muted" aria-live="polite">
        {active && !shot && last !== "water" && <HandSwipeRight size={20} aria-hidden />}
        {status}
      </p>
      {/* W trakcie gry nie ma przycisku, więc nie ma też tacy: jej miejsce dostaje tor. */}
      {reveal && (
        <StickyBar className="mt-auto">
          {replaying ? (
            <button key="skip" type="button" className="btn btn-ghost w-full" onClick={() => setReplay("seen")}>Pomiń powtórkę</button>
          ) : dropped ? <TrayNote>Czekamy na połączenie</TrayNote> : !mine ? <TrayNote>Oglądasz odsłonę</TrayNote> : waitingFor.includes(me) ? (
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

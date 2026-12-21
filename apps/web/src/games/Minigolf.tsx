import { Check, HandSwipeRight } from "@phosphor-icons/react";
import {
  initials, type LobbyPlayer, MINIGOLF_BALL_RADIUS, MINIGOLF_COURSE_HEIGHT, MINIGOLF_COURSE_WIDTH, MINIGOLF_CUP_RADIUS, MINIGOLF_FAILED, MINIGOLF_HOLES,
  MINIGOLF_MAX_POWER, MINIGOLF_MAX_STROKES, MINIGOLF_RANGE_PER_POWER, type MinigolfCourse, type MinigolfMove, type MinigolfPoint, type MinigolfRoll, type MinigolfShot, minigolfShotFromDrag, type MinigolfView,
} from "@kwadrans/games";
import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { RoundTable, StickyBar, TrayNote, WaitingNote } from "../screens/ui.tsx";
import { aimHandlers, type Drag } from "./Kapsle.tsx";
import { firstWall, rollFrames } from "./minigolfShow.ts";

interface Props {
  view: MinigolfView;
  me: string;
  players: LobbyPlayer[];
  waitingFor: string[];
  dropped?: boolean;
  onMove: (move: MinigolfMove) => void;
  /** Toczy się moja piłka: nagłówek trzyma jeszcze sumy sprzed dołka. */
  onRolling?: (rolling: boolean) => void;
}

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

/** Nieruchome części dołka. */
function Ground({ course }: { course: MinigolfCourse }) {
  const [x, y] = course.cup;
  return (
    <g aria-hidden="true">
      <polygon points={points(course.outline)} className="fill-grass" />
      {course.water?.map((p, i) => <polygon key={i} data-water="" points={points(p)} className="fill-water stroke-fg/25" strokeWidth="0.6" />)}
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
function Ball({ seat, mine, at, rolls, onRolling }: { seat: Seat; mine: boolean; at: MinigolfPoint; rolls: MinigolfRoll[]; onRolling?: (rolling: boolean) => void }) {
  const [shown, setShown] = useState(rolls.length);
  const node = useRef<SVGGElement>(null);
  const current = rolls[shown] as MinigolfRoll | undefined;
  // Przed malowaniem, żeby piłka i wynik nie mignęły w miejscu, do którego dopiero się toczą.
  useLayoutEffect(() => {
    onRolling?.(!!current);
    if (!current) return;
    const done = () => setShown((n) => n + 1);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || document.hidden || !node.current?.animate) return done();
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
  useEffect(() => () => onRolling?.(false), []);
  const [x, y] = current ? current.frames[0].slice(1) : at;
  const holed = !current && rolls.at(-1)?.outcome === "holed";
  return (
    <g ref={node} data-ball={seat.nick} style={{ transform: `translate(${x}px, ${y}px)` }} role="img" aria-label={`${seat.nick}${mine ? " (ty)" : ""}${holed ? ", w dołku" : ""}`}>
      <g transform={holed ? "scale(0.75)" : undefined}>
        {mine && !holed && <circle r={BALL + 1.1} fill="none" className="stroke-fg" strokeWidth="0.7" />}
        <circle r={BALL} fill={seat.color} className="stroke-bg" strokeWidth="0.5" />
        <text className="fill-bg font-extrabold" fontSize={seat.label.length > 1 ? 2.4 : 3.4} textAnchor="middle" dominantBaseline="central">{seat.label}</text>
      </g>
    </g>
  );
}

/** Proca: guma za piłką, linia kierunku do pierwszej ściany i znacznik, dokąd doleci swobodna piłka. Za ścianą znacznika nie ma. */
function Aim({ course, at, shot, color }: { course: MinigolfCourse; at: MinigolfPoint; shot: MinigolfShot; color: string }) {
  const wall = firstWall(course, at, shot.angle);
  const length = Math.hypot(wall[0] - at[0], wall[1] - at[1]);
  const reach = shot.power * MINIGOLF_RANGE_PER_POWER;
  const stops = reach <= length - BALL;
  const end = stops ? reach : length;
  return (
    <g data-aim="" transform={`translate(${at}) rotate(${shot.angle / 10})`} aria-hidden="true">
      <path d={`M${-BALL} 0 H${-BALL - 3 - (12 * shot.power) / MINIGOLF_MAX_POWER}`} stroke={color} strokeOpacity="0.6" strokeWidth="2.4" strokeLinecap="round" />
      <path d={`M${BALL} 0 H${end}`} stroke={color} strokeWidth="1.1" strokeLinecap="round" />
      {stops && <path d={`M${end} 0 H${length}`} className="stroke-fg/40" strokeWidth="0.6" strokeDasharray="1.2 2" />}
      {stops && <circle cx={end} r={BALL} data-reach="" className="fill-bg/40" stroke={color} strokeWidth="0.9" />}
    </g>
  );
}

function Board({ course, handlers, children }: { course: MinigolfCourse; handlers?: ReturnType<typeof aimHandlers>; children: ReactNode }) {
  return (
    <svg viewBox={`${-PAD} ${-PAD} ${MINIGOLF_COURSE_WIDTH + 2 * PAD} ${MINIGOLF_COURSE_HEIGHT + 2 * PAD}`} aria-label={`Dołek ${course.name}`}
      className={`mx-auto block w-full max-w-[var(--board-limit)] select-none ${handlers ? "touch-none cursor-crosshair" : ""}`} {...handlers}>
      <Ground course={course} />
      {children}
    </svg>
  );
}

/** Uderzenia każdego na tym dołku. Kto skończył, ma znak przy liczbie; cudzych piłek w trakcie gry nie widać. */
function Strokes({ seats, view, mine, count }: { seats: Seat[]; view: MinigolfView; mine: string; count: number | null }) {
  return (
    <div className="flex min-h-6 items-center justify-center gap-2" aria-label="Uderzenia na tym dołku">
      {seats.map((s) => {
        const rolling = s.id === mine && count !== null;
        const { strokes, score } = view.balls[s.id];
        const value = rolling ? count : (score ?? strokes);
        const done = !rolling && score !== null;
        return (
          <span key={s.id} role="img" data-strokes={value} title={s.nick} aria-label={`${s.nick}, ${done ? (score === MINIGOLF_FAILED ? "bez trafienia, 7" : `w dołku, ${value}`) : `uderzenia: ${value}`}`} className="flex items-center gap-1">
            <b className="flex size-5.5 items-center justify-center rounded-full text-xs text-bg" style={{ backgroundColor: s.color }}>{s.label}</b>
            <span className={`font-mono text-xs font-semibold tabular-nums ${done ? "text-fg" : "text-fg-muted"}`}>{value}</span>
            {done && score !== MINIGOLF_FAILED && <Check size={12} weight="bold" className="text-success" aria-hidden />}
          </span>
        );
      })}
    </div>
  );
}

function Hole({ view, me, players, waitingFor, dropped, onMove, onRolling }: Props) {
  const seats = seatsOf(view, players);
  const course = MINIGOLF_HOLES[view.course];
  const mine = seats.find((s) => s.id === me);
  const ball = mine && view.balls[me];
  const rolls = ball?.rolls ?? [];
  const [rolling, setRolling] = useState(false);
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
    if (commit && value && ball) onMove({ type: "stroke", ...value, tick: 0, nonce: view.nonce, hole: view.hole, stroke: ball.strokes + 1 });
  }, minigolfShotFromDrag);
  const reveal = view.phase === "reveal" && !rolling;
  const last = rolls.at(-1)?.outcome;
  // Karę za wodę widać dopiero, gdy piłka do niej wpadnie.
  const count = rolling && ball ? Math.max(1, ball.strokes - (last === "water" ? 1 : 0)) : null;
  const status = rolling ? "Piłka się toczy"
    : reveal ? "Uderzenia na dołku"
    : !ball ? "Piłki zobaczysz po dołku"
    : ball.score === MINIGOLF_FAILED ? `Bez trafienia: ${MINIGOLF_FAILED}`
    : ball.score !== null ? (ball.score === 1 ? "Dołek za pierwszym razem!" : "W dołku!")
    : last === "water" && !shot ? "Woda: +1, wracasz na miejsce"
    : shot ? "Puść, żeby uderzyć. Wróć palcem, żeby anulować." : "Odciągnij palec do tyłu i puść.";
  return (
    <>
      <div className="flex min-h-6 items-center justify-between gap-3">
        <span className="label">Dołek <span className="font-mono tabular-nums">{view.hole}/{view.count}</span> · {course.name}</span>
        {ball && (active || rolling) && (
          <span className="text-sm text-fg-muted">Uderzenie <span className="font-mono tabular-nums text-fg">{Math.min(MINIGOLF_MAX_STROKES, count ?? ball.strokes + 1)}/{MINIGOLF_MAX_STROKES}</span></span>
        )}
      </div>
      <Board course={course} handlers={active ? handlers : undefined}>
        {/* Cudze piłki pod moją i dopiero, gdy moja stanęła: inaczej odsłona wyprzedzałaby moje uderzenie. */}
        {!rolling && seats.map((s) => {
          const { at, rolls } = view.balls[s.id];
          return s.id !== me && at && rolls && <Ball key={s.id} seat={s} mine={false} at={at} rolls={rolls} />;
        })}
        {shot && ball?.at && <Aim course={course} at={ball.at} shot={shot} color={mine!.color} />}
        {ball?.at && <Ball seat={mine!} mine at={ball.at} rolls={rolls} onRolling={(on) => { setRolling(on); onRolling?.(on); }} />}
        <Flag at={course.cup} />
      </Board>
      <Strokes seats={seats} view={view} mine={me} count={count} />
      <p className="flex min-h-5 items-center justify-center gap-2 text-center text-sm text-fg-muted" aria-live="polite">
        {active && !shot && last !== "water" && <HandSwipeRight size={20} aria-hidden />}
        {status}
      </p>
      <StickyBar className="mt-auto">
        {dropped ? <TrayNote>Czekamy na połączenie</TrayNote> : reveal ? (
          !mine ? <TrayNote>Oglądasz odsłonę</TrayNote> : waitingFor.includes(me) ? (
            <button key="next" type="button" className="btn btn-player w-full" style={{ backgroundColor: mine.color }}
              onClick={() => onMove({ type: "next", nonce: view.nonce, hole: view.hole })}>
              {view.hole === view.count ? "Wyniki" : "Dalej"}
            </button>
          ) : <WaitingNote nicks={seats.filter((s) => waitingFor.includes(s.id)).map((s) => s.nick)} />
        ) : !mine ? <TrayNote>Gracze uderzają</TrayNote> : active || rolling ? (
          // Bez przycisku: taca pokazuje siłę, a palec może na nią zjechać w trakcie gestu.
          <div className="flex min-h-13.5 w-full items-center gap-3 rounded-btn bg-raised px-4 text-sm text-fg-muted">
            Siła
            <div className="h-3 flex-1 overflow-hidden rounded-full bg-line" aria-hidden>
              <div className="h-full rounded-full" style={{ width: `${shot?.power ?? 0}%`, backgroundColor: mine.color }} />
            </div>
            <b className="w-9 text-right font-mono text-base tabular-nums text-fg">{shot?.power ?? 0}</b>
          </div>
        ) : <WaitingNote nicks={seats.filter((s) => waitingFor.includes(s.id)).map((s) => s.nick)} />}
      </StickyBar>
    </>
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
  return (
    // Tor jest wyższy niż szerszy. Szerokość liczymy z wysokości wolnej po nagłówku, wierszach i tacy, żeby całość mieściła się bez przewijania;
    // obserwator ma w nagłówku dodatkowy wiersz.
    <div className="flex flex-1 flex-col gap-2" style={{ "--board-limit": `calc((100dvh - ${view.players.includes(me) ? 330 : 372}px) * ${(MINIGOLF_COURSE_WIDTH + 2 * PAD) / (MINIGOLF_COURSE_HEIGHT + 2 * PAD)})` } as CSSProperties}>
      {/* Ten sam klucz w grze i w odsłonie: ostatnia piłka dotacza się, zanim pokażą się wyniki. */}
      <Hole key={`${view.nonce}:${view.hole}`} {...props} />
    </div>
  );
}

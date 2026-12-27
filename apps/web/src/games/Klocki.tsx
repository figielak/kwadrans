import {
  KLOCKI_COUNT,
  KLOCKI_SHAPES,
  KLOCKI_SIZE,
  KLOCKI_STARS,
  KLOCKI_TRIAL_MS,
  klockiClosing,
  klockiDiscard,
  klockiFitsAnywhere,
  klockiIsEnded,
  klockiPlace,
  klockiStars,
  type KlockiShapeId,
  klockiStart,
  type KlockiStep,
  type KlockiTrial,
  type KlockiView,
  type LobbyPlayer,
} from "@kwadrans/games";
import { Prohibit, Star, Trash } from "@phosphor-icons/react";
import { type CSSProperties, type PointerEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLive } from "../live.ts";
import { formatBest, formatTie } from "../screens/format.ts";
import { Intro, Scores } from "../screens/ui.tsx";
import { KLOCKI_WOOD, KLOCKI_WOOD_EDGE } from "./colors.ts";
import { VIBRATE } from "../vibrate.ts";
import { celebrate, type Effect } from "./klockiShow.ts";
import { type Grid, heldAt, LIFT, snap } from "./klockiDrag.ts";

/** Przerwa między polami planszy, w px. */
const GAP = 3;
/** Odległość pól klocka na tacy: 5 pól mieści się w miejscu 74 px. */
const TRAY_PITCH = 14;
/** Powrót klocka na tacę, gdy nie miał gdzie wylądować. */
const RETURN_MS = 180;
/** Drgnięcie planszy po zamknięciu linii. */
const JOLT_MS = 220;
/** Punkty dobiegają do nowej liczby. */
const COUNT_MS = 400;
/** Tyle widać planszę po końcu, zanim pojawi się wynik. */
const OVER_MS = 1500;

/** Pole klocka: drewno z ciemniejszą dolną krawędzią. */
const WOOD = { backgroundColor: KLOCKI_WOOD, borderBottom: `3px solid ${KLOCKI_WOOD_EDGE}` };

const reducedMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const CELLS = Array.from({ length: KLOCKI_SIZE ** 2 }, (_, i) => ({ x: i % KLOCKI_SIZE, y: Math.floor(i / KLOCKI_SIZE) }));

const PREVIEW_ROWS = [".....", ".....", "##.##", "##.##"];

/** Podgląd na ekranie instrukcji: klocek czeka nad luką, a potem w nią wchodzi i zamyka dwa rzędy naraz. */
export function Preview({ color = "var(--color-fg)" }: { color?: string }) {
  return (
    <span className="grid grid-cols-5 gap-1">
      {[...PREVIEW_ROWS.join("")].map((c, i) => {
        const above = i % 5 === 2 && i < 10;
        const gap = i % 5 === 2 && i >= 10;
        return (
          <span key={i} className="relative size-6 rounded-sm bg-raised" style={c === "#" ? WOOD : undefined}>
            {above && <span className="absolute inset-0 animate-[preview-half_2.4s_linear_infinite] rounded-sm" style={{ backgroundColor: color }} />}
            {gap && <span className="absolute inset-0 animate-[preview-half_2.4s_linear_-1.2s_infinite] rounded-sm opacity-0" style={{ backgroundColor: color }} />}
            {i >= 10 && <span className="absolute inset-0 animate-[preview-half_2.4s_linear_-1.2s_infinite] rounded-sm opacity-0" style={{ outline: `2px solid ${color}`, outlineOffset: -2 }} />}
          </span>
        );
      })}
    </span>
  );
}

/** Plansza na koniec próby, z zapisanych masek rzędów. */
function FinalBoard({ board, gap, className }: { board: readonly number[]; gap: number; className: string }) {
  return (
    <div className={`grid aspect-square grid-cols-7 ${className}`} style={{ gap }} aria-hidden>
      {CELLS.map(({ x, y }) => (
        <span key={`${x},${y}`} className="rounded-sm bg-raised" style={(board[y] >> x) & 1 ? { backgroundColor: KLOCKI_WOOD } : undefined} />
      ))}
    </div>
  );
}

/** Klocek na tacy jest drewniany, trzymany ma kolor gracza (`color`). */
function Shape({ id, pitch, gap, color }: { id: KlockiShapeId; pitch: number; gap: number; color?: string }) {
  const { cells, width, height } = KLOCKI_SHAPES[id];
  return (
    <span className="relative block" style={{ width: width * pitch - gap, height: height * pitch - gap }}>
      {cells.map(([x, y]) => (
        <span key={`${x},${y}`} className="absolute rounded-sm" style={{ left: x * pitch, top: y * pitch, width: pitch - gap, height: pitch - gap, ...(color ? { backgroundColor: color } : WOOD) }} />
      ))}
    </span>
  );
}

/** Miejsce pola w warstwie efektów, w procentach planszy z przerwami. */
const cellBox = (x: number, y: number): CSSProperties => {
  const at = (n: number) => `calc((100% + ${GAP}px) * ${n} / ${KLOCKI_SIZE})`;
  const size = `calc((100% + ${GAP}px) / ${KLOCKI_SIZE} - ${GAP}px)`;
  return { left: at(x), top: at(y), width: size, height: size };
};

interface Held {
  /** Nowy przy każdym podniesieniu: powrót poprzedniego klocka nie może zdjąć następnego. */
  key: number;
  slot: number;
  id: KlockiShapeId;
  pitch: number;
}
type Ghost = [x: number, y: number] | null;

/** Liczba dobiega do nowej wartości zamiast przeskoczyć; ostatnia zmiana wygrywa. */
function useCountUp(value: number) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (reducedMotion || from.current === value) {
      from.current = value;
      return setShown(value);
    }
    const base = from.current;
    const start = performance.now();
    let raf = requestAnimationFrame(function frame(now) {
      const t = Math.min(1, Math.max(0, now - start) / COUNT_MS);
      from.current = Math.round(base + (value - base) * (1 - (1 - t) ** 3));
      setShown(from.current);
      if (t < 1) raf = requestAnimationFrame(frame);
    });
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return shown;
}

/** Pięć gwiazdek za progi punktów; `pop` ożywia każdą zdobytą po kolei (ekran końcowy). */
function Stars({ score, color, size, pop = false }: { score: number; color?: string; size: number; pop?: boolean }) {
  const got = klockiStars(score);
  return (
    <span className="flex justify-center" role="img" aria-label={`Gwiazdki: ${got} z ${KLOCKI_STARS.length}`}>
      {KLOCKI_STARS.map((at, i) => (
        <Star
          key={i < got ? `on${at}` : at}
          size={size}
          weight={i < got ? "fill" : "regular"}
          className={i < got ? "animate-[stone-pop_0.35s_ease-out_backwards]" : "text-fg-subtle"}
          style={i < got ? { color, animationDelay: pop ? `${i * 150}ms` : undefined } : undefined}
        />
      ))}
    </span>
  );
}

/** Punkty z gwiazdkami i paskiem do następnej, w miejscu jednego kafla. */
function Points({ score, color, bump }: { score: number; color: string; bump: number }) {
  const shown = useCountUp(score);
  const got = klockiStars(score);
  const from = KLOCKI_STARS[got - 1] ?? 0;
  const to = KLOCKI_STARS[got];
  const part = to === undefined ? 1 : (score - from) / (to - from);
  return (
    <div className="flex flex-col items-center gap-0.5">
      <Stars score={score} color={color} size={12} />
      <b key={bump} className={`font-mono text-xl leading-tight tabular-nums ${bump ? "animate-[stone-pop_0.35s_ease-out]" : ""}`} aria-label={`Punkty: ${score}`}>
        {shown}
      </b>
      <span className="h-1 w-full overflow-hidden rounded-full bg-raised" aria-hidden>
        <span className="block h-full origin-left transition-transform duration-300" style={{ backgroundColor: color, transform: `scaleX(${part})` }} />
      </span>
    </div>
  );
}

function Count({ label, value }: { label: string; value: number }) {
  return (
    <p className="text-[11px] leading-tight font-semibold text-fg-muted">
      {label}
      <b className="block font-mono text-lg leading-tight text-fg tabular-nums">{value}</b>
    </p>
  );
}

interface PlayProps {
  queue: readonly KlockiShapeId[];
  color: string;
  onScore: (score: number) => void;
  onRound?: (msLeft: number | null) => void;
  onEnd: (steps: KlockiStep[]) => void;
}

/** Jedna próba: plansza, taca i przeciąganie. Kolejka z pierwszego renderu zostaje do końca. */
function Play({ queue, color, onScore, onRound, onEnd }: PlayProps) {
  const [trial, setTrial] = useState(() => klockiStart(queue));
  const [held, setHeld] = useState<Held | null>(null);
  const [ghost, setGhost] = useState<Ghost>(null);
  const [choosing, setChoosing] = useState(false);
  const [effect, setEffect] = useState<Effect | null>(null);
  const [ended, setEnded] = useState<string | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);
  const heldRef = useRef<HTMLDivElement | null>(null);
  /** Palec, który trzyma klocek; pozycja idzie prosto w DOM, bez stanu Reacta. */
  const drag = useRef<{ pointer: number; held: Held; x: number; y: number; ghost: Ghost } | null>(null);
  const steps = useRef<KlockiStep[]>([]);
  const lifts = useRef(0);
  const streak = useRef(0);
  const tileRef = useRef<HTMLDivElement | null>(null);
  const live = useRef({ trial, onScore, onRound, onEnd, done: false });
  live.current.trial = trial;
  Object.assign(live.current, { onScore, onRound, onEnd });

  const stuck = !trial.discarded && !trial.tray.some((id) => id && klockiFitsAnywhere(trial.board, id));
  const discarding = !ended && (choosing || stuck);

  function finish(reason: string) {
    if (live.current.done) return;
    live.current.done = true;
    drag.current = null;
    setHeld(null);
    setGhost(null);
    setEnded(reason);
  }

  useEffect(() => {
    if (!ended) return;
    const timer = setTimeout(() => live.current.onEnd(steps.current), document.hidden ? 0 : OVER_MS);
    return () => clearTimeout(timer);
  }, [ended]);

  useEffect(() => {
    // Zegar ścienny, bo limit pokoju biegnie także wtedy, gdy telefon śpi, a `performance.now()` może wtedy stać.
    const deadline = Date.now() + KLOCKI_TRIAL_MS;
    let shown = -1;
    const check = () => {
      if (live.current.done) return;
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      if (left !== shown) live.current.onRound?.(left * 1000);
      shown = left;
      if (left === 0) finish("Koniec czasu");
    };
    check();
    const timer = setInterval(check, 250);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      live.current.onRound?.(null);
    };
  }, []);

  /** Nagroda za położenie: efekt, drgnięcie planszy i wibracja, tym mocniejsze, im więcej linii naraz. */
  function reward(before: KlockiTrial, after: KlockiTrial, id: KlockiShapeId, x: number, y: number) {
    const next = celebrate(before, after, id, x, y, streak.current);
    streak.current = next.streak;
    setEffect(next);
    navigator.vibrate?.(VIBRATE[next.vibrate]);
    if (!next.jolt || reducedMotion) return;
    const move = (k: number) => ({ transform: `translate(${next.jolt * k}px, ${-next.jolt * k * 0.6}px) rotate(${next.jolt * k * 0.08}deg)` });
    tileRef.current?.animate([move(0), move(1), move(-0.8), move(0.45), move(-0.2), move(0)], { duration: JOLT_MS, easing: "ease-out" });
  }

  function commit(next: KlockiTrial | null, step: KlockiStep) {
    if (!next || live.current.done) return;
    steps.current.push(step);
    // Od razu, nie dopiero po renderze: następny dotyk może przyjść w tej samej klatce.
    live.current.trial = next;
    setTrial(next);
    setChoosing(false);
    live.current.onScore(next.score);
    if (!klockiIsEnded(next)) return;
    const all = next.used === queue.length;
    if (all) navigator.vibrate?.(VIBRATE.star);
    finish(all ? "Wszystkie klocki ułożone!" : "Nic już nie pasuje");
  }

  function grid(): Grid {
    const box = boardRef.current!.getBoundingClientRect();
    return { left: box.left, top: box.top, pitch: (box.width + GAP) / KLOCKI_SIZE };
  }

  function heldTransform({ held: { id, pitch }, x, y }: { held: Held; x: number; y: number }) {
    const { width, height } = KLOCKI_SHAPES[id];
    return `translate(${x - (width * pitch - GAP) / 2}px, ${y - LIFT - (height * pitch - GAP)}px)`;
  }

  function follow() {
    const d = drag.current;
    if (!d) return;
    if (heldRef.current) heldRef.current.style.transform = heldTransform(d);
    const at = heldAt(d.held.id, d, grid());
    const next = snap(live.current.trial.board, d.held.id, at.x, at.y);
    if (next?.[0] === d.ghost?.[0] && next?.[1] === d.ghost?.[1]) return;
    d.ghost = next;
    setGhost(next);
  }
  // Podniesiony klocek stoi nad palcem już w pierwszej klatce.
  useLayoutEffect(follow, [held]);

  function lift(e: PointerEvent<HTMLElement>, slot: number) {
    const id = live.current.trial.tray[slot];
    if (!id || live.current.done || drag.current || e.button !== 0) return;
    if (discarding) return commit(klockiDiscard(live.current.trial, slot), [slot, -1, -1]);
    e.currentTarget.setPointerCapture(e.pointerId);
    const next = { key: ++lifts.current, slot, id, pitch: grid().pitch };
    drag.current = { pointer: e.pointerId, held: next, x: e.clientX, y: e.clientY, ghost: null };
    setHeld(next);
  }

  function move(e: PointerEvent<HTMLElement>) {
    if (drag.current?.pointer !== e.pointerId) return;
    drag.current.x = e.clientX;
    drag.current.y = e.clientY;
    follow();
  }

  function drop(e: PointerEvent<HTMLElement>, cancelled = false) {
    if (drag.current?.pointer !== e.pointerId) return;
    if (!cancelled) move(e);
    const d = drag.current;
    drag.current = null;
    setGhost(null);
    const { held: h, ghost: target } = d;
    if (target && !cancelled) {
      setHeld(null);
      const before = live.current.trial;
      const next = klockiPlace(before, h.slot, ...target);
      if (next) reward(before, next, h.id, ...target);
      return commit(next, [h.slot, ...target]);
    }
    const layer = heldRef.current;
    const gone = () => setHeld((now) => (now?.key === h.key ? null : now));
    if (!layer || reducedMotion) return gone();
    const box = e.currentTarget.getBoundingClientRect();
    const { width, height } = KLOCKI_SHAPES[h.id];
    const scale = TRAY_PITCH / h.pitch;
    const home = `translate(${box.left + box.width / 2 - (width * TRAY_PITCH) / 2}px, ${box.top + box.height / 2 - (height * TRAY_PITCH) / 2}px) scale(${scale})`;
    layer.animate([{ transform: heldTransform(d) }, { transform: home }], { duration: RETURN_MS, easing: "ease-out", fill: "forwards" }).finished.then(gone, gone);
  }

  const shadow = held && ghost ? klockiClosing(trial.board, held.id, ...ghost) : null;

  return (
    <section data-play className="-mx-4 flex flex-col gap-2 overflow-x-clip px-4 select-none">
      <div ref={tileRef} className="tile relative mx-auto w-full max-w-[calc(var(--view-h)-21.5rem)] p-2">
        <div ref={boardRef} data-board className="grid aspect-square grid-cols-7" style={{ gap: GAP }} role="img" aria-label="Plansza 7 na 7">
          {CELLS.map(({ x, y }) => {
            const taken = (trial.board[y] >> x) & 1;
            const fresh = !!taken && !!effect?.placed.includes(`${x},${y}`);
            const shaded = !taken && shadow && (shadow.board[y] >> x) & 1;
            const closes = shadow && (shadow.rows.includes(y) || shadow.columns.includes(x));
            return (
              <span
                key={fresh ? `${x},${y},${effect!.key}` : `${x},${y}`}
                data-cell={`${x},${y}`}
                data-state={taken ? "taken" : shaded ? "ghost" : "free"}
                className={`rounded-sm bg-raised ${fresh ? "animate-[stone-pop_0.35s_ease-out]" : ""}`}
                style={{
                  ...(taken && WOOD),
                  // Zapowiedź: pola linii, którą ten klocek zamknie, już się rozgrzewają.
                  ...(taken && closes && { backgroundColor: `color-mix(in srgb, ${color} 55%, ${KLOCKI_WOOD})` }),
                  ...(shaded && { backgroundColor: `color-mix(in srgb, ${color} 45%, transparent)` }),
                  ...((shaded || closes) && { outline: `2px ${closes ? "solid" : "dashed"} ${color}`, outlineOffset: -2 }),
                }}
              />
            );
          })}
        </div>
        {effect && (effect.lines > 0 || effect.star > 0) && (
          <div key={effect.key} className="pointer-events-none absolute inset-2" aria-hidden>
            {effect.cleared.map(({ x, y, delay }) => (
              <span key={`${x},${y}`} className="absolute animate-[klocki-clear_0.4s_ease-in_forwards] rounded-sm" style={{ ...cellBox(x, y), backgroundColor: color, animationDelay: `${delay}ms` }} />
            ))}
            {!reducedMotion &&
              effect.splinters.map(({ x, y, dx, dy, turn, delay }, i) => (
                <span
                  key={i}
                  className="absolute size-2 animate-[klocki-splinter_0.6s_ease-out_forwards] rounded-xs opacity-0"
                  style={{ left: `${((x + 0.4) / KLOCKI_SIZE) * 100}%`, top: `${((y + 0.4) / KLOCKI_SIZE) * 100}%`, backgroundColor: i % 3 ? color : i % 2 ? "var(--color-fg)" : KLOCKI_WOOD, animationDelay: `${delay + 120}ms`, "--dx": `${dx}px`, "--dy": `${dy}px`, "--turn": `${turn}deg` } as CSSProperties}
                />
              ))}
            <span className="absolute z-10 -translate-x-1/2 -translate-y-1/2" style={effect.at}>
              <span className="flex animate-[klocki-shout_1.2s_ease-out_forwards] flex-col items-center rounded-card bg-bg/85 px-3 py-1.5 leading-tight whitespace-nowrap">
                {(effect.word ?? (effect.star ? "Gwiazdka!" : null)) && (
                  <span className="text-xl font-extrabold" style={{ color }}>
                    {effect.word ?? "Gwiazdka!"}
                  </span>
                )}
                <b className={`font-mono tabular-nums ${effect.lines > 1 ? "text-3xl" : "text-2xl"}`}>+{effect.points}</b>
                {effect.star > 0 && (
                  <span className="mt-0.5 flex" style={{ color }}>
                    {Array.from({ length: effect.star }, (_, i) => (
                      <Star key={i} size={18} weight="fill" />
                    ))}
                  </span>
                )}
              </span>
            </span>
          </div>
        )}
        {ended && (
          <p data-ended className="absolute inset-x-4 top-[38%] rounded-card bg-bg/85 p-3 text-center text-lg font-bold" role="status">
            {ended}
          </p>
        )}
      </div>
      {/* Ten rząd rozdziela planszę i tacę: palec nad tacą jest za nisko na cień, więc samo dotknięcie klocka nigdy go nie kładzie. */}
      <div className="mb-1 grid h-12 grid-cols-[4rem_1fr_3.5rem] items-center gap-2 text-center">
        <Points score={trial.score} color={color} bump={effect?.lines ? effect.key : 0} />
        <button type="button" className="btn btn-ghost h-12 min-h-12 px-2 text-sm leading-tight" disabled={trial.discarded || !!ended} aria-pressed={discarding} onClick={() => setChoosing((on) => !on)}>
          {!discarding && <Trash size={18} className="shrink-0" aria-hidden />}
          {trial.discarded ? "Odrzucenie zużyte" : stuck ? "Nic nie pasuje. Odrzuć jeden klocek" : choosing ? "Dotknij klocka albo tu, żeby anulować" : "Odrzuć klocek"}
        </button>
        <Count label="Zostało" value={KLOCKI_COUNT - trial.used} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        {trial.tray.map((id, slot) => {
          const fit = !!id && klockiFitsAnywhere(trial.board, id);
          return (
            <div
              key={slot}
              data-slot={slot}
              data-shape={id ?? undefined}
              role="img"
              aria-label={id ? `Klocek ${slot + 1} z 3${fit ? "" : ", nigdzie się nie mieści"}` : "Puste miejsce"}
              className={`relative flex h-[74px] touch-none items-center justify-center rounded-card bg-surface ${discarding && id ? "animate-[ring-pulse_1.2s_ease-in-out_infinite]" : ""}`}
              style={discarding && id ? { color, outline: `2px solid ${color}`, outlineOffset: -2 } : undefined}
              onPointerDown={(e) => lift(e, slot)}
              onPointerMove={move}
              onPointerUp={drop}
              onPointerCancel={(e) => drop(e, true)}
              onLostPointerCapture={(e) => drop(e, true)}
              onContextMenu={(e) => e.preventDefault()}
            >
              {id && (
                <span className={held?.slot === slot ? "opacity-0" : fit ? "" : "opacity-35"}>
                  <Shape id={id} pitch={TRAY_PITCH} gap={2} />
                </span>
              )}
              {id && !fit && <Prohibit size={18} weight="bold" className="absolute top-1.5 right-1.5 text-fg-muted" aria-hidden />}
            </div>
          );
        })}
      </div>
      {held &&
        createPortal(
          <div key={held.key} ref={heldRef} className="pointer-events-none fixed top-0 left-0 z-50 origin-top-left" aria-hidden>
            <span className="block origin-bottom animate-[klocki-lift_0.14s_ease-out]">
              <Shape id={held.id} pitch={held.pitch} gap={GAP} color={color} />
            </span>
          </div>,
          document.body,
        )}
    </section>
  );
}

interface Props {
  view: KlockiView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  onMove: (move: { type: "result"; moves: KlockiStep[] }) => void;
  onRound?: (msLeft: number | null) => void;
}

export function Klocki({ view, me, players, ranking, onMove, onRound }: Props) {
  const playing = view.players.includes(me) && !(me in view.results);
  const [phase, setPhase] = useState<"intro" | "play" | "sent">("intro");
  const [score, setScore] = useState(0);
  useLive(score);
  const person = (id: string) => players.find((p) => p.id === id);

  if (!playing || phase === "sent") {
    const order = ranking ?? view.players;
    const rows = order.map((id) => {
      const r = view.results[id];
      return { id, nick: person(id)?.nick ?? "Gracz", color: person(id)?.color, me: id === me, score: r ? formatBest("klocki", r.score) : null };
    });
    // Własna plansza duża, reszta małe; obserwator i rekordowa partia dostają na górze pierwszego z listy.
    const done = order.filter((id) => id in view.results);
    const main = done.includes(me) ? me : done[0];
    const own = view.results[main];
    return (
      <>
        {own && (
          <section className="flex flex-col items-center gap-2">
            <FinalBoard board={own.board} gap={3} className="h-[clamp(8rem,calc(var(--view-h)-30.5rem),17rem)]" />
            <Stars score={own.score} color={person(main)?.color} size={26} pop />
            <p className="text-center text-sm text-fg-muted">
              Klocki: <span className="font-mono tabular-nums">{own.used}</span> z <span className="font-mono tabular-nums">{KLOCKI_COUNT}</span>, linie: <span className="font-mono tabular-nums">{own.lines}</span>, najwięcej naraz: <span className="font-mono tabular-nums">{own.best}</span>, {formatTie("klocki", own.left)}
            </p>
          </section>
        )}
        <Scores rows={rows} />
        {done.length > 1 && (
          <ul className="grid grid-cols-3 gap-2">
            {done
              .filter((id) => id !== main)
              .map((id) => (
                <li key={id} className="tile min-w-0 p-2">
                  <FinalBoard board={view.results[id].board} gap={2} className="w-full" />
                  <p className="mt-1 truncate text-center text-sm font-semibold" style={{ color: person(id)?.color }}>
                    {person(id)?.nick ?? "Gracz"}
                  </p>
                  <Stars score={view.results[id].score} color={person(id)?.color} size={14} />
                  <p className="text-center text-[11px] text-fg-muted">{formatTie("klocki", view.results[id].left)}</p>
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
        preview={<Preview color={person(me)?.color} />}
        time={`${KLOCKI_COUNT} klocków, najwyżej 4 minuty`}
        task="Przeciągnij klocek na planszę. Pełny rząd albo kolumna znika"
        score="Linia to 10 pkt, dwie naraz 40, trzy 90"
        onStart={() => setPhase("play")}
      />
    );
  }

  return (
    <Play
      queue={view.queue}
      color={person(me)?.color ?? "var(--color-fg)"}
      onScore={setScore}
      onRound={onRound}
      onEnd={(moves) => {
        setPhase("sent");
        onMove({ type: "result", moves });
      }}
    />
  );
}

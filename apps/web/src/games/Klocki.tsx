import {
  KLOCKI_COUNT,
  KLOCKI_SHAPES,
  KLOCKI_SIZE,
  KLOCKI_TRIAL_MS,
  klockiClosing,
  klockiDiscard,
  klockiFitsAnywhere,
  klockiIsEnded,
  klockiPlace,
  type KlockiShapeId,
  klockiStart,
  type KlockiStep,
  type KlockiTrial,
  type KlockiView,
  type LobbyPlayer,
} from "@kwadrans/games";
import { Prohibit, Trash } from "@phosphor-icons/react";
import { type PointerEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLive } from "../live.ts";
import { formatBest, formatTie } from "../screens/format.ts";
import { Intro, Scores } from "../screens/ui.tsx";
import { KLOCKI_WOOD } from "./colors.ts";
import { type Grid, heldAt, LIFT, snap } from "./klockiDrag.ts";

/** Przerwa między polami planszy, w px. */
const GAP = 3;
/** Odległość pól klocka na tacy: 5 pól mieści się w miejscu 84 px. */
const TRAY_PITCH = 15;
/** Powrót klocka na tacę, gdy nie miał gdzie wylądować. */
const RETURN_MS = 180;
/** Tyle widać planszę po końcu, zanim pojawi się wynik. */
const OVER_MS = 1500;

const reducedMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const CELLS = Array.from({ length: KLOCKI_SIZE ** 2 }, (_, i) => ({ x: i % KLOCKI_SIZE, y: Math.floor(i / KLOCKI_SIZE) }));

const PREVIEW_ROWS = ["....", ".#..", "###.", "##.#"];

/** Podgląd na ekranie instrukcji: plansza, na której brakuje jednego pola do pełnego rzędu. */
export function Preview() {
  return (
    <span className="grid grid-cols-4 gap-1">
      {[...PREVIEW_ROWS.join("")].map((c, i) => (
        <span key={i} className="size-6 rounded-sm bg-raised" style={c === "#" ? { backgroundColor: KLOCKI_WOOD } : undefined} />
      ))}
    </span>
  );
}

function Shape({ id, pitch, gap, color }: { id: KlockiShapeId; pitch: number; gap: number; color: string }) {
  const { cells, width, height } = KLOCKI_SHAPES[id];
  return (
    <span className="relative block" style={{ width: width * pitch - gap, height: height * pitch - gap }}>
      {cells.map(([x, y]) => (
        <span key={`${x},${y}`} className="absolute rounded-sm" style={{ left: x * pitch, top: y * pitch, width: pitch - gap, height: pitch - gap, backgroundColor: color }} />
      ))}
    </span>
  );
}

interface Held {
  /** Nowy przy każdym podniesieniu: powrót poprzedniego klocka nie może zdjąć następnego. */
  key: number;
  slot: number;
  id: KlockiShapeId;
  pitch: number;
}
type Ghost = [x: number, y: number] | null;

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
  const [ended, setEnded] = useState<string | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);
  const heldRef = useRef<HTMLDivElement | null>(null);
  /** Palec, który trzyma klocek; pozycja idzie prosto w DOM, bez stanu Reacta. */
  const drag = useRef<{ pointer: number; held: Held; x: number; y: number; ghost: Ghost } | null>(null);
  const steps = useRef<KlockiStep[]>([]);
  const lifts = useRef(0);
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

  function commit(next: KlockiTrial | null, step: KlockiStep) {
    if (!next || live.current.done) return;
    steps.current.push(step);
    // Od razu, nie dopiero po renderze: następny dotyk może przyjść w tej samej klatce.
    live.current.trial = next;
    setTrial(next);
    setChoosing(false);
    live.current.onScore(next.score);
    if (klockiIsEnded(next)) finish(next.used === queue.length ? "Wszystkie klocki ułożone!" : "Nic już nie pasuje");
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
      return commit(klockiPlace(live.current.trial, h.slot, ...target), [h.slot, ...target]);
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
    <section className="flex flex-col gap-2 select-none">
      <p className="flex items-baseline justify-between px-1 text-sm font-semibold text-fg-muted">
        <span>
          Punkty <b className="ml-1 font-mono text-lg text-fg tabular-nums">{trial.score}</b>
        </span>
        <span>
          Zostało <b className="ml-1 font-mono text-fg tabular-nums">{KLOCKI_COUNT - trial.used}</b>
        </span>
      </p>
      <div className="tile relative mx-auto w-full max-w-[calc(100dvh-20.5rem)] p-2">
        <div ref={boardRef} data-board className="grid aspect-square grid-cols-7" style={{ gap: GAP }} role="img" aria-label="Plansza 7 na 7">
          {CELLS.map(({ x, y }) => {
            const taken = (trial.board[y] >> x) & 1;
            const shaded = !taken && shadow && (shadow.board[y] >> x) & 1;
            const closes = shadow && (shadow.rows.includes(y) || shadow.columns.includes(x));
            return (
              <span
                key={`${x},${y}`}
                data-cell={`${x},${y}`}
                data-state={taken ? "taken" : shaded ? "ghost" : "free"}
                className="rounded-sm bg-raised"
                style={{
                  ...(taken && { backgroundColor: KLOCKI_WOOD }),
                  ...(shaded && { backgroundColor: `color-mix(in srgb, ${color} 45%, transparent)` }),
                  ...((shaded || closes) && { outline: `2px ${closes ? "solid" : "dashed"} ${color}`, outlineOffset: -2 }),
                }}
              />
            );
          })}
        </div>
        {ended && (
          <p data-ended className="absolute inset-x-4 top-[38%] rounded-card bg-bg/85 p-3 text-center text-lg font-bold" role="status">
            {ended}
          </p>
        )}
      </div>
      {/* Przycisk rozdziela planszę i tacę: palec nad tacą jest za nisko na cień, więc samo dotknięcie klocka nigdy go nie kładzie. */}
      <button type="button" className="btn btn-ghost" disabled={trial.discarded || !!ended} aria-pressed={discarding} onClick={() => setChoosing((on) => !on)}>
        {!stuck && <Trash size={20} aria-hidden />}
        {trial.discarded ? "Odrzucenie zużyte" : stuck ? "Nic nie pasuje. Odrzuć jeden klocek" : choosing ? "Dotknij klocka albo tu, żeby wrócić" : "Odrzuć jeden klocek"}
      </button>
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
              className={`relative flex h-[84px] touch-none items-center justify-center rounded-card bg-surface ${discarding && id ? "animate-[ring-pulse_1.2s_ease-in-out_infinite]" : ""}`}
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
                  <Shape id={id} pitch={TRAY_PITCH} gap={2} color={KLOCKI_WOOD} />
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
            <Shape id={held.id} pitch={held.pitch} gap={GAP} color={color} />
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
    const rows = (ranking ?? view.players).map((id) => {
      const r = view.results[id];
      return { id, nick: person(id)?.nick ?? "Gracz", color: person(id)?.color, me: id === me, score: r ? `${formatBest("klocki", r.score)} (${formatTie("klocki", r.left)})` : null };
    });
    return <Scores rows={rows} />;
  }

  if (phase === "intro") {
    return (
      <Intro
        preview={<Preview />}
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

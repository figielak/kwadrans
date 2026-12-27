import { type LobbyPlayer, SLEDZENIE_BALLS, SLEDZENIE_RADIUS, SLEDZENIE_ROUNDS, SLEDZENIE_SHOW_MS, SLEDZENIE_TARGETS, sledzenieMoveMs, sledzeniePosition, type SledzenieView } from "@kwadrans/games";
import { Check, X } from "@phosphor-icons/react";
import { type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { reducedMotion } from "../screens/results.ts";
import { Intro, Scores, Stats } from "../screens/ui.tsx";
import { useLive } from "../live.ts";
import { VIBRATE } from "../vibrate.ts";
import { lost, nearest, trail } from "./sledzenieShow.ts";
import { Art, FIRST } from "./art.tsx";

interface Props {
  view: SledzenieView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  onMove: (move: { type: "result" | "progress"; picks: number[][] }) => void;
}

type Phase = "intro" | "wait" | "show" | "move" | "pick" | "reveal" | "replay" | "sent";

/** Fazy na zegarze: kulki bez podświetlenia, podświetlone cele, pokazane prawdziwe cele. */
const TIMED: Partial<Record<Phase, number>> = { wait: 700, show: SLEDZENIE_SHOW_MS, reveal: 1000 };

/**
 * Powtórka po pomyłce: kulki cofają się, lecą jeszcze raz wolniej i chwilę stoją; dotknięcie kończy ją od razu.
 * Wynik idzie na serwer po niej, więc rywale czekają najwyżej tyle.
 */
const REWIND_MS = 350;
const REPLAY_RATE = 0.75;
const HOLD_MS = 800;
/** Przy ograniczonym ruchu powtórka to nieruchomy obraz mijanki z całymi śladami. */
const STILL_MS = 2500;
/** Odstęp między ptaszkami na trafionych kulkach. */
const CHECK_MS = 90;

const SIZE = `${SLEDZENIE_RADIUS * 200}%`;

const isTarget = (i: number) => i < SLEDZENIE_TARGETS;

/**
 * Indeksy kulek w kolejności numerów 1-8 (dla czytnika i klawiatury): od góry do dołu, przy równym y od lewej.
 * Tylko z pozycji, więc numer nie zdradza, które indeksy stanu są celami.
 */
export const labelOrder = (at: { x: number; y: number }[]) => at.map((_, i) => i).sort((a, b) => at[a].y - at[b].y || at[a].x - at[b].x);

/** „1 runda”, „3 rundy”, „7 rund”. */
const roundsLabel = (n: number) => `${n} ${n === 1 ? "runda" : n % 10 >= 2 && n % 10 <= 4 && (n < 12 || n > 14) ? "rundy" : "rund"}`;

/** Podgląd na ekranie instrukcji: osiem kulek, trzy na zmianę podświetlone. */
/** Kafel i ekran instrukcji: trzy moje kulki wśród jednakowych, ze śladem ruchu. */
export function Preview({ color }: { color?: string }) {
  return (
    <Art color={color}>
      <path d="M12 82 Q20 60 38 52 M88 8 Q84 22 92 38 M150 34 Q136 46 124 72" fill="none" className="stroke-current" strokeWidth={3} strokeDasharray="2 7" strokeLinecap="round" opacity={0.7} />
      {[[40, 50, 1], [93, 42, 1], [123, 74, 1], [34, 18, 0], [66, 78, 0], [128, 20, 0], [66, 26, 0]].map(([x, y, mine]) => (
        <g key={`${x},${y}`}>
          <circle cx={x} cy={y} r={12} className="fill-fg" />
          {!!mine && <circle cx={x} cy={y} r={12} className={`fill-current ${FIRST}`} />}
          <ellipse cx={x - 4} cy={y - 5} rx={3.5} ry={2.5} className="fill-bg" opacity={0.3} />
        </g>
      ))}
    </Art>
  );
}

export function Sledzenie({ view, me, players, ranking, onMove }: Props) {
  const playing = view.players.includes(me) && !(me in view.results);
  const [phase, setPhase] = useState<Phase>("intro");
  /** Wskazania z zakończonych rund i zaznaczenie w bieżącej. */
  const [picks, setPicks] = useState<number[][]>([]);
  const [picked, setPicked] = useState<number[]>([]);
  /** Powtórka doszła do mijanki. */
  const [met, setMet] = useState(false);
  const dots = useRef<(HTMLButtonElement | null)[]>([]);
  const lines = useRef<(SVGPolylineElement | null)[]>([]);
  const sent = useRef(false);
  useLive(picks.length);
  const color = players.find((p) => p.id === me)?.color;

  const round = Math.min(phase === "reveal" || phase === "replay" ? picks.length - 1 : picks.length, SLEDZENIE_ROUNDS - 1);
  const balls = view.rounds[round];
  const failed = (phase === "reveal" || phase === "replay") && !picked.every(isTarget);
  const loss = useMemo(() => (failed ? lost(balls, round, picked) : null), [failed]);

  function finish() {
    if (sent.current) return;
    sent.current = true;
    setPhase("sent");
    onMove({ type: "result", picks });
  }

  function place(t: number) {
    balls.forEach((ball, i) => {
      const el = dots.current[i];
      if (!el) return;
      const p = sledzeniePosition(ball, round, t);
      el.style.left = `${p.x * 100}%`;
      el.style.top = `${p.y * 100}%`;
    });
  }

  useEffect(() => {
    const ms = TIMED[phase];
    if (ms === undefined) return;
    const id = setTimeout(() => {
      if (phase === "wait") return setPhase("show");
      if (phase === "show") return setPhase("move");
      if (failed) return setPhase("replay");
      if (picks.length >= SLEDZENIE_ROUNDS) return finish();
      setPicked([]);
      setPhase("wait");
    }, ms);
    return () => clearTimeout(id);
  }, [phase]);

  // Ruch ustawia pozycje wprost w DOM (bez stanu Reacta na klatkę), z tego samego wzoru co serwer. Ruch kulek jest zadaniem,
  // więc nie zależy od przejść CSS i działa tak samo przy prefers-reduced-motion.
  useEffect(() => {
    if (phase !== "move") return;
    const start = performance.now();
    let id = requestAnimationFrame(function frame(now) {
      const t = now - start;
      if (t >= sledzenieMoveMs(round)) return setPhase("pick");
      place(t);
      id = requestAnimationFrame(frame);
    });
    return () => cancelAnimationFrame(id);
  }, [phase]);

  // Powtórka zgubienia, tak samo wprost w DOM; ślady obu kulek rosną razem z ruchem.
  useEffect(() => {
    if (phase !== "replay" || !loss) return;
    const draw = (t: number) => {
      place(t);
      [loss.target, loss.wrong].forEach((i, n) => lines.current[n]?.setAttribute("points", trail(balls[i], round, loss.from, t)));
    };
    if (reducedMotion) {
      draw(loss.to);
      place(loss.t);
      setMet(loss.met);
      const id = setTimeout(finish, STILL_MS);
      return () => clearTimeout(id);
    }
    const start = performance.now();
    const end = sledzenieMoveMs(round);
    let id = requestAnimationFrame(function frame(now) {
      const passed = Math.max(0, now - start);
      if (passed < REWIND_MS) place(end - (end - loss.from) * (1 - (1 - passed / REWIND_MS) ** 3));
      else {
        const t = Math.min(loss.to, loss.from + (passed - REWIND_MS) * REPLAY_RATE);
        draw(t);
        if (loss.met && t >= loss.t) setMet(true);
        if (passed >= REWIND_MS + (loss.to - loss.from) / REPLAY_RATE + HOLD_MS) return finish();
      }
      id = requestAnimationFrame(frame);
    });
    return () => cancelAnimationFrame(id);
  }, [phase]);

  const stopped = phase === "pick" || phase === "reveal" || phase === "replay";
  const at = balls.map((ball) => (stopped ? sledzeniePosition(ball, round, sledzenieMoveMs(round)) : ball));

  // Kolejność w DOM tylko z pozycji: decyduje, która kulka jest na wierzchu przy mijaniu i którą pierwszą bierze klawiatura, więc nie może iść od celów.
  const order = labelOrder(at);

  function tap(i: number) {
    if (phase !== "pick") return;
    const next = picked.includes(i) ? picked.filter((n) => n !== i) : [...picked, i];
    setPicked(next);
    if (next.length < SLEDZENIE_TARGETS) return;
    const all = [...picks, next];
    setPicks(all);
    // Po limicie czasu serwer liczy wynik z ostatniego postępu.
    onMove({ type: "progress", picks: all });
    setPhase("reveal");
    if (!next.every(isTarget)) navigator.vibrate?.(VIBRATE.mistake);
  }

  /** Dotknięcie pola: wybiera najbliższą kulkę, a w powtórce ją kończy. */
  function press(e: PointerEvent<HTMLDivElement>) {
    if (phase === "replay") return finish();
    if (phase !== "pick") return;
    const box = e.currentTarget.getBoundingClientRect();
    const i = nearest(at, (e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height);
    if (i !== null) tap(i);
  }

  if (!playing || phase === "sent") {
    const rows = (ranking ?? view.players).map((id) => {
      const p = players.find((pl) => pl.id === id);
      const r = view.results[id];
      return { id, nick: p?.nick ?? "Gracz", color: p?.color, me: id === me, score: r ? `${roundsLabel(r.rounds)}${r.hits ? ` +${r.hits}` : ""}` : null };
    });
    return (
      <>
        <Scores rows={rows} />
        <p className="text-sm text-fg-muted">
          Liczą się rundy bez pomyłki (najwyżej {SLEDZENIE_ROUNDS}). Przy remisie wygrywa więcej trafionych kulek w rundzie z pomyłką (liczba po plusie).
        </p>
      </>
    );
  }

  if (phase === "intro") {
    return (
      <Intro
        preview={<Preview color={color} />}
        time={`Do ${SLEDZENIE_ROUNDS} rund, kulki lecą coraz szybciej`}
        task={`Zapamiętaj ${SLEDZENIE_TARGETS} podświetlone kulki z ${SLEDZENIE_BALLS} i wskaż je, gdy się zatrzymają`}
        score="Pierwsza pomyłka kończy partię, liczą się zaliczone rundy"
        onStart={() => setPhase("wait")}
      />
    );
  }

  const replay = phase === "replay";
  const status = phase === "move" ? "Śledź" : phase === "pick" ? `Wskaż ${picked.length}/${SLEDZENIE_TARGETS}` : failed ? "Pomyłka" : phase === "reveal" ? "Dobrze" : "Patrz";
  const hint =
    phase === "pick"
      ? "Dotknij swoich 3 kulek"
      : replay
        ? loss?.met
          ? "Tu minęły się obie kulki. Dotknij, żeby pominąć"
          : "Tak leciała twoja kulka. Dotknij, żeby pominąć"
        : "";

  return (
    <section className="flex flex-col gap-2">
      <Stats
        items={[
          {
            label: "Runda",
            value: (
              <span key={round} className={round ? "inline-block animate-[tile-hit_0.35s_ease-out] rounded-card px-1" : "px-1"}>
                {round + 1}/{SLEDZENIE_ROUNDS}
              </span>
            ),
          },
          { label: "Teraz", value: status, warn: failed },
        ]}
      />
      <div className="tile relative mx-auto aspect-square w-full max-w-[calc(var(--view-h)-19rem)] touch-none select-none overflow-hidden" role="group" aria-label="Kulki" onPointerDown={press}>
        {replay && loss && (
          <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 size-full fill-none" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <polyline ref={(el) => void (lines.current[1] = el)} className="stroke-fg-subtle" strokeDasharray="2 3" />
            <polyline ref={(el) => void (lines.current[0] = el)} stroke={color} />
          </svg>
        )}
        {order.map((i, n) => {
          const selected = picked.includes(i);
          const wrong = failed && selected && !isTarget(i);
          const good = phase === "reveal" && selected && isTarget(i);
          const lit = (selected && !(replay && wrong)) || (phase === "show" && isTarget(i)) || (replay && isTarget(i));
          const ring = phase === "show" && isTarget(i) ? "2px dashed var(--color-fg)" : undefined; // cel w pokazie: przerywany obrys (outline), nie tylko kolor gracza
          const aside = replay && i !== loss?.target && i !== loss?.wrong;
          return (
            // Dotyk obsługuje całe pole (najbliższa kulka), przycisk służy klawiaturze i czytnikowi.
            <button
              key={i}
              type="button"
              ref={(el) => {
                dots.current[i] = el;
              }}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{ left: `${at[i].x * 100}%`, top: `${at[i].y * 100}%`, width: SIZE, height: SIZE, opacity: aside ? 0.25 : 1 }}
              disabled={phase !== "pick"}
              aria-pressed={selected}
              aria-label={`Kulka ${n + 1}`}
              onClick={() => tap(i)}
            >
              <span
                className={`relative grid size-full place-items-center rounded-full border-2 border-surface text-bg ${lit ? "" : "bg-fg"} ${
                  wrong && !replay ? "animate-[tile-miss_0.35s_ease-out]" : phase === "pick" && selected ? "animate-[kapsle-squash_0.2s_ease-out]" : ""
                }`}
                style={{
                  backgroundColor: lit ? color : undefined,
                  // Po rundzie prawdziwe cele w pierścieniu; zaznaczenie i złe wskazanie w jasnym.
                  outline: failed && isTarget(i) && !aside ? "3px solid var(--color-success)" : good ? "3px solid var(--color-success)" : phase === "pick" && selected ? "2px solid var(--color-fg)" : ring,
                  outlineOffset: 1,
                }}
              >
                {/* Połysk: przy mijaniu widać dwie kulki, a nie jedną plamę. */}
                <span className="absolute top-[14%] left-[18%] h-[24%] w-[34%] -rotate-30 rounded-oval bg-surface/20" aria-hidden />
                {good && (
                  <>
                    <Check size={20} weight="bold" className="animate-[stone-pop_0.35s_ease-out_both]" style={{ animationDelay: `${picked.indexOf(i) * CHECK_MS}ms` }} aria-hidden />
                    <span
                      className="absolute -inset-3 animate-[kapsle-hit_0.35s_ease-out_both] rounded-full border-3 border-success"
                      style={{ animationDelay: `${picked.indexOf(i) * CHECK_MS}ms` }}
                      aria-hidden
                    />
                  </>
                )}
                {wrong && <X size={20} weight="bold" aria-hidden />}
              </span>
            </button>
          );
        })}
        {met && loss && <Meeting at={sledzeniePosition(balls[loss.target], round, loss.t)} />}
        {phase === "wait" && round > 0 && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="flex animate-[stone-pop_0.35s_ease-out] flex-col items-center rounded-card bg-bg/85 px-4 py-2 leading-tight">
              <b className="text-2xl font-extrabold">Runda {round + 1}</b>
              <span className="text-sm">Szybciej!</span>
            </span>
          </span>
        )}
      </div>
      <p role="status" className="min-h-5 text-center text-sm text-fg-muted">
        {hint}
      </p>
    </section>
  );
}

/** Miejsce, w którym cel minął się ze wskazaną kulką: pierścień rozchodzi się raz, a znacznik zostaje do końca powtórki. */
function Meeting({ at }: { at: { x: number; y: number } }) {
  return (
    <span className="pointer-events-none absolute size-24 -translate-1/2" style={{ left: `${at.x * 100}%`, top: `${at.y * 100}%` }} aria-hidden>
      <span className="absolute inset-0 animate-[kapsle-hit_0.35s_ease-out_forwards] rounded-full border-4 border-warning" />
      <span className="absolute inset-4 rounded-full border-2 border-dashed border-warning-text" />
    </span>
  );
}

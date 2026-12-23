import { GAMES, KOLO_ATTEMPTS, KOLO_COUNTED, KOLO_MAX_POINTS, koloDrawings, koloJudge, type KoloPoint, koloTotal, type KoloView, type LobbyPlayer } from "@kwadrans/games";
import { type PointerEvent, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { calm } from "../screens/motion.ts";
import { Intro, upTo } from "../screens/ui.tsx";
import { useLive } from "../live.ts";
import { VIBRATE } from "../vibrate.ts";
import { diagnose } from "./koloShow.ts";
import { Art, ArtText } from "./art.tsx";

interface Props {
  view: KoloView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  onMove: (move: { type: "result"; points: KoloPoint[] }) => void;
}

/** Nowy punkt dopiero po przesunięciu o 0,5% płótna: punkty wychodzą równomiernie, a linia nie jest kanciasta. */
const MIN_STEP = 0.005;
/** Odchylenie od dopasowanego okręgu (w częściach promienia), od którego linia jest całkiem czerwona. */
const RED_AT = 0.1;
/** Tyle trwa odsłona oceny: kolor biegnie po linii, procent dobiega (tyle co `line-draw` niżej). */
const REVEAL_MS = 500;
/** Tyle widać ocenę ostatniej próby, zanim pojawi się wynik. */
const LAST_MS = 1800;
/** Wysyłamy z zapasem poniżej limitu serwera. */
const SEND_POINTS = KOLO_MAX_POINTS / 2;

const HINTS = {
  unfinished: "Niedokończone koło, narysuj jeszcze raz.",
  small: "Za małe, narysuj większe.",
};

const tenths = (score: number) => (score / 10).toFixed(1).replace(".", ",");
const percent = (score: number) => `${tenths(score)}%`;
/** Gładka linia: krzywe kwadratowe przez środki odcinków, punkty rysunku są punktami kontrolnymi. */
const smooth = (points: KoloPoint[]) =>
  `M${points[0]}${points
    .slice(1, -1)
    .map((p, i) => `Q${p} ${(p[0] + points[i + 2][0]) / 2},${(p[1] + points[i + 2][1]) / 2}`)
    .join("")}L${points[points.length - 1]}`;
const clamp = (v: number) => Math.min(1, Math.max(0, v));

function Drawing({ points, color, faint }: { points: KoloPoint[]; color?: string; faint?: boolean }) {
  if (!points.length) return null;
  return (
    <path
      d={smooth(points)}
      fill="none"
      stroke={color ?? "currentColor"}
      strokeWidth={0.015}
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity={faint ? 0.45 : 1}
    />
  );
}

type Attempt = { points: KoloPoint[]; score: number };
type Circle = { cx: number; cy: number; r: number };

/** Idealny okrąg dopasowany do rysunku: cienka przerywana linia. */
function Ideal({ cx, cy, r }: Circle) {
  return <circle cx={cx} cy={cy} r={r} fill="none" stroke="currentColor" strokeWidth={0.004} strokeDasharray="0.02 0.015" opacity={0.6} />;
}

/**
 * Rysunek po próbie: odcinki od zielonego (blisko idealnego okręgu) do czerwonego (daleko). W odsłonie kolor biegnie po linii
 * od początku do końca (maska), a okrąg i znak najgorszego miejsca dochodzą na końcu.
 */
function Judged({ points, circle: { cx, cy, r }, color, revealing, record, at }: { points: KoloPoint[]; circle: Circle; color?: string; revealing: boolean; record: boolean; at: KoloPoint | null }) {
  const mask = `kolo-${useId().replace(/\W/g, "")}`;
  return (
    <>
      {revealing ? (
        <mask id={mask} maskUnits="userSpaceOnUse" x={0} y={0} width={1} height={1}>
          <path d={smooth(points)} fill="none" stroke="currentColor" strokeWidth={0.05} strokeLinecap="round" pathLength={1} strokeDasharray={1} className="animate-[line-draw_0.5s_ease-out] text-fg" />
        </mask>
      ) : (
        <Ideal cx={cx} cy={cy} r={r} />
      )}
      {revealing && <Drawing points={points} color={color} />}
      {record && !revealing && <circle cx={cx} cy={cy} r={r} className="animate-[tort-shine_0.5s_ease-out_both] fill-success" />}
      <g mask={revealing ? `url(#${mask})` : undefined}>
        {points.slice(1).map(([x, y], i) => {
          const off = Math.abs(Math.hypot(x - cx, y - cy) - r) / r;
          return (
            <line
              key={i}
              x1={points[i][0]}
              y1={points[i][1]}
              x2={x}
              y2={y}
              stroke={`hsl(${140 * (1 - Math.min(1, off / RED_AT))} 80% 55%)`}
              strokeWidth={0.015}
              strokeLinecap="round"
            />
          );
        })}
      </g>
      {at && !revealing && <circle cx={at[0]} cy={at[1]} r={0.04} fill="none" className="stroke-fg" strokeWidth={0.008} />}
    </>
  );
}

/** Procent dobiega razem z kolorem linii; przy ograniczonym ruchu stoi od razu. */
function Counting({ score }: { score: number }) {
  const text = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (calm()) return;
    const start = performance.now();
    let id = requestAnimationFrame(function frame(now) {
      const t = Math.min(1, Math.max(0, now - start) / REVEAL_MS);
      if (text.current) text.current.textContent = percent(Math.round(score * (1 - (1 - t) ** 3)));
      if (t < 1) id = requestAnimationFrame(frame);
    });
    if (text.current) text.current.textContent = percent(0);
    return () => cancelAnimationFrame(id);
  }, [score]);
  return <span ref={text}>{percent(score)}</span>;
}

/** Miejsca ocen, które składają się na wynik; przy równych wcześniejsza. */
const counted = (scores: number[]) => scores.map((score, i) => ({ score, i })).sort((a, b) => b.score - a.score || a.i - b.i).slice(0, KOLO_COUNTED);

/** Dziesięć miejsc na próby i średnia z trzech najlepszych. Po odświeżeniu strony zamiast rysunków zostają same oceny. */
function Attempts({ scores, drawings, color }: { scores: number[]; drawings: Record<number, Attempt>; color?: string }) {
  const best = counted(scores);
  const mean = scores.length >= KOLO_COUNTED ? percent(Math.round(best.reduce((s, b) => s + b.score, 0) / KOLO_COUNTED)) : "brak";
  return (
    <div className="flex items-center gap-2 rounded-chip bg-surface px-2.5 py-2">
      <ol className="flex min-w-0 flex-1 gap-1" aria-label={`Próby: ${scores.length} z ${KOLO_ATTEMPTS}`}>
        {Array.from({ length: KOLO_ATTEMPTS }, (_, i) => {
          const counts = best.some((b) => b.i === i);
          const own = drawings[i];
          return (
            <li
              key={i < scores.length ? `done${i}` : i}
              className={`relative flex aspect-square min-w-0 flex-1 items-center justify-center rounded-full ${i < scores.length ? "animate-[stone-pop_0.35s_ease-out]" : `border border-dashed ${i === scores.length ? "border-fg-muted" : "border-line-2"}`} ${counts ? "bg-raised" : ""}`}
              style={counts ? { boxShadow: `0 0 0 1.5px ${color}` } : undefined}
              aria-label={i < scores.length ? `Próba ${i + 1}: ${percent(scores[i])}${counts ? ", liczy się" : ""}` : undefined}
            >
              {i < scores.length &&
                (own ? (
                  <svg viewBox="0.08 0.08 0.84 0.84" className="size-full" aria-hidden>
                    <path d={smooth(own.points)} fill="none" stroke={counts ? color : "currentColor"} strokeWidth={0.06} strokeLinecap="round" opacity={counts ? 1 : 0.4} />
                  </svg>
                ) : (
                  <span className={`font-mono text-[9px] tabular-nums ${counts ? "text-fg" : "text-fg-muted"}`}>{Math.round(scores[i] / 10)}</span>
                ))}
            </li>
          );
        })}
      </ol>
      <p className="shrink-0 text-right">
        <span className="block text-[11px] leading-tight font-semibold text-fg-muted">Średnia z {KOLO_COUNTED}</span>
        <span className="block font-mono text-sm leading-tight font-bold tabular-nums">{mean}</span>
      </p>
    </div>
  );
}

/** Kafel i ekran instrukcji: koło rysowane palcem na tle idealnego, w środku ocena. */
export function Preview({ color }: { color?: string }) {
  return (
    <Art color={color}>
      <circle cx={80} cy={50} r={41} fill="none" className="stroke-fg-muted" strokeWidth={2} strokeDasharray="5 5" />
      <path
        d="M118 34 C108 8 74 2 53 19 C32 36 36 74 58 87 C82 100 116 86 121 58 C122 50 121 42 117 36"
        fill="none"
        className="animate-[line-draw_2.5s_ease-in-out_infinite] stroke-current"
        strokeWidth={6}
        strokeLinecap="round"
        pathLength={1}
        strokeDasharray={1}
      />
      <ArtText x={80} y={51} size={26}>96%</ArtText>
    </Art>
  );
}

export function Kolo({ view, me, players, ranking, onMove }: Props) {
  const attempts = view.attempts[me] ?? 0;
  useLive(attempts);
  const playing = view.players.includes(me) && attempts < KOLO_ATTEMPTS;
  const best = view.top?.[me]?.[0];
  // Po odświeżeniu z oddaną próbą instrukcja już nie wraca.
  const [started, setStarted] = useState(attempts > 0);
  const [points, setPoints] = useState<KoloPoint[]>([]);
  const [hint, setHint] = useState<string | null>(null);
  // Licznik odrzuconych rysunków: nowy klucz płótna odpala shake od nowa.
  const [miss, setMiss] = useState(0);
  /** Ostatnia oceniona próba, widoczna na płótnie do następnego dotknięcia. */
  const [last, setLast] = useState<(Attempt & { index: number; circle: Circle; note: string; record: boolean; text: string; at: KoloPoint | null }) | null>(null);
  /** Trwa odsłona oceny; dotknięcie zaczyna następną próbę i ją przerywa. */
  const [revealing, setRevealing] = useState(false);
  /** Próby z tego telefonu, po numerze. Po odświeżeniu puste: wtedy rząd prób bierze same oceny ze stanu. */
  const [mine, setMine] = useState<Record<number, Attempt>>({});
  /** Ostatnia próba czeka z wysłaniem, aż gracz zobaczy jej ocenę (jej ruch kończy partię). */
  const [pending, setPending] = useState<KoloPoint[] | null>(null);
  // Własne próby mogą wyprzedzać stan z serwera.
  const taken = Math.max(attempts, ...Object.keys(mine).map((i) => Number(i) + 1));
  const scores = Array.from({ length: taken }, (_, i) => mine[i]?.score ?? view.scores?.[me]?.[i] ?? 0);
  const drawn = useRef<KoloPoint[]>([]);
  /** Rysuje tylko pierwszy palec, kolejne są ignorowane. */
  const finger = useRef<number | null>(null);
  const color = (id: string) => players.find((p) => p.id === id)?.color;

  const canvas = useRef<HTMLDivElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  const [canvasSize, setCanvasSize] = useState<number>();
  useLayoutEffect(() => {
    const field = canvas.current;
    const footer = controls.current;
    if (!field || !footer) return;
    const main = field.closest("main")!;
    const viewport = window.visualViewport;
    const measure = () => {
      const y = field.getBoundingClientRect().top + window.scrollY;
      const gap = parseFloat(getComputedStyle(field.parentElement!).rowGap) || 0;
      const padding = parseFloat(getComputedStyle(main).paddingBottom);
      const height = viewport?.height ?? window.innerHeight;
      setCanvasSize(Math.max(48, Math.floor(height - y - footer.getBoundingClientRect().height - gap - padding)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    // Nagłówek, statystyki i komunikaty mogą zmienić wysokość niezależnie od płótna.
    for (const element of [...main.children, ...field.parentElement!.children]) observer.observe(element);
    viewport?.addEventListener("resize", measure);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      viewport?.removeEventListener("resize", measure);
      window.removeEventListener("resize", measure);
    };
  }, [playing, started]);

  useEffect(() => {
    if (!last) return;
    const { record } = last;
    const id = setTimeout(() => {
      setRevealing(false);
      if (record) navigator.vibrate?.(VIBRATE.line);
    }, calm() ? 0 : REVEAL_MS);
    return () => clearTimeout(id);
  }, [last]);

  useEffect(() => {
    if (!pending) return;
    const id = setTimeout(() => onMove({ type: "result", points: pending }), LAST_MS);
    return () => clearTimeout(id);
  }, [pending]);

  function at(e: { clientX: number; clientY: number }, r: DOMRect): KoloPoint {
    return [clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height)];
  }

  function down(e: PointerEvent<SVGSVGElement>) {
    if (finger.current !== null || pending) return;
    finger.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawn.current = [at(e, e.currentTarget.getBoundingClientRect())];
    setPoints(drawn.current);
    setHint(null);
    setLast(null);
  }

  function move(e: PointerEvent<SVGSVGElement>) {
    if (e.pointerId !== finger.current) return;
    const r = e.currentTarget.getBoundingClientRect();
    // Przeglądarka skleja szybkie ruchy w jedno zdarzenie; bierzemy wszystkie, żeby łuk nie robił się wielokątem.
    const events = e.nativeEvent.getCoalescedEvents?.() ?? [];
    const next = [...drawn.current];
    for (const ev of events.length ? events : [e]) {
      const p = at(ev, r);
      const [x, y] = next[next.length - 1];
      if (Math.hypot(p[0] - x, p[1] - y) >= MIN_STEP) next.push(p);
    }
    if (next.length === drawn.current.length) return;
    drawn.current = next;
    setPoints(next);
  }

  function up(e: PointerEvent<SVGSVGElement>) {
    if (e.pointerId !== finger.current) return;
    finger.current = null;
    const step = Math.ceil(drawn.current.length / SEND_POINTS);
    const sent = drawn.current.filter((_, i) => i % step === 0);
    // Niedokończone koło nie idzie na serwer, więc przypadkowe dotknięcie nie spala próby.
    const { status, score, points: cut, circle } = koloJudge(sent);
    if (status !== "ok" || !circle) {
      setMiss(miss + 1);
      return setHint(HINTS[status === "small" ? "small" : "unfinished"]);
    }
    if (taken === KOLO_ATTEMPTS - 1) setPending(sent);
    else onMove({ type: "result", points: sent });
    // Oceniony rysunek zostaje do następnego dotknięcia, potem w tle wraca przygaszona najlepsza próba (z serwera).
    drawn.current = [];
    setPoints([]);
    const place = scores.filter((s) => s >= score).length;
    const record = taken > 0 && place === 0;
    const note = taken === 0 ? "" : record ? "Najlepsza próba!" : place < KOLO_COUNTED ? "W trójce" : "Poza trójką";
    setMine({ ...mine, [taken]: { points: cut, score } });
    setRevealing(true);
    setLast({ index: taken, points: cut, circle, score, note, record, ...diagnose(cut, circle) });
  }

  /** Gest systemowy (np. na iOS) przerywa rysowanie: zaczynamy od nowa zamiast wysyłać połówkę. */
  function cancel(e: PointerEvent<SVGSVGElement>) {
    if (e.pointerId !== finger.current) return;
    finger.current = null;
    drawn.current = [];
    setPoints([]);
  }

  if (playing && !started) {
    return (
      <Intro
        preview={<Preview color={color(me)} />}
        time={`${KOLO_ATTEMPTS} prób, razem ${upTo(GAMES.kolo.turnSeconds!)}, możesz zakończyć wcześniej`}
        task="Narysuj palcem jednym ruchem jak najdoskonalszy okrąg"
        score="Liczy się średnia z 3 najlepszych, w procentach idealności"
        onStart={() => setStarted(true)}
      />
    );
  }

  if (playing) {
    return (
      <section className="flex flex-col gap-3">
        {/* W trakcie odsłony rząd i średnia jeszcze nie zdradzają oceny. */}
        <Attempts scores={revealing && last ? scores.slice(0, last.index) : scores} drawings={mine} color={color(me)} />
        <div ref={canvas} className="relative mx-auto w-full [container-type:inline-size]" style={{ maxWidth: canvasSize }}>
          <svg
            key={miss}
            viewBox="0 0 1 1"
            className={`block aspect-square w-full touch-none select-none rounded-tile border border-line bg-surface [-webkit-touch-callout:none] ${miss && hint ? "animate-[shake_0.3s_ease-out]" : ""}`}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={cancel}
          >
            {last ? (
              <Judged key={last.index} points={last.points} circle={last.circle} color={color(me)} revealing={revealing} record={last.record} at={last.at} />
            ) : (
              <>
                {/* Kropka na środku płótna pomaga wyobrazić sobie koło; ocena nie zależy od położenia. */}
                <circle cx={0.5} cy={0.5} r={0.008} fill="currentColor" opacity={0.35} />
                {best && <Drawing points={best.points} color={color(me)} faint />}
                <Drawing points={points} color={color(me)} />
              </>
            )}
          </svg>
          {last ? (
            // Liczba mieści się w środku koła i nie dotyka linii: szerokość tekstu to około 60% średnicy.
            <div
              className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1 whitespace-nowrap"
              style={{ left: `${last.circle.cx * 100}%`, top: `${last.circle.cy * 100}%` }}
            >
              <span className="font-mono leading-none font-semibold tabular-nums" style={{ fontSize: `min(2.75rem, ${last.circle.r * 34}cqw)` }}>
                <Counting key={last.index} score={last.score} />
              </span>
              <span className={`text-sm ${revealing ? "invisible" : ""} ${last.record ? "text-success" : "text-fg-muted"}`}>{last.note}</span>
            </div>
          ) : (
            best && <span className="pointer-events-none absolute left-3 top-2 text-xs text-fg-muted">Przygaszony ślad: najlepsza próba</span>
          )}
        </div>
        <div ref={controls} className="flex flex-col gap-3">
          {/* Stała wysokość (jedna linijka), żeby przycisk pod spodem nie skakał. */}
          <p className={`min-h-5 text-center text-sm ${hint ? "text-warning-text" : "text-fg"}`} role="status">
            {hint ?? (last && !revealing && last.text)}
          </p>
          <div className="min-h-13.5">
            {/* Wcześniej brakująca próba liczyłaby się jak 0. */}
            {taken >= KOLO_COUNTED && !pending && (
              <button type="button" className="btn btn-ghost w-full" onClick={() => onMove({ type: "result", points: [] })}>
                Zostaw ten wynik i zakończ
              </button>
            )}
          </div>
        </div>
      </section>
    );
  }

  const order = ranking ?? view.players;
  const rows = order.map((id) => {
    const p = players.find((pl) => pl.id === id);
    return { id, nick: p?.nick ?? "Gracz", color: p?.color, me: id === me, score: (view.attempts[id] ?? 0) >= KOLO_ATTEMPTS ? percent(koloTotal(view, id)) : null };
  });

  // Karta na gracza w kolejności rankingu: wynik w nagłówku, pod spodem miniatury (bez osobnej tabeli, żeby nie powtarzać wyniku).
  return (
    <ol className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r.id} className="tile flex flex-col gap-2 p-3">
          <div className="flex items-center gap-3">
            <span className="size-2.5 rounded-full" style={{ backgroundColor: r.color }} aria-hidden />
            <span className="min-w-0 flex-1 truncate">
              {r.nick}
              {r.me && <span className="text-fg-muted"> (ty)</span>}
            </span>
            <span className={`font-mono ${r.score === null ? "text-fg-muted" : "text-2xl font-semibold tabular-nums"}`}>{r.score ?? "gra…"}</span>
          </div>
          {r.score !== null && (
            <div className="grid grid-cols-3 gap-2">
              {/* Próby, z których jest średnia. Stan nie trzyma dopasowanego okręgu, więc liczymy go z punktów. */}
              {koloDrawings(view, r.id).map((attempt, i) => {
                const ideal = koloJudge(attempt.points).circle;
                return (
                  <figure key={i} className="flex flex-col gap-1">
                    <svg viewBox="0 0 1 1" className="aspect-square w-full rounded-card bg-raised" role="img" aria-label={`${i + 1}. najlepsza próba gracza ${r.nick}`}>
                      {ideal && <Ideal {...ideal} />}
                      <Drawing points={attempt.points} color={r.color} />
                    </svg>
                    <figcaption className="text-center font-mono text-[13px] tabular-nums">{percent(attempt.score)}</figcaption>
                  </figure>
                );
              })}
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}

import { GAMES, initials, type LobbyPlayer, TORT_CAKES, type TortCake, tortError, TORT_MAX_ERROR, type TortSlice, tortSlices, type TortView } from "@kwadrans/games";
import { type PointerEvent, type SVGProps, useEffect, useState } from "react";
import { grade, Intro, NO_ANSWER, RoundTable, Scores, Stats, tenth, TimeUp, upTo, withMissing } from "../screens/ui.tsx";
import { useLive } from "../live.ts";
import { VIBRATE } from "../vibrate.ts";
import { TORT } from "./colors.ts";
import { Art, FIRST, THEN } from "./art.tsx";

interface Props {
  view: TortView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  onMove: (move: { type: "result" | "progress"; cuts: number[][] }) => void;
}

/** Tyle ms widać rozsunięte kawałki i błąd, zanim wskoczy następny tort. */
const REVEAL_MS = 1500;
/** Progi celności w % tortu: do PERFECT „Idealnie!” na zielono, powyżej CLOSE kolor ostrzeżenia. */
const PERFECT = 2;
const CLOSE = 8;
/** Dotknięcie do tylu px ekranu od odcinka własnego cięcia łapie je, zamiast stawiać nowe. */
const GRAB_PX = 24;
/** Promień tortu i martwa strefa przy środku (tam kąt palca jest przypadkowy), w jednostkach viewBox (100 = bok kafla). */
const RADIUS = 44;
const DEAD = 6;
/** O tyle kawałki odsuwają się od środka po „Pokrój”, w jednostkach viewBox. */
const APART = 3.5;
/** Kawałek z odchyłką od tylu % tortu jest oznaczony jako za duży albo za mały. */
const PIECE_OFF = 1;
/** Znak „×2” stoi zawsze tyle stopni za gotowym cięciem, więc nie podpowiada, gdzie kończy się podwójna porcja. */
const DOUBLE_AT = 15;

const percent = (n: number) => `${tenth(n)}%`;
/** Koniec cięcia pod kątem `deg` (0° = godzina dwunasta, zgodnie z zegarem). */
const rim = (deg: number, r = RADIUS) => ({ x: 50 + r * Math.sin((deg * Math.PI) / 180), y: 50 - r * Math.cos((deg * Math.PI) / 180) });

/**
 * Indeks cięcia najbliższego punktowi (jednostki viewBox), jeśli jego odcinek środek → brzeg jest bliżej niż `reach`; inaczej null.
 * Odległość od odcinka, nie kąt: przy środku kąt palca jest przypadkowy, a przy brzegu mały kąt to daleko.
 */
export function grab(cuts: number[], point: { x: number; y: number }, reach: number): number | null {
  let best: number | null = null;
  let bestDist = reach;
  cuts.forEach((deg, i) => {
    const end = rim(deg);
    const [ex, ey] = [end.x - 50, end.y - 50];
    const t = Math.max(0, Math.min(1, ((point.x - 50) * ex + (point.y - 50) * ey) / (ex * ex + ey * ey)));
    const dist = Math.hypot(point.x - 50 - t * ex, point.y - 50 - t * ey);
    if (dist <= bestDist) [best, bestDist] = [i, dist];
  });
  return best;
}
/** Wycinek koła od kąta `from`, `size` stopni zgodnie z zegarem. */
function wedge({ from, size }: Pick<TortSlice, "from" | "size">) {
  const end = Math.min(size, 359.9);
  const [a, b] = [rim(from), rim(from + end)];
  return `M50 50L${a.x} ${a.y}A${RADIUS} ${RADIUS} 0 ${end > 180 ? 1 : 0} 1 ${b.x} ${b.y}Z`;
}
/** Krem: sam łuk przy brzegu, bez ozdób, które dałoby się policzyć. */
function cream({ from, size }: Pick<TortSlice, "from" | "size">) {
  const end = Math.min(size, 359.9);
  const [a, b] = [rim(from, RADIUS - 1.5), rim(from + end, RADIUS - 1.5)];
  return `M${a.x} ${a.y}A${RADIUS - 1.5} ${RADIUS - 1.5} 0 ${end > 180 ? 1 : 0} 1 ${b.x} ${b.y}`;
}
/** Odchyłka kawałka w % tortu: dodatnia, gdy za duży. */
const extra = (p: TortSlice) => ((p.size - p.want) / 360) * 100;

function DoubleMark({ first }: { first: number }) {
  const at = rim(first + DOUBLE_AT, 34);
  return (
    <>
      <circle cx={at.x} cy={at.y} r={6} fill={TORT.cream} />
      <text x={at.x} y={at.y} dy="0.36em" textAnchor="middle" className="fill-bg font-mono text-[6.5px] font-bold tabular-nums">
        ×2
      </text>
    </>
  );
}

/** Pokrojony tort: kawałki rozsunięte, za duże z plusem i w kolorze ostrzeżenia, za małe z minusem i przyciemnione. Liczby tylko na dużym. */
function Sliced({ cake, cuts, index, big = false }: { cake: TortCake; cuts: number[]; index: number; big?: boolean }) {
  const list = tortSlices(cake, cuts);
  const perfect = tortError(cake, cuts) <= PERFECT;
  // Przy wielu małych odchyłkach zawsze widać przynajmniej tę największą.
  const from = Math.min(PIECE_OFF, Math.max(...list.map((p) => Math.abs(extra(p)))));
  return (
    <>
      <circle cx={50} cy={50} r={49} fill={TORT.plate} />
      {list.map((p, i) => {
        const mid = p.from + p.size / 2;
        const [away, label] = [rim(mid, APART), rim(mid, 25)];
        const off = extra(p);
        const wrong = !perfect && Math.abs(off) >= from;
        return (
          <g key={i} className={big ? "animate-[tort-apart_0.3s_var(--ease-settle)]" : undefined} style={{ transform: `translate(${away.x - 50}px, ${away.y - 50}px)` }}>
            <path d={wedge(p)} fill={TORT.cakes[index]} />
            <path d={cream(p)} fill="none" stroke={TORT.cream} strokeWidth={3} />
            {wrong && <path d={wedge(p)} fill={off > 0 ? "var(--color-warning)" : "var(--color-bg)"} className={off > 0 ? "opacity-55" : "opacity-60"} />}
            {big && perfect && <path d={wedge(p)} className="animate-[tort-shine_0.5s_ease-out_both] fill-success" />}
            {big && cake.double && i === 0 && <DoubleMark first={cake.first} />}
            {big && wrong && (
              <text x={label.x} y={label.y} dy="0.36em" textAnchor="middle" className="fill-fg font-mono text-[7px] font-bold tabular-nums">
                {off > 0 ? "+" : "−"}
                {Math.max(1, Math.round(Math.abs(off)))}%
              </text>
            )}
          </g>
        );
      })}
    </>
  );
}

function Cut({ deg, ...rest }: { deg: number } & SVGProps<SVGLineElement>) {
  const end = rim(deg);
  return <line x1={50} y1={50} x2={end.x} y2={end.y} strokeLinecap="round" {...rest} />;
}

/** Kafel i ekran instrukcji: tort pokrojony na równe kawałki, jeden odsuwa się po krojeniu. */
export function Preview({ color }: { color?: string }) {
  return (
    <Art color={color}>
      <circle cx={80} cy={50} r={48} fill={TORT.plate} />
      <path d="M80 50 L80 10 A40 40 0 1 0 114.6 70 Z" fill={TORT.cakes[1]} />
      <path d="M80 12 A38 38 0 1 0 112.9 69" fill="none" stroke={TORT.cream} strokeWidth={5} />
      <g className={THEN}>
        <path d="M80 50 L80 10 A40 40 0 0 1 114.6 70 Z" fill={TORT.cakes[1]} />
        <path d="M80 12 A38 38 0 0 1 112.9 69" fill="none" stroke={TORT.cream} strokeWidth={5} />
      </g>
      <path d="M80 50 L45.4 70 M80 50 V11 M80 50 L113.8 69.5" className="stroke-current" strokeWidth={4} strokeLinecap="round" />
      <g className={FIRST}>
        <path d="M90 44 L90 4 A40 40 0 0 1 124.6 64 Z" fill={TORT.cakes[1]} />
        <path d="M90 6 A38 38 0 0 1 122.9 63" fill="none" stroke={TORT.cream} strokeWidth={5} />
      </g>
    </Art>
  );
}

type Phase = "intro" | "play" | "reveal" | "sent";

export function Tort({ view, me, players, ranking, onMove }: Props) {
  const playing = view.players.includes(me) && !(me in view.results);
  const [phase, setPhase] = useState<Phase>("intro");
  /** Pokrojone torty. */
  const [done, setDone] = useState<number[][]>([]);
  useLive(done.length);
  /** Cięcia bieżącego tortu i to, które jest pod palcem. */
  const [cuts, setCuts] = useState<number[]>([]);
  const [held, setHeld] = useState<number | null>(null);
  const index = phase === "reveal" ? done.length - 1 : done.length;
  const color = players.find((p) => p.id === me)?.color;
  const errors = (list: number[][]) => list.map((c, i) => tortError(view.cakes[i], c));

  useEffect(() => {
    if (phase !== "reveal") return;
    const id = setTimeout(() => {
      setCuts([]);
      if (done.length < TORT_CAKES) return setPhase("play");
      setPhase("sent");
      onMove({ type: "result", cuts: done });
    }, REVEAL_MS);
    return () => clearTimeout(id);
  }, [phase]);

  /** Kąt palca względem środka tortu; null w martwej strefie. */
  function angle(e: PointerEvent<HTMLDivElement>): number | null {
    const box = e.currentTarget.getBoundingClientRect();
    const dx = ((e.clientX - box.left) / box.width) * 100 - 50;
    const dy = ((e.clientY - box.top) / box.height) * 100 - 50;
    if (Math.hypot(dx, dy) < DEAD) return null;
    // Zakres [0, 360): serwer odrzuca 360.
    return ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360;
  }

  function down(e: PointerEvent<HTMLDivElement>) {
    const a = angle(e);
    if (phase !== "play" || a === null) return;
    const box = e.currentTarget.getBoundingClientRect();
    const point = { x: ((e.clientX - box.left) / box.width) * 100, y: ((e.clientY - box.top) / box.height) * 100 };
    const near = grab(cuts, point, (GRAB_PX / box.width) * 100);
    if (near === null && cuts.length === view.cakes[index].pieces - 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const at = near ?? cuts.length;
    setCuts(cuts.toSpliced(at, 1, a));
    setHeld(at);
  }

  function move(e: PointerEvent<HTMLDivElement>) {
    const a = angle(e);
    if (held !== null && a !== null) setCuts(cuts.with(held, a));
  }

  function confirm() {
    navigator.vibrate?.(VIBRATE.line);
    setHeld(null);
    const all = [...done, cuts];
    setDone(all);
    // Po limicie czasu serwer liczy wynik z ostatniego postępu, więc idzie też ostatnia runda.
    onMove({ type: "progress", cuts: all });
    setPhase("reveal");
  }

  const over = ranking !== undefined;
  const rows = (ranking ?? view.players).map((id) => {
    const p = players.find((pl) => pl.id === id);
    return { id, nick: p?.nick ?? "Gracz", color: p?.color, me: id === me, score: id in view.results ? percent(view.results[id] / 10) : null };
  });

  if (!playing || phase === "sent") {
    // Na koniec torty wszystkich w jednej tabeli; w trakcie tylko własne.
    const shown = rows.filter((r) => (over || r.me) && view.cuts[r.id]).map(({ score: _, ...r }) => ({ ...r, errors: withMissing(errors(view.cuts[r.id]), TORT_CAKES, TORT_MAX_ERROR) }));
    const built = shown.filter((r) => r.errors.length > 0);
    const labels = initials(built.map((r) => r.nick));
    return (
      <>
        <Scores rows={rows} />
        {rows.length > 1 && <p className="text-sm text-fg-muted">Suma błędów z {TORT_CAKES} tortów, mniej znaczy lepiej.</p>}
        <TimeUp answered={view.cuts[view.players.length === 1 ? view.players[0] : me]?.length} rounds={TORT_CAKES} cost="każda po 100%" />
        {shown.length > 0 && (
          <RoundTable heads={view.cakes.map((c) => (c.double ? `${c.pieces} (×2)` : `${c.pieces} kaw.`))} rows={shown} perfect={PERFECT} close={CLOSE} unit="% tortu do przełożenia" shortUnit="%" format={(d) => (d >= TORT_MAX_ERROR ? NO_ANSWER : tenth(d))}>
            {built.map((r, n) => (
              <div key={r.id} className="flex items-center gap-1" role="img" aria-label={`Torty: ${r.nick}`}>
                {built.length > 1 && (
                  <span className="w-6 shrink-0 text-sm font-semibold" style={{ color: r.color }}>
                    {labels[n]}
                  </span>
                )}
                {view.cakes.map((cake, i) => (
                  <svg key={i} viewBox="0 0 100 100" className="h-12 min-w-0 flex-1">
                    {view.cuts[r.id][i] && <Sliced cake={cake} cuts={view.cuts[r.id][i]} index={i} />}
                  </svg>
                ))}
              </div>
            ))}
          </RoundTable>
        )}
      </>
    );
  }

  if (phase === "intro") {
    return (
      <Intro
        preview={<Preview />}
        time={`${TORT_CAKES} tortów na 3 do 7 kawałków, razem ${upTo(GAMES.tort.turnSeconds!)}`}
        task="Potnij tort po równo, a kawałek „×2” zrób dwa razy większy. Swoje cięcia możesz przesuwać"
        score="Liczy się, ile tortu trzeba by przełożyć, żeby było równo. Mniej znaczy lepiej"
        onStart={() => setPhase("play")}
      />
    );
  }

  const cake = view.cakes[index];
  const mine = phase === "reveal" ? done[index] : cuts;
  const left = cake.pieces - 1 - cuts.length;
  const error = phase === "reveal" ? tortError(cake, mine) : 0;
  const tone = grade(error, PERFECT, CLOSE);
  // Podwójna porcja: od gotowego cięcia do najbliższego cięcia zgodnie z zegarem.
  const portion = cake.double && cuts.length > 0 ? tortSlices(cake, cuts)[0] : null;

  // Na niskim ekranie kafel maleje, żeby przycisk pod nim mieścił się bez przewijania (25rem = nagłówek gry + wiersze nad i pod kaflem).
  return (
    <section className="flex flex-col gap-2">
      <Stats
        items={[
          { label: "Tort", value: `${index + 1}/${TORT_CAKES}` },
          { label: "Kawałki", value: cake.pieces },
          { label: "Suma błędów", value: percent(errors(done).reduce((s, d) => s + d, 0)) },
        ]}
      />
      <div
        className="tile relative mx-auto aspect-square w-full max-w-[calc(var(--view-h)-25rem)] touch-none select-none"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={() => setHeld(null)}
        onPointerCancel={() => setHeld(null)}
      >
        <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" aria-hidden>
          {phase === "reveal" ? (
            <Sliced key={index} cake={cake} cuts={mine} index={index} big />
          ) : (
            <>
              <circle cx={50} cy={50} r={49} fill={TORT.plate} />
              <circle cx={50} cy={50} r={RADIUS} fill={TORT.cakes[index]} />
              {portion && portion.size > 0 && <path d={wedge(portion)} className="fill-fg opacity-15" />}
              <circle cx={50} cy={50} r={RADIUS - 1.5} fill="none" stroke={TORT.cream} strokeWidth={3} />
              {/* Ciemny ślad noża pod cięciem: kolor gracza czyta się na każdym cieście i na kremie. */}
              {[cake.first, ...mine].map((deg, i) => (
                <Cut key={i} deg={deg} className="stroke-bg" strokeWidth={held === i - 1 ? 4 : 3} />
              ))}
              <Cut deg={cake.first} className="stroke-fg" strokeWidth={1.4} />
              {mine.map((deg, i) => (
                <Cut key={i} deg={deg} stroke={color} strokeWidth={held === i ? 2 : 1.4} />
              ))}
              {cake.double && <DoubleMark first={cake.first} />}
              {/* Uchwyt na brzegu: widać, za co złapać, i które cięcia są moje. */}
              {mine.map((deg, i) => (
                <circle key={i} cx={rim(deg).x} cy={rim(deg).y} r={held === i ? 4 : 2.6} fill={color} className="stroke-bg" strokeWidth={0.8} />
              ))}
              <circle cx={50} cy={50} r={1.4} className="fill-fg" />
            </>
          )}
        </svg>
      </div>
      <p className="flex h-10 items-center justify-center gap-3" role="status">
        {phase === "reveal" ? (
          <>
            {error <= PERFECT && <span className="text-lg font-semibold text-success">Idealnie!</span>}
            <span className={`font-mono text-3xl font-semibold tabular-nums ${tone.text}`}>{percent(error)}</span>
          </>
        ) : (
          <span className="text-sm text-fg-muted">
            {!left ? "Popraw cięcia albo pokrój" : cake.double ? `„×2” podwójny, reszta równa. Zostało cięć: ${left}` : `Podziel na ${cake.pieces} ${cake.pieces < 5 ? "równe kawałki" : "równych kawałków"}. Zostało cięć: ${left}`}
          </span>
        )}
      </p>
      <button type="button" className="btn w-full btn-player disabled:opacity-40" style={{ backgroundColor: color }} disabled={phase !== "play" || left > 0} onClick={confirm}>
        Pokrój
      </button>
    </section>
  );
}

import { GAMES, type LobbyPlayer, SRODEK_ACCEPT_PX, SRODEK_COUNTED, SRODEK_KINDS, srodekDropped, srodekError, type SrodekLine, srodekLines, SRODEK_MAX_ERROR, srodekNearest, srodekOffset, srodekPointAt, srodekProject, SRODEK_ROUNDS, type SrodekPoint, srodekTotal, type SrodekView } from "@kwadrans/games";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { grade as gradeBy, Intro, NO_ANSWER, RoundTable, Scores, Stats, TimeUp, upTo, withMissing } from "../screens/ui.tsx";
import { useLive } from "../live.ts";
import { VIBRATE } from "../vibrate.ts";
import { beside, habit, shot, slice, streak } from "./srodekShow.ts";
import { Art, FIRST } from "./art.tsx";

interface Props {
  view: SrodekView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  onMove: (move: { type: "result" | "progress"; taps: SrodekPoint[] }) => void;
}

/** Tyle ms widać odsłonę, zanim wskoczy następna runda; dotknięcie kafla kończy ją wcześniej. */
const REVEAL_MS = 1000;
/** Przez tyle ms dotknięcie nie pomija odsłony: to drugie stuknięcie tego samego gestu. */
const SKIP_AFTER_MS = 300;
/** Progi celności w % długości linii: do BULL „W punkt!”, do PERFECT „Idealnie!” na zielono, powyżej CLOSE kolor ostrzeżenia. */
const BULL = 0.5;
const PERFECT = 2;
const CLOSE = 8;
/** Połowa długości poprzecznej kreski na końcu linii, w jednostkach viewBox. */
const TICK = 2;

const num = (n: number) => n.toFixed(1).replace(".", ",");
const percent = (n: number) => `${num(n)}%`;
const grade = (d: number) => gradeBy(d, PERFECT, CLOSE);
/** Punkty dla SVG o viewBox 0-100. */
const path = (line: SrodekLine) => line.map((p) => `${p.x * 100},${p.y * 100}`).join(" ");

/** Linia z poprzecznymi kreskami na końcach, żeby było jednoznaczne, gdzie się zaczyna i kończy. */
function Shape({ line }: { line: SrodekLine }) {
  const ends = [[line[0], line[1]], [line[line.length - 1], line[line.length - 2]]];
  return (
    <g className="stroke-fg" strokeWidth={0.8} strokeLinejoin="round" fill="none">
      <polyline points={path(line)} />
      {ends.map(([p, next], i) => {
        const length = Math.hypot(next.x - p.x, next.y - p.y);
        const nx = (-(next.y - p.y) / length) * TICK;
        const ny = ((next.x - p.x) / length) * TICK;
        return <line key={i} x1={p.x * 100 - nx} y1={p.y * 100 - ny} x2={p.x * 100 + nx} y2={p.y * 100 + ny} />;
      })}
    </g>
  );
}

/** Udziały obu części linii po dwóch stronach punktu gracza, każdy obok swojej części. */
function Shares({ line, t }: { line: SrodekLine; t: number }) {
  return [t, 1 - t].map((share, i) => {
    const { x, y } = beside(line, i === 0 ? t / 2 : (1 + t) / 2);
    return (
      <text key={i} x={x * 100} y={y * 100} textAnchor="middle" dominantBaseline="central" fontSize={5} className="fill-fg font-mono font-semibold tabular-nums">
        {percent(share * 100)}
      </text>
    );
  });
}

/** Trafienie: zielony błysk biegnie od połowy do obu końców linii. */
function Flash({ line }: { line: SrodekLine }) {
  return [0, 1].map((end) => (
    <polyline
      key={end}
      points={path(slice(line, 0.5, end))}
      fill="none"
      strokeWidth={1.4}
      strokeLinejoin="round"
      pathLength={1}
      strokeDasharray={1}
      className="animate-[line-draw_0.5s_ease-out] stroke-success"
    />
  ));
}

/** Wszystkie strzały partii na jednej linii i zdanie o nawyku; runda, która odpadła, jest pusta w środku. */
function Eye({ list, taps, color }: { list: SrodekLine[]; taps: SrodekPoint[]; color?: string }) {
  const shots = taps.map((tap, i) => shot(list[i], srodekNearest(list[i], tap).t));
  // Po limicie czasu odpada runda bez odpowiedzi, nie najgorszy strzał.
  const out = taps.length < list.length ? -1 : srodekDropped(shots.map((s) => Math.abs(s.off)));
  const reach = Math.max(10, ...shots.map((s) => Math.abs(s.off)));
  return (
    <div className="flex flex-col border-t border-line pt-1.5">
      <p className="text-sm">{habit(shots, SRODEK_KINDS)}</p>
      <div className="flex items-center gap-2 text-xs text-fg-muted" aria-hidden>
        <span>lewo, góra</span>
        <svg viewBox="0 0 100 8" className="min-w-0 flex-1">
          <line x1={3} x2={97} y1={4} y2={4} className="stroke-line-2" strokeWidth={0.6} />
          {shots.map((s, i) => (
            <circle key={i} cx={50 + (s.off / reach) * 44} cy={4} r={2.2} fill={i === out ? "none" : color} fillOpacity={0.7} stroke={color} strokeWidth={0.5} />
          ))}
          <circle cx={50} cy={4} r={3.5} fill="none" className="stroke-fg" strokeWidth={0.6} />
        </svg>
        <span>prawo, dół</span>
      </div>
    </div>
  );
}

/** Kafel i ekran instrukcji: łuk z kreskami na końcach i trafiony punkt w połowie długości. */
export function Preview({ color }: { color?: string }) {
  return (
    <Art color={color}>
      <path d="M16 78 C36 0 108 0 144 66" fill="none" className="stroke-fg" strokeWidth={5} strokeLinecap="round" />
      <path d="M7 75 L25 81 M135 71 L153 61" className="stroke-fg" strokeWidth={5} strokeLinecap="round" />
      <circle cx={74} cy={18} r={13} fill="none" className={`stroke-success ${FIRST}`} strokeWidth={4} />
      <circle cx={74} cy={18} r={6} className="fill-current" />
    </Art>
  );
}

type Phase = "intro" | "play" | "reveal" | "sent";

export function Srodek({ view, me, players, ranking, onMove }: Props) {
  const playing = view.players.includes(me) && !(me in view.results);
  const [phase, setPhase] = useState<Phase>("intro");
  const [taps, setTaps] = useState<SrodekPoint[]>([]);
  useLive(taps.length);
  /** Punkt pod przytrzymanym palcem; liczy się dopiero miejsce puszczenia. */
  const [aim, setAim] = useState<SrodekPoint | null>(null);
  /** Ile razy z rzędu dotknięcie wypadło poza strefą; klucz potrząśnięcia i podpowiedzi. */
  const [miss, setMiss] = useState(0);
  const index = phase === "reveal" ? taps.length - 1 : taps.length;
  const color = players.find((p) => p.id === me)?.color;
  const list = srodekLines(view);
  const distances = (tapped: SrodekPoint[]) => tapped.map((t, i) => srodekError(list[i], t));
  const shownAt = useRef(0);

  useEffect(() => {
    if (phase !== "reveal") return;
    const id = setTimeout(next, REVEAL_MS);
    return () => clearTimeout(id);
  }, [phase]);

  function next() {
    if (taps.length < SRODEK_ROUNDS) return setPhase("play");
    setPhase("sent");
    onMove({ type: "result", taps });
  }

  function point(e: PointerEvent<HTMLDivElement>): SrodekPoint {
    const box = e.currentTarget.getBoundingClientRect();
    return { x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height };
  }

  function down(e: PointerEvent<HTMLDivElement>) {
    if (phase === "reveal" && performance.now() - shownAt.current > SKIP_AFTER_MS) return next();
    if (phase !== "play") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setAim(point(e));
  }

  function up(e: PointerEvent<HTMLDivElement>) {
    if (!aim) return;
    const p = point(e);
    setAim(null);
    // Poza strefą to nie odpowiedź (serwer też by ją odrzucił): runda trwa dalej, bez kary.
    if (srodekOffset(list[index], p) > SRODEK_ACCEPT_PX) {
      return setMiss(miss + 1);
    }
    setMiss(0);
    const all = [...taps, p];
    setTaps(all);
    // Po limicie czasu serwer liczy wynik z ostatniego postępu, więc idzie też ostatnia runda.
    onMove({ type: "progress", taps: all });
    shownAt.current = performance.now();
    if (srodekError(list[index], p) <= PERFECT) navigator.vibrate?.(VIBRATE.line);
    setPhase("reveal");
  }

  const over = ranking !== undefined;
  const rows = (ranking ?? view.players).map((id) => {
    const p = players.find((pl) => pl.id === id);
    return { id, nick: p?.nick ?? "Gracz", color: p?.color, me: id === me, score: id in view.results ? percent(view.results[id] / 10) : null };
  });

  if (!playing || phase === "sent") {
    // Rekordowe partie sprzed łuków: same proste i suma wszystkich rund.
    const old = !Array.isArray(view.segments[0]);
    // Na koniec rundy wszystkich w jednej tabeli; w trakcie tylko własne.
    const shown = rows.filter((r) => (over || r.me) && view.taps[r.id]).map(({ score: _, ...r }) => ({ ...r, errors: withMissing(distances(view.taps[r.id]), SRODEK_ROUNDS, SRODEK_MAX_ERROR) }));
    const out = Object.fromEntries(shown.map((r) => [r.id, old ? -1 : srodekDropped(r.errors)]));
    const own = view.taps[me];
    return (
      <>
        <Scores rows={rows} />
        <p className="text-sm text-fg-muted">
          {old ? `Suma błędów z ${SRODEK_ROUNDS} rund, mniej znaczy lepiej.` : `Suma ${SRODEK_COUNTED} najlepszych rund, mniej znaczy lepiej.`}
        </p>
        <TimeUp answered={view.taps[view.players.length === 1 ? view.players[0] : me]?.length} rounds={SRODEK_ROUNDS} cost="każda po 100%, jedna odpada" />
        {shown.length > 0 && (
          <RoundTable
            heads={view.segments.map((_, i) => i + 1)}
            rows={shown}
            perfect={PERFECT}
            close={CLOSE}
            unit="% długości linii"
            shortUnit="%"
            // Na ekranie 360 px komórka mieści trzy znaki.
            format={(d, round, row) => {
              const text = d >= SRODEK_MAX_ERROR ? NO_ANSWER : d < 10 ? num(d) : `${Math.round(d)}`;
              return out[row] === round ? <s>{text}</s> : text;
            }}
            legend={old ? undefined : "Przekreślona odpada."}
          >
            {!old && own?.length > 0 && <Eye list={list} taps={own} color={color} />}
          </RoundTable>
        )}
      </>
    );
  }

  if (phase === "intro") {
    return (
      <Intro
        preview={<Preview />}
        time={`${SRODEK_ROUNDS} linii, razem ${upTo(GAMES.srodek.turnSeconds!)}`}
        task="Wskaż połowę linii, także krzywej i łamanej. Możesz przesuwać palec, liczy się miejsce puszczenia"
        score="Liczy się suma błędów w % długości, najgorsza runda odpada"
        onStart={() => setPhase("play")}
      />
    );
  }

  const line = list[index];
  const mid = srodekPointAt(line, 0.5);
  // Liczy się najbliższy punkt linii, więc to jego pokazujemy: w trakcie celowania (tylko w strefie) i po puszczeniu.
  const spot = aim && srodekOffset(line, aim) <= SRODEK_ACCEPT_PX ? srodekProject(line, aim) : null;
  const errors = distances(taps);
  const t = phase === "reveal" ? srodekNearest(line, taps[index]).t : null;
  const mine = t === null ? null : srodekPointAt(line, t);
  const error = t === null ? 0 : errors[index];
  const hits = streak(errors, PERFECT);
  const note =
    error <= PERFECT ? `${error <= BULL ? "W punkt!" : "Idealnie!"}${hits > 1 ? ` ${hits} z rzędu` : ""}`
    : error > CLOSE && index > 0 && srodekDropped(errors) === index ? "na razie odpada"
    : "";

  // Na niskim ekranie kafel maleje, żeby wiersz pod nim mieścił się bez przewijania (21rem = nagłówek gry + wiersze nad i pod kaflem).
  return (
    <section className="flex flex-col gap-2">
      <Stats
        items={[
          { label: "Runda", value: `${index + 1}/${SRODEK_ROUNDS}` },
          { label: "Błędy bez najgorszego", value: percent(errors.length ? srodekTotal(errors) / 10 : 0) },
        ]}
      />
      <div
        className="tile relative mx-auto aspect-square w-full max-w-[calc(var(--view-h)-21rem)] touch-none select-none"
        onPointerDown={down}
        onPointerMove={(e) => aim && setAim(point(e))}
        onPointerUp={up}
        onPointerCancel={() => setAim(null)}
      >
        <svg key={miss} viewBox="0 0 100 100" className={`absolute inset-0 size-full ${miss ? "animate-[shake_0.3s_ease-out]" : ""}`} aria-hidden>
          <g opacity={mine ? 0.45 : 1}>
            <Shape line={line} />
          </g>
          {spot && <circle cx={spot.x * 100} cy={spot.y * 100} r={1.6} fill="none" stroke={color} strokeWidth={0.6} />}
          {mine && t !== null && (
            <g key={index}>
              {error <= PERFECT && <Flash line={line} />}
              <Shares line={line} t={t} />
              {/* Błąd biegnie po linii: od połowy do punktu gracza. */}
              <polyline points={path(slice(line, 0.5, t))} fill="none" className={grade(error).stroke} strokeWidth={1.8} />
              <circle cx={mine.x * 100} cy={mine.y * 100} r={1.6} fill={color} />
              {/* Pierścień, nie pełna kropka: przy celnym dotknięciu oba punkty widać naraz. Prawda neutralna, ocena na linii błędu. */}
              <circle cx={mid.x * 100} cy={mid.y * 100} r={2.6} fill="none" className="stroke-fg" strokeWidth={0.6} />
            </g>
          )}
        </svg>
      </div>
      <p className="flex h-10 items-center justify-center gap-3" role="status">
        {mine ? (
          <>
            <span className={`font-mono text-3xl font-semibold tabular-nums ${grade(error).text}`}>{percent(error)}</span>
            {note && <span className={error <= PERFECT ? "text-lg font-semibold text-success" : "text-sm text-fg-muted"}>{note}</span>}
          </>
        ) : miss ? (
          <span className="text-sm text-warning-text">Dotknij bliżej linii</span>
        ) : (
          <span className="text-sm text-fg-muted">Dotknij linii w połowie długości</span>
        )}
      </p>
    </section>
  );
}

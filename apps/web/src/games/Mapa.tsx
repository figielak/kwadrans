import { GAMES, type LobbyPlayer, MAPA_ASPECT, MAPA_MAX_ERROR, MAPA_OUTLINE, MAPA_ROUNDS, mapaError, type MapaPoint, mapaPlace, type MapaView } from "@kwadrans/games";
import { type PointerEvent, useEffect, useMemo, useState } from "react";
import { grade as gradeBy, Intro, RoundTable, Scores, Stats, upTo } from "../screens/ui.tsx";
import { useLive } from "../live.ts";
import { Art, FIRST } from "./art.tsx";

interface Props {
  view: MapaView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  onMove: (move: { type: "result" | "progress"; taps: MapaPoint[] }) => void;
}

/** Tyle ms widać prawdziwe miejsce miasta i odległość, zanim wskoczy następna runda. */
const REVEAL_MS = 1500;
/** Progi celności w km: do PERFECT „Idealnie!” na zielono, powyżej CLOSE kolor ostrzeżenia. */
const PERFECT = 20;
/** Do tylu km strzał jest „Blisko!” i buduje serię. */
const NEAR = 50;
const CLOSE = 150;
/** Pole w jednostkach viewBox: wysokość 100, szerokość z proporcji pola. */
const W = 100 * MAPA_ASPECT;
const H = 100;

const at = (p: MapaPoint) => ({ cx: p.x * W, cy: p.y * H });
const CONTOUR = `M${MAPA_OUTLINE.map(([lon, lat]) => {
  const { cx, cy } = at(mapaPlace({ lat, lon }));
  return `${cx.toFixed(1)} ${cy.toFixed(1)}`;
}).join("L")}Z`;

const km = (n: number) => `${n} km`;
const grade = (d: number) => gradeBy(d, PERFECT, CLOSE);

function Contour() {
  return <path d={CONTOUR} className="fill-bg stroke-fg-muted" strokeWidth={0.6} strokeLinejoin="round" />;
}

interface Label { cx: number; cy: number; text: string }

/** Szerokość napisu w jednostkach mapy: średni znak Bricolage to około 0,56 wysokości. */
const textWidth = (text: string, size: number) => text.length * size * 0.56;

/**
 * Napisy przy kropkach bez nachodzenia na siebie: każdy bierze pierwsze wolne miejsce wokół swojej kropki, a gdy takiego nie ma, to z najmniejszym zasłonięciem.
 * Idą po kolei, więc nowe miasto nie przesuwa nazw, które już stoją.
 */
function placeLabels(labels: Label[], size: number, avoid: { cx: number; cy: number }[]) {
  const gap = 2.2;
  const dots = [...labels, ...avoid].map(({ cx, cy }) => ({ x: cx - 1.6, y: cy - 1.6, w: 3.2, h: 3.2 }));
  const taken = [...dots];
  return labels.map((label) => {
    const w = textWidth(label.text, size);
    const h = size * 1.1;
    const { cx, cy } = label;
    const spots = [
      [cx + gap, cy - h / 2], [cx - gap - w, cy - h / 2], [cx - w / 2, cy - gap - h], [cx - w / 2, cy + gap],
      [cx + gap / 2, cy - gap - h], [cx + gap / 2, cy + gap], [cx - w - gap / 2, cy - gap - h], [cx - w - gap / 2, cy + gap],
    ].map(([x, y]) => ({ x: Math.min(W - w - 0.5, Math.max(0.5, x)), y: Math.min(H - h - 0.5, Math.max(0.5, y)), w, h }));
    const covered = (a: typeof spots[number]) =>
      taken.reduce((sum, b) => sum + Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)), 0);
    const best = spots.reduce((a, b) => (covered(b) < covered(a) ? b : a));
    taken.push(best);
    return { ...label, x: best.x, y: best.y + size * 0.85 };
  });
}

/** Kropki miast z nazwami; obrys w kolorze tła oddziela napis od linii i konturu. */
function Cities({ labels, size, avoid = [], className = "" }: { labels: Label[]; size: number; /** Znaczniki, których nazwy nie mają zasłaniać. */ avoid?: { cx: number; cy: number }[]; className?: string }) {
  const placed = useMemo(() => placeLabels(labels, size, avoid), [labels.map((l) => l.text).join(), size]);
  return (
    <g className={className}>
      {placed.map((l) => (
        <text key={l.text} x={l.x} y={l.y} fontSize={size} className="fill-current stroke-bg font-semibold" strokeWidth={size * 0.28} strokeLinejoin="round" style={{ paintOrder: "stroke" }}>
          {l.text}
        </text>
      ))}
    </g>
  );
}

/** Cała partia na jednej mapie: prawdziwe miejsca z nazwami i odległością, moje strzały i linie między nimi. */
function ResultMap({ view, owner, color }: { view: MapaView; owner: string; color?: string }) {
  // Po limicie czasu ostatnie miasta nie mają strzału.
  const rounds = view.cities.slice(0, view.taps[owner].length).map((city, i) => ({ city, target: at(mapaPlace(city)), tap: at(view.taps[owner][i]), error: mapaError(city, view.taps[owner][i]) }));
  return (
    <div className="tile relative mx-auto w-full overflow-hidden" style={{ aspectRatio: MAPA_ASPECT, maxWidth: `calc(max(15.5rem, 100dvh - 24.5rem) * ${MAPA_ASPECT})` }}>
      <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full" role="img" aria-label={rounds.map((r) => `${r.city.name} ${km(r.error)}`).join(", ")}>
        <Contour />
        {rounds.map(({ city, target, tap, error }) => (
          <g key={city.name}>
            <line x1={target.cx} y1={target.cy} x2={tap.cx} y2={tap.cy} className={grade(error).stroke} strokeWidth={0.6} opacity={0.7} />
            <circle {...tap} r={1.1} fill={color} />
            <circle {...target} r={1.6} fill="none" className="stroke-fg" strokeWidth={0.7} />
          </g>
        ))}
        <Cities size={4} className="text-fg" avoid={rounds.map((r) => r.tap)} labels={rounds.map(({ city, target, error }) => ({ ...target, text: `${city.name} ${error}` }))} />
      </svg>
    </div>
  );
}

/** Kafel i ekran instrukcji: mój strzał, prawdziwe miasto i odległość między nimi. */
export function Preview({ color }: { color?: string }) {
  return (
    <Art color={color}>
      <svg x={80 - W / 2} y={2} width={W * 0.96} height={96} viewBox={`0 0 ${W} ${H}`} className="overflow-visible">
        <path d={CONTOUR} className="fill-raised stroke-fg-muted" strokeWidth={1.6} strokeLinejoin="round" />
        {[[0.36, 0.1], [0.24, 0.42], [0.2, 0.62], [0.6, 0.84]].map(([x, y]) => (
          <circle key={x} cx={W * x} cy={H * y} r={2.5} className="fill-fg-muted" />
        ))}
        <g className={FIRST}>
          <path d={`M${W * 0.42} ${H * 0.62} L${W * 0.68} ${H * 0.4}`} className="stroke-fg" strokeWidth={2.5} strokeDasharray="5 4" />
          <circle cx={W * 0.68} cy={H * 0.4} r={7} className="fill-bg stroke-success" strokeWidth={4} />
        </g>
        <circle cx={W * 0.42} cy={H * 0.62} r={8} className="fill-current stroke-bg" strokeWidth={2} />
      </svg>
    </Art>
  );
}

type Phase = "intro" | "play" | "reveal";

export function Mapa({ view, me, players, ranking, onMove }: Props) {
  const playing = view.players.includes(me) && !(me in view.results);
  const [phase, setPhase] = useState<Phase>("intro");
  const [taps, setTaps] = useState<MapaPoint[]>([]);
  useLive(taps.length);
  /** Znacznik bieżącej rundy; można go przenosić aż do „Zatwierdź”. */
  const [pin, setPin] = useState<MapaPoint | null>(null);
  const [dragging, setDragging] = useState(false);
  const index = phase === "reveal" ? taps.length - 1 : taps.length;
  const color = players.find((p) => p.id === me)?.color;
  const distances = (list: MapaPoint[]) => list.map((t, i) => mapaError(view.cities[i], t));

  useEffect(() => {
    if (phase !== "reveal") return;
    const id = setTimeout(() => {
      if (taps.length < MAPA_ROUNDS) return setPhase("play");
      // Odsłona ostatniej rundy stoi do stanu z serwera, więc wynik pojawia się raz, bez przejściowego „gra…”.
      onMove({ type: "result", taps });
    }, REVEAL_MS);
    return () => clearTimeout(id);
  }, [phase]);

  // Przycięcie do pola: przeciągnięty palec może wyjechać za kafel, a serwer odrzuca punkt poza 0-1.
  function point(e: PointerEvent<HTMLDivElement>): MapaPoint {
    const box = e.currentTarget.getBoundingClientRect();
    const clamp = (v: number) => Math.min(1, Math.max(0, v));
    return { x: clamp((e.clientX - box.left) / box.width), y: clamp((e.clientY - box.top) / box.height) };
  }

  function down(e: PointerEvent<HTMLDivElement>) {
    if (phase !== "play") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    setPin(point(e));
  }

  function confirm() {
    if (!pin || phase !== "play") return;
    const all = [...taps, pin];
    setTaps(all);
    // Po limicie czasu serwer liczy wynik z ostatniego postępu.
    onMove({ type: "progress", taps: all });
    setPin(null);
    setDragging(false);
    setPhase("reveal");
  }

  const over = ranking !== undefined;
  const rows = (ranking ?? view.players).map((id) => {
    const p = players.find((pl) => pl.id === id);
    return { id, nick: p?.nick ?? "Gracz", color: p?.color, me: id === me, score: id in view.results ? km(view.results[id]) : null };
  });

  if (!playing) {
    const solo = view.players.length === 1;
    // Czyja mapa: moja, a w rekordowej partii jej jedynego gracza.
    const owner = solo ? view.players[0] : me;
    // Na koniec rundy wszystkich w jednej tabeli; w trakcie tylko własne.
    const shown = rows.filter((r) => (over || r.me) && view.taps[r.id]).map(({ score: _, ...r }) => ({
      ...r,
      errors: view.taps[r.id].length ? [...distances(view.taps[r.id]), ...Array<number>(MAPA_ROUNDS - view.taps[r.id].length).fill(MAPA_MAX_ERROR)] : [],
    }));
    const missing = view.taps[owner]?.length ? MAPA_ROUNDS - view.taps[owner].length : 0;
    return (
      <div className="flex flex-col gap-2">
        <Scores rows={rows} />
        {!solo && <p className="text-sm text-fg-muted">Suma odległości z {MAPA_ROUNDS} rund, mniej znaczy lepiej.</p>}
        {view.taps[owner]?.length > 0 && <ResultMap view={view} owner={owner} color={players.find((p) => p.id === owner)?.color} />}
        {missing > 0 && (
          <p className="text-sm text-fg-muted">
            Czas minął. Rundy bez odpowiedzi: {missing}, każda po {km(MAPA_MAX_ERROR)}.
          </p>
        )}
        {!solo && over && shown.length > 0 && (
          <RoundTable
            heads={view.cities.map((_, i) => i + 1)}
            rows={shown}
            perfect={PERFECT}
            close={CLOSE}
            unit="km"
            labels={view.cities.map((c) => c.name)}
            // Cztery cyfry nie mieszczą się w kolumnie rundy na 360 px; pełna odległość zostaje w podpowiedzi i w sumie.
            format={(d) => (d >= MAPA_MAX_ERROR ? <span title="Bez odpowiedzi">–</span> : d > 999 ? <span title={`${d} km`}>{"999+"}</span> : `${d}`)}
            legend={`Zielony: do ${PERFECT} km, czerwony: ponad ${CLOSE} km.`}
          >
            <ol className="grid grid-cols-2 gap-x-3 text-xs text-fg-muted">
              {view.cities.map((c, i) => (
                <li key={c.name} className="truncate">
                  <span className="font-mono tabular-nums">{i + 1}.</span> {c.name}
                </li>
              ))}
            </ol>
          </RoundTable>
        )}
      </div>
    );
  }

  if (phase === "intro") {
    return (
      <Intro
        preview={<Preview />}
        time={`${MAPA_ROUNDS} miast, od dużych do mniejszych, razem ${upTo(GAMES.mapa.turnSeconds!)}`}
        task="Dotknij mapy tam, gdzie leży miasto, popraw znacznik i zatwierdź"
        score="Liczy się suma odległości w km, mniej znaczy lepiej"
        onStart={() => setPhase("play")}
      />
    );
  }

  const city = view.cities[index];
  const mine = phase === "reveal" ? taps[index] : null;
  const error = mine ? mapaError(city, mine) : 0;
  const target = at(mapaPlace(city));
  // Miasta z poprzednich rund zostają jako punkty odniesienia.
  const known = view.cities.slice(0, index).map((c) => ({ ...at(mapaPlace(c)), text: c.name }));
  const errors = distances(taps);
  // Ile ostatnich strzałów z rzędu było blisko, razem z tym.
  const streak = errors.length - 1 - errors.findLastIndex((d) => d > NEAR);
  const verdict = error <= PERFECT ? "Idealnie!" : error <= NEAR ? "Blisko!" : null;

  // Na niskim ekranie kafel maleje, żeby przycisk pod nim mieścił się bez przewijania (23rem = nagłówek gry + wiersze nad i pod kaflem).
  return (
    <section className="flex flex-col gap-2">
      <Stats
        items={[
          { label: "Runda", value: `${index + 1}/${MAPA_ROUNDS}` },
          { label: "Suma", value: km(errors.reduce((s, d) => s + d, 0)) },
        ]}
      />
      <h2 className="text-center text-2xl leading-tight font-semibold">{city.name}</h2>
      <div
        className="tile relative mx-auto w-full touch-none select-none"
        style={{ aspectRatio: MAPA_ASPECT, maxWidth: `calc((100dvh - 23rem) * ${MAPA_ASPECT})` }}
        onPointerDown={down}
        onPointerMove={(e) => dragging && phase === "play" && setPin(point(e))}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full" aria-hidden>
          <Contour />
          {known.map((c) => <circle key={c.text} cx={c.cx} cy={c.cy} r={0.9} className="fill-fg-muted" />)}
          <Cities size={3.6} className="text-fg-muted" labels={known} />
          {pin && (
            <>
              <circle {...at(pin)} r={1.4} fill={color} />
              <circle {...at(pin)} r={3.4} fill="none" stroke={color} strokeWidth={0.6} />
            </>
          )}
          {mine && (
            <>
              <line x1={target.cx} y1={target.cy} x2={at(mine).cx} y2={at(mine).cy} className={grade(error).stroke} strokeWidth={0.8} />
              <circle {...at(mine)} r={1.4} fill={color} />
              {/* Pierścień, nie pełna kropka: przy celnym wskazaniu oba punkty widać naraz. Prawda neutralna i od razu, ocena na linii błędu. */}
              <circle
                {...target}
                r={2.6}
                fill="none"
                className="stroke-fg"
                strokeWidth={0.8}
              />
              {/* Nagroda, nie odsłona: miejsce już widać, fala tylko cieszy. */}
              {verdict &&
                (error <= PERFECT ? [0, 0.15] : [0]).map((delay) => (
                  <circle
                    key={delay}
                    {...target}
                    r={error <= PERFECT ? 16 : 10}
                    fill="none"
                    className="origin-center animate-[mapa-ping_0.6s_var(--ease-settle)_both] stroke-success [transform-box:fill-box]"
                    strokeWidth={1}
                    style={{ animationDelay: `${delay}s` }}
                  />
                ))}
            </>
          )}
        </svg>
      </div>
      <div className="flex h-13.5 items-center justify-center gap-3" role="status">
        {mine ? (
          <>
            {verdict && <span className="text-lg font-semibold text-success">{verdict}</span>}
            <span className={`font-mono text-3xl font-semibold tabular-nums ${grade(error).text}`}>{km(error)}</span>
            {streak > 1 && <span className="rounded-full bg-raised px-2.5 py-1 text-sm font-semibold">Seria <span className="font-mono tabular-nums">{streak}</span></span>}
          </>
        ) : (
          <button type="button" className="btn w-full btn-player" style={{ backgroundColor: color }} disabled={!pin} onClick={confirm}>
            {pin ? "Zatwierdź" : "Dotknij mapy"}
          </button>
        )}
      </div>
    </section>
  );
}

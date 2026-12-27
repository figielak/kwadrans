import { GAMES, initials, type LobbyPlayer, NOZYCZKI_MAX_ERROR, NOZYCZKI_MIN_CUT, nozyczkiAccepts, type NozyczkiCut, nozyczkiError, nozyczkiHalf, type NozyczkiPoint, NOZYCZKI_SHAPES, nozyczkiShare, nozyczkiSplit, type NozyczkiView } from "@kwadrans/games";
import { Fragment, type PointerEvent, useEffect, useState } from "react";
import { grade, Intro, NO_ANSWER, RoundTable, Scores, Stats, tenth, TimeUp, upTo, withMissing } from "../screens/ui.tsx";
import { useLive } from "../live.ts";
import { VIBRATE } from "../vibrate.ts";
import { NOZYCZKI_PAPER } from "./colors.ts";
import { Scissors } from "@phosphor-icons/react";
import { Art, FIRST } from "./art.tsx";

interface Props {
  view: NozyczkiView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  onMove: (move: { type: "result" | "progress"; cuts: NozyczkiCut[] }) => void;
}

/** Tyle ms widać rozsunięte części i błąd, zanim wskoczy następny kształt. */
const REVEAL_MS = 1500;
/** Progi celności w punktach procentowych: do PERFECT „Idealnie!” na zielono, powyżej CLOSE kolor ostrzeżenia. */
const PERFECT = 1;
const CLOSE = 5;
/** O tyle każda część odsuwa się od cięcia, w jednostkach viewBox (100 = bok kafla). */
const APART = 2;
/** Liczba na części stoi co najmniej tak daleko od cięcia i od krawędzi kafla, żeby dwie liczby na siebie nie weszły. */
const LABEL_OFF = 13;

/** Podpowiedź przy kolejnych kształtach: nowy rodzaj jest nazwany, zanim się go utnie. */
const HINTS = ["Przetnij kształt na pół jednym ruchem", "Przetnij kształt na pół jednym ruchem", "Dziura się nie liczy, tylko papier", "Dwie wyspy to jeden kształt, liczą się razem", "Ostatni: długi i powyginany"];

const percent = (n: number) => `${tenth(n)}%`;
const path = (shape: NozyczkiPoint[]) => shape.map((p) => `${p.x * 100},${p.y * 100}`).join(" ");
/** Końce prostej cięcia daleko poza kaflem (SVG sam ją przytnie), w jednostkach viewBox. */
function line({ a, b }: NozyczkiCut) {
  const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const [dx, dy] = [((b.x - a.x) / length) * 200, ((b.y - a.y) / length) * 200];
  return { x1: a.x * 100 - dx, y1: a.y * 100 - dy, x2: a.x * 100 + dx, y2: a.y * 100 + dy };
}

/** Odcinek cięcia na kaflu, w kierunku ruchu palca: po nim biegnie iskra. */
function spark({ a, b }: NozyczkiCut) {
  const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const [dx, dy] = [(b.x - a.x) / length, (b.y - a.y) / length];
  const t = (0.5 - a.x) * dx + (0.5 - a.y) * dy;
  const [x, y] = [(a.x + t * dx) * 100, (a.y + t * dy) * 100];
  return { x1: x - dx * 60, y1: y - dy * 60, x2: x + dx * 60, y2: y + dy * 60 };
}
/** Środek ciężkości części; mostki i dziury mają zerowe albo ujemne pole, więc same się rozliczają. */
function center(shape: NozyczkiPoint[]) {
  let [sum, x, y] = [0, 0, 0];
  shape.forEach((p, i) => {
    const q = shape[(i + 1) % shape.length];
    const c = p.x * q.y - q.x * p.y;
    sum += c;
    x += (p.x + q.x) * c;
    y += (p.y + q.y) * c;
  });
  return { x: (x / (3 * sum)) * 100, y: (y / (3 * sum)) * 100 };
}
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Rozcięty kształt: części rozsunięte, na większej nadmiar aż do linii, przy której byłoby po równo. Liczby i ruch tylko na dużym. */
function Snipped({ shape, cut, index, big = false }: { shape: NozyczkiPoint[]; cut: NozyczkiCut; index: number; big?: boolean }) {
  const halves = nozyczkiSplit(shape, cut);
  const share = nozyczkiShare(shape, cut);
  const perfect = nozyczkiError(shape, cut) <= PERFECT;
  const ideal = nozyczkiHalf(shape, cut);
  const length = Math.hypot(cut.b.x - cut.a.x, cut.b.y - cut.a.y) || 1;
  const [nx, ny] = [-(cut.b.y - cut.a.y) / length, (cut.b.x - cut.a.x) / length];
  return halves.map((half, i) => {
    // Część 0 leży po stronie normalnej, część 1 po przeciwnej.
    const side = i ? -1 : 1;
    const part = i ? 1 - share : share;
    // Nadmiar: pas większej części między cięciem a linią równego podziału.
    const extra = !perfect && part > 0.5 ? nozyczkiSplit(half, ideal)[i ? 0 : 1] : null;
    const mid = center(half);
    const away = Math.max(0, LABEL_OFF - side * ((mid.x - cut.a.x * 100) * nx + (mid.y - cut.a.y * 100) * ny));
    const label = { x: clamp(mid.x + side * nx * away, 14, 86), y: clamp(mid.y + side * ny * away, 6, 94) };
    return (
      <g key={i} className={big ? "animate-[tort-apart_0.3s_var(--ease-settle)]" : undefined} style={{ transform: `translate(${side * nx * APART}px, ${side * ny * APART}px)` }}>
        <polygon points={path(half)} fill={NOZYCZKI_PAPER[index]} />
        {extra && <polygon points={path(extra)} fill="var(--color-warning)" className="opacity-70" />}
        {big && perfect && <polygon points={path(half)} className="animate-[tort-shine_0.5s_ease-out_both] fill-success" />}
        {big && (
          <text x={label.x} y={label.y} dy="0.36em" textAnchor="middle" className="fill-fg stroke-bg font-mono text-[6px] font-bold tabular-nums" strokeWidth={1.6} paintOrder="stroke" strokeLinejoin="round">
            {percent(part * 100)}
          </text>
        )}
      </g>
    );
  });
}

/** Kafel i ekran instrukcji: papierowa wycinanka z dziurą i linia cięcia. */
export function Preview({ color }: { color?: string }) {
  return (
    <Art color={color}>
      <path d="M44 34 C46 8 80 2 104 10 S146 30 136 58 S94 100 66 90 S42 62 44 34 Z M84 40 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0 Z" fillRule="evenodd" fill={NOZYCZKI_PAPER[1]} />
      <path d="M34 72 L154 26" className={`stroke-current ${FIRST}`} strokeWidth={5} strokeDasharray="9 6" />
      <Scissors x={2} y={60} width={38} height={38} weight="fill" className="text-fg" transform="rotate(-21 21 79)" />
    </Art>
  );
}

type Phase = "intro" | "play" | "reveal" | "sent";

export function Nozyczki({ view, me, players, ranking, onMove }: Props) {
  const playing = view.players.includes(me) && !(me in view.results);
  const [phase, setPhase] = useState<Phase>("intro");
  const [cuts, setCuts] = useState<NozyczkiCut[]>([]);
  useLive(cuts.length);
  /** Prosta pod palcem: od miejsca dotknięcia do palca; liczy się dopiero puszczenie. */
  const [aim, setAim] = useState<NozyczkiCut | null>(null);
  /** Ile razy z rzędu ruch nie był cięciem (klucz potrząśnięcia) i dlaczego ostatni nim nie był. */
  const [miss, setMiss] = useState(0);
  const [reason, setReason] = useState("");
  const index = phase === "reveal" ? cuts.length - 1 : cuts.length;
  const color = players.find((p) => p.id === me)?.color;
  const errors = (list: NozyczkiCut[]) => list.map((c, i) => nozyczkiError(view.shapes[i], c));

  useEffect(() => {
    if (phase !== "reveal") return;
    const id = setTimeout(() => {
      if (cuts.length < NOZYCZKI_SHAPES) return setPhase("play");
      setPhase("sent");
      onMove({ type: "result", cuts });
    }, REVEAL_MS);
    return () => clearTimeout(id);
  }, [phase]);

  function point(e: PointerEvent<HTMLDivElement>): NozyczkiPoint {
    const box = e.currentTarget.getBoundingClientRect();
    return { x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height };
  }

  function down(e: PointerEvent<HTMLDivElement>) {
    if (phase !== "play") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = point(e);
    setAim({ a: p, b: p });
  }

  function up(e: PointerEvent<HTMLDivElement>) {
    if (!aim) return;
    const cut = { a: aim.a, b: point(e) };
    setAim(null);
    // Za krótki ruch albo prosta obok kształtu to nie odpowiedź (serwer też by ją odrzucił): runda trwa dalej, bez kary.
    if (!nozyczkiAccepts(view.shapes[index], cut)) {
      setReason(Math.hypot(cut.b.x - cut.a.x, cut.b.y - cut.a.y) < NOZYCZKI_MIN_CUT ? "Za krótki ruch, przeciągnij przez kształt" : "Linia minęła kształt");
      return setMiss(miss + 1);
    }
    navigator.vibrate?.(VIBRATE.line);
    setMiss(0);
    const all = [...cuts, cut];
    setCuts(all);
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
    // Na koniec cięcia wszystkich w jednej tabeli; w trakcie tylko własne.
    const shown = rows.filter((r) => (over || r.me) && view.cuts[r.id]).map(({ score: _, ...r }) => ({ ...r, errors: withMissing(errors(view.cuts[r.id]), NOZYCZKI_SHAPES, NOZYCZKI_MAX_ERROR) }));
    const built = shown.filter((r) => r.errors.length > 0);
    const labels = initials(built.map((r) => r.nick));
    return (
      <>
        <Scores rows={rows} />
        {rows.length > 1 && <p className="text-sm text-fg-muted">Suma błędów z {NOZYCZKI_SHAPES} kształtów, mniej znaczy lepiej.</p>}
        <TimeUp answered={view.cuts[view.players.length === 1 ? view.players[0] : me]?.length} rounds={NOZYCZKI_SHAPES} cost="każda po 50%" />
        {shown.length > 0 && (
          <RoundTable heads={view.shapes.map((_, i) => i + 1)} rows={shown} perfect={PERFECT} close={CLOSE} unit="o ile % części odbiegają od połowy" shortUnit="%" format={(d) => (d >= NOZYCZKI_MAX_ERROR ? NO_ANSWER : tenth(d))}>
            {built.map((r, n) => (
              <div key={r.id} className="flex items-center gap-1" role="img" aria-label={`Kształty: ${r.nick}`}>
                {built.length > 1 && (
                  <span className="w-6 shrink-0 text-sm font-semibold" style={{ color: r.color }}>
                    {labels[n]}
                  </span>
                )}
                {view.shapes.map((sh, i) => (
                  <svg key={i} viewBox="0 0 100 100" className="h-12 min-w-0 flex-1">
                    {view.cuts[r.id][i] && <Snipped shape={sh} cut={view.cuts[r.id][i]} index={i} />}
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
        time={`${NOZYCZKI_SHAPES} kształtów po jednym cięciu, razem ${upTo(GAMES.nozyczki.turnSeconds!)}`}
        task="Przeciągnij palcem przez kształt, żeby papieru po obu stronach było tyle samo. Tnie puszczenie palca"
        score="Liczy się, o ile części odbiegają od połowy. Mniej znaczy lepiej"
        onStart={() => setPhase("play")}
      />
    );
  }

  const shape = view.shapes[index];
  const done = phase === "reveal" ? cuts[index] : null;
  const error = done ? nozyczkiError(shape, done) : 0;
  const tone = grade(error, PERFECT, CLOSE);
  // Prostą widać dopiero, gdy ruch ma kierunek (dwa różne punkty).
  const drawn = !done && aim && (aim.a.x !== aim.b.x || aim.a.y !== aim.b.y) ? aim : null;

  // Na niskim ekranie kafel maleje, żeby wiersz pod nim mieścił się bez przewijania (21rem = nagłówek gry + wiersze nad i pod kaflem).
  return (
    <section className="flex flex-col gap-2">
      <Stats
        items={[
          { label: "Kształt", value: `${index + 1}/${NOZYCZKI_SHAPES}` },
          { label: "Suma błędów", value: percent(errors(cuts).reduce((s, d) => s + d, 0)) },
        ]}
      />
      <div
        className="tile relative mx-auto aspect-square w-full max-w-[calc(var(--view-h)-21rem)] touch-none overflow-hidden select-none"
        onPointerDown={down}
        onPointerMove={(e) => aim && setAim({ a: aim.a, b: point(e) })}
        onPointerUp={up}
        onPointerCancel={() => setAim(null)}
      >
        <svg key={miss} viewBox="0 0 100 100" className={`absolute inset-0 size-full ${miss ? "animate-[shake_0.3s_ease-out]" : ""}`} aria-hidden>
          {/* Papier bez obrysu: mostki do dziury i do drugiej wyspy mają zerową szerokość, a obrys by je pokazał. */}
          {done ? (
            <Fragment key={index}>
              <Snipped shape={shape} cut={done} index={index} big />
              <line {...spark(done)} pathLength={1} className="animate-[nozyczki-spark_0.25s_ease-out_both] stroke-fg" strokeWidth={2} strokeLinecap="round" strokeDasharray="0.35 3" />
            </Fragment>
          ) : (
            <polygon points={path(shape)} fill={NOZYCZKI_PAPER[index]} />
          )}
          {/* Ciemny ślad pod linią: kolor gracza czyta się na każdym papierze. Kropka: tu zaczął się ruch, wokół niej linia się obraca. */}
          {drawn && (
            <>
              <line {...line(drawn)} className="stroke-bg" strokeWidth={2.2} />
              <line {...line(drawn)} stroke={color} strokeWidth={1} strokeDasharray="2.5 1.5" />
              <circle cx={drawn.a.x * 100} cy={drawn.a.y * 100} r={1.8} fill={color} className="stroke-bg" strokeWidth={0.8} />
            </>
          )}
        </svg>
      </div>
      <p className="flex h-10 items-center justify-center gap-3" role="status">
        {done ? (
          <>
            {error <= PERFECT && <span className="text-lg font-semibold text-success">Idealnie!</span>}
            {error > PERFECT && <span className="text-sm text-fg-muted">Od połowy o</span>}
            <span className={`font-mono text-3xl font-semibold tabular-nums ${tone.text}`}>{percent(error)}</span>
          </>
        ) : miss ? (
          <span className="text-sm text-warning-text">{reason}</span>
        ) : (
          <span className="text-sm text-fg-muted">{HINTS[index]}</span>
        )}
      </p>
    </section>
  );
}

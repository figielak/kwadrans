import { type LobbyPlayer, ROK_MAX_YEAR as MAX_YEAR, ROK_MIN_YEAR as MIN_YEAR, ROK_REVEAL_MS, ROK_ROUND_MS, ROK_ROUNDS, type RokView, rokWorst } from "@kwadrans/games";
import { type CSSProperties, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { formatBest, plural } from "../screens/format.ts";
import { bestRoundLine, HeroSlot, Intro, NO_ANSWER, Scores, Stats, TimeUp } from "../screens/ui.tsx";
import { Art, ArtText, FIRST } from "./art.tsx";

interface Props {
  view: RokView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  onMove: (move: { type: "result" | "progress"; answers: number[] }) => void;
}

/** Suwak startuje na środku zakresu. */
const MIDDLE = Math.floor((MIN_YEAR + MAX_YEAR) / 2);
/** Ostatnie sekundy rundy: pasek czasu w kolorze ostrzeżenia. */
const HURRY_MS = 10_000;

/** Do tylu lat pomyłki strzał jest „Blisko!”. */
const NEAR = 3;
/** Tyle ms po zmianie wydarzenia „Zatwierdź” nie działa: drugie stuknięcie z odsłony nie odda roku, którego nikt nie ustawił. */
const GUARD_MS = 400;
/** Lata podpisane pod suwakiem i kreski co 5 lat. */
const LABELS = [1900, 1925, 1950, 1975, 2000, 2025];
const TICKS = Array.from({ length: (MAX_YEAR - MIN_YEAR) / 5 + 1 }, (_, i) => MIN_YEAR + i * 5);

const reducedMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Droga pierścienia do prawdziwego roku: dalej trwa dłużej, ale na przeczytanie zostaje co najmniej 1,8 s. */
const travelMs = (diff: number) => (diff === 0 || reducedMotion ? 0 : Math.min(700, 250 + Math.abs(diff) * 9));

/** Różnica ze znakiem: „−4”, „+3”. */
const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);
/** Położenie roku na torze. */
const at = (year: number) => `${((year - MIN_YEAR) / (MAX_YEAR - MIN_YEAR)) * 100}%`;

/** Podgląd na ekranie instrukcji: suwak przeskakuje, rok nad nim się zmienia. */
/** Kafel i ekran instrukcji: ustawiony rok na osi i pierścień prawdziwego, z drogą między nimi. */
export function Preview({ color }: { color?: string }) {
  return (
    <Art color={color}>
      <ArtText x={80} y={30} size={46}>1969</ArtText>
      <rect x={10} y={68} width={140} height={6} rx={3} className="fill-line-2" />
      {[14, 36, 58, 80, 102, 124, 146].map((x) => (
        <rect key={x} x={x - 1} y={82} width={2} height={9} className="fill-fg-muted" />
      ))}
      <g className={FIRST}>
        <rect x={58} y={68} width={54} height={6} className="fill-current" />
        <circle cx={112} cy={71} r={10} className="fill-bg stroke-fg" strokeWidth={4} />
      </g>
      <circle cx={56} cy={71} r={10} className="fill-current" />
    </Art>
  );
}

/** Kreski lat na torze; warstwa węższa o pół uchwytu z każdej strony, żeby kreska stała pod środkiem uchwytu. */
function Ticks() {
  return (
    <div className="pointer-events-none absolute inset-x-2.5 inset-y-0" aria-hidden>
      {TICKS.map((y) => (
        <span key={y} className={`absolute bottom-1.5 w-px -translate-x-1/2 bg-fg-muted ${LABELS.includes(y) ? "h-3" : "h-1.5 opacity-50"}`} style={{ left: at(y) }} />
      ))}
    </div>
  );
}

interface Shown { id: string; nick: string; color?: string; me: boolean; answers: number[] }

/** Koniec partii: wydarzenia po kolei, prawdziwy rok i pomyłka każdego gracza; u mnie wyróżniony najlepszy i najgorszy strzał. */
function Events({ view, rows }: { view: RokView; rows: Shown[] }) {
  const slot = useContext(HeroSlot);
  const errors = (r: Shown) => view.events.map(({ year }, i) => (i in r.answers ? Math.abs(r.answers[i] - year) : rokWorst(year)));
  /** Pomyłka ze znakiem; null po limicie czasu, bez odpowiedzi. */
  const diff = (r: Shown, i: number) => (i in r.answers ? r.answers[i] - view.events[i].year : null);
  const cell = (d: number | null) => (d === null ? NO_ANSWER : d === 0 ? "0" : signed(d));
  const many = rows.length > 1;
  const line = slot && bestRoundLine({
    rows: rows.map((r) => ({ ...r, errors: errors(r) })),
    heads: view.events.map((_, i) => i + 1),
    unit: "lata",
    shortUnit: "l.",
    format: (d) => d,
  });
  // W rekordowej partii nie ma mnie, jest jej jedyny gracz.
  const owner = rows.find((r) => r.me) ?? (many ? undefined : rows[0]);
  const mine = owner ? errors(owner).slice(0, owner.answers.length) : [];
  const best = mine.indexOf(Math.min(...mine));
  const worst = mine.indexOf(Math.max(...mine));
  return (
    <section className="tile flex flex-col gap-2 p-3">
      {line && slot && createPortal(<p>{line}</p>, slot)}
      {many && (
        <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm" aria-hidden>
          {rows.map((r) => (
            <span key={r.id} className="flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ backgroundColor: r.color }} />
              {r.nick}
            </span>
          ))}
        </p>
      )}
      <ol className="flex flex-col divide-y divide-line">
        {view.events.map((event, i) => {
          const sorted = rows.map((r) => errors(r)[i]).sort((a, b) => a - b);
          const mark = best === worst ? null : i === best ? "Najlepszy strzał" : i === worst ? "Najdalej" : null;
          return (
            <li key={event.text} className="grid grid-cols-[1.25rem_minmax(0,1fr)_auto] items-baseline gap-x-2 py-1.5 text-sm">
              <span className="text-right font-mono text-xs text-fg-muted tabular-nums">{i + 1}.</span>
              <span className="leading-5">
                {event.text}
                {mark && <span className={`block text-xs font-semibold ${i === best ? "text-success" : "text-warning-text"}`}>{mark}</span>}
              </span>
              <span className="text-right font-mono tabular-nums">
                <span className="font-semibold">{event.year}</span>
                {!many && (
                  <span className={`ml-2 inline-block w-9 ${i === best || diff(rows[0], i) === 0 ? "font-semibold text-success" : i === worst ? "font-semibold text-warning-text" : "text-fg-muted"}`}>
                    {cell(diff(rows[0], i))}
                  </span>
                )}
              </span>
              {many && (
                <span className="col-start-2 col-end-4 mt-1 flex flex-wrap gap-1 font-mono text-xs tabular-nums">
                  {rows.map((r) => {
                    const d = diff(r, i);
                    // Jedyny najbliższy w rundzie ma tło w swoim kolorze, jak w `RoundTable`.
                    const top = d !== null && Math.abs(d) === sorted[0] && sorted[0] < sorted[1];
                    return (
                      <span
                        key={r.id}
                        className={`flex items-center gap-1 rounded-chip border px-1.5 py-0.5 ${top ? "font-semibold" : "border-line"} ${d === 0 ? "text-success" : ""}`}
                        style={top ? { borderColor: r.color, backgroundColor: `color-mix(in srgb, ${r.color} 28%, transparent)` } : undefined}
                      >
                        <span className="size-1.5 rounded-full" style={{ backgroundColor: r.color }} aria-hidden />
                        <span className="sr-only">{r.nick}: </span>
                        {cell(d)}
                      </span>
                    );
                  })}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <p className="text-xs text-fg-muted">Plus: za późno, minus: za wcześnie, w latach.{many && " Tło w kolorze gracza: najbliżej w rundzie."}</p>
    </section>
  );
}

type Phase = "intro" | "answer" | "reveal";

export function Rok({ view, me, players, ranking, onMove }: Props) {
  const playing = view.players.includes(me) && !(me in view.results);
  const [phase, setPhase] = useState<Phase>("intro");
  const [answers, setAnswers] = useState<number[]>([]);
  const [year, setYear] = useState(MIDDLE);
  const [left, setLeft] = useState(ROK_ROUND_MS);
  /** Pierścień dojechał do prawdziwego roku: widać ocenę i sumę, a dotknięcie idzie dalej. */
  const [landed, setLanded] = useState(false);
  const startedAt = useRef(0);
  const sent = useRef(false);
  // Zegar rundy nie może startować od nowa przy ruchu suwaka, więc po czasie czyta rok stąd.
  const current = useRef(year);
  current.current = year;
  const index = phase === "reveal" ? answers.length - 1 : answers.length;
  const color = players.find((p) => p.id === me)?.color;

  function submit() {
    const all = [...answers, current.current];
    setAnswers(all);
    setLanded(false);
    setPhase("reveal");
    // Po limicie czasu serwer liczy wynik z ostatniego postępu, więc idzie też ostatnia runda.
    onMove({ type: "progress", answers: all });
  }

  function next() {
    if (answers.length === ROK_ROUNDS) {
      // Odsłona ostatniej rundy stoi do stanu z serwera, więc wynik pojawia się raz, bez przejściowego „gra…”.
      if (!sent.current) onMove({ type: "result", answers });
      sent.current = true;
      return;
    }
    setYear(MIDDLE);
    setLeft(ROK_ROUND_MS);
    setPhase("answer");
  }

  // Limit rundy: po czasie zatwierdza się to, co jest na suwaku.
  useEffect(() => {
    if (phase !== "answer") return;
    startedAt.current = Date.now();
    const end = Date.now() + ROK_ROUND_MS;
    const id = setInterval(() => {
      const ms = end - Date.now();
      if (ms <= 0) submit();
      else setLeft(ms);
    }, 250);
    return () => clearInterval(id);
  }, [phase, answers.length]);

  useEffect(() => {
    if (phase !== "reveal") return;
    const land = setTimeout(() => setLanded(true), travelMs(answers[answers.length - 1] - view.events[answers.length - 1].year));
    const id = setTimeout(next, ROK_REVEAL_MS);
    return () => {
      clearTimeout(land);
      clearTimeout(id);
    };
  }, [phase]);

  const over = ranking !== undefined;
  const rows = (ranking ?? view.players).map((id) => {
    const p = players.find((pl) => pl.id === id);
    return { id, nick: p?.nick ?? "Gracz", color: p?.color, me: id === me, score: id in view.results ? formatBest("rok", view.results[id]) : null };
  });

  if (!playing) {
    // Na koniec odpowiedzi wszystkich przy każdym wydarzeniu; w trakcie tylko własne. Po limicie partii mogą być niepełne.
    const shown = rows.filter((r) => (over || r.me) && view.answers[r.id]?.length).map(({ score: _, ...r }) => ({ ...r, answers: view.answers[r.id] }));
    return (
      <>
        <Scores rows={rows} />
        <p className="text-sm text-fg-muted">Suma pomyłek w latach z {ROK_ROUNDS} rund, mniej znaczy lepiej.</p>
        <TimeUp answered={(shown.find((r) => r.me) ?? (view.players.length === 1 ? shown[0] : undefined))?.answers.length} rounds={ROK_ROUNDS} cost="każda z największą możliwą pomyłką" />
        {shown.length > 0 && <Events view={view} rows={shown} />}
      </>
    );
  }

  if (phase === "intro") {
    return (
      <Intro
        preview={<Preview />}
        time={`${ROK_ROUNDS} rund, ${ROK_ROUND_MS / 1000} s na każdą`}
        task="Ustaw suwakiem rok wydarzenia"
        score="Liczy się suma pomyłek w latach (było 1969, ustawiasz 1975: 6 punktów), mniej znaczy lepiej"
        onStart={() => setPhase("answer")}
      />
    );
  }

  const event = view.events[index];
  const reveal = phase === "reveal";
  const mine = answers[index] ?? 0;
  const diff = mine - event.year;
  const miss = Math.abs(diff);
  const travel = { animationDuration: `${travelMs(diff)}ms` };
  const years = `${plural(miss, "rok", "lata", "lat")} za ${diff > 0 ? "późno" : "wcześnie"}`;
  // Suma dolicza rundę razem z oceną, żeby nie zdradzała wyniku przed pierścieniem.
  const counted = reveal && !landed ? answers.slice(0, -1) : answers;

  // Kafel ma ten sam układ w obu fazach, żeby nic nie skakało: tekst, duży rok, tor z podpisami, wiersz pod torem.
  return (
    <section className="flex flex-col gap-2">
      <Stats
        items={[
          { label: "Runda", value: `${index + 1}/${ROK_ROUNDS}` },
          { label: "Suma błędów", value: counted.reduce((s, a, i) => s + Math.abs(a - view.events[i].year), 0) },
        ]}
      />
      <div className={`h-1.5 overflow-hidden rounded-full bg-line ${reveal ? "invisible" : ""}`} role="progressbar" aria-label="Czas rundy" aria-valuenow={Math.ceil(left / 1000)}>
        <div
          className={`h-full rounded-full transition-[width] duration-250 ease-linear ${left <= HURRY_MS ? "bg-warning" : ""}`}
          style={{ width: `${(left / ROK_ROUND_MS) * 100}%`, backgroundColor: left > HURRY_MS ? color : undefined }}
        />
      </div>
      <div className="tile relative flex flex-col gap-3 p-4">
        <p className="min-h-18 text-lg leading-6">{event.text}</p>
        <div className="flex h-12 items-center justify-between gap-2">
          {!reveal && (
            <button type="button" className="btn btn-ghost size-12 shrink-0 p-0 font-mono tabular-nums" aria-label="Rok wcześniej" onClick={() => setYear(Math.max(MIN_YEAR, year - 1))}>
              −1
            </button>
          )}
          <p className={`flex-1 text-center font-mono text-5xl font-semibold tabular-nums ${reveal && landed && diff === 0 ? "text-success" : ""}`}>
            {reveal ? (
              <>
                <span className="sr-only">{event.year}</span>
                <span className="rok-count animate-[rok-count_0.7s_var(--ease-travel)]" style={{ "--rok": event.year, "--guess": mine, ...travel } as CSSProperties} aria-hidden />
              </>
            ) : (
              year
            )}
          </p>
          {!reveal && (
            <button type="button" className="btn btn-ghost size-12 shrink-0 p-0 font-mono tabular-nums" aria-label="Rok później" onClick={() => setYear(Math.min(MAX_YEAR, year + 1))}>
              +1
            </button>
          )}
        </div>
        <div>
          <div className="relative h-12">
            {reveal ? (
              <>
                <div className="absolute inset-0 rounded-chip border border-line bg-bg" />
                <Ticks />
                {/* Własny rok i ślad pomyłki w kolorze gracza, prawdziwy rok jako pierścień. */}
                <div className="absolute inset-x-2.5 inset-y-0">
                  <span
                    className={`absolute top-1/2 h-1.5 -translate-y-1/2 animate-[rok-trail_0.7s_var(--ease-travel)] opacity-50 ${diff > 0 ? "origin-right" : "origin-left"}`}
                    style={{ left: at(Math.min(mine, event.year)), width: `${(miss / (MAX_YEAR - MIN_YEAR)) * 100}%`, backgroundColor: color, ...travel }}
                  />
                  <span className="absolute top-1/2 h-9 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: at(mine), backgroundColor: color }} />
                  {/* Nagroda, nie odsłona: rusza dopiero, gdy prawdziwy rok już stoi. */}
                  {landed && miss <= NEAR &&
                    (miss === 0 ? [0, 0.15] : [0]).map((delay) => (
                      <span key={delay} className="absolute top-1/2" style={{ left: at(event.year) }}>
                        <span
                          className={`absolute animate-[mapa-ping_0.6s_var(--ease-settle)_both] rounded-full ring-3 ring-success ring-inset ${miss === 0 ? "-inset-16" : "-inset-10"}`}
                          style={{ animationDelay: `${delay}s` }}
                        />
                      </span>
                    ))}
                  <div className="absolute inset-0 animate-[rok-travel_0.7s_var(--ease-travel)]" style={{ "--from": `${(diff / (MAX_YEAR - MIN_YEAR)) * 100}%`, ...travel } as CSSProperties}>
                    <span className="absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-fg" style={{ left: at(event.year) }} />
                  </div>
                </div>
              </>
            ) : (
              <>
                <input type="range" min={MIN_YEAR} max={MAX_YEAR} value={year} onChange={(e) => setYear(Number(e.target.value))} className="swatch-range block bg-bg" aria-label="Rok" />
                <Ticks />
              </>
            )}
          </div>
          <div className="relative mx-2.5 mt-1 h-4 font-mono text-xs text-fg-muted tabular-nums" aria-hidden>
            {LABELS.map((y) => (
              <span key={y} className="absolute -translate-x-1/2" style={{ left: at(y) }}>
                {y}
              </span>
            ))}
          </div>
        </div>
        {reveal ? (
          <div className={`flex h-13.5 flex-col items-center justify-center ${landed ? "" : "invisible"}`} role="status">
            <p className={`text-xl leading-7 font-semibold ${miss <= NEAR ? "text-success" : ""}`}>{miss === 0 ? "Idealnie!" : miss <= NEAR ? `Blisko! ${years}` : years}</p>
            <p className="text-sm text-fg-muted">
              Twój rok: <span className="font-mono tabular-nums">{mine}</span>, dotknij, żeby iść dalej
            </p>
          </div>
        ) : (
          <button type="button" className="btn w-full btn-player" style={{ backgroundColor: color }} onClick={() => Date.now() - startedAt.current >= GUARD_MS && submit()}>
            Zatwierdź
          </button>
        )}
        {/* Cały kafel idzie dalej, ale dopiero gdy pierścień stoi: podwójne stuknięcie „Zatwierdź” nie przeskoczy odsłony. */}
        {reveal && landed && <button type="button" className="absolute inset-0 rounded-card" aria-label="Dalej" onClick={next} />}
      </div>
    </section>
  );
}

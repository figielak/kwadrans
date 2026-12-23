import { type LobbyPlayer, QUIZ_DURATION_MS, QUIZ_BLOCK_MS, type QuizMove } from "@kwadrans/games";
import { Check, Fire, X } from "@phosphor-icons/react";
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLive } from "../live.ts";
import { Intro, ScoreTable, Stats } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";

/** Wspólny przebieg Koloru liter, Liczenia, Innego elementu, Obrotu i Literówki: 30 s pytań z odpowiedziami do wyboru, pomyłka blokuje na chwilę. */
interface Props {
  view: { players: string[]; results: Record<string, { times: number[]; errors: number }> };
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  winner?: string;
  /** Ekran instrukcji: co zrobić i podgląd; czas i punktacja są wspólne. */
  task: string;
  preview: ReactNode;
  /**
   * Pytanie i cztery odpowiedzi dla pytania nr i; correct to indeks dobrej.
   * `wrong`: trwa sekunda blokady po pomyłce (z `explain` pytanie wtedy stoi i może pokazać dowód), `tapped`: którą odpowiedź dotknięto.
   * Z `cols` (Inny element) nie ma kafla z pytaniem, a odpowiedzi to siatka o tylu kolumnach z linią `status` pod spodem (`above`: nad siatką).
   * `names`: nazwy odpowiedzi w siatce dla czytnika ekranu; `found`: co leci do licznika po trafieniu zamiast samej odpowiedzi.
   */
  question: (
    i: number,
    twisted: boolean,
    wrong: boolean,
    tapped?: number,
  ) => { prompt?: ReactNode; options: ReactNode[]; correct: number; cols?: number; status?: ReactNode; above?: boolean; names?: string[]; found?: ReactNode };
  /** Żywsze reakcje: „+1” leci do licznika, seria zapala się od 5 trafień, a na końcu stoi najdłuższa seria i najszybsza odpowiedź. */
  lively?: boolean;
  /** Po pomyłce pytanie zostaje na ekranie z zaznaczoną dobrą odpowiedzią i tym zdaniem (nie łączyć z `retry`: zdradziłoby odpowiedź). */
  explain?: (i: number, option: number, twisted: boolean) => ReactNode;
  /** Co warto zapamiętać z pomyłki: lista stoi po partii pod wynikiem. */
  remember?: (i: number, option: number, twisted: boolean) => string;
  /** Siatka (`cols`): po pomyłce zostaje jasna, z krzyżykiem na dotkniętym polu i tym zdaniem, więc w czasie blokady można dalej szukać. */
  searchOn?: string;
  /** Po czasie ostatnie pytanie stoi jeszcze `LAST_MS` z zaznaczoną dobrą odpowiedzią i tym zdaniem; wynik jest już wtedy policzony. */
  reveal?: (i: number) => ReactNode;
  /** Od tej chwili rundy (ms) nowe pytania są odwrócone (`twisted`); pytanie, które już stoi, zostaje bez zmian. */
  twistAt?: number;
  /** Po pomyłce wraca to samo pytanie zamiast następnego; czas trafienia liczy się od pierwszego pokazania. */
  retry?: boolean;
  /** Gra, w której błędy odejmują punkty (Obrót, Literówka): wynik zamiast trafień w pasku i w tabeli, z własną notką i opisem punktacji. */
  points?: (res: { times: number[]; errors: number }) => number;
  note?: string;
  score?: string;
  onMove: (move: QuizMove) => void;
  /** Start rundy (ile ms potrwa) i jej koniec (null): nagłówek pokazuje wtedy czas rundy zamiast limitu platformy. */
  onRound?: (msLeft: number | null) => void;
}

/** Bez kary losowe klepanie byłoby szybsze niż myślenie. */
export const BLOCK_MS = QUIZ_BLOCK_MS;

/** Najwyżej tyle pozycji „Do zapamiętania”, od ostatniej pomyłki: jedna linia na 360 px, dłuższa lista wypchnęłaby rekordy pod tacę. */
const REMEMBER = 3;

/** Tyle stoi odsłona ostatniego pytania (`reveal`), zanim wynik pójdzie na serwer. */
const LAST_MS = 1500;

type Phase = "intro" | "play" | "wrong" | "last" | "sent";

/** Progi serii: kolor gracza, płomień, pełna plakietka. */
const STREAKS = [5, 10, 20];

/** Seria w pasku: im dłuższa, tym mocniej świeci; próg podbija ją raz. */
function Streak({ n, color }: { n: number; color?: string }) {
  const level = STREAKS.filter((s) => n >= s).length;
  return (
    <span
      key={level}
      className={`inline-flex items-center gap-1 rounded-card px-1 ${level ? "animate-[stone-pop_0.35s_ease-out]" : ""} ${level === 3 ? "text-bg" : ""}`}
      style={level === 3 ? { backgroundColor: color } : level ? { color } : undefined}
    >
      {n}
      {level > 1 && <Fire size={16} weight="fill" aria-hidden />}
    </span>
  );
}

/** Od sekundy w górę w sekundach („1,29 s”), poniżej w milisekundach. */
const duration = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(2).replace(".", ",")} s` : `${ms} ms`);

/**
 * Wyniki: miejsce, trafienia, średni czas i błędy w kolumnach, pod spodem jak liczony jest ranking.
 * Gra, w której błędy odejmują punkty (Stój!), podaje `points`: kolumna „Punkty” zastępuje trafienia
 * (czwarta kolumna liczb nie mieści się na 360 px) i po niej idą miejsca; do tego własna notka.
 */
export function Results({
  view,
  me,
  players,
  ranking,
  winner,
  points,
  label = "Trafienia",
  note = "Wygrywa najwięcej trafień, przy remisie niższy średni czas. Błędy nie odejmują trafień, każdy kosztował sekundę blokady.",
}: Pick<Props, "view" | "me" | "players" | "ranking" | "winner"> & { points?: (res: Props["view"]["results"][string]) => number; label?: string; note?: string }) {
  const rows = (ranking ?? view.players).map((id) => {
    const p = players.find((pl) => pl.id === id);
    const res = view.results[id];
    return {
      id,
      nick: p?.nick ?? "Gracz",
      color: p?.color,
      res,
      avg: res?.times.length ? Math.round(res.times.reduce((a, b) => a + b, 0) / res.times.length) : null,
    };
  });
  // Remis (te same trafienia albo punkty i średnia) to to samo miejsce.
  const main = (r: (typeof rows)[number]) => r.res && (points ? points(r.res) : r.res.times.length);
  const places: number[] = [];
  rows.forEach((r, i) => {
    const prev = rows[i - 1];
    places.push(prev && main(prev) === main(r) && prev.avg === r.avg ? places[i - 1] : i + 1);
  });

  return (
    <ScoreTable
      heads={[points ? "Punkty" : label, "Śr. czas", "Błędy"]}
      winner={winner}
      ranked={!!ranking}
      rows={rows.map((r, i) => ({
        id: r.id,
        nick: r.nick,
        color: r.color,
        me: r.id === me,
        place: places[i],
        cells: !r.res
          ? null
          : [
              ...(r.avg === null ? [{ value: "brak trafień", span: 2, muted: true }] : [{ value: main(r) }, { value: duration(r.avg) }]),
              { value: r.res.errors, warn: r.res.errors > 0 },
            ],
      }))}
      note={note}
    />
  );
}

const MARK = "animate-[preview-half_2.4s_linear_infinite] [animation-delay:-1.2s]";

/**
 * Podgląd na ekranie instrukcji: pytanie i odpowiedzi, dobra co chwilę się zaznacza.
 * Gdy scen jest kilka (Obrót), zamiast `correct` są `marks`: animacja zaznaczenia każdej odpowiedzi.
 */
export function QuizPreview({ prompt, options, correct, marks }: { prompt: ReactNode; options: ReactNode[]; correct?: number; marks?: string[] }) {
  return (
    <div className="flex flex-col items-center gap-3">
      {prompt}
      <div className="flex flex-wrap justify-center gap-2">
        {options.map((option, i) => (
          <span key={i} className="relative rounded-card border border-line bg-surface px-2 py-1 text-sm font-semibold">
            {option}
            {(marks || i === correct) && <span className={`absolute -inset-px rounded-card border-2 border-success opacity-0 ${marks?.[i] ?? MARK}`} />}
          </span>
        ))}
      </div>
    </div>
  );
}

export function Quiz({ view, me, players, ranking, winner, task, preview, question, lively, explain, remember, searchOn, reveal, twistAt, retry, points, note, score = "Liczą się trafienia, pomyłka blokuje na sekundę", onMove, onRound }: Props) {
  const playing = view.players.includes(me) && !(me in view.results);
  const [phase, setPhase] = useState<Phase>("intro");
  const [index, setIndex] = useState(0);
  /** Ostatnia dobra odpowiedź: w siatce leci do licznika razem z „+1”. */
  const [found, setFound] = useState<ReactNode>(null);
  /** Ostatnio dotknięta odpowiedź: zielony błysk przy trafieniu, czerwony z potrząśnięciem przy pomyłce. */
  const [flash, setFlash] = useState<{ i: number; ok: boolean; id: number } | null>(null);
  const [twisted, setTwisted] = useState(false);
  const color = players.find((p) => p.id === me)?.color;
  const run = useRef({ start: 0, shownAt: 0, times: [] as number[], errors: 0, missed: [] as string[], streak: 0, best: 0, timer: 0, accepting: false, blockedUntil: 0, sent: false });
  // Rośnie przy trafieniu; gry z punktami pokazują rywalom to samo, co gracz widzi u siebie.
  useLive(points ? points(run.current) : run.current.times.length);

  function next(at = Math.round(performance.now())) {
    run.current.shownAt = at;
    // O odwróceniu decyduje chwila pokazania pytania, więc nie zmienia się ono w trakcie odpowiedzi.
    if (twistAt !== undefined && !twisted && at - run.current.start >= twistAt) {
      setTwisted(true);
      navigator.vibrate?.(VIBRATE.turn);
    }
    setIndex((i) => i + 1);
    setPhase("play");
  }

  function start() {
    const t = Math.round(performance.now());
    run.current = { start: t, shownAt: t, times: [], errors: 0, missed: [], streak: 0, best: 0, timer: 0, accepting: false, blockedUntil: 0, sent: false };
    setPhase("play");
  }

  useLayoutEffect(() => {
    run.current.accepting = phase === "play" && playing;
  }, [phase, index, playing]);

  function finish() {
    const r = run.current;
    if (r.sent || !playing) return;
    r.sent = true;
    r.accepting = false;
    clearTimeout(r.timer);
    const send = () => {
      setPhase("sent");
      onMove({ type: "result", times: [...r.times], errors: r.errors });
    };
    if (!reveal) return send();
    setPhase("last");
    r.timer = window.setTimeout(send, LAST_MS);
  }

  function answer(option: number) {
    const r = run.current;
    if (phase !== "play" || !playing || !r.accepting || r.sent) return;
    const now = Math.round(performance.now());
    if (now - r.start >= QUIZ_DURATION_MS) return finish();
    if (now < r.blockedUntil) return;
    r.accepting = false;
    const took = now - r.shownAt;
    const asked = question(index, twisted, false);
    const ok = option === asked.correct;
    if (ok) {
      r.streak++;
      r.best = Math.max(r.best, r.streak);
      r.times.push(took);
      if (asked.cols) setFound(asked.found ?? <span className="flex size-7 items-center justify-center">{asked.options[option]}</span>);
      next(now);
    } else {
      // Błysk pomyłki zostaje na dotkniętym przycisku (pytanie stoi przez blokadę); trafienie błyska licznikiem,
      // bo po nim od razu jest nowe pytanie i błysk trafiłby w przypadkową odpowiedź.
      setFlash((f) => ({ i: option, ok, id: (f?.id ?? 0) + 1 }));
      r.errors++;
      if (remember) r.missed.unshift(remember(index, option, twisted));
      r.streak = 0;
      navigator.vibrate?.(VIBRATE.mistake);
      r.blockedUntil = now + BLOCK_MS;
      setPhase("wrong");
      r.timer = window.setTimeout(() => {
        if (Math.round(performance.now()) - r.start >= QUIZ_DURATION_MS) return finish();
        if (retry) setPhase("play");
        else next();
      }, BLOCK_MS);
    }
  }

  // Zegar gry: kończy partię po 30 s (czas do końca pokazuje nagłówek).
  useEffect(() => {
    if (phase === "intro" || phase === "sent" || !playing) return;
    const id = setInterval(() => {
      const r = run.current;
      if (Math.round(performance.now()) - r.start < QUIZ_DURATION_MS) return;
      finish();
    }, 100);
    return () => clearInterval(id);
  }, [phase === "intro" || phase === "sent", playing]);

  useEffect(() => () => clearTimeout(run.current.timer), []);

  const idle = phase === "intro" || phase === "sent" || !playing;
  useEffect(() => onRound?.(idle ? null : QUIZ_DURATION_MS), [idle]);

  if (!playing || phase === "sent") {
    const { times, best, missed } = run.current;
    const lessons = [...new Set(missed)].slice(0, REMEMBER);
    return (
      <>
        <Results view={view} me={me} players={players} ranking={ranking} winner={winner} points={points} note={note} />
        {/* Tylko z tej partii na tym telefonie: serwer nie zna serii, więc po odświeżeniu tego nie ma. */}
        {lively && times.length > 0 && (
          <p className="text-center text-sm text-fg-muted">
            Najdłuższa seria <b className="font-mono text-fg tabular-nums">{best}</b> · najszybciej <b className="font-mono text-fg tabular-nums">{duration(Math.min(...times))}</b>
          </p>
        )}
        {lessons.length > 0 && (
          <p className="-mt-3 text-center text-sm text-fg-muted">
            Do zapamiętania: <b className="text-fg">{lessons.join(" · ")}</b>
          </p>
        )}
      </>
    );
  }

  if (phase === "intro") {
    return (
      <Intro
        preview={preview}
        time={`${QUIZ_DURATION_MS / 1000} sekund`}
        task={task}
        score={score}
        onStart={start}
      />
    );
  }

  const q = question(index, twisted, phase === "wrong", flash?.i);
  const hits = run.current.times.length;
  const counted = (value: ReactNode) => (
    <span key={hits} className={hits ? "inline-block animate-[tile-hit_0.35s_ease-out] rounded-card px-1" : "px-1"}>{value}</span>
  );
  /** Start przy górnej krawędzi pytania (z `above` tuż nad jego linią) i lot w górę, do licznika: nigdy nie przechodzi przez pytanie. */
  // Przy wyniku 0 (więcej pomyłek niż trafień) licznik punktów stoi, więc „+1” by kłamało.
  const point = lively && hits > 0 && (!points || points(run.current) > 0) && (
    <b
      key={hits}
      // Słowo (`found`) leci dłużej niż symbol, bo trzeba je przeczytać.
      className={`pointer-events-none absolute left-4 z-10 flex items-center gap-1 font-mono text-lg tabular-nums ${q.above ? "-top-7" : "-top-1"} ${q.found ? "animate-[quiz-point_0.6s_var(--ease-travel)_forwards]" : "animate-[quiz-point_0.3s_var(--ease-settle)_forwards]"}`}
      style={{ color }}
      aria-hidden
    >
      +1
      {found}
    </b>
  );
  const last = phase === "last";
  const status = q.cols && (
    <p role="status" className={`relative flex h-6 items-center justify-center ${phase === "wrong" ? "font-semibold text-warning-text" : last ? "font-semibold text-success" : "text-fg-muted"}`}>
      {last && reveal ? reveal(index) : phase === "wrong" ? (searchOn ?? (explain && flash ? explain(index, flash.i, twisted) : "Źle!")) : q.status}
      {q.above && point}
    </p>
  );
  return (
    <div className="flex flex-1 flex-col gap-3">
      <Stats
        items={[
          points ? { label: "Punkty", value: counted(points(run.current)) } : { label: "Trafienia", value: counted(hits) },
          { label: "Błędy", value: run.current.errors, warn: run.current.errors > 0 },
          { label: "Seria", value: lively ? <Streak n={run.current.streak} color={color} /> : run.current.streak },
        ]}
      />
      {!q.cols && (
        <div className="tile relative flex min-h-32 flex-1 items-center justify-center p-4" style={twisted ? { outline: `3px solid ${color}`, outlineOffset: -3 } : undefined}>
          {phase !== "wrong" || explain ? q.prompt : <span className="text-2xl font-semibold text-warning-text">Źle!</span>}
          {explain && (
            <p role="status" className="absolute inset-x-2 bottom-3 text-center text-sm font-semibold text-warning-text">
              {phase === "wrong" && flash && explain(index, flash.i, twisted)}
            </p>
          )}
          {point}
        </div>
      )}
      {q.above && status}
      <div
        className={q.cols ? "relative grid gap-2" : "grid grid-cols-2 gap-3"}
        style={q.cols ? { gridTemplateColumns: `repeat(${q.cols}, minmax(0, 1fr))`, ...(twisted && { outline: `3px solid ${color}`, outlineOffset: 3, borderRadius: "var(--radius-chip)" }) } : undefined}
      >
        {q.cols && !q.above && point}
        {q.options.map((option, i) => (
          <button
            // Klucz z błysku: przycisk montuje się od nowa i animacja startuje jeszcze raz.
            key={i === flash?.i ? `${i}-${flash.id}` : i}
            type="button"
            disabled={phase !== "play"}
            // Siatka figur (Inny element) nie ma tekstu w przycisku: nazwa z pozycji, bez zdradzania odpowiedzi. Słowa (Literówka) mają `names`.
            aria-label={q.names ? q.names[i] : q.cols ? `Figura ${i + 1} z ${q.options.length}` : undefined}
            onPointerDown={() => answer(i)}
            className={`relative flex touch-none select-none items-center justify-center border ${q.cols ? "aspect-square rounded-chip" : "min-h-24 gap-2 rounded-tile text-xl font-semibold"} ${
              last
                ? `bg-raised ${i === q.correct ? "border-success" : "border-transparent opacity-30"}`
                : phase !== "wrong" || (searchOn && i !== flash?.i) ? "border-transparent bg-raised" : explain && i === q.correct ? "border-success bg-raised" : i === flash?.i ? "border-warning bg-warning-soft" : "border-transparent bg-raised opacity-40"
            } ${i === flash?.i && !last ? "animate-[tile-miss_0.35s_ease-out]" : ""} ${lively ? "transition-transform duration-100 active:scale-95" : ""}`}
          >
            {searchOn && phase === "wrong" && i === flash?.i ? <X size={24} weight="bold" className="text-warning-text" aria-hidden /> : option}
            {last && i === q.correct && <span className="pointer-events-none absolute -inset-5 z-10 animate-[kapsle-hit_0.35s_ease-out_forwards] rounded-full border-4 border-success" aria-hidden />}
            {phase === "wrong" && explain && i === q.correct && <Check size={20} weight="bold" className={`text-success ${q.cols ? "absolute top-3 right-3" : ""}`} aria-hidden />}
          </button>
        ))}
      </div>
      {!q.above && status}
    </div>
  );
}

import { type LiczenieView, type LobbyPlayer, QUIZ_DURATION_MS, type QuizMove } from "@kwadrans/games";
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLive } from "../live.ts";
import { plural } from "../screens/format.ts";
import { calm } from "../screens/motion.ts";
import { decimal, Intro, Stats } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { Finale, freeze } from "./finale.tsx";
import { byKind, kindSentence, slip } from "./liczenieShow.ts";
import { BLOCK_MS, Results } from "./Quiz.tsx";
import { Art, ArtText, FIRST } from "./art.tsx";

interface Props {
  view: LiczenieView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  winner?: string;
  onMove: (move: QuizMove) => void;
  /** Start rundy (ile ms potrwa) i jej koniec (null): nagłówek pokazuje wtedy czas rundy zamiast limitu platformy. */
  onRound?: (msLeft: number | null) => void;
}

/** Od tylu sekund do końca pod działaniem stoi odliczanie. */
const LAST_SECONDS = 5;
/** Ramka działania po 5, 10 i 15 trafieniach z rzędu: grubość w px i udział koloru gracza w %. */
const HEAT = [[0, 0], [2, 45], [3, 75], [4, 100]];

type Phase = "intro" | "play" | "wrong" | "sent";

/** Kafel i ekran instrukcji: działanie i trzy odpowiedzi, dobra się zapala. */
export function Preview({ color }: { color?: string }) {
  return (
    <Art color={color}>
      <ArtText x={80} y={28} size={46}>7×6</ArtText>
      {[36, 42, 48].map((n, i) => (
        <g key={n}>
          <rect x={8 + i * 50} y={58} width={44} height={36} rx={9} className="fill-raised" />
          <ArtText x={30 + i * 50} y={77} size={22}>{n}</ArtText>
        </g>
      ))}
      <g className={FIRST}>
        <rect x={58} y={58} width={44} height={36} rx={9} className="fill-success" />
        <ArtText x={80} y={77} size={22} className="fill-bg">42</ArtText>
      </g>
    </Art>
  );
}

/** Przebieg jak we wspólnym `Quiz.tsx`; własny ekran, bo po pomyłce pokazuje rozwiązanie, a na końcu porównuje rodzaje działań. */
export function Liczenie({ view, me, players, ranking, winner, onMove, onRound }: Props) {
  const playing = view.players.includes(me) && !(me in view.results);
  const color = players.find((p) => p.id === me)?.color;
  const [phase, setPhase] = useState<Phase>("intro");
  const [index, setIndex] = useState(0);
  /** Ostatnia pomyłka: dotknięta odpowiedź drży, a w polu działania stoi rozwiązanie. */
  const [flash, setFlash] = useState<{ option: number; id: number } | null>(null);
  const [last, setLast] = useState<number | null>(null);
  const optionsRef = useRef<HTMLDivElement>(null);
  const [finale, setFinale] = useState<HTMLElement | null>(null);
  /** Numery trafionych i pomylonych działań: zna je tylko ekran, na którym toczyła się partia. */
  const [played, setPlayed] = useState<{ hits: number[]; missed: number[] } | null>(null);
  const run = useRef({ start: 0, shownAt: 0, times: [] as number[], hits: [] as number[], missed: [] as number[], streak: 0, timer: 0, accepting: false, blockedUntil: 0, sent: false });
  useLive(run.current.times.length);

  const problem = view.problems[index % view.problems.length];

  function next(at = Math.round(performance.now())) {
    run.current.shownAt = at;
    setIndex((i) => i + 1);
    setPhase("play");
  }

  function start() {
    const t = Math.round(performance.now());
    run.current = { start: t, shownAt: t, times: [], hits: [], missed: [], streak: 0, timer: 0, accepting: false, blockedUntil: 0, sent: false };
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
    setPhase("sent");
    setPlayed({ hits: r.hits, missed: r.missed });
    onMove({ type: "result", times: [...r.times], errors: r.missed.length });
    const options = optionsRef.current;
    if (options && !calm())
      setFinale(
        freeze(options, {
          tiles: [...options.querySelectorAll("button")].map((b, i) => ({ text: b.textContent ?? "", delay: (Math.floor(i / 2) + (i % 2)) * 60 })),
          tileClass: "min-h-24 rounded-tile! text-2xl",
          texts: {},
          color,
        }),
      );
  }

  function answer(option: number) {
    const r = run.current;
    if (phase !== "play" || !playing || !r.accepting || r.sent) return;
    const now = Math.round(performance.now());
    if (now - r.start >= QUIZ_DURATION_MS) return finish();
    if (now < r.blockedUntil) return;
    r.accepting = false;
    if (option === problem.answer) {
      r.streak++;
      r.times.push(now - r.shownAt);
      r.hits.push(index);
      next(now);
    } else {
      setFlash((f) => ({ option, id: (f?.id ?? 0) + 1 }));
      r.missed.push(index);
      r.streak = 0;
      navigator.vibrate?.(VIBRATE.mistake);
      r.blockedUntil = now + BLOCK_MS;
      setPhase("wrong");
      r.timer = window.setTimeout(() => {
        if (Math.round(performance.now()) - r.start >= QUIZ_DURATION_MS) return finish();
        next();
      }, BLOCK_MS);
    }
  }

  // Zegar gry: kończy partię po 30 s (czas do końca pokazuje nagłówek).
  useEffect(() => {
    if (phase === "intro" || phase === "sent" || !playing) return;
    const id = setInterval(() => {
      const r = run.current;
      const left = QUIZ_DURATION_MS - (Math.round(performance.now()) - r.start);
      if (left <= 0) return finish();
      if (left <= LAST_SECONDS * 1000) setLast(Math.ceil(left / 1000));
    }, 100);
    return () => clearInterval(id);
  }, [phase === "intro" || phase === "sent", playing]);

  useEffect(() => () => clearTimeout(run.current.timer), []);

  const idle = phase === "intro" || phase === "sent" || !playing;
  useEffect(() => onRound?.(idle ? null : QUIZ_DURATION_MS), [idle]);

  if (!playing || phase === "sent") {
    const solo = view.players.length === 1 ? view.players[0] : undefined;
    const id = solo ?? me;
    const mine = view.results[id];
    // Bez pomyłek trafione są kolejne działania, więc podział widać też po odświeżeniu i w rekordowej partii.
    const hits = played?.hits ?? (mine?.errors === 0 ? mine.times.map((_, i) => i) : null);
    return (
      // Klucz: chwila nagrody i wykres ruszają dopiero, gdy pokaz odsłoni wynik.
      <Fragment key={finale ? "finale" : "result"}>
        {solo && mine ? (
          <section className="tile flex flex-col items-center gap-1 px-4 py-3">
            <span className="font-mono text-4xl font-semibold tabular-nums">{plural(mine.times.length, "trafienie", "trafienia", "trafień")}</span>
            <span className="text-sm text-fg-muted">
              {mine.times.length > 0 && `Średnio ${decimal(mine.times.reduce((a, b) => a + b, 0) / mine.times.length / 1000, 2)} s na działanie · `}
              {mine.errors ? plural(mine.errors, "pomyłka", "pomyłki", "pomyłek") : "bez pomyłek"}
            </span>
          </section>
        ) : (
          <Results view={view} me={me} players={players} ranking={ranking} winner={winner} />
        )}
        {mine && hits && <Kinds problems={view.problems} hits={hits} missed={played?.missed ?? []} times={mine.times} color={players.find((p) => p.id === id)?.color} />}
        {finale && createPortal(<Finale copy={finale} holdMs={500} onEnd={() => setFinale(null)} />, document.body)}
      </Fragment>
    );
  }

  if (phase === "intro") {
    return (
      <Intro
        preview={<Preview />}
        time={`${QUIZ_DURATION_MS / 1000} sekund`}
        task="Licz w pamięci i wybierz dobry wynik"
        score="Liczą się trafienia, pomyłka blokuje na sekundę"
        onStart={start}
      />
    );
  }

  const { times, missed, streak } = run.current;
  const wrong = phase === "wrong";
  const correct = problem.options[problem.answer];
  const [width, share] = HEAT[Math.min(Math.floor(streak / 5), HEAT.length - 1)];
  return (
    <div className="flex flex-1 flex-col gap-3">
      <Stats
        items={[
          {
            label: "Trafienia",
            value: <span key={times.length} className={times.length ? "inline-block animate-[tile-hit_0.35s_ease-out] rounded-card px-1" : "px-1"}>{times.length}</span>,
          },
          { label: "Błędy", value: missed.length, warn: missed.length > 0 },
          { label: "Seria", value: streak && streak % 5 === 0 ? <span key={streak} className="animate-[dot-hop_0.35s_ease-out]" style={{ color }}>{streak}</span> : streak },
        ]}
      />
      <div
        className="tile relative flex min-h-32 flex-1 items-center justify-center p-4"
        style={width ? { outline: `${width}px solid color-mix(in srgb, ${color} ${share}%, transparent)` } : undefined}
      >
        <span className={`whitespace-nowrap font-mono font-semibold tabular-nums ${wrong ? "text-3xl" : "text-5xl"}`}>{wrong ? `${problem.text} = ${correct}` : problem.text}</span>
        <p role="status" className="absolute inset-x-0 bottom-2 flex h-8 items-center justify-center gap-2 font-semibold text-warning-text">
          {wrong && flash ? (
            slip(problem.options[flash.option], correct)
          ) : last ? (
            <>
              Jeszcze <span key={last} className="animate-[dot-hop_0.35s_ease-out] font-mono text-2xl font-bold tabular-nums">{last}</span> s
            </>
          ) : null}
        </p>
      </div>
      <div ref={optionsRef} className="grid grid-cols-2 gap-3">
        {problem.options.map((option, i) => {
          const flashed = i === flash?.option;
          return (
            <button
              // Klucz z błysku: przycisk montuje się od nowa i animacja startuje jeszcze raz.
              key={flashed ? `${i}-${flash.id}` : i}
              type="button"
              disabled={phase !== "play"}
              onPointerDown={() => answer(i)}
              className={`flex min-h-24 touch-none select-none items-center justify-center rounded-tile border font-mono text-2xl font-semibold tabular-nums ${
                !wrong ? "border-transparent bg-raised" : flashed ? "animate-[tile-miss_0.35s_ease-out] border-warning bg-warning-soft" : i === problem.answer ? "border-fg bg-raised" : "border-transparent bg-raised opacity-40"
              }`}
            >
              {option}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Tyle pomyłek z rozwiązaniem mieści się w jednej linii. */
const SHOWN_MISSES = 2;

/** Średni czas każdego rodzaju działania (najwolniejszy jest jasny) i działania, w których była pomyłka. */
function Kinds({ problems, hits, missed, times, color }: { problems: LiczenieView["problems"]; hits: number[]; missed: number[]; times: number[]; color?: string }) {
  const kinds = byKind(problems, hits, times);
  const sentence = kindSentence(kinds);
  const top = Math.max(...kinds.map((k) => k.avg ?? 0));
  const more = missed.length - SHOWN_MISSES;
  if (!sentence && !missed.length) return null;
  return (
    <section className="tile flex flex-col gap-2 px-4 py-3">
      {sentence && (
        <>
          <p className="text-center text-sm font-semibold">{sentence}</p>
          <div className="flex gap-3" role="img" aria-label={kinds.map((k) => `${k.name}: ${k.avg === null ? "brak trafień" : `średnio ${decimal(k.avg / 1000, 1)} s`}`).join(", ")}>
            {kinds.map((k, i) => (
              <div key={k.op} className="flex min-w-0 flex-1 flex-col items-center text-sm">
                <div className="flex h-10 w-full items-end">
                  {k.avg !== null && (
                    <span
                      className="w-full origin-bottom animate-[bar-grow_0.6s_ease-out_backwards] rounded-t-sm"
                      style={{ height: `${Math.max(6, (k.avg / top) * 100)}%`, backgroundColor: k.avg === top ? "var(--color-fg)" : (color ?? "var(--color-fg-muted)"), animationDelay: `${i * 40}ms` }}
                    />
                  )}
                </div>
                <span className="whitespace-nowrap font-mono tabular-nums">
                  <b>{k.op}</b> <span className="text-fg-muted">{k.avg === null ? "brak" : decimal(k.avg / 1000, 1)}</span>
                </span>
              </div>
            ))}
          </div>
        </>
      )}
      {missed.length > 0 && (
        <p className="text-center text-sm text-fg-muted">
          Pomyłki:{" "}
          {missed
            .slice(0, SHOWN_MISSES)
            .map((n) => problems[n % problems.length])
            .map((p) => `${p.text} = ${p.options[p.answer]}`)
            .join(", ")}
          {more > 0 && ` i ${more} więcej`}
        </p>
      )}
    </section>
  );
}

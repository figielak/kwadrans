import { Backspace, Check } from "@phosphor-icons/react";
import { type LobbyPlayer, W_PAMIECI_MAX_ANSWER, W_PAMIECI_ROUNDS, W_PAMIECI_SHOW_MS, type WPamieciRound, type WPamieciView, wPamieciShowMs, wPamieciValue } from "@kwadrans/games";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { Intro, Scores, Stats } from "../screens/ui.tsx";
import { useLive } from "../live.ts";
import { VIBRATE } from "../vibrate.ts";
import { Art, ArtText, FIRST, THEN } from "./art.tsx";

interface Props {
  view: WPamieciView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  onMove: (move: { type: "result"; answers: number[] }) => void;
}

type Phase = "intro" | "wait" | "show" | "answer" | "reveal" | "sent";

/** Pusty kafel przed ciągiem, żeby wzrok zdążył wrócić z przycisku. */
const WAIT_MS = 800;
/** Po pomyłce: tyle widać odpowiedź i prawdziwy wynik na planszy, potem ona gaśnie i idzie wynik partii. */
const REVEAL_MS = 1000;
const FADE_MS = 180;
/** Najpierw drży moja odpowiedź, potem pojawia się prawdziwa. */
const RIGHT_MS = 250;
/** Limit oddaje pustą listę, więc pod jego koniec wynik nie czeka na odsłonę. */
const HURRY_MS = 290_000;
/** Od tej zaliczonej rundy nagroda jest mocniejsza. */
const STRONG_FROM = 5;
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "Backspace", "0", "Enter"];

/** „1 runda”, „3 rundy”, „7 rund”. */
const roundsLabel = (n: number) => `${n} ${n === 1 ? "runda" : n % 10 >= 2 && n % 10 <= 4 && (n < 12 || n > 14) ? "rundy" : "rund"}`;

/** Pozycje ciągu tak, jak je widać: „4”, „+7”, „−3”, „×2”. */
const items = (round: WPamieciRound) => [String(round.start), ...round.ops.map(({ op, n }) => `${op}${n}`)];

/** Kafel i ekran instrukcji: działania przelatują jedno po drugim, a wynik trzeba podać z głowy. */
export function Preview({ color }: { color?: string }) {
  return (
    <Art color={color}>
      <ArtText x={26} y={28} size={30} className="fill-fg-muted">5</ArtText>
      <ArtText x={76} y={28} size={30} className="fill-fg-muted">+7</ArtText>
      <ArtText x={132} y={28} size={30} className="fill-fg-muted">×2</ArtText>
      <rect x={48} y={51} width={64} height={42} rx={10} fill="none" className="stroke-current" strokeWidth={4} />
      <g className={FIRST}>
        <ArtText x={80} y={73} size={32}>?</ArtText>
      </g>
      <g className={THEN}>
        <ArtText x={80} y={73} size={32}>24</ArtText>
      </g>
    </Art>
  );
}

/** Pod wynikiem: cały ciąg z wartością po każdym działaniu, żeby znaleźć miejsce, w którym uciekł rachunek. */
function Chain({ round, answer }: { round: WPamieciRound; answer: number }) {
  return (
    <section className="tile flex flex-col gap-2 p-4">
      <p>
        Wyszło <span className="font-mono font-semibold text-success tabular-nums">{wPamieciValue(round)}</span>, wpisałeś{" "}
        <span className="font-mono font-semibold text-warning-text tabular-nums">{answer}</span>
      </p>
      {/* Najdłuższy ciąg ma 14 pozycji: dwa rzędy, żeby wynik solo mieścił się nad tacą. */}
      <ol className={`grid gap-1.5 text-center font-mono tabular-nums ${round.ops.length > 9 ? "grid-cols-7" : "grid-cols-5"}`}>
        {items(round).map((text, i) => (
          <li key={i} className="flex flex-col rounded-card bg-raised py-1">
            <span className={`text-xs text-fg-muted ${i ? "" : "font-sans"}`}>{i ? text : "start"}</span>
            <span className="font-semibold">{wPamieciValue({ start: round.start, ops: round.ops.slice(0, i) })}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function WPamieci({ view, me, players, ranking, onMove }: Props) {
  const playing = view.players.includes(me) && !(me in view.results);
  const [phase, setPhase] = useState<Phase>("intro");
  const [answers, setAnswers] = useState<number[]>([]);
  /** Pokazywana pozycja ciągu: 0 to liczba startowa. */
  const [pos, setPos] = useState(0);
  const [input, setInput] = useState("");
  /** Odsłona pomyłki: prawdziwy wynik wchodzi chwilę po mojej odpowiedzi, na końcu plansza gaśnie. */
  const [truth, setTruth] = useState(false);
  const [fading, setFading] = useState(false);
  const submitted = useRef(false);
  const startedAt = useRef(0);
  const color = players.find((p) => p.id === me)?.color;

  // Zaliczone rundy; w odsłonie ostatnia odpowiedź jest już zła.
  const index = phase === "reveal" ? answers.length - 1 : answers.length;
  const round = view.rounds[index];
  useLive(index);

  useEffect(() => {
    if (phase === "reveal") {
      if (performance.now() - startedAt.current > HURRY_MS) return send(answers);
      const ids = [
        setTimeout(() => setTruth(true), RIGHT_MS),
        setTimeout(() => setFading(true), REVEAL_MS),
        setTimeout(() => send(answers), REVEAL_MS + FADE_MS),
      ];
      return () => ids.forEach(clearTimeout);
    }
    if (phase !== "wait" && phase !== "show") return;
    const id = setTimeout(
      () => {
        if (phase === "wait") {
          setPos(0);
          setPhase("show");
        } else if (pos < round.ops.length) setPos(pos + 1);
        else setPhase("answer");
      },
      phase === "wait" ? WAIT_MS : wPamieciShowMs(index),
    );
    return () => clearTimeout(id);
  }, [phase, pos]);

  function send(all: number[]) {
    if (submitted.current || !playing) return;
    submitted.current = true;
    onMove({ type: "result", answers: all });
  }

  function submit() {
    if (input === "") return;
    const all = [...answers, Number(input)];
    setAnswers(all);
    setInput("");
    if (all.at(-1) !== wPamieciValue(round)) {
      navigator.vibrate?.(VIBRATE.mistake);
      return setPhase("reveal");
    }
    if (all.length < W_PAMIECI_ROUNDS) return setPhase("wait");
    send(all);
    setPhase("sent");
  }

  function press(key: string) {
    if (phase !== "answer" || submitted.current || !playing) return;
    if (key === "Enter") submit();
    else if (key === "Backspace") setInput((v) => v.slice(0, -1));
    else setInput((v) => (v === "0" ? key : v + key).slice(0, String(W_PAMIECI_MAX_ANSWER).length));
  }

  // Klawiatura komputera; Enter na przycisku z fokusem naciska ten przycisk, więc tu go pomijamy.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (KEYS.includes(e.key) && !(e.key === "Enter" && e.target instanceof HTMLButtonElement)) press(e.key);
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  });

  if (!playing || phase === "sent") {
    const rows = (ranking ?? view.players).map((id) => {
      const p = players.find((pl) => pl.id === id);
      const r = view.results[id];
      // Odchyłka równa największej odpowiedzi to brak odpowiedzi (limit czasu), nie ma czego pokazać.
      const off = r && r.rounds < W_PAMIECI_ROUNDS && r.diff < W_PAMIECI_MAX_ANSWER ? ` (o ${r.diff})` : "";
      return { id, nick: p?.nick ?? "Gracz", color: p?.color, me: id === me, score: r ? roundsLabel(r.rounds) + off : null };
    });
    return (
      <div className="flex flex-col gap-3">
        <Scores rows={rows} />
        {phase === "reveal" && <Chain round={round} answer={answers[index]} />}
        {rows.length > 1 && <p className="text-sm text-fg-muted">Zaliczone rundy. Przy remisie wygrywa ten, kto w rundzie z pomyłką był bliżej wyniku (w nawiasie, o ile się pomylił).</p>}
      </div>
    );
  }

  if (phase === "intro") {
    return (
      <Intro
        preview={<Preview />}
        time={`Do ${W_PAMIECI_ROUNDS} rund, każde działanie widać najwyżej ${String(W_PAMIECI_SHOW_MS / 1000).replace(".", ",")}\u00a0s`}
        task="Licz w pamięci kolejne działania i wpisz, ile wyszło"
        score="Ciąg jest coraz dłuższy, pierwsza pomyłka kończy grę. Liczą się zaliczone rundy"
        onStart={() => {
          startedAt.current = performance.now();
          setPhase("wait");
        }}
      />
    );
  }

  const shown = phase === "show" ? pos : phase === "wait" ? 0 : round.ops.length;
  const passed = phase === "wait" && answers.length > 0;
  const missed = phase === "reveal";

  // Kafel, pasek i klawiatura stoją w tym samym miejscu we wszystkich fazach, żeby układ nie skakał.
  return (
    <section className={`flex flex-col gap-2 transition-opacity duration-180 ${fading ? "opacity-0" : ""}`}>
      <Stats
        items={[
          { label: "Runda", value: `${index + 1}/${W_PAMIECI_ROUNDS}` },
          { label: "Działanie", value: `${shown}/${round.ops.length}` },
        ]}
      />
      {/* Zaliczona runda: krótki zielony błysk kafla (klucz z liczby odpowiedzi), bez wibracji i bez dodatkowego czekania. */}
      <div
        key={passed ? `ok-${answers.length}` : missed ? "miss" : "tile"}
        className={`tile relative flex h-[clamp(7rem,calc(100dvh-32.5rem),16rem)] w-full flex-col items-center justify-center select-none ${passed ? "animate-[tile-hit_0.35s_ease-out]" : missed ? "animate-[tile-miss_0.35s_ease-out]" : ""}`}
      >
        {passed && (
          <span className="flex animate-[pamiec-lock_0.5s_var(--ease-settle)] items-center gap-2 text-success" style={{ "--lock": index >= STRONG_FROM ? 2 : 1 } as CSSProperties}>
            <span className="font-mono text-6xl font-semibold tabular-nums">{answers.at(-1)}</span>
            <Check size={36} weight="bold" aria-label="Dobrze" />
          </span>
        )}
        {phase === "show" && (
          // Klucz z pozycji: dwa takie same działania z rzędu wskakują osobno. 180 ms zamiast 350: pokaz trwa 1-1,5 s (wyjątek w ZASADY §5).
          <span key={pos} className="animate-[stone-pop_180ms_ease-out] font-mono text-6xl font-semibold tabular-nums">
            {items(round)[pos]}
          </span>
        )}
        {(phase === "answer" || missed) && (
          <>
            <span className="h-6 text-fg-muted" aria-live="polite">
              {!missed ? "Ile wyszło?" : truth && <>Wyszło <span className="font-mono font-semibold text-success tabular-nums">{wPamieciValue(round)}</span></>}
            </span>
            <output className={`font-mono text-6xl leading-none font-semibold tabular-nums ${missed ? "text-warning-text" : input ? "" : "text-fg-subtle"}`}>
              {missed ? answers[index] : input || "?"}
            </output>
          </>
        )}
      </div>
      <div className="flex gap-1" aria-hidden>
        {view.rounds.map((_, i) => (
          <span key={i} className="h-2 flex-1 rounded-full bg-line transition-colors duration-180" style={i < index ? { backgroundColor: color } : undefined} />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {KEYS.map((key) => {
          const enter = key === "Enter";
          return (
            <button
              key={key}
              type="button"
              aria-label={enter ? "Zatwierdź" : key === "Backspace" ? "Usuń cyfrę" : undefined}
              disabled={phase !== "answer" || (input === "" && (enter || key === "Backspace"))}
              onPointerDown={() => press(key)}
              // Dotyk obsłużył już `pointerdown`; zostaje klawiatura i czytnik ekranu (`detail` 0).
              onClick={(e) => e.detail === 0 && press(key)}
              className={`press relative flex h-13 touch-none items-center justify-center rounded-btn font-mono text-xl font-semibold tabular-nums select-none disabled:opacity-40 ${enter ? "text-bg" : "bg-raised active:bg-line-2"}`}
              style={enter ? { backgroundColor: color } : undefined}
            >
              {enter ? <Check size={24} weight="bold" aria-hidden /> : key === "Backspace" ? <Backspace size={24} aria-hidden /> : key}
            </button>
          );
        })}
      </div>
    </section>
  );
}

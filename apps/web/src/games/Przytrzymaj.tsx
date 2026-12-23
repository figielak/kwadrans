import { HandTap } from "@phosphor-icons/react";
import { type LobbyPlayer, PRZYTRZYMAJ_ROUNDS, przytrzymajDeviation, type PrzytrzymajView } from "@kwadrans/games";
import { type PointerEvent, type RefObject, useEffect, useRef, useState } from "react";
import { calm } from "../screens/motion.ts";
import { Intro, RoundTable, Stats } from "../screens/ui.tsx";
import { barAt, grownAt, habit, MIN_HOLD_MS, note, verdict } from "./przytrzymajShow.ts";
import { CLOSE, PERFECT, signed, tone } from "./stoperShow.ts";
import { Art, FIRST } from "./art.tsx";

interface Props {
  view: PrzytrzymajView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  onMove: (move: { type: "result"; holds: number[] }) => void;
}

type Phase = "intro" | "show" | "hold" | "reveal" | "sent";

/** Przerwa przed zapaleniem pola; w finale dłuższa, żeby zdążyć przeczytać, co się zmienia. */
const LEAD_MS = 1000;
const FINAL_LEAD_MS = 2000;
/** Ciemna przerwa między dwoma błyskami finału. */
const GAP_MS = 700;
/** Odsłona: tyle rośnie mój pasek, a potem tyle stoi werdykt. */
const REVEAL_MS = 900;
const HOLD_MS = 1400;
/** Drugie dotknięcie tuż po puszczeniu nie pomija odsłony. */
const GUARD_MS = 300;

const LAST = PRZYTRZYMAJ_ROUNDS - 1;
const seconds = (ms: number) => (ms / 1000).toFixed(2).replace(".", ",");

/** Kafel i ekran instrukcji: palec na świecącym polu, a pod nim cel i mój, trochę za krótki czas. */
export function Preview({ color }: { color?: string }) {
  return (
    <Art color={color}>
      <rect x={42} y={4} width={76} height={54} rx={12} className="fill-current" />
      <HandTap x={61} y={12} width={38} height={38} weight="fill" className="text-bg" />
      <rect x={18} y={67} width={124} height={10} rx={5} className="fill-fg" />
      <rect x={18} y={83} width={124} height={10} rx={5} className="fill-raised" />
      <rect x={18} y={83} width={100} height={10} rx={5} className={`fill-current ${FIRST}`} />
    </Art>
  );
}

/** Odsłona: pasek celu, pod nim mój, z kreską w miejscu końca celu. W finale cel ma widoczny podział na dwa błyski. */
function Bars({ target, flashes, mine, color }: { target: number; flashes?: number[]; mine: RefObject<HTMLDivElement | null>; color?: string }) {
  const end = barAt(target, target);
  return (
    <div className="relative flex w-full flex-col gap-2 py-2" aria-hidden>
      <div className="flex h-7 gap-0.5" style={{ width: `${end}%` }}>
        {(flashes ?? [target]).map((ms, i) => (
          <span key={i} className="rounded-md bg-fg" style={{ flexGrow: ms }} />
        ))}
      </div>
      <div className="h-7 overflow-hidden rounded-md bg-raised">
        {/* Przesunięcie w procentach własnej szerokości: pasek rośnie bez przeliczania układu. */}
        <div ref={mine} className="size-full rounded-md" style={{ backgroundColor: color, transform: "translateX(-100%)" }} />
      </div>
      <span className="absolute inset-y-0 w-0.5 bg-fg" style={{ left: `${end}%` }} />
    </div>
  );
}

/** Fala z miejsca palca: przy złapaniu ciemna na kolorze gracza, przy puszczeniu w jego kolorze. */
const Wave = ({ at, color }: { at: { x: number; y: number }; color?: string }) => (
  <span
    aria-hidden
    className="pointer-events-none absolute animate-[refleks-wave_0.5s_var(--ease-settle)] rounded-full opacity-0"
    style={{ width: 480, height: 480, left: at.x - 240, top: at.y - 240, border: `6px solid ${color ?? "var(--color-bg)"}` }}
  />
);

function Results({ view, me, players, ranking }: Omit<Props, "onMove">) {
  const over = ranking !== undefined;
  const rows = (ranking ?? view.players).map((id) => {
    const p = players.find((pl) => pl.id === id);
    // Na koniec rundy wszystkich, w trakcie tylko własne.
    const holds = (over || id === me ? view.holds[id] : undefined) ?? [];
    return { id, nick: p?.nick ?? "Gracz", color: p?.color, me: id === me, score: id in view.results ? `${view.results[id]} ms` : null, holds };
  });
  const diffText = (hold: number, i: number) => signed(Math.sign(hold - view.targets[i]) * przytrzymajDeviation(view.targets[i], hold));

  // Solo: duży wynik i wskazówka, rundy drobno pod spodem; tabela powtarzałaby wynik.
  if (rows.length === 1 && rows[0].score !== null) {
    const { holds, score } = rows[0];
    return (
      <section className="tile flex flex-col items-center gap-2 p-4">
        <span className="label">Suma odchyłek</span>
        <span className="font-mono text-5xl leading-none font-semibold whitespace-nowrap tabular-nums">{score}</span>
        {holds.length > 0 && (
          <>
            <p className="font-semibold">{habit(holds, view.targets)}</p>
            <ol className="flex w-full justify-between text-sm" aria-label="Cel w sekundach i odchyłka w ms w kolejnych rundach">
              {holds.map((hold, i) => (
                <li key={i} className="flex flex-col items-center font-mono tabular-nums">
                  <span className="text-xs text-fg-muted">{seconds(view.targets[i])} s</span>
                  <span className={tone(przytrzymajDeviation(view.targets[i], hold))}>{diffText(hold, i)}</span>
                </li>
              ))}
            </ol>
          </>
        )}
      </section>
    );
  }

  const played = rows.filter((r) => r.holds.length);
  const mine = played.find((r) => r.me);
  // Cel widać dopiero, gdy ktoś ma rundy.
  return (
    <RoundTable
      heads={view.targets.map((_, i) => i + 1)}
      goal={played.length > 0 ? { label: "Cel", values: view.targets.map(seconds) } : undefined}
      rows={rows.map((r) => ({ id: r.id, nick: r.nick, color: r.color, me: r.me, score: r.score, errors: r.holds.map((h, i) => przytrzymajDeviation(view.targets[i], h)) }))}
      perfect={PERFECT}
      close={CLOSE}
      unit="ms"
      best={false}
      // Znak mówi, czy za krótko, czy za długo; liczba to odchyłka po ucięciu do celu.
      format={(_, i, id) => diffText(rows.find((r) => r.id === id)!.holds[i], i)}
      caption={
        <>
          {mine && `${habit(mine.holds, view.targets)!.replace(/!$/, "")}. `}
          Wynik to suma odchyłek z {PRZYTRZYMAJ_ROUNDS} rund, mniej znaczy lepiej.
          {played.length > 0 && " Cele w sekundach, odchyłki w ms, minus znaczy za krótko."}
          {played.length > 1 && " Tło w kolorze gracza: najlepszy w rundzie."}
        </>
      }
    />
  );
}

export function Przytrzymaj({ view, me, players, ranking, onMove }: Props) {
  const playing = view.players.includes(me) && !(me in view.results);
  const color = players.find((p) => p.id === me)?.color;
  const [phase, setPhase] = useState<Phase>("intro");
  /** Czy pole świeci i ile błysków już było w tej rundzie. */
  const [lit, setLit] = useState(false);
  const [seen, setSeen] = useState(0);
  const [holding, setHolding] = useState(false);
  /** Muśnięcia w tej rundzie: każde drga od nowa. */
  const [slips, setSlips] = useState(0);
  const [holds, setHolds] = useState<number[]>([]);
  /** Odsłona doszła do końca: widać werdykt. */
  const [settled, setSettled] = useState(false);
  const [touch, setTouch] = useState<{ x: number; y: number } | null>(null);
  const run = useRef({ holds: [] as number[], timers: [] as number[], giveUp: 0, down: 0, released: 0, pointer: null as number | null });
  const digits = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLDivElement>(null);

  const reveal = phase === "reveal";
  // W odsłonie runda jest już na liście, więc pokazujemy ostatnią.
  const index = holds.length - (reveal ? 1 : 0);
  const target = view.targets[index];
  const final = index === LAST && view.flashes !== undefined;

  function round() {
    const r = run.current;
    const i = r.holds.length;
    const flashes = (i === LAST && view.flashes) || [view.targets[i]];
    const begin = performance.now();
    // Terminy liczone od startu rundy, nie od poprzedniego timera: spóźniony setTimeout nie wydłuża świecenia.
    // ponytail: pole gaśnie z dokładnością do klatki (ok. 16 ms), wszyscy mają tak samo.
    const after = (ms: number, fn: () => void) => r.timers.push(window.setTimeout(fn, begin + ms - performance.now()));
    setPhase("show");
    setSettled(false);
    setSeen(0);
    setSlips(0);
    setTouch(null);
    let at = flashes.length > 1 ? FINAL_LEAD_MS : LEAD_MS;
    flashes.forEach((ms, n) => {
      after(at, () => setLit(true));
      after(at + ms, () => {
        setLit(false);
        setSeen(n + 1);
        if (n === flashes.length - 1) setPhase("hold");
      });
      at += ms + GAP_MS;
    });
  }

  function finish(hold: number) {
    const r = run.current;
    clearTimeout(r.giveUp);
    r.pointer = null;
    r.released = performance.now();
    r.holds.push(hold);
    setHolds([...r.holds]);
    setHolding(false);
    setPhase("reveal");
  }

  /** Po werdykcie: następna runda albo oddanie wyniku. */
  function next() {
    if (run.current.holds.length < PRZYTRZYMAJ_ROUNDS) return round();
    setPhase("sent");
    onMove({ type: "result", holds: run.current.holds });
  }

  const place = (e: PointerEvent<HTMLButtonElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };

  function press(e: PointerEvent<HTMLButtonElement>) {
    const r = run.current;
    if (reveal) {
      if (performance.now() - r.released < GUARD_MS) return;
      if (settled) next();
      else setSettled(true);
      return;
    }
    if (phase !== "hold" || r.pointer !== null) return;
    // Palec może zjechać poza pole: pomiar trwa do puszczenia.
    e.currentTarget.setPointerCapture(e.pointerId);
    r.pointer = e.pointerId;
    // Czas zdarzenia, nie obsługi: zajęty wątek nie dolicza opóźnienia.
    r.down = e.timeStamp;
    setTouch(place(e));
    setHolding(true);
    // Dalej odchyłka i tak jest ucięta do celu, więc trzymanie kończy się samo.
    const limit = 2 * target;
    r.giveUp = window.setTimeout(() => finish(limit), limit);
  }

  function release(e: PointerEvent<HTMLButtonElement>) {
    const r = run.current;
    if (e.pointerId !== r.pointer) return;
    const held = Math.round(e.timeStamp - r.down);
    if (held < MIN_HOLD_MS) {
      // Muśnięcie: runda czeka dalej, bez kary i bez wibracji.
      clearTimeout(r.giveUp);
      r.pointer = null;
      setHolding(false);
      setTouch(null);
      setSlips((n) => n + 1);
      return;
    }
    setTouch(place(e));
    finish(Math.min(2 * target, held));
  }

  useEffect(
    () => () => {
      const r = run.current;
      r.timers.forEach(clearTimeout);
      clearTimeout(r.giveUp);
    },
    [],
  );

  // Odsłona: licznik i pasek idą z jednego zegara wprost w DOM.
  useEffect(() => {
    if (!reveal || !playing) return;
    const hold = run.current.holds[index];
    const draw = (p: number) => {
      const t = grownAt(p, hold);
      if (digits.current) digits.current.textContent = seconds(t);
      if (bar.current) bar.current.style.transform = `translateX(${barAt(t, target) - 100}%)`;
    };
    if (settled || calm()) {
      draw(1);
      setSettled(true);
      const id = setTimeout(next, HOLD_MS);
      return () => clearTimeout(id);
    }
    let frame = 0;
    const step = () => {
      const p = Math.min(1, (performance.now() - run.current.released) / REVEAL_MS);
      draw(p);
      if (p < 1) frame = requestAnimationFrame(step);
      else setSettled(true);
    };
    step();
    return () => cancelAnimationFrame(frame);
  }, [reveal, playing, settled]);

  if (!playing || phase === "sent") return <Results view={view} me={me} players={players} ranking={ranking} />;

  if (phase === "intro") {
    return (
      <Intro
        preview={<Preview />}
        time={`${PRZYTRZYMAJ_ROUNDS} rund, w każdej pole świeci od 1 do 5 sekund`}
        task="Przytrzymaj palec tak długo, jak świeciło. W finale tyle, ile trwały razem dwa błyski"
        score="Liczy się suma odchyłek, mniej znaczy lepiej"
        onStart={round}
      />
    );
  }

  const done = settled ? holds : holds.slice(0, index);
  const result = reveal && settled ? verdict(holds[index], target) : null;
  const hint = holding
    ? "Trzymaj"
    : phase === "hold"
      ? slips > 0
        ? "Przytrzymaj dłużej"
        : final
          ? "Przytrzymaj tyle, ile oba błyski razem"
          : "Przytrzymaj tak samo długo"
      : lit
        ? final
          ? seen ? "Drugi błysk" : "Pierwszy błysk"
          : "Zapamiętaj czas"
        : !final
          ? "Patrz"
          : seen ? "Jeszcze jeden" : "Finał: dwa błyski, dodaj ich czasy";
  return (
    <div className="flex flex-1 flex-col gap-3">
      <Stats
        items={[
          { label: "Runda", value: final ? "Finał" : `${index + 1}/${PRZYTRZYMAJ_ROUNDS}` },
          { label: "Suma odchyłek", value: `${done.reduce((sum, h, i) => sum + przytrzymajDeviation(view.targets[i], h), 0)} ms` },
        ]}
      />
      {/* Bez przejść kolorów i bez licznika: długość świecenia i trzymania ma być widać tylko „na oko”. */}
      <button
        type="button"
        onPointerDown={press}
        onPointerUp={release}
        onPointerCancel={release}
        // Długie przytrzymanie na telefonie otwiera menu kontekstowe.
        onContextMenu={(e) => e.preventDefault()}
        className={`relative flex min-h-80 flex-1 touch-none select-none flex-col items-center justify-center gap-1 overflow-hidden rounded-tile border border-line px-6 text-center text-2xl font-semibold [-webkit-touch-callout:none] ${
          holding ? "text-bg" : lit ? "bg-fg text-bg" : "bg-surface text-fg-muted"
        }`}
        style={{ backgroundColor: holding ? color : undefined }}
      >
        {touch && (holding || reveal) && <Wave key={`${index}-${holding}`} at={touch} color={holding ? undefined : color} />}
        {reveal ? (
          <>
            <span className="label">Twój czas</span>
            <span ref={digits} className="font-mono text-7xl text-fg tabular-nums" />
            <span className="text-base tabular-nums">cel {seconds(target)} s</span>
            <Bars target={target} flashes={final ? view.flashes : undefined} mine={bar} color={color} />
            {/* Stałe miejsce na werdykt, żeby paski nie skakały. */}
            <span className="h-16">
              {result && (
                <span className={`flex animate-[stone-pop_0.35s_ease-out] flex-col items-center ${result.tone}`}>
                  <span>{result.title}</span>
                  <span className="text-base tabular-nums">{note(holds[index], target)}</span>
                </span>
              )}
            </span>
          </>
        ) : (
          <span key={slips} className={slips > 0 && !holding ? "animate-[shake_0.3s_ease-out]" : ""}>
            {hint}
          </span>
        )}
      </button>
    </div>
  );
}

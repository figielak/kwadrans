import { KUBKI_ROUNDS, kubkiBallAt, kubkiMoveCup, type KubkiRound, kubkiShowMs, kubkiSwapMs, type KubkiView, type LobbyPlayer } from "@kwadrans/games";
import { type CSSProperties, type PointerEvent, useEffect, useRef, useState } from "react";
import { Intro, Scores, Stats } from "../screens/ui.tsx";
import { useLive } from "../live.ts";
import { VIBRATE } from "../vibrate.ts";
import { Art, FIRST, THEN } from "./art.tsx";

interface Props {
  view: KubkiView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  onMove: (move: { type: "result" | "progress"; picks: number[] }) => void;
}

type Phase = "intro" | "wait" | "show" | "shuffle" | "pick" | "reveal";

/** Kubki opadają przed nową rundą. */
const WAIT_MS = 300;
/** Po wskazaniu: trafienie nie zatrzymuje gry na długo, pomyłka ma dwa kroki do obejrzenia. */
const HIT_MS = 600;
const MISS_MS = 1000;
/** Po pomyłce najpierw unosi się mój, pusty kubek, potem właściwy. */
const RIGHT_MS = 350;
const FADE_MS = 180;
/** Co tyle rund nagroda jest większa. */
const MILESTONE = 5;
/** Powtórka po pomyłce ma być do prześledzenia, więc nie idzie szybciej. */
const REPLAY_MS = 350;

const CUPS = [0, 1, 2];
const IDENTITY = CUPS;
/** Środek miejsca w % szerokości kafla. */
const slotX = (slot: number) => (slot + 0.5) * (100 / CUPS.length);
/** Wysokość łuku zamiany w % wysokości kubka. */
const ARC = 30;
/** O tyle kubek z przodu jest większy, a ten z tyłu mniejszy w połowie drogi. */
const DEPTH = 0.12;

/** Miejsce każdego kubka po kolejnych zamianach (kubek ma numer swojego miejsca na starcie). */
const settle = (swaps: number[][], from = IDENTITY) => swaps.reduce((slots, step) => slots.map((s) => kubkiMoveCup(step, s)), from);

/** Kto idzie z tyłu: w parze kubek z pierwszego miejsca, w karuzeli ten, który przechodzi przez całą szerokość. */
const goesBehind = (step: number[], slot: number) => (step.length === 2 ? slot === step[0] : Math.abs(kubkiMoveCup(step, slot) - slot) === 2);

/** „1 runda”, „3 rundy”, „7 rund”. */
const roundsLabel = (n: number) => `${n} ${n === 1 ? "runda" : n % 10 >= 2 && n % 10 <= 4 && (n < 12 || n > 14) ? "rundy" : "rund"}`;

/** Kubek do góry dnem. Obrys w kolorze tła oddziela mijające się kubki; wszystkie trzy są identyczne. */
const CUP = (
  <>
    <path d="M17 8 Q50 0 83 8 L97 112 Q50 130 3 112 Z" className="fill-fg stroke-bg" strokeWidth={5} strokeLinejoin="round" />
    <path d="M62 4 Q74 5 83 8 L97 112 Q86 117 70 119.5 Z" className="fill-bg" opacity={0.16} />
    <path d="M5.5 97 Q50 114 94.5 97 L97 112 Q50 130 3 112 Z" className="fill-bg" opacity={0.28} />
  </>
);

function Cup() {
  return (
    <svg viewBox="0 0 100 130" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden>
      {CUP}
    </svg>
  );
}

/** Kafel i ekran instrukcji: trzy kubki, pod uniesionym widać kulkę. */
export function Preview({ color }: { color?: string }) {
  return (
    <Art color={color}>
      <circle cx={80} cy={86} r={10} className={`fill-current ${FIRST}`} />
      {[
        [6, 42, ""],
        [60, 6, FIRST],
        [60, 42, THEN],
        [114, 42, ""],
      ].map(([x, y, when]) => (
        <svg key={`${x},${y}`} x={x} y={y} width={40} height={54} viewBox="0 0 100 130" className={`overflow-visible ${when}`}>
          {CUP}
        </svg>
      ))}
    </Art>
  );
}

/**
 * Trzy kubki na kaflu. Gdy jest `swaps`, tasuje je raz i woła `onDone`.
 * Tasowanie ustawia pozycje wprost w DOM (jak Śledzenie): kubki są identyczne, więc przejście CSS zerowane przez
 * `prefers-reduced-motion` zamieniłoby ruch w przeskoki, których nie da się śledzić. Jeden kubek idzie łukiem z tyłu, drugi z przodu.
 */
function Table({ slots, ball, lifted, swaps, ms, onDone, onPick, color, secret = false, ghost = false, reward = 0, className }: {
  /** Gdzie stoi każdy kubek, gdy nic się nie rusza. */
  slots: number[];
  /** Kubek, pod którym leży kulka. */
  ball: number;
  /** Miejsca uniesionych kubków. */
  lifted: number[];
  swaps: number[][] | null;
  ms: number;
  onDone: () => void;
  onPick?: (slot: number) => void;
  color?: string;
  /** Kulki nie widać wcale: żaden skrawek nie może wystawać spod kubka w tasowaniu ani przy wskazywaniu. */
  secret?: boolean;
  /** Powtórka: kubki są przejrzyste i kulkę widać cały czas. */
  ghost?: boolean;
  /** Siła nagrody za trafienie, 0 to brak. */
  reward?: number;
  className: string;
}) {
  const cups = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    if (!swaps) return;
    const total = swaps.length * ms;
    /** `depth`: −1 najdalej z tyłu, 1 najbliżej z przodu, 0 w rzędzie. */
    const put = (cup: number, x: number, depth: number) => {
      const el = cups.current[cup];
      if (!el) return;
      el.style.left = `${x}%`;
      el.style.transform = `translate(-50%, ${depth * ARC}%) scale(${1 + depth * DEPTH})`;
      el.style.zIndex = String(Math.sign(depth) + 1);
    };
    const start = performance.now();
    let id = requestAnimationFrame(function frame(now) {
      // Znacznik klatki bywa sprzed `start`: ujemny czas dałby krok -1 i wyjątek, który zamraża tasowanie.
      const t = Math.max(0, now - start);
      if (t >= total) {
        settle(swaps).forEach((slot, cup) => put(cup, slotX(slot), 0));
        return onDone();
      }
      const at = Math.floor(t / ms);
      const p = (t - at * ms) / ms;
      const step = swaps[at];
      settle(swaps.slice(0, at)).forEach((slot, cup) => {
        if (!step.includes(slot)) return put(cup, slotX(slot), 0);
        put(cup, slotX(slot) + (slotX(kubkiMoveCup(step, slot)) - slotX(slot)) * p, Math.sin(Math.PI * p) * (goesBehind(step, slot) ? -1 : 1));
      });
      id = requestAnimationFrame(frame);
    });
    return () => cancelAnimationFrame(id);
    // Sam fakt tasowania, nie lista: każdy stan z serwera to nowe obiekty, a wynik rywala nie może zacząć tasowania od nowa.
  }, [swaps !== null]);

  // Dotyk łapie cały kafel i wybiera najbliższe miejsce: kubek jest tylko celem, pole dotyku ma pełną szerokość.
  function tap(e: PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    onPick?.(Math.min(CUPS.length - 1, Math.max(0, Math.floor(((e.clientX - rect.left) / rect.width) * CUPS.length))));
  }

  return (
    <div className={`tile relative w-full select-none overflow-hidden ${className}`} onPointerDown={tap}>
      {CUPS.map((cup) => (
        <div
          key={cup}
          ref={(el) => {
            cups.current[cup] = el;
          }}
          className={`absolute top-[36%] h-[40%] ${ghost ? "w-[17%]" : "w-[27%]"}`}
          style={{ left: `${slotX(slots[cup])}%`, transform: "translate(-50%, 0)" }}
        >
          <span className="absolute inset-x-[4%] bottom-0 h-[14%] rounded-full bg-bg opacity-60" />
          {/* Kulka jedzie z kubkiem, pod którym ją położono. */}
          {cup === ball && (
            <span className={`absolute bottom-[13%] left-1/2 aspect-square w-[40%] -translate-x-1/2 ${secret ? "invisible" : ""}`}
              // Znika dopiero pod opuszczonym kubkiem (180 ms), nie w połowie jego drogi.
              style={secret ? { transition: "visibility 0s 180ms" } : undefined}
            >
              {reward > 0 && (
                <span
                  className="absolute rounded-full border-4 animate-[kapsle-hit_0.35s_ease-out_forwards]"
                  style={{ borderColor: color, inset: `${-60 * reward}%` }}
                />
              )}
              <span
                className={`absolute inset-0 rounded-full ${reward ? "animate-[kubki-pop_0.45s_var(--ease-settle)]" : ""}`}
                style={{ backgroundColor: color, "--pop": reward } as CSSProperties}
              />
            </span>
          )}
          <span className={`absolute inset-0 transition-transform duration-180 ${ghost ? "opacity-45" : ""}`} style={{ transform: lifted.includes(slots[cup]) ? "translateY(-60%)" : undefined }}>
            <Cup />
          </span>
        </div>
      ))}
    </div>
  );
}

/** Pod wynikiem: ostatnie tasowanie z widoczną kulką, na życzenie, żeby zobaczyć, kiedy uciekła. */
function Replay({ round, ms, color }: { round: KubkiRound; ms: number; color?: string }) {
  const [run, setRun] = useState(0);
  const [playing, setPlaying] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      {run > 0 && (
        <Table
          key={run}
          className="aspect-[5/2]"
          slots={playing ? IDENTITY : settle(round.swaps)}
          ball={round.ball}
          lifted={playing ? [] : [kubkiBallAt(round)]}
          swaps={playing ? round.swaps : null}
          ms={Math.max(ms, REPLAY_MS)}
          onDone={() => setPlaying(false)}
          color={color}
          ghost
        />
      )}
      <button
        type="button"
        className="btn btn-ghost w-full"
        disabled={playing}
        onClick={() => {
          setRun(run + 1);
          setPlaying(true);
        }}
      >
        {run ? "Pokaż od początku" : "Pokaż, gdzie była"}
      </button>
    </div>
  );
}

export function Kubki({ view, me, players, ranking, onMove }: Props) {
  const playing = view.players.includes(me) && !(me in view.results);
  const [phase, setPhase] = useState<Phase>("intro");
  /** Wskazane miejsca z zakończonych rund. */
  const [picks, setPicks] = useState<number[]>([]);
  /** Pomyłka krok po kroku: właściwy kubek unosi się chwilę po moim, na końcu plansza gaśnie. */
  const [truth, setTruth] = useState(false);
  const [fading, setFading] = useState(false);
  const color = players.find((p) => p.id === me)?.color;

  const round = Math.min(phase === "reveal" ? picks.length - 1 : picks.length, KUBKI_ROUNDS - 1);
  const { ball, swaps } = view.rounds[round];
  const ballSlot = kubkiBallAt(view.rounds[round]);
  const failed = phase === "reveal" && picks[round] !== ballSlot;
  const hit = phase === "reveal" && !failed;
  const done = picks.length - (failed ? 1 : 0);
  useLive(done);

  // Kubki opadające przed nową rundą stoją jeszcze tam, gdzie skończyła poprzednia, z kulką pod tamtym kubkiem.
  const falling = phase === "wait" && round > 0 ? view.rounds[round - 1] : null;
  const slots = phase === "pick" || phase === "reveal" ? settle(swaps) : falling ? settle(falling.swaps) : IDENTITY;
  const lifted = phase === "show" ? [ball] : hit ? [ballSlot] : failed ? [picks[round], ...(truth ? [ballSlot] : [])] : [];

  useEffect(() => {
    const send = () => onMove({ type: "result", picks });
    const steps: [number, () => void][] =
      phase === "wait" ? [[WAIT_MS, () => setPhase("show")]]
      : phase === "show" ? [[kubkiShowMs(round), () => setPhase("shuffle")]]
      : failed ? [[RIGHT_MS, () => setTruth(true)], [MISS_MS - FADE_MS, () => setFading(true)], [MISS_MS, send]]
      : hit ? [[HIT_MS, picks.length >= KUBKI_ROUNDS ? send : () => setPhase("wait")]]
      : [];
    const ids = steps.map(([ms, fn]) => setTimeout(fn, ms));
    return () => ids.forEach(clearTimeout);
  }, [phase]);

  function pick(slot: number) {
    if (phase !== "pick") return;
    const all = [...picks, slot];
    setPicks(all);
    // Po limicie czasu serwer liczy wynik z ostatniego postępu.
    onMove({ type: "progress", picks: all });
    setPhase("reveal");
    if (slot !== ballSlot) navigator.vibrate?.(VIBRATE.mistake);
  }

  if (!playing) {
    const rows = (ranking ?? view.players).map((id) => {
      const p = players.find((pl) => pl.id === id);
      const r = view.results[id];
      return { id, nick: p?.nick ?? "Gracz", color: p?.color, me: id === me, score: r === undefined ? null : roundsLabel(r) };
    });
    return (
      <div className="flex flex-col gap-3">
        <Scores rows={rows} />
        {failed ? (
          <Replay round={view.rounds[round]} ms={kubkiSwapMs(round)} color={color} />
        ) : (
          <p className="text-sm text-fg-muted">Liczą się rundy bez pomyłki (najwyżej {KUBKI_ROUNDS}). Pierwsza pomyłka kończy partię.</p>
        )}
      </div>
    );
  }

  if (phase === "intro") {
    return (
      <Intro
        preview={<Preview color={color} />}
        time={`Do ${KUBKI_ROUNDS} rund, coraz szybciej. Od rundy 5 czasem ruszają się wszystkie trzy naraz`}
        task="Zapamiętaj, gdzie jest kulka, śledź jej kubek i wskaż go po zatrzymaniu"
        score="Pierwsza pomyłka kończy partię, liczą się zaliczone rundy"
        onStart={() => setPhase("wait")}
      />
    );
  }

  const status = phase === "shuffle" ? "Śledź" : phase === "pick" ? "Wskaż" : failed ? "Pomyłka" : hit ? "Dobrze" : "Patrz";

  return (
    <section className={`flex flex-col gap-2 transition-opacity duration-180 ${fading ? "opacity-0" : ""}`}>
      <Stats
        items={[
          { label: "Runda", value: `${round + 1}/${KUBKI_ROUNDS}` },
          { label: "Teraz", value: hit ? <span className="animate-[tile-hit_0.35s_ease-out] rounded-card">{status}</span> : status, warn: failed },
        ]}
      />
      <Table
        className={`mx-auto aspect-square max-w-[calc(var(--view-h)-18.5rem)] touch-none ${failed ? "animate-[tile-miss_0.35s_ease-out]" : ""}`}
        slots={slots}
        ball={falling ? falling.ball : ball}
        lifted={lifted}
        swaps={phase === "shuffle" ? swaps : null}
        ms={kubkiSwapMs(round)}
        onDone={() => setPhase("pick")}
        onPick={pick}
        color={color}
        secret={phase === "shuffle" || phase === "pick"}
        reward={hit ? (done % MILESTONE === 0 ? 1.8 : 1) : 0}
      />
      <div className="flex gap-0.5" aria-hidden>
        {view.rounds.map((_, i) => (
          <span key={i} className="h-2 flex-1 rounded-full bg-line transition-colors duration-180" style={i < done ? { backgroundColor: color } : undefined} />
        ))}
      </div>
    </section>
  );
}

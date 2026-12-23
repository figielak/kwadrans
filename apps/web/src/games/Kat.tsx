import { KAT_MAX_ANSWER, KAT_SHOW_MS, type KatRound, type KatView, type LobbyPlayer } from "@kwadrans/games";
import { katHabit } from "./katShow.ts";
import { type Reveal, Szacowanie } from "./Szacowanie.tsx";
import { Art, ArtText, FIRST, THEN } from "./art.tsx";

interface Props {
  view: KatView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  onMove: (move: { type: "result"; answers: number[] } | { type: "progress"; done: number }) => void;
}

/** Długość ramienia i promień łuku w jednostkach pola 100×100. */
const ARM = 40;
const ARC = 12;

/** Punkt w odległości `r` od środka pola, pod kątem `deg` (oś y w dół, więc kąt rośnie zgodnie z zegarem). */
function at(deg: number, r: number) {
  const rad = (deg * Math.PI) / 180;
  return { x: 50 + r * Math.cos(rad), y: 50 + r * Math.sin(rad) };
}

/** Kąt z wierzchołkiem na środku. */
function Angle({ angle, rotation, className = "" }: KatRound & { className?: string }) {
  const a = at(rotation, ARM);
  const b = at(rotation + angle, ARM);
  return (
    <svg viewBox="0 0 100 100" className={`absolute inset-0 size-full ${className}`} fill="none" strokeLinecap="round" aria-hidden>
      <path d={`M ${a.x} ${a.y} L 50 50 L ${b.x} ${b.y}`} className="stroke-fg" strokeWidth={1.5} strokeLinejoin="round" />
    </svg>
  );
}

const MARKS = Array.from({ length: 13 }, (_, i) => i * 15);

/**
 * Porównanie po odpowiedzi: podziałka od pierwszego ramienia, przerywane ramię odpowiedzi i ramię, które od niej dojeżdża do prawdy.
 * Zamalowany wycinek między nimi to pomyłka.
 */
function Compare({ angle, rotation, value, answer, done, color }: KatRound & Reveal & { color?: string }) {
  const p = (deg: number, r: number) => {
    const { x, y } = at(rotation + deg, r);
    return `${x.toFixed(2)} ${y.toFixed(2)}`;
  };
  const now = done ? angle : value;
  const tone = done ? (answer === angle ? "stroke-success" : "stroke-fg") : "";
  return (
    <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" fill="none" strokeLinecap="round" aria-hidden>
      {MARKS.map((m) => {
        const label = at(rotation + m, 45);
        // Wzorce mają podpis zamiast kreski, żeby się nie nakładały.
        return m % 45 === 0 && m % 180 !== 0 ? (
          <text key={m} x={label.x} y={label.y} className="fill-fg-muted font-mono text-[4.2px] font-semibold tabular-nums" textAnchor="middle" dominantBaseline="central">
            {m}
          </text>
        ) : (
          <path key={m} d={`M ${p(m, 42)} L ${p(m, 43.5)}`} className="stroke-line-2" strokeWidth={0.9} />
        );
      })}
      {now !== answer && <path d={`M 50 50 L ${p(answer, ARM)} A ${ARM} ${ARM} 0 0 ${now > answer ? 1 : 0} ${p(now, ARM)} Z`} style={{ fill: color }} fillOpacity={0.28} />}
      {done && <path d={`M ${p(0, ARC)} A ${ARC} ${ARC} 0 0 1 ${p(angle, ARC)}`} className={answer === angle ? "stroke-success" : "stroke-fg-muted"} strokeWidth={1} />}
      {answer !== angle && <path d={`M 50 50 L ${p(answer, ARM)}`} style={{ stroke: color }} strokeWidth={1.2} strokeDasharray="2.5 2.5" />}
      <path d={`M ${p(0, ARM)} L 50 50`} className={done ? tone : "stroke-fg"} strokeWidth={1.5} />
      <path d={`M 50 50 L ${p(now, ARM)}`} className={tone} style={done ? undefined : { stroke: color }} strokeWidth={1.8} />
    </svg>
  );
}

/** Kafel i ekran instrukcji: dwa ramiona i łuk między nimi, a miara jest pytaniem. */
export function Preview({ color }: { color?: string }) {
  return (
    <Art color={color}>
      <path d="M30 84 L64 84 A34 34 0 0 0 48 55 Z" className="fill-current" opacity={0.35} />
      <path d="M64 84 A34 34 0 0 0 48 55" fill="none" className="stroke-current" strokeWidth={5} />
      <path d="M74 14 L30 84 H146" fill="none" className="stroke-fg" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
      <g className={FIRST}>
        <ArtText x={110} y={48} size={40}>?°</ArtText>
      </g>
      <g className={THEN}>
        <ArtText x={120} y={48} size={34}>58°</ArtText>
      </g>
    </Art>
  );
}

export function Kat({ view, ...props }: Props) {
  const color = props.players.find((p) => p.id === props.me)?.color;
  return (
    <Szacowanie
      {...props}
      gameId="kat"
      view={view}
      truths={view.rounds.map((r) => r.angle)}
      showMs={KAT_SHOW_MS}
      maxAnswer={KAT_MAX_ANSWER}
      unit="°"
      question="Ile stopni miał kąt?"
      close={3}
      far={15}
      countFrom="answer"
      summary={katHabit}
      preview={<Preview />}
      time={`${view.rounds.length} rund, kąt widać przez ${String(KAT_SHOW_MS / 1000).replace(".", ",")} s`}
      task="Wpisz jego miarę w stopniach"
      score="Liczy się suma pomyłek (było 70°, wpisujesz 62°: 8 punktów), mniej znaczy lepiej"
      draw={(index, reveal) => (reveal ? <Compare {...view.rounds[index]} {...reveal} color={color} /> : <Angle {...view.rounds[index]} />)}
    />
  );
}

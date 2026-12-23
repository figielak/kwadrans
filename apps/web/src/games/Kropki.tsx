import { KROPKI_ROUNDS, KROPKI_SHOW_MS, type KropkiView, type LobbyPlayer } from "@kwadrans/games";
import { Szacowanie } from "./Szacowanie.tsx";
import { Art, FIRST } from "./art.tsx";

interface Props {
  view: KropkiView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  onMove: (move: { type: "result"; answers: number[] } | { type: "progress"; done: number }) => void;
}

/** Podgląd na ekranie instrukcji: kropki migają, potem pytanie o liczbę. */
/** Kropki podglądu, od lewej. */
const DOTS = [[16, 30], [27, 72], [42, 48], [54, 16], [62, 82], [76, 58], [88, 26], [99, 84], [110, 50], [122, 18], [132, 74], [146, 42]] as const;

/** Kafel i ekran instrukcji: rozsypane kropki, policzone zapalają się od lewej. */
export function Preview({ color }: { color?: string }) {
  return (
    <Art color={color}>
      {DOTS.map(([x, y], i) => (
        <g key={x}>
          <circle cx={x} cy={y} r={7} className="fill-fg" />
          {i < 6 && <circle cx={x} cy={y} r={7} className={`fill-current ${FIRST}`} />}
        </g>
      ))}
    </Art>
  );
}

/** Kropki po odpowiedzi: pierwsze `counted` od lewej zapala się kolorem gracza. */
function Counted({ dots, counted, color }: { dots: KropkiView["rounds"][number]; counted: number; color?: string }) {
  return [...dots]
    .sort((a, b) => a.x - b.x)
    .map((d, n) => (
      <span
        key={n}
        className={`absolute size-[5%] -translate-x-1/2 -translate-y-1/2 rounded-full ${n < counted ? "animate-[kropki-count_0.25s_ease-out]" : "bg-fg"}`}
        style={{ left: `${d.x * 100}%`, top: `${d.y * 100}%`, backgroundColor: n < counted ? color : undefined }}
      />
    ));
}

export function Kropki({ view, ...props }: Props) {
  const color = props.players.find((p) => p.id === props.me)?.color;
  return (
    <Szacowanie
      {...props}
      gameId="kropki"
      view={view}
      truths={view.rounds.map((r) => r.length)}
      showMs={KROPKI_SHOW_MS}
      maxAnswer={99}
      question="Ile było kropek?"
      close={2}
      far={6}
      countFrom="zero"
      preview={<Preview />}
      time={`${KROPKI_ROUNDS} rund, kropki widać przez ${String(KROPKI_SHOW_MS / 1000).replace(".", ",")} s`}
      task="Wpisz, ile ich było"
      score="Liczy się suma pomyłek (było 42, wpisujesz 38: 4 punkty), mniej znaczy lepiej"
      draw={(index, reveal) =>
        reveal ? (
          <Counted dots={view.rounds[index]} counted={Math.floor(reveal.value)} color={color} />
        ) : (
          view.rounds[index].map((d, i) => (
          <span
            key={i}
            className="absolute size-[5%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-fg"
            style={{ left: `${d.x * 100}%`, top: `${d.y * 100}%` }}
          />
        )))
      }
    />
  );
}

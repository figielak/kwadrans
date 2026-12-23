import { type LobbyPlayer, OBROT_TILT, OBROT_TILT_MS, type ObrotCells, obrotFit, obrotScore, type ObrotTrial, type ObrotView, type QuizMove } from "@kwadrans/games";
import { ArrowsClockwise, FlipHorizontal } from "@phosphor-icons/react";
import type { CSSProperties } from "react";
import { Quiz, QuizPreview } from "./Quiz.tsx";

interface Props {
  view: ObrotView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  winner?: string;
  onMove: (move: QuizMove) => void;
  onRound?: (msLeft: number | null) => void;
}

const span = (cells: ObrotCells, axis: 0 | 1) => Math.max(...cells.map((c) => c[axis])) + 1;

/** Bok pola na figurę, w klockach: wspólny dla pary, bo obrót tylko zamienia wymiary, więc rozmiar klocka niczego nie zdradza. */
const room = (cells: ObrotCells, tilted: boolean) => {
  const [w, h] = [span(cells, 0), span(cells, 1)];
  return (tilted ? (w + h) / Math.SQRT2 : Math.max(w, h)) + 0.5;
};

/** Figura z klocków na środku kwadratu o boku `side`; `tone` nadaje klasę pojedynczym klockom. */
function Figure({ cells, side, className, style, tone }: { cells: ObrotCells; side: number; className: string; style?: CSSProperties; tone?: (i: number) => string }) {
  const dx = (side - span(cells, 0)) / 2;
  const dy = (side - span(cells, 1)) / 2;
  return (
    <svg viewBox={`0 0 ${side} ${side}`} className={className} style={style} fill="currentColor" aria-hidden>
      {cells.map(([x, y], i) => (
        <rect key={`${x},${y}`} x={x + dx + 0.04} y={y + dy + 0.04} width={0.92} height={0.92} rx={0.12} className={tone?.(i)} />
      ))}
    </svg>
  );
}

/**
 * Para obok siebie. Po pomyłce (`wrong`) obie figury spotykają się na środku, a druga obraca się na pierwszą;
 * dopiero po dojściu klocki dostają kolor. Całość (0,6 s) mieści się w sekundzie blokady.
 */
function Pair({ trial, tilted, wrong }: { trial: ObrotTrial; tilted: boolean; wrong: boolean }) {
  const { angle, off } = obrotFit(trial, tilted);
  const side = room(trial.a, tilted);
  const tilt = tilted ? OBROT_TILT : 0;
  const move = wrong ? "transition-[transform,opacity] duration-[450ms] ease-travel" : "";
  return (
    <div className="flex w-full items-center">
      <Figure cells={trial.a} side={side} className={`w-1/2 ${move} ${wrong ? "opacity-40" : ""}`} style={{ transform: `translateX(${wrong ? 50 : 0}%)` }} />
      <Figure
        cells={trial.b}
        side={side}
        className={`w-1/2 ${move}`}
        style={{ transform: `translateX(${wrong ? -50 : 0}%) rotate(${tilt + (wrong ? angle : 0)}deg)` }}
        tone={(i) => (wrong ? `transition-[fill] delay-[400ms] duration-150 motion-reduce:delay-0 ${off[i] ? "fill-warning-text" : trial.mirror ? "" : "fill-success"}` : "")}
      />
    </div>
  );
}

const L: ObrotCells = [[0, 0], [0, 1], [0, 2], [1, 2]];
/** Najpierw ta sama figura, potem jej lustro. */
const SAMPLE: ObrotTrial[] = [
  { a: L, b: [[0, 0], [0, 1], [1, 0], [2, 0]], mirror: false },
  { a: L, b: [[0, 0], [0, 1], [1, 1], [2, 1]], mirror: true },
];

/** Podgląd na ekranie instrukcji i na kaflu gry: pierwsza para pasuje po obrocie, druga (lustro) nie, i zaznacza się właściwa odpowiedź. */
export function Preview() {
  return (
    <QuizPreview
      prompt={
        <div className="grid">
          {SAMPLE.map((trial, i) => (
            <div
              key={i}
              className={`col-start-1 row-start-1 flex animate-[preview-half_4.8s_linear_infinite] ${i ? "opacity-0 [animation-delay:-2.4s]" : ""}`}
            >
              <Figure cells={trial.a} side={3.5} className="size-16" />
              <Figure
                cells={trial.b}
                side={3.5}
                className={`size-16 animate-[fit-over_4.8s_linear_infinite] ${i ? "[animation-delay:-2.4s]" : ""}`}
                style={
                  {
                    "--fit": `translateX(-100%) rotate(${obrotFit(trial, false).angle}deg)`,
                    "--fit-color": trial.mirror ? "var(--color-warning-text)" : "var(--color-success)",
                  } as CSSProperties
                }
              />
            </div>
          ))}
        </div>
      }
      options={["Ta sama", "Lustro"]}
      // Zaznacza się dopiero, gdy figura dojdzie: w drugiej i czwartej ćwierci cyklu.
      marks={["animate-[preview-quarter_4.8s_linear_infinite] [animation-delay:-3.6s]", "animate-[preview-quarter_4.8s_linear_infinite] [animation-delay:-1.2s]"]}
    />
  );
}

export function Obrot({ view, ...props }: Props) {
  return (
    <Quiz
      {...props}
      view={view}
      points={obrotScore}
      note="Punkty to trafienia minus błędy. Przy remisie wygrywa niższy średni czas."
      score="Trafienie to punkt, pomyłka zabiera punkt i blokuje na sekundę"
      task={"Dwie figury z klocków: ta sama obrócona czy lustrzane odbicie? Ostatnie 10\u00a0s na skos"}
      lively
      twistAt={OBROT_TILT_MS}
      explain={(i) => (view.trials[i % view.trials.length].mirror ? "Lustro: żaden obrót nie pasuje." : "Ta sama: po obrocie pasuje.")}
      preview={<Preview />}
      question={(i, tilted, wrong) => {
        const trial = view.trials[i % view.trials.length];
        return {
          prompt: (
            <>
              {tilted && (
                <span className="absolute inset-x-0 top-3 mx-auto w-fit animate-[stone-pop_0.35s_ease-out] rounded-full bg-fg px-3 py-1 text-sm font-semibold text-bg">
                  Teraz na skos!
                </span>
              )}
              {/* Klucz z numeru: nowa para stoi od razu, bez powrotnej animacji po pomyłce. */}
              <Pair key={i} trial={trial} tilted={tilted} wrong={wrong} />
            </>
          ),
          options: [
            <>
              <ArrowsClockwise size={24} aria-hidden />
              Ta sama
            </>,
            <>
              <FlipHorizontal size={24} aria-hidden />
              Lustro
            </>,
          ],
          correct: +trial.mirror,
        };
      }}
    />
  );
}

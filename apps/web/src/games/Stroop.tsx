import { type LobbyPlayer, type QuizMove, STROOP_COLORS, STROOP_TWIST_MS, stroopAnswer, type StroopView } from "@kwadrans/games";
import { SIGNAL_HUES as HUES } from "./colors.ts";
import { Quiz, QuizPreview } from "./Quiz.tsx";

interface Props {
  view: StroopView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  winner?: string;
  onMove: (move: QuizMove) => void;
  onRound?: (msLeft: number | null) => void;
}

/** Kolory liter w zdaniu po pomyłce, w kolejności `STROOP_COLORS`. */
const INKS = ["czerwone", "niebieskie", "żółte", "zielone"];

/** Podgląd na ekranie instrukcji i na kaflu gry. */
export function Preview() {
  return (
    <QuizPreview
      prompt={
        <span className="text-3xl font-bold tracking-wide" style={{ color: HUES[1] }}>
          {STROOP_COLORS[3]}
        </span>
      }
      options={STROOP_COLORS.slice(0, 3).map((name) => name.toLowerCase())}
      correct={1}
    />
  );
}

export function Stroop({ view, ...props }: Props) {
  return (
    <Quiz
      {...props}
      view={view}
      task={"Wybierz kolor liter, nie znaczenie słowa (zwykle się różnią). Ostatnie 10\u00a0s na odwrót: wybierz słowo"}
      lively
      twistAt={STROOP_TWIST_MS}
      explain={(i, option, twisted) => {
        const { word, ink } = view.trials[i % view.trials.length];
        if (twisted) return `Słowo to ${STROOP_COLORS[word].toLowerCase()}.${option === ink ? " Kolor cię oszukał!" : ""}`;
        return `Litery były ${INKS[ink]}.${option === word ? " Słowo cię oszukało!" : ""}`;
      }}
      preview={<Preview />}
      question={(i, twisted) => {
        const trial = view.trials[i % view.trials.length];
        return {
          prompt: (
            <>
              {/* Klucz z trybu: plakietka wskakuje raz, w chwili odwrócenia, a potem stoi do końca. */}
              <span
                key={String(twisted)}
                className={`absolute inset-x-0 top-3 mx-auto w-fit rounded-full px-3 py-1 text-sm font-semibold ${twisted ? "animate-[stone-pop_0.35s_ease-out] bg-fg text-bg" : "text-fg-muted"}`}
              >
                {twisted ? "Teraz słowo!" : "Kolor liter"}
              </span>
              <span className="text-[min(12vw,3.5rem)] font-bold tracking-wide" style={{ color: HUES[trial.ink] }}>
                {STROOP_COLORS[trial.word]}
              </span>
            </>
          ),
          options: STROOP_COLORS.map((name) => <span className="text-base">{name.toLowerCase()}</span>),
          correct: stroopAnswer(trial, twisted),
        };
      }}
    />
  );
}

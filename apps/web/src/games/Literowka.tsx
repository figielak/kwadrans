import { LITEROWKA_FLIP_MS, literowkaBoard, literowkaFix, literowkaScore, type LiterowkaView, type LobbyPlayer, type QuizMove } from "@kwadrans/games";
import { Quiz } from "./Quiz.tsx";
import { Art, ArtText, FIRST } from "./art.tsx";

interface Props {
  view: LiterowkaView;
  me: string;
  players: LobbyPlayer[];
  ranking?: string[];
  winner?: string;
  onMove: (move: QuizMove) => void;
  onRound?: (msLeft: number | null) => void;
}

const ASK = "Które słowo ma błąd?";
const ASK_FLIPPED = "Teraz znajdź poprawne!";

/** Dzieli obie pisownie na wspólny początek, różniące się litery i wspólny koniec: „og|ó|ród” i „og|u|ród”. */
export function split(right: string, wrong: string) {
  let start = 0;
  while (right[start] === wrong[start]) start++;
  let end = 0;
  while (end < Math.min(right.length, wrong.length) - start && right.at(-1 - end) === wrong.at(-1 - end)) end++;
  // „rz” i „ż”, „ch” i „h” świecą w całości, także gdy jedna litera jest wspólna.
  if (end && right.length !== wrong.length && start + end === Math.min(right.length, wrong.length)) end--;
  const cut = (word: string) => [word.slice(0, start), word.slice(start, word.length - end), word.slice(word.length - end)] as const;
  return { right: cut(right), wrong: cut(wrong) };
}

/** Po pomyłce błędne słowo poprawia się na oczach: złe litery gasną, a poprawne wskakują na ich miejsce. */
function Corrected({ word }: { word: string }) {
  const [right, wrong] = literowkaFix(word);
  const parts = split(right, wrong);
  return (
    <span className="grid justify-items-center text-xl font-semibold text-fg">
      <span className="col-start-1 row-start-1 animate-[spell-out_0.35s_ease-out_forwards]" aria-hidden>
        {parts.wrong[0]}
        <span className="text-warning-text">{parts.wrong[1]}</span>
        {parts.wrong[2]}
      </span>
      <span className="col-start-1 row-start-1 animate-[spell-in_0.35s_ease-out]">
        {parts.right[0]}
        <span className="text-success">{parts.right[1]}</span>
        {parts.right[2]}
      </span>
    </span>
  );
}

/** Kafel i ekran instrukcji: słowo z błędem: podkreślone litery i poprawna nad nimi. */
export function Preview({ color }: { color?: string }) {
  return (
    <Art color={color}>
      <ArtText x={80} y={58} size={42} word>chałas</ArtText>
      <path d="M14 86 q5 -8 10 0 t10 0 t10 0 t10 0" fill="none" className="stroke-warning-text" strokeWidth={4.5} strokeLinecap="round" />
      <g className={FIRST}>
        <ArtText x={34} y={18} size={30} word className="fill-success">h</ArtText>
      </g>
    </Art>
  );
}

export function Literowka({ view, ...props }: Props) {
  const at = (i: number, flipped: boolean) => literowkaBoard(view.trials[i % view.trials.length], flipped);
  /** Słowo z błędem, o które poszło w pomyłce: przeoczone, a na odwrót to dotknięte. */
  const misspelled = (i: number, option: number, flipped: boolean) => (flipped ? option : at(i, flipped).correct);
  const lesson = (i: number, option: number, flipped: boolean) => literowkaFix(at(i, flipped).words[misspelled(i, option, flipped)]);
  return (
    <Quiz
      {...props}
      view={view}
      points={literowkaScore}
      note="Punkty to trafienia minus błędy. Przy remisie wygrywa niższy średni czas."
      score="Trafienie to punkt, pomyłka zabiera punkt i blokuje na sekundę"
      task={"Dotknij słowa z błędem ortograficznym. Ostatnie 10\u00a0s na odwrót: znajdź poprawne"}
      preview={<Preview />}
      lively
      twistAt={LITEROWKA_FLIP_MS}
      explain={(i, option, flipped) => {
        const [right, wrong] = lesson(i, option, flipped);
        return `${right}, nie ${wrong}`;
      }}
      remember={(i, option, flipped) => lesson(i, option, flipped)[0]}
      question={(i, flipped, missed, tapped) => {
        const { words, correct } = at(i, flipped);
        const fixed = missed && tapped !== undefined ? misspelled(i, tapped, flipped) : -1;
        return {
          // Słowo ma najwyżej 12 liter: przy tym rozmiarze mieści się w kaflu na ekranie 360 px.
          options: words.map((word, k) => (k === fixed ? <Corrected word={word} /> : <span className="text-xl font-semibold">{word}</span>)),
          names: words,
          correct,
          cols: 2,
          // Pytanie nad słowami: w finale zmienia się zadanie, więc nie może stać tam, gdzie zasłania je dłoń.
          above: true,
          status: flipped ? (
            <span key="flipped" className="animate-[stone-pop_0.35s_ease-out] rounded-full bg-fg px-3 py-0.5 text-sm font-semibold text-bg">
              {ASK_FLIPPED}
            </span>
          ) : (
            ASK
          ),
          found: <span className="font-sans text-base font-semibold">{literowkaFix(words[correct])[0]}</span>,
        };
      }}
    />
  );
}

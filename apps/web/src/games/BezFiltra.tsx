import { BEZ_FILTRA_ANSWERS, BEZ_FILTRA_GAP, BEZ_FILTRA_ROTATIONS, bezFiltraFillGap, type BezFiltraMove, type BezFiltraView } from "@kwadrans/games";
import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { calm } from "../screens/motion.ts";
import { StickyBar } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";

interface Props {
  view: BezFiltraView;
  me: string;
  canMove: boolean;
  dropped: boolean;
  nick: (id: string) => string;
  color: (id: string) => string | undefined;
  onMove: (move: BezFiltraMove) => void;
  /** Werdykt jeszcze zakrywa autora, więc kropki nie mogą pokazać nowego punktu. */
  onSecret?: (secret: boolean) => void;
}

/** Od werdyktu do zerwania cenzury z nicku: tyle trwa odsłonięcie odpowiedzi i chwila napięcia. */
export const AUTHOR_MS = 1300;

/** Punkty sprzed werdyktu, dopóki autor jest zakryty. */
export const beforeVerdict = (view: BezFiltraView): BezFiltraView =>
  view.winner === null ? view : { ...view, scores: { ...view.scores, [view.winner]: view.scores[view.winner] - 1 } };

/** Im krótszy żart, tym większy; najdłuższe teksty (69 znaków) mieszczą się na 360 px. */
const heroSize = (text: string) => (text.length <= 18 ? "text-4xl" : text.length <= 42 ? "text-3xl" : "text-2xl");

/** Zdanie z odpowiedzią w luce albo sama odpowiedź, gdy pytanie nie ma luki. */
const fullText = (prompt: string, answer: string) => bezFiltraFillGap(prompt, answer)?.join("") ?? answer;

function Full({ prompt, answer }: { prompt: string; answer: string }) {
  const parts = bezFiltraFillGap(prompt, answer);
  if (!parts) return answer;
  return <>{parts[0]}<span className="bf-filled">{parts[1]}</span>{parts[2]}</>;
}

/** Pytanie, a w zdaniu z luką pusta kreska albo wybrana właśnie karta. */
function PromptText({ prompt, answer }: { prompt: string; answer?: string }) {
  if (!prompt.includes(BEZ_FILTRA_GAP)) return prompt;
  if (answer) return <Full prompt={prompt} answer={answer} />;
  const [before, after] = prompt.split(BEZ_FILTRA_GAP);
  // Kropka albo przecinek po luce nie może spaść do nowego wiersza.
  const mark = after.match(/^[^\s\p{L}\p{N}]*/u)![0];
  return <>{before}<span className="whitespace-nowrap"><span className="bf-gap"><span className="sr-only">luka</span></span>{mark}</span>{after.slice(mark.length)}</>;
}

/** Czarna karta z pytaniem. `hero`: główny element ekranu, inaczej pasek nad odpowiedziami; `tight`: samo pytanie, gdy pod nim musi się zmieścić pięć odpowiedzi albo ręka i całe zdanie z luką. */
function Prompt({ view, nick, answer, hero = false, tight = false }: { view: BezFiltraView; answer?: string; nick: Props["nick"]; hero?: boolean; tight?: boolean }) {
  return (
    <section className={`bf-black flex flex-col justify-between gap-3 px-4 ${tight ? "py-2.5" : "py-3.5"} ${hero ? "min-h-56 -rotate-1" : ""}`} aria-label="Pytanie">
      <h2 className={`font-extrabold tracking-tight text-balance wrap-break-word ${hero ? `${heroSize(view.prompt)} leading-[1.1]` : tight ? "text-lg leading-tight" : "text-xl leading-tight"}`}><PromptText prompt={view.prompt} answer={answer} /></h2>
      {!tight && <p className="flex items-baseline justify-between gap-3 text-xs font-semibold opacity-70">
        <span className="shrink-0">Runda {view.round} z {view.players.length * BEZ_FILTRA_ROTATIONS}</span>
        <span className="min-w-0 truncate">Sędzia: {nick(view.judge)}</span>
      </p>}
    </section>
  );
}

/** Papierowa karta na środku ekranu. `fresh`: czarny pasek cofa się z tekstu wiersz po wierszu. */
function Answer({ prompt, text, fresh = false }: { prompt: string; text: string; fresh?: boolean }) {
  return (
    <div className="paper-card relative flex min-h-36 rotate-1 items-center px-5 py-5">
      <p className={`font-extrabold tracking-tight text-balance wrap-break-word leading-[1.1] ${heroSize(fullText(prompt, text))}`}><Full prompt={prompt} answer={text} /></p>
      {fresh && (
        <span className="absolute inset-2.5 flex flex-col overflow-hidden rounded-pip" aria-hidden>
          {[0, 1, 2].map(row => <span key={row} className="bf-strip flex-1" style={{ animationDelay: `${100 + row * 130}ms` }} />)}
        </span>
      )}
    </div>
  );
}

/** Ocenzurowana karta. Paski są zawsze takie same, żeby nie zdradzały długości tekstu. */
function Censored() {
  return (
    <div className="paper-card flex min-h-44 rotate-1 flex-col justify-center gap-2.5 px-5 py-6" aria-hidden>
      <span className="bf-tape h-8 w-11/12" />
      <span className="bf-tape grid h-8 w-full place-items-center text-sm font-extrabold tracking-[0.3em]">CENZURA</span>
      <span className="bf-tape h-8 w-3/5" />
    </div>
  );
}

/** Zakryte karty na stole: puste miejsca czekają na zgłoszenia, `current` to karta czytana teraz. */
function Table({ total, filled, current, done = 0 }: { total: number; filled: number; current?: number; done?: number }) {
  return (
    <div className="flex items-end justify-center gap-2" aria-hidden>
      {Array.from({ length: total }, (_, i) =>
        i < filled ? (
          <span key={`${i}:karta`} className={`bf-mini paper-card ${current === i ? "-translate-y-2" : i < done ? "opacity-40" : ""}`}>
            <i /><i /><i />
          </span>
        ) : <span key={i} className="h-16 w-11 rounded-card border-2 border-dashed border-line-2" />,
      )}
    </div>
  );
}

function Action({ children, color, disabled, onClick }: { children: ReactNode; color: string; disabled: boolean; onClick: () => void }) {
  return (
    <StickyBar className="mt-auto">
      <button type="button" className="btn btn-player w-full" style={{ backgroundColor: color }} disabled={disabled} onClick={onClick}>{children}</button>
    </StickyBar>
  );
}

/** Wynik partii: ostatnia odsłonięta para, bez pokazu. */
export function BezFiltraVerdict({ view, nick, color }: Pick<Props, "view" | "nick" | "color">) {
  const { winner, answers } = view;
  return (
    <section className="flex flex-col gap-3" aria-label="Werdykt">
      <Prompt view={view} nick={nick} />
      {winner === null ? <Missed /> : (
        <>
          <p className="paper-card px-4 py-3.5 text-lg leading-tight font-bold wrap-break-word"><Full prompt={view.prompt} answer={answers[0]} /></p>
          <p className="px-1 text-sm font-semibold"><span style={{ color: color(winner) }}>{nick(winner)}</span> zdobywa punkt</p>
        </>
      )}
    </section>
  );
}

function Missed() {
  return <p className="tile p-4 text-base font-semibold" role="status">Czas na wybór minął. W tej rundzie nikt nie zdobywa punktu.</p>;
}

function Submit({ view, me, canMove, nick, color, onMove, dropped }: Props) {
  const [card, setCard] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const total = view.players.length - 1;
  const myColor = color(me) ?? "var(--color-fg)";
  const locked = sent || dropped;

  if (canMove && view.submitted === null) {
    return (
      <>
        <Prompt view={view} nick={nick} answer={card ? BEZ_FILTRA_ANSWERS[card] : undefined} tight={view.prompt.includes(BEZ_FILTRA_GAP)} />
        <div className="grid flex-1 grid-cols-2 gap-2.5 pb-1" role="group" aria-label="Twoja ręka">
          {view.hand.map(id => (
            <button
              key={id}
              type="button"
              className={`bf-hand paper-card min-h-16 px-3 py-2.5 text-left text-[15px] leading-tight font-semibold wrap-break-word ${card === id ? "bf-selected" : card ? "opacity-60" : ""}`}
              style={{ "--pc": myColor } as CSSProperties}
              aria-pressed={card === id}
              disabled={locked}
              onClick={() => {
                setCard(id);
                if (card !== id) navigator.vibrate?.(VIBRATE.place);
              }}
            >
              {BEZ_FILTRA_ANSWERS[id]}
            </button>
          ))}
        </div>
        <Action color={myColor} disabled={locked || card === null} onClick={() => {
          if (card === null || locked) return;
          setSent(true);
          onMove({ type: "submit", round: view.round, cardId: card });
        }}>
          {sent ? "Wysyłanie…" : card ? "Zagraj kartę" : "Wybierz kartę"}
        </Action>
      </>
    );
  }

  return (
    <>
      <Prompt view={view} nick={nick} hero />
      <div className="flex flex-1 flex-col items-center justify-center gap-4 pb-6">
        {view.submitted !== null && (
          <p className="bf-played paper-card max-w-64 px-4 py-3 text-center text-base leading-tight font-bold wrap-break-word" aria-label={`Twoja karta: ${BEZ_FILTRA_ANSWERS[view.submitted]}`}>
            {BEZ_FILTRA_ANSWERS[view.submitted]}
          </p>
        )}
        <Table total={total} filled={view.count} />
        <p className="text-center text-sm text-fg-muted" role="status">
          {view.judge === me && <b className="block text-base text-fg">Przeczytaj pytanie na głos</b>}
          Na stole <b className="font-mono tabular-nums text-fg">{view.count}/{total}</b>
        </p>
      </div>
    </>
  );
}

/** Reszta stołu słucha. Telefon mówi tylko, co robi sędzia, więc można patrzeć na ludzi. */
function Listen({ view, nick, color }: Props) {
  const total = view.players.length - 1;
  const { opened, phase } = view;
  const judge = <span style={{ color: color(view.judge) }}>{nick(view.judge)}</span>;
  return (
    <div className="flex flex-1 flex-col justify-center gap-6 pb-8">
      <h2 className="text-center text-4xl leading-[1.05] font-extrabold tracking-tight wrap-break-word" role="status">
        {phase === "pick" ? <>{judge} wybiera</> : opened === 0 ? <>{judge} czyta pytanie</> : <>{judge} czyta {opened} z {total}</>}
      </h2>
      <div key={phase === "pick" ? "wybor" : opened} className="bf-deal"><Censored /></div>
      <Table total={total} filled={total} current={phase === "read" ? opened - 1 : undefined} done={phase === "read" ? opened - 1 : 0} />
      <p className="text-center text-sm text-fg-muted">{phase === "pick" ? "Zaraz werdykt." : "Odłóż telefon i słuchaj."}</p>
    </div>
  );
}

/** Sędzia odkrywa po jednej karcie. Karta zastana po odświeżeniu stoi od razu odkryta. */
function Read({ view, me, nick, color, onMove, dropped }: Props) {
  const total = view.players.length - 1;
  const { opened, round } = view;
  const [mounted] = useState(opened);
  const [sentStep, setSentStep] = useState<number | null>(null);
  const sent = sentStep === opened;
  return (
    <>
      <Prompt view={view} nick={nick} hero={opened === 0} />
      <div className="flex flex-1 flex-col justify-center gap-4 pb-1">
        {opened > 0 && <Answer key={opened} prompt={view.prompt} text={view.answers[opened - 1]} fresh={opened !== mounted} />}
        <Table total={total} filled={total} current={opened - 1} done={opened - 1} />
        <p className={opened === 0 ? "text-center text-sm font-semibold text-fg-muted" : "sr-only"} role="status">
          {opened === 0 ? `Przeczytaj ${view.prompt.includes(BEZ_FILTRA_GAP) ? "zdanie na głos, a w luce zrób pauzę" : "pytanie na głos"}. Odpowiedzi widzisz tylko ty.` : `Karta ${opened} z ${total}`}
        </p>
      </div>
      <Action color={color(me) ?? "var(--color-fg)"} disabled={sent || dropped} onClick={() => {
        if (sent || dropped) return;
        setSentStep(opened);
        if (opened < total) navigator.vibrate?.(VIBRATE.place);
        onMove({ type: "next", round, step: opened });
      }}>
        {opened === 0 ? "Odkryj pierwszą" : opened < total ? "Odkryj następną" : "Do wyboru"}
      </Action>
    </>
  );
}

function Pick({ view, me, nick, color, onMove, dropped }: Props) {
  const [slot, setSlot] = useState<number | null>(null);
  const [sent, setSent] = useState(false);
  const locked = sent || dropped;
  return (
    <>
      <Prompt view={view} nick={nick} tight />
      <ol className="flex flex-1 flex-col gap-1.5 pb-1" aria-label="Anonimowe odpowiedzi">
        {view.answers.map((text, index) => {
          const number = index + 1;
          const selected = slot === number;
          return (
            <li key={number}>
              <button
                type="button"
                aria-pressed={selected}
                className={`bf-hand paper-card flex min-h-12 w-full items-center gap-3 px-3.5 py-1.5 text-left text-[15px] leading-tight font-bold ${selected ? "bf-selected" : slot ? "opacity-75" : ""}`}
                disabled={locked}
                onClick={() => {
                  setSlot(number);
                  if (!selected) navigator.vibrate?.(VIBRATE.place);
                }}
              >
                <span className="shrink-0 font-mono text-sm tabular-nums opacity-60">{number}</span>
                <span className="min-w-0 wrap-break-word">{text}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <Action color={color(me) ?? "var(--color-fg)"} disabled={locked || slot === null} onClick={() => {
        if (slot === null || locked) return;
        setSent(true);
        onMove({ type: "pick", round: view.round, slot });
      }}>
        {sent ? "Wysyłanie…" : slot === null ? "Wybierz najlepszą" : "Ta wygrywa"}
      </Action>
    </>
  );
}

/** Werdykt: najpierw odpowiedź, po chwili autor. Telefon autora zalewa jego kolor. `live`: stan zmienił się na moich oczach. */
function Verdict({ view, me, canMove, nick, color, onMove, dropped, onSecret, live }: Props & { live: boolean }) {
  const { winner, round } = view;
  const [show] = useState(() => live && winner !== null && !calm());
  const [secret, setSecret] = useState(show);
  const [sent, setSent] = useState(false);
  const mine = winner !== null && winner === me;

  useLayoutEffect(() => {
    onSecret?.(secret);
    return () => onSecret?.(false);
  }, [secret]);
  useEffect(() => {
    if (!secret) return;
    const timer = setTimeout(() => setSecret(false), AUTHOR_MS);
    return () => clearTimeout(timer);
  }, [secret]);
  const buzzed = useRef(!live);
  useEffect(() => {
    if (secret || buzzed.current) return;
    buzzed.current = true;
    if (mine) navigator.vibrate?.(VIBRATE.lines);
  }, [secret]);

  return (
    <>
      {mine && !secret && <div className={`bf-flood ${show ? "bf-flood-in" : ""}`} style={{ backgroundColor: color(me) }} aria-hidden />}
      <Prompt view={view} nick={nick} />
      <div className="flex flex-1 flex-col justify-center gap-3 pb-1">
        {winner === null ? <Missed /> : (
          <>
            <Answer prompt={view.prompt} text={view.answers[0]} fresh={show} />
            <div className="flex min-h-20 flex-col items-center justify-center gap-1.5 text-center" role="status">
              {secret ? (
                <span className="rounded-btn bg-raised px-5 py-3.5" aria-hidden><span className="bf-tape block h-8 w-48" /></span>
              ) : (
                <p className={`flex max-w-full items-center gap-3 rounded-btn bg-bg px-5 py-2.5 ${show ? "bf-author" : ""}`} style={{ color: color(winner) }}>
                  <span className="min-w-0 text-3xl leading-tight font-extrabold tracking-tight wrap-break-word">{mine ? "To twoja karta" : nick(winner)}</span>
                  <span className="shrink-0 font-mono text-2xl font-bold tabular-nums">+1</span>
                </p>
              )}
            </div>
          </>
        )}
      </div>
      {canMove && (
        <Action color={color(me) ?? "var(--color-fg)"} disabled={sent || dropped || secret} onClick={() => {
          if (sent || dropped || secret) return;
          setSent(true);
          onMove({ type: "advance", round });
        }}>
          {round === view.players.length * BEZ_FILTRA_ROTATIONS ? "Pokaż wyniki" : "Dalej"}
        </Action>
      )}
    </>
  );
}

export function BezFiltra(props: Props) {
  const { view, me } = props;
  const isJudge = view.judge === me;
  // Faza zastana przy wejściu albo po odświeżeniu nie odgrywa pokazu od nowa.
  const phaseKey = `${view.round}:${view.phase}`;
  const [initial] = useState(phaseKey);
  const Phase = view.phase === "submit" ? Submit : !isJudge ? Listen : view.phase === "read" ? Read : Pick;
  return (
    <section className="flex flex-1 flex-col gap-3" aria-label="Bez filtra">
      {view.phase === "reveal"
        ? <Verdict key={phaseKey} {...props} live={initial !== phaseKey} />
        : <Phase key={`${phaseKey}:${props.dropped}`} {...props} />}
    </section>
  );
}

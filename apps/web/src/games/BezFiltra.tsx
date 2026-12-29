import { Check } from "@phosphor-icons/react";
import { BEZ_FILTRA_ANSWERS, BEZ_FILTRA_ROTATIONS, type BezFiltraMove, type BezFiltraView } from "@kwadrans/games";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { StickyBar, TrayNote, useFresh } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";

interface Props {
  view: BezFiltraView;
  me: string;
  canMove: boolean;
  dropped: boolean;
  nick: (id: string) => string;
  color: (id: string) => string | undefined;
  onMove: (move: BezFiltraMove) => void;
}

const answer = (cardId: string) => BEZ_FILTRA_ANSWERS[cardId];

function Question({ children }: { children: string }) {
  return <h2 className="rounded-card bg-raised px-3 py-2.5 text-base leading-snug font-bold wrap-break-word">{children}</h2>;
}

export function BezFiltraVerdict({ view, nick, color, fresh = false }: Pick<Props, "view" | "nick" | "color"> & { fresh?: boolean }) {
  const { winner, answers, slot } = view;
  return (
    <section className="flex flex-col gap-2.5" aria-label="Werdykt">
      {view.phase === "over" && <Question>{view.prompt}</Question>}
      {winner === null ? (
        <p className="tile p-3 text-sm" role="status">Czas na wybór minął. W tej rundzie nikt nie zdobywa punktu.</p>
      ) : (
        <>
          <p className="paper-card flex items-baseline gap-2.5 px-3 py-2.5 text-sm wrap-break-word">
            <span className="shrink-0 font-mono tabular-nums font-bold">{slot}.</span>
            <span className="min-w-0">{answers[0]}</span>
          </p>
          <p className="flex items-center justify-between gap-2 px-1 text-sm font-semibold" role="status">
            <span className="min-w-0 wrap-break-word">{nick(winner)} zdobywa punkt</span>
            <span
              className={`shrink-0 rounded-chip bg-raised px-2 py-1 font-mono tabular-nums ${fresh ? "bez-filtra-point" : ""}`}
              style={{ color: color(winner) }}
              aria-hidden
            >
              +1
            </span>
          </p>
        </>
      )}
    </section>
  );
}

function RoundControls({ view, me, canMove, nick, color, onMove, dropped }: Props) {
  const [card, setCard] = useState<string | null>(null);
  const [slot, setSlot] = useState<number | null>(null);
  const [sent, setSent] = useState(false);
  const { phase, round } = view;
  const isJudge = view.judge === me;
  const seated = view.players.includes(me);
  const canSubmit = phase === "submit" && seated && !isJudge && canMove && view.submitted === null;
  const canPick = phase === "pick" && isJudge && canMove;
  const canAdvance = phase === "reveal" && isJudge && canMove;
  const myColor = color(me) ?? "var(--color-fg)";
  const locked = sent || dropped;

  function confirm(move: BezFiltraMove) {
    if (locked) return;
    setSent(true);
    onMove(move);
  }

  return (
    <>
      {phase === "submit" && (
        <>
          <p className="px-1 text-sm text-fg-muted" role="status">
            Zagrane odpowiedzi <b className="font-mono tabular-nums text-fg">{view.count}/{view.players.length - 1}</b>
          </p>
          {view.submitted !== null && seated ? (
            <section className="flex flex-col gap-2" aria-label="Twoja odpowiedź">
              <p className="label flex items-center gap-1.5"><Check size={16} aria-hidden /> Twoja zagrana karta</p>
              <p className="paper-card px-3 py-2.5 text-sm wrap-break-word">{answer(view.submitted)}</p>
            </section>
          ) : canSubmit ? (
            <div className="grid grid-cols-2 gap-2.5" role="group" aria-label="Twoja ręka">
              {view.hand.map(id => (
                <button
                  key={id}
                  type="button"
                  className={`paper-card min-h-12 px-2.5 py-2 text-left text-sm leading-tight wrap-break-word ${card === id ? "bez-filtra-selected" : ""}`}
                  style={{ "--pc": myColor } as CSSProperties}
                  aria-pressed={card === id}
                  disabled={locked}
                  onClick={() => {
                    setCard(id);
                    if (card !== id) navigator.vibrate?.(VIBRATE.place);
                  }}
                >
                  {answer(id)}
                </button>
              ))}
            </div>
          ) : (
            <TrayNote>{isJudge ? "Jesteś sędzią. Poczekaj na odpowiedzi." : "Trwa składanie kart."}</TrayNote>
          )}
        </>
      )}

      {phase === "pick" && (
        <>
          <p className="px-1 text-sm text-fg-muted">
            {isJudge ? "Przeczytaj pary na głos i wybierz jedną." : <>Sędzia <b className="text-fg">{nick(view.judge)}</b> czyta pary i wybiera jedną.</>}
          </p>
          <ol className="flex flex-col gap-2.5" aria-label="Anonimowe odpowiedzi">
            {view.answers.map((text, index) => {
              const number = index + 1;
              const selected = slot === number;
              const className = "paper-card flex min-h-12 w-full items-baseline gap-2.5 px-3 py-2.5 text-left text-sm leading-snug";
              const content = (
                <>
                  <span className="shrink-0 font-mono tabular-nums font-bold">{number}.</span>
                  <span className="min-w-0 wrap-break-word">{text}</span>
                </>
              );
              return (
                <li key={number}>
                  {canPick ? (
                    <button
                      type="button"
                      aria-pressed={selected}
                      className={`${className} ${selected ? "bez-filtra-selected" : ""}`}
                      disabled={locked}
                      onClick={() => {
                        setSlot(number);
                        if (!selected) navigator.vibrate?.(VIBRATE.place);
                      }}
                    >
                      {content}
                    </button>
                  ) : <p className={className}>{content}</p>}
                </li>
              );
            })}
          </ol>
        </>
      )}

      {(canSubmit || canPick || canAdvance) && (
        <StickyBar className="mt-auto">
          <div className="flex w-full flex-col gap-2">
            {canSubmit && card && <p className="rounded-card bg-raised px-3 py-2 text-sm leading-snug wrap-break-word"><b>Twoja para</b><br />{answer(card)}</p>}
            {canSubmit && (
              <button type="button" className="btn btn-player w-full" style={{ backgroundColor: myColor }} disabled={locked || card === null}
                onClick={() => card !== null && confirm({ type: "submit", round, cardId: card })}>
                {sent ? "Wysyłanie…" : "Zagraj kartę"}
              </button>
            )}
            {canPick && (
              <button type="button" className="btn btn-player w-full" style={{ backgroundColor: myColor }} disabled={locked || slot === null}
                onClick={() => slot !== null && confirm({ type: "pick", round, slot })}>
                {sent ? "Wysyłanie…" : slot === null ? "Zatwierdź wybór" : `Wybierz odpowiedź ${slot}`}
              </button>
            )}
            {canAdvance && (
              <button type="button" className="btn btn-player w-full" style={{ backgroundColor: myColor }} disabled={locked}
                onClick={() => confirm({ type: "advance", round })}>
                {round === view.players.length * BEZ_FILTRA_ROTATIONS ? "Pokaż wyniki" : "Dalej"}
              </button>
            )}
          </div>
        </StickyBar>
      )}
    </>
  );
}

export function BezFiltra(props: Props) {
  const { view, me, nick, color } = props;
  const revealed = view.phase === "reveal";
  const roundKey = `reveal:${view.round}`;
  const { isNew } = useFresh(revealed ? [roundKey] : []);
  const awarded = revealed && view.winner === me ? view.round : null;
  const previous = useRef(awarded);
  useEffect(() => {
    if (awarded !== null && previous.current !== awarded) navigator.vibrate?.(VIBRATE.line);
    previous.current = awarded;
  }, [awarded]);

  return (
    <section className="flex flex-1 flex-col gap-2.5" aria-label="Bez filtra">
      <div className="sticky top-[var(--notch)] z-1 flex flex-col gap-1.5 bg-bg pb-1">
        <p className="label px-1">Runda {view.round}/{view.players.length * BEZ_FILTRA_ROTATIONS} · Sędzia: {nick(view.judge)}</p>
        <Question>{view.prompt}</Question>
      </div>
      {revealed && <BezFiltraVerdict view={view} nick={nick} color={color} fresh={isNew(roundKey)} />}
      <RoundControls key={`${view.round}:${view.phase}:${props.dropped}`} {...props} />
    </section>
  );
}

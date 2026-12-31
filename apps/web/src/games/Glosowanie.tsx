import { type CSSProperties, useEffect, useState, type ReactNode } from "react";
import { POLL_ROUNDS, type WyznaniaView, type RankingZnajomychView } from "@kwadrans/games";
import { plural } from "../screens/format.ts";
import { calm } from "../screens/motion.ts";
import { StickyBar, TrayNote, WaitingNote } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { Spy } from "./PodPrzykrywkaPostac.tsx";

export type TableProps = {
  me: string;
  nick: (id: string) => string;
  color: (id: string) => string | undefined;
  /** Postać osoby; odsłona Anonimowych wyznań jej nie używa, bo rysunek nie może zdradzić, kto odpowiedział. */
  look: (id: string) => string;
  canMove: boolean;
  onMove: (move: unknown) => void;
};
/** Na kogo czeka runda. Moja decyzja trwa także przy zerwanym połączeniu, gdy `canMove` jest już false. */
export type PollProps = TableProps & { waiting: string[] };

export function Frame({
  view,
  me,
  nick,
  canMove,
  waiting,
  color,
  onMove,
  children,
  submit,
  pass,
  todo,
  grille,
  bare,
}: PollProps & {
  view: WyznaniaView | RankingZnajomychView;
  children: ReactNode;
  submit: object | null;
  pass?: boolean;
  /** Czego jeszcze brakuje, na nieczynnym przycisku zamiast „Zatwierdź”. */
  todo?: string;
  /** Pytanie w okienku z kratką, w kolorze gracza. */
  grille?: string;
  /** Gra sama pokazuje rundę i pytanie w treści. */
  bare?: boolean;
}) {
  const vote = view.phase === "vote";
  const seated = view.players.includes(me);
  return (
    <>
      <div className="my-auto flex flex-col gap-3 text-center">
        {!bare && <header className={grille ? "wyz-window flex flex-col gap-1 px-5 pt-4 pb-4" : "contents"} style={grille ? ({ "--pc": grille } as CSSProperties) : undefined}>
          <p className="label">
            Runda {view.round} z {POLL_ROUNDS}
          </p>
          <h2 className={`text-balance font-extrabold ${grille && view.prompt.length <= 50 ? "text-2xl leading-[1.15] tracking-tight" : "text-xl leading-tight"}`}>{view.prompt}</h2>
        </header>}
        {children}
      </div>
      {view.phase !== "over" && (
        <StickyBar className="mt-auto">
          {waiting.includes(me) ? (
            <div className="flex w-full gap-2">
              {pass && vote && (
                <button className="btn bg-raised" disabled={!canMove} onClick={() => onMove({ type: "pass", round: view.round })}>
                  Pas
                </button>
              )}
              <button
                className="btn btn-player flex-1"
                style={{ backgroundColor: color(me) }}
                disabled={!canMove || (vote && !submit)}
                onClick={() =>
                  onMove(vote ? { type: "vote", round: view.round, ...submit } : { type: "next", round: view.round })
                }
              >
                {vote ? (todo ?? "Zatwierdź") : view.round === POLL_ROUNDS ? "Wyniki" : "Dalej"}
              </button>
            </div>
          ) : seated ? (
            <WaitingNote nicks={waiting.map(nick)} />
          ) : (
            <TrayNote>Obserwujesz grę</TrayNote>
          )}
        </StickyBar>
      )}
    </>
  );
}

/** Odsłona: chwila ciszy, potem ręce po kolei od lewej, na końcu liczba. Czasy nie zależą od tego, kto odpowiedział. */
export const PAUSE_MS = 600;
const HAND_MS = 160;

/** Anonimowa postać, u wszystkich ta sama. `up`: podnosi rękę i nabiera koloru `ink`, z `delay` w ms w odsłonie. */
function Person({ up, ink, delay, className }: { up: boolean; ink: string; delay?: number; className: string }) {
  return (
    <svg viewBox="0 0 48 60" className={className} aria-hidden>
      <g className="fill-line-2">
        <circle cx="21" cy="24" r="10" />
        <path d="M3 60 V54 a18 16 0 0 1 36 0 V60 Z" />
      </g>
      {up && (
        <g
          className="animate-[wyz-hand_0.35s_var(--ease-settle)_both]"
          style={{ color: ink, animationDelay: delay === undefined ? undefined : `${delay}ms` }}
          fill="currentColor"
        >
          <circle cx="21" cy="24" r="10" />
          <path d="M3 60 V54 a18 16 0 0 1 36 0 V60 Z" />
          <path d="M35 50 L41 12" stroke="currentColor" strokeWidth="8" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

/** Rząd postaci w odsłonie: ręce idą zawsze od lewej, więc rysunek niesie tylko liczbę. */
function Crowd({ count, up, delay }: { count: number; up: number; delay?: (i: number) => number }) {
  return (
    <div className="flex w-full justify-center gap-1" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} data-up={i < up} className="max-w-16 min-w-0 flex-1">
          <Person up={i < up} ink="var(--color-fg)" delay={delay?.(i)} className="w-full" />
        </span>
      ))}
    </div>
  );
}

/** Kto już skończył, zakłada ciemne okulary, tak samo po odpowiedzi i po pasie. */
export function Sealed({ players, waiting, nick, color, look, size = "size-16" }: { players: string[]; size?: string } & Pick<PollProps, "waiting" | "nick" | "color" | "look">) {
  return (
    <ul className="grid grid-cols-3 gap-2">
      {players.map((id) => {
        const done = !waiting.includes(id);
        return (
          <li key={id} className="flex min-w-0 flex-col items-center gap-1">
            <span key={String(done)} className={done ? "animate-[stone-pop_0.35s_var(--ease-settle)]" : "opacity-50"}>
              <Spy look={look(id)} side={done ? undefined : "majority"} color={color(id) ?? "var(--color-fg-muted)"} className={size} />
            </span>
            <span className="w-full truncate text-sm font-semibold">{nick(id)}</span>
            <span className="sr-only">{done ? "gotowe" : "jeszcze wybiera"}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function Wyznania(props: PollProps & { view: WyznaniaView }) {
  const { view: v, me, color, waiting } = props;
  const [yes, setYes] = useState<boolean | null>(null);
  const [guess, setGuess] = useState<number | null>(null);
  // Pokaz tylko dla tych, którzy widzieli głosowanie; po odświeżeniu wynik stoi od razu.
  const [live] = useState(() => v.phase === "vote" && !calm());
  const show = live && v.phase === "reveal";
  const result = v.result;
  const hands = show && result ? result.yes : null;
  const after = PAUSE_MS + (hands ?? 0) * HAND_MS;
  // Każdy telefon przy stole drga tak samo, raz na podniesioną rękę.
  useEffect(() => {
    if (hands === null) return;
    const timers = Array.from({ length: hands }, (_, i) => setTimeout(() => navigator.vibrate?.(VIBRATE.place), PAUSE_MS + i * HAND_MS));
    return () => timers.forEach(clearTimeout);
  }, [hands]);
  const late = show ? { className: "animate-[row-in_0.22s_var(--ease-settle)_both]", style: { animationDelay: `${after}ms` } } : {};
  const ink = color(me) ?? "var(--color-fg)";

  const tap = () => navigator.vibrate?.(VIBRATE.hop);
  const pick = (n: number) => {
    tap();
    setGuess(n);
  };
  let body: ReactNode;
  // Po wyjściu trzeciej osoby partia kończy się przed szóstą rundą.
  const early = v.phase === "over" && v.round < POLL_ROUNDS;
  if (v.phase === "vote" && waiting.includes(me)) {
    body = (
      <>
        <div className="grid grid-cols-2 gap-2.5" role="group" aria-label="Twoja odpowiedź">
          {[true, false].map((value) => {
            const on = yes === value;
            return (
              <button
                key={String(value)}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  tap();
                  setYes(value);
                }}
                className="wyz-key flex h-15 items-center justify-center gap-2 text-2xl font-extrabold"
              >
                <Person up={value} ink="var(--color-fg-muted)" className="h-9" />
                {value ? "Tak" : "Nie"}
              </button>
            );
          })}
        </div>
        <section className="tile px-3 pt-2 pb-2" aria-label="Twój typ">
          <div className="flex items-center justify-between gap-3 pl-1 text-left">
            <p className="leading-tight font-semibold">Ile osób odpowie „Tak”, razem z tobą?</p>
            <button type="button" aria-pressed={guess === 0} onClick={() => pick(0)} className="wyz-key min-h-12 shrink-0 px-4 font-bold">
              Nikt
            </button>
          </div>
          <div className="-mx-2 mt-1 flex justify-center">
            {v.players.map((id, i) => (
              <button
                key={id}
                type="button"
                aria-pressed={guess === i + 1}
                aria-label={plural(i + 1, "osoba", "osoby", "osób")}
                onClick={() => pick(i + 1)}
                className="press flex max-w-20 min-w-12 flex-1 flex-col items-center"
              >
                <Person up={i < (guess ?? 0)} ink={ink} className={v.players.length > 4 ? "h-12" : "h-14"} />
                <span
                  className={`grid h-7 w-9 place-items-center rounded-full font-mono text-base font-bold tabular-nums ${guess === i + 1 ? "text-bg" : "text-fg-muted"}`}
                  style={guess === i + 1 ? { backgroundColor: ink } : undefined}
                >
                  {i + 1}
                </span>
              </button>
            ))}
          </div>
        </section>
        <p className="text-sm text-fg-muted">Pokażemy tylko sumę. Możesz spasować.</p>
      </>
    );
  } else if (v.phase === "vote") {
    body = (
      <>
        <Sealed {...props} players={v.players} />
        {v.players.includes(me) && (
          <p className="font-bold" style={{ color: ink }}>
            {v.mine !== null ? `Twój typ: ${v.mine}` : "Spasowano"}
          </p>
        )}
      </>
    );
  } else if (result) {
    body = (
      <div className="tile flex flex-col items-center gap-3 p-4">
        <p className="label">Odpowiedzi „Tak”</p>
        <Crowd count={result.count} up={result.yes} delay={show ? (i) => PAUSE_MS + i * HAND_MS : undefined} />
        <div {...late}>
          <p className="font-mono text-5xl font-bold tabular-nums">
            {result.yes}<span className="font-sans text-2xl font-semibold text-fg-muted"> z </span>{result.count}
          </p>
          {v.mine !== null && (
            <p className="mt-2 font-bold" style={{ color: ink }}>
              Twój typ: {v.mine} · {v.earned === 2 && "Idealnie! "}
              {v.earned ? `+${v.earned} pkt` : "bez punktu"}
            </p>
          )}
        </div>
      </div>
    );
  } else {
    body = !early && (
      <div className="tile flex flex-col items-center gap-3 p-4">
        <Crowd count={v.players.length} up={0} />
        <p className="font-bold">Wynik zostaje tajemnicą</p>
        <p className="text-sm text-fg-muted">Odsłonimy go dopiero przy trzech odpowiedziach.</p>
      </div>
    );
  }
  return (
    <>
      {/* Tło w moim kolorze, zawsze takie samo, więc niczego nie zdradza. Po partii wraca zwykłe. */}
      {v.players.includes(me) && v.phase !== "over" && (
        <div className="bf-flood" style={{ backgroundColor: `color-mix(in srgb, ${ink} 14%, var(--color-bg))` }} aria-hidden />
      )}
      <Frame
        {...props}
        pass
        grille={ink}
        submit={yes !== null && guess !== null ? { yes, guess } : null}
        todo={!props.canMove ? undefined : yes === null ? "Tak czy nie?" : guess === null ? "Wybierz liczbę osób" : undefined}
      >
        <div className="contents" style={{ "--pc": ink } as CSSProperties}>
          {body}
          {early && <p className="text-sm text-fg-muted">Zostały dwie osoby, więc partia skończyła się przed czasem.</p>}
        </div>
      </Frame>
    </>
  );
}

import type { Icon } from "@phosphor-icons/react";
import { ArrowLeft, ArrowUp, CaretDown, Check, HandTap, Hourglass, ShareNetwork, SignOut, Smiley, Sparkle, Star, Timer, Trophy, Warning, WifiSlash, X } from "@phosphor-icons/react";
import { REACTIONS, type RoomView } from "@kwadrans/games";
import { createContext, type CSSProperties, type MouseEvent, type ReactNode, type Ref, type RefObject, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { liveDots, type LiveStore } from "../live.ts";
import type { MomentStore, QuickStore, ReactionStore } from "../moments.ts";
import { VIBRATE } from "../vibrate.ts";
import { Confetti } from "./Confetti.tsx";
import { PartyTableContext } from "../partyTable.ts";
import { partyLink, roomLink, useShare } from "./share.tsx";
import { useTrail } from "./trail.ts";
import { autoStart, introStage, secondsLeft, startsAfterClose } from "./intro.ts";
import { BADGE_TEXT, bestRound, type Hero, type RecordBadge, revealOrder, revealDelay } from "./results.ts";
import { plural } from "./format.ts";

/**
 * Tabela wieczoru: punkty za wszystkie partie w pokoju. Tylko przy 2+ grach, zwięzła (jeden wiersz na osobę, bez tytułów),
 * żeby przy wynikach nie była większa od bohatera. Remis dzieli miejsce; kto wyszedł, zostaje i jest przygaszony.
 */
/** `line`: moja sytuacja jednym zdaniem nad tabelą (po partii). */
export function EveningTable({ evening, present, meKey, line }: { evening: RoomView["evening"]; present: string[]; meKey: string; line?: string | null }) {
  if (evening.games < 2 || evening.table.length === 0) return null;
  const places = evening.table.map((r) => 1 + evening.table.filter((o) => o.points > r.points).length);
  return (
    <section className="tile px-4 py-3" aria-label="Tabela wieczoru">
      <h2 className="label mb-1.5 flex justify-between">
        Wieczór · {evening.games} {evening.games % 10 >= 2 && evening.games % 10 <= 4 && (evening.games < 12 || evening.games > 14) ? "gry" : "gier"}
        <span>pkt</span>
      </h2>
      {line && <p className="mb-1.5 font-semibold">{line}</p>}
      <ol className="flex flex-col gap-0.5 text-sm">
        {evening.table.map((r, i) => (
          <li key={r.key} className={present.includes(r.key) ? "" : "text-fg-muted"}>
            <div className="flex items-center gap-2">
              <span className="w-5 font-mono text-fg-muted tabular-nums">{places[i]}.</span>
              <span className="min-w-0 flex-1 truncate">
                {r.nick}
                {r.key === meKey && <span className="text-fg-muted"> (ty)</span>}
                {!present.includes(r.key) && <span className="text-xs"> · wyszedł</span>}
              </span>
              <span className="font-mono font-semibold tabular-nums">{r.points}</span>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Sekundy do końca liczone od odebrania wiadomości, jak w Countdown: zegary telefonu i serwera się różnią. */
export function useSeconds(msLeft: number) {
  const deadline = useMemo(() => Date.now() + msLeft, [msLeft]);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

/**
 * Głosowanie w poziomym oknie Kampus Tour, gdzie obrócenie telefonu na 10 s nie ma sensu; inne gry mają `VoteStage` (Vote.tsx).
 * Karty: ikona, nazwa i kropki głosujących w ich kolorach, trzy w jednym rzędzie (też w poziomym Kampus Tour).
 * Własny wybór ma obrys w moim kolorze. Obserwator widzi te same karty bez dotyku.
 */
export function VoteCards({ options, votes, nicks, colors, msLeft, me, seated, onVote }: {
  options: { id: string; name: string; icon: Icon }[];
  votes: Record<string, string>;
  nicks: Record<string, string>;
  colors: Record<string, string>;
  msLeft: number;
  me: string;
  seated: boolean;
  onVote: (id: string) => void;
}) {
  const seconds = useSeconds(msLeft);
  const chosen = options.find((o) => o.id === votes[me]);
  return (
    <div className="flex w-full basis-full flex-col gap-2" role="group" aria-label="Głosowanie na następną grę">
      <p className="flex justify-between text-sm">
        <span className="font-semibold">{!seated ? "Głosują gracze" : chosen ? `Twój głos · ${chosen.name}` : "Głosuj na grę"}</span>
        <span className="font-mono text-fg-muted tabular-nums" role="timer">{seconds} s</span>
      </p>
      <div className="grid grid-cols-3 gap-2">
        {options.map(({ id, name, icon: CardIcon }) => {
          const voters = Object.entries(votes).filter(([, vote]) => vote === id).map(([voter]) => voter);
          const mine = votes[me] === id;
          const label = `${name}, ${voters.length ? `głosują: ${voters.map((v) => nicks[v] ?? "?").join(", ")}` : "bez głosów"}`;
          const body = (
            <>
              <CardIcon size={22} weight={mine ? "fill" : "regular"} aria-hidden />
              <span className="text-center text-xs leading-tight font-bold break-words">{name}</span>
              <span className="flex min-h-3 flex-wrap justify-center gap-1" aria-hidden>
                {voters.map((v) => <span key={v} className="size-3 rounded-full" style={{ backgroundColor: colors[v] }} />)}
              </span>
            </>
          );
          // Karty leżą w tacy (`surface`), więc same są o stopień jaśniejsze; własny głos to obrys 2 px w moim kolorze (DESIGN §4).
          const style = mine ? { borderColor: colors[me] } : undefined;
          const cls = "flex min-h-20 min-w-0 flex-col items-center justify-center gap-1 rounded-btn border-2 border-transparent bg-raised p-2";
          return seated ? (
            <button key={id} type="button" aria-pressed={mine} aria-label={label} className={`${cls} press`} style={style} onClick={() => onVote(id)}>
              {body}
            </button>
          ) : (
            <div key={id} role="img" aria-label={label} className={cls}>
              {body}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export type Send = (type: string, payload?: unknown) => void;

/**
 * Poświata u góry ekranu (domyślnie akcent, w partii kolor gracza, na którego czekamy) i ramka 3 px, gdy czekamy na mnie.
 * Osobno od `Screen`, bo Kampus Tour rysuje własny układ poziomy.
 */
export function Glow({ color, frame = false }: { color?: string; frame?: boolean }) {
  const style = color ? ({ "--glow": color } as CSSProperties) : undefined;
  return (
    <>
      <div className="glow" style={style} aria-hidden />
      {frame && color && <div className="my-turn-frame" style={style} aria-hidden />}
    </>
  );
}

/** Wspólny układ ekranu: jedna kolumna, akcje w tacy przy dolnej krawędzi (strefa kciuka). `glow` i `myTurn`: patrz `Glow`. */
/** `name`: ekran na ścieżce (`useTrail`): nowy otwiera się od góry, „Wróć” oddaje poprzednie miejsce. */
/** Treść zaczyna się pod paskiem stanu telefonu (`--top` w index.css); obraz od krawędzi cofa się o ten sam odstęp. */
export function Screen({ name, dropped, glow, myTurn = false, children }: { name?: string; dropped: boolean; glow?: string; myTurn?: boolean; children: ReactNode }) {
  useTrail(name);
  return (
    <main className={`screen ${name === "game" ? "" : "taps"} mx-auto flex min-h-[100dvh] max-w-md flex-col gap-3.5 px-4 pt-[var(--top)]`}>
      <Glow color={glow} frame={myTurn} />
      {dropped && (
        <p role="status" className="flex items-center gap-2 rounded-chip bg-raised px-4 py-3 text-sm">
          <WifiSlash size={18} className="text-accent" aria-hidden />
          Łączenie ponownie…
        </p>
      )}
      {children}
    </main>
  );
}

/** Komunikat u góry ekranu na 2 s, jeden naraz; zdejmuje go właściciel (np. „Skopiowano link do pokoju”). */
export function Toast({ text }: { text: string | null }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(var(--top)-0.625rem)] z-50 mx-auto max-w-md px-4" role="status">
      {text && (
        <p key={text} className="animate-[toast-in_2s_ease-out_forwards] rounded-icon bg-raised px-4 py-3 text-center text-sm font-semibold">
          {text}
        </p>
      )}
    </div>
  );
}

/** Pokazuje toast na 2 s; kolejny zastępuje poprzedni. */
export function useToast(): [string | null, (text: string) => void] {
  const [text, setText] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return [
    text,
    (next) => {
      clearTimeout(timer.current);
      setText(next);
      timer.current = setTimeout(() => setText(null), 2000);
    },
  ];
}

/**
 * Okno potwierdzenia od dołu: `<dialog>` (Esc, pułapka fokusu, top layer), tło przyciemnione, dotknięcie tła zamyka.
 * Otwiera je właściciel przez `ref.current.showModal()`. `landscape`: top layer nie dziedziczy obrotu, więc okno obraca się osobno.
 */
export function Sheet({ dialogRef, label, landscape = false, children }: { dialogRef: RefObject<HTMLDialogElement | null>; label: string; landscape?: boolean; children: ReactNode }) {
  const closeOnBackdrop = (e: MouseEvent) => {
    if (e.target === e.currentTarget) dialogRef.current?.close();
  };
  if (landscape)
    return (
      <dialog ref={dialogRef} aria-label={label} className="m-0 size-full max-h-none max-w-none bg-transparent p-0 text-fg backdrop:bg-bg/70">
        <div className="landscape flex items-end justify-center" onClick={closeOnBackdrop}>
          <div className="sheet m-0 w-80 max-w-none">{children}</div>
        </div>
      </dialog>
    );
  return (
    <dialog ref={dialogRef} aria-label={label} className="sheet" onClick={closeOnBackdrop}>
      {children}
    </dialog>
  );
}

/**
 * Pigułka czasu w nagłówku partii. W ostatnich 10 s ikona ostrzeżenia, tło `warning-soft`, obrys `warning` i tekst `warning-text`:
 * kolor nigdy nie jest jedynym sygnałem.
 */
export function TimePill({ seconds, warnAt = 10 }: { seconds: number; warnAt?: number }) {
  const warn = seconds <= warnAt;
  return (
    <span
      className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-chip px-3 font-mono text-[15px] font-bold whitespace-nowrap tabular-nums ${warn ? "bg-warning-soft text-warning-text ring-2 ring-warning ring-inset" : "bg-surface"}`}
      role="timer"
      aria-label={`Zostało ${seconds} s${warn ? ", kończy się czas" : ""}`}
    >
      {warn ? <Warning size={16} weight="bold" aria-hidden /> : <Timer size={16} className="text-fg-muted" aria-hidden />}
      {seconds}{"\u00a0"}s
    </span>
  );
}

/** Górny wiersz ekranów przed partią: gospodarz wraca do listy gier, gość wychodzi z pokoju; po prawej kod pokoju z udostępnianiem, w środku opcjonalny dodatek ekranu. */
export function TopBar({ code, onBack, onLeave, children }: { code: string; onBack?: () => void; onLeave: () => void; children?: ReactNode }) {
  const { element, share } = useShare();
  // Przy stole imprezy: wyjście na salę i kod imprezy zamiast kodu stołu.
  const table = useContext(PartyTableContext);
  const shown = table?.code ?? code;

  return (
    <div className="flex items-center justify-between">
      <button type="button" className="-ml-2 flex min-h-12 items-center gap-1.5 px-2 text-sm text-fg-muted" onClick={onBack ?? onLeave}>
        {onBack ? <ArrowLeft size={16} weight="bold" aria-hidden /> : <SignOut size={16} weight="bold" aria-hidden />}
        {onBack ? "Gry" : table ? "Na salę" : "Wyjdź"}
      </button>
      {children}
      <button type="button" className="-mr-2 flex min-h-12 items-center gap-2 px-2" onClick={() => share(table ? partyLink(shown) : roomLink(shown), table ? "Skopiowano link do imprezy" : "Skopiowano link do pokoju")} aria-label={`Kod ${table ? "imprezy" : "pokoju"} ${shown}, udostępnij link`}>
        <span className="text-sm text-fg-muted">Kod</span>
        <span className="font-mono text-lg font-bold tracking-[0.06em] tabular-nums">{shown}</span>
        <ShareNetwork size={16} weight="bold" aria-hidden />
      </button>
      {element}
    </div>
  );
}

/** Gracze jako kropki w `TopBar`: kolor wybiera się w lobby, tu liczy się tylko, kto jest i kto gotów. */
export function PlayerDots({ view }: { view: RoomView }) {
  const chosen = !!view.gameId || !!view.tournament;
  return (
    <ul className="flex gap-1" aria-label="Gracze">
      {view.players.map((p) => {
        const ready = chosen && view.seats.includes(p.id) && (p.ready || p.id === view.hostId);
        return (
          <li
            key={p.id}
            className={`grid size-4 place-items-center rounded-full transition-opacity duration-180 ${p.connected ? "" : "opacity-40"}`}
            style={{ backgroundColor: p.color }}
            aria-label={`${p.nick}${ready ? ", gotowe" : ""}${p.connected ? "" : ", rozłączony"}`}
          >
            {ready && <Check size={10} weight="bold" className="text-bg" aria-hidden />}
          </li>
        );
      })}
    </ul>
  );
}

export interface GameDot {
  id: string;
  /** Inicjał z `initials` (core.ts), najwyżej dwa znaki. */
  label: string;
  nick: string;
  color?: string;
  me: boolean;
  /** Punkty wieczoru w pokoju albo punkty turnieju; zera nie pokazujemy. */
  badge: number;
  /** „+1” nad kropką zwycięzcy. */
  plus: boolean;
  /** Pierścień wokół kropki: postęp partii od 0 do 1, pełny po oddaniu wyniku. */
  fraction: number;
  /** Jeszcze czyta zasady. */
  reading: boolean;
  connected: boolean;
  /** Wyszedł z trwającej partii: przygaszony. */
  left?: boolean;
  /** Stan słownie, do `aria-label`. */
  status?: string;
  /** Na żywo w grach na punkty: dekoracja, wynik liczy serwer. */
  score?: number;
  /** Klucz ostatniej widocznej reakcji: kropka nadawcy podskakuje przy każdej nowej. */
  hop?: number;
}

/**
 * Gracze jako kropki z inicjałem: nicki zajęłyby przy sześciu osobach trzy rzędy nad polem gry.
 * Dotknięcie rzędu rozwija pełną listę z nickami (rysuje ją `Game.tsx`). `square`: odznaka z punktami turnieju, a nie z wygranymi.
 */
export function GameDots({ dots, square, open, onToggle, compact = false }: { dots: GameDot[]; square: boolean; open: boolean; onToggle?: () => void; compact?: boolean }) {
  // Rząd bierze pełne 48 px dotyku i nie wchodzi pod ikony nad nim (L-11); w zwiniętym nagłówku kropki stoją u góry tego pola.
  const row = `flex min-h-12 shrink-0 ${dots.length > 7 ? "gap-0.5 [&>span]:size-7 [&>span>span:first-child]:size-6 [&>span>span:first-child>span]:size-5" : compact ? "-mb-1.5 items-start gap-1 self-start pt-1" : "items-center gap-1.5"}`;
  const body = dots.map((d) => (
        <span
          key={d.id}
          role="img"
          aria-label={`${d.nick}${d.me ? " (ty)" : ""}${d.status ? `, ${d.status}` : ""}${d.badge ? `, ${square ? "punkty w turnieju" : "punkty wieczoru"}: ${d.badge}` : ""}${d.score !== undefined ? `, wynik: ${d.score}` : ""}`}
          // Rozłączony ma przerywany obrys zamiast pierścienia: samo przygaszenie znaczy „czyta zasady”.
          className={`relative grid size-9 place-items-center rounded-full ${d.connected ? "" : "border border-dashed border-fg-muted"} ${d.left ? "opacity-50" : ""}`}
          style={d.connected ? { background: `conic-gradient(${d.color} ${d.fraction * 100}%, var(--color-line) 0)` } : undefined}
        >
          <span key={d.hop} className={`grid size-8 place-items-center rounded-full bg-bg ${d.hop ? "animate-[dot-hop_0.35s_ease-out]" : ""}`} aria-hidden>
            <span
              className={`grid size-7 place-items-center rounded-full leading-none font-semibold ${d.label.length > 1 ? "text-[11px]" : "text-sm"} ${d.reading || !d.connected ? "bg-bg" : "text-bg"}`}
              // Czyta zasady albo rozłączony: puste kółko z literą w swoim kolorze na `bg` (fiolet 5,6:1). Bez przejścia, bo w połowie litera zlewa się z tłem.
              style={d.reading || !d.connected ? { color: d.color } : { backgroundColor: d.color }}
            >
              {d.label}
            </span>
          </span>
          {d.me && <span className="absolute top-full left-1/2 mt-0.5 h-0.5 w-3 -translate-x-1/2 rounded-full" style={{ backgroundColor: d.color }} aria-hidden />}
          {d.badge > 0 && (
            // Klucz z wyniku: po wygranej liczba montuje się od nowa i wskakuje.
            <span
              key={d.badge}
              className={`absolute -top-1 -right-1 grid h-4 min-w-4 place-items-center border border-line bg-surface px-0.5 font-mono text-[10px] leading-none text-fg tabular-nums ${square ? "rounded-sm" : "rounded-full"} ${d.plus ? "animate-[stone-pop_0.35s_ease-out]" : ""}`}
              aria-hidden
            >
              {d.badge}
            </span>
          )}
          {d.score !== undefined && (
            <span className="absolute -right-1 -bottom-1 grid h-4 min-w-4 place-items-center rounded-full border border-line bg-surface px-0.5 font-mono text-[10px] leading-none text-fg tabular-nums" aria-hidden>
              {/* Ujemny wynik (kara w Licytacji) z typograficznym minusem, jak w całej grze. */}
              {d.score < 0 ? `−${-d.score}` : d.score}
            </span>
          )}
          {d.plus && (
            <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 animate-[float-up_1.6s_ease-out_forwards] font-mono tabular-nums text-sm" style={{ color: d.color }} aria-hidden>
              +1
            </span>
          )}
        </span>
  ));
  // Po partii z bohaterem listy nie ma czym rozwinąć: same oznaczenia graczy, bez przycisku.
  if (!onToggle) return <div className={row}>{body}</div>;
  return (
    <button type="button" className={`tap ${row}`} aria-expanded={open} aria-label={open ? "Zwiń graczy" : "Pokaż graczy"} onClick={onToggle}>
      {body}
    </button>
  );
}

type LiveProps = {
  store: LiveStore;
  def: Parameters<typeof liveDots>[0];
  /** `null` poza pomiarem: kropki bez wartości na żywo. */
  room: Parameters<typeof liveDots>[1] | null;
  progressOf: Parameters<typeof liveDots>[3];
};

/** Kropki z wartościami na żywo. Czytają magazyn same, więc nowa wiadomość nie renderuje gry. */
export function LiveGameDots({ store, reactions, def, room, progressOf, dots, ...rest }: LiveProps & { reactions: ReactionStore } & Parameters<typeof GameDots>[0]) {
  const live = useSyncExternalStore(store.subscribe, store.get);
  const floating = useSyncExternalStore(reactions.subscribe, reactions.get);
  const rows = room ? liveDots(def, room, live, progressOf) : [];
  const merged = dots.map((d) => {
    const row = rows.find((r) => r.id === d.id);
    return { ...d, fraction: row?.fraction ?? d.fraction, score: row?.score ?? d.score, hop: floating.findLast((r) => r.id === d.id)?.key };
  });
  return <GameDots dots={merged} {...rest} />;
}

/** Emotki w polach 48 px: komplet sześciu mieści się w 360 px. Nazwy tylko dla czytników ekranu. */
const REACTION_NAMES = ["Śmiech", "Czaszka", "Płacz", "Złość", "Brawa", "Kupa"];
const ALL_REACTIONS = REACTIONS.map((_, i) => i);
export function ReactionBar({ onReact, picks = ALL_REACTIONS, className = "", ref }: { ref?: Ref<HTMLDivElement>; onReact: (index: number) => void; picks?: number[]; className?: string }) {
  return (
    <div ref={ref} className={`flex justify-center gap-1 ${className}`} role="group" aria-label="Reakcje">
      {picks.map((i) => (
        <button key={i} type="button" className="grid size-12 place-items-center rounded-icon bg-surface text-2xl leading-none transition-transform duration-100 active:scale-90 active:after:absolute active:after:-inset-[6%] active:after:content-['']" aria-label={REACTION_NAMES[i]} onClick={() => onReact(i)}>
          {REACTIONS[i]}
        </button>
      ))}
    </div>
  );
}

/** Pasek wisi pod ikoną; gdy na prawo od niej stoją kropki, wystawałby za lewą krawędź, więc zostaje na ekranie. Obrócona plansza Kampus Tour ma dość miejsca. */
function keepOnScreen(bar: HTMLDivElement | null) {
  if (!bar || bar.closest(".landscape")) return;
  const { left } = bar.getBoundingClientRect();
  if (left < 8) bar.style.translate = `${8 - left}px`;
}

/** Pasek zamyka się sam po tylu ms od ostatniej emotki. */
const BAR_IDLE_MS = 4000;

/**
 * Ekran partii nie ma miejsca na pasek: jeden przycisk, a pasek otwiera się nad planszą i niczego nie przesuwa.
 * Zostaje otwarty na serię emotek; zamyka go przycisk, dotknięcie obok albo bezczynność.
 * `quick`: po ważnej chwili w tym samym miejscu same pojawiają się trzy pasujące emotki.
 */
export function ReactionToggle({ onReact, quick }: { onReact: (index: number) => void; quick: QuickStore }) {
  const [open, setOpen] = useState(false);
  const [taps, setTaps] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const picks = useSyncExternalStore(quick.subscribe, quick.get, quick.get);
  useEffect(() => {
    if (!open) return;
    // Kto przechodzi po emotkach klawiaturą, nie traci paska spod fokusu (L-08).
    const timer = setInterval(() => box.current?.querySelector("[role=group] :focus-visible") || setOpen(false), BAR_IDLE_MS);
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      box.current?.querySelector("button")?.focus();
    };
    document.addEventListener("keydown", escape);
    return () => {
      clearInterval(timer);
      document.removeEventListener("keydown", escape);
    };
  }, [open, taps]);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  const tap = (i: number) => {
    onReact(i);
    setTaps((n) => n + 1);
    quick.keep();
  };
  return (
    <div ref={box} className="relative -my-3 ml-auto">
      <button
        type="button"
        className="btn-icon"
        aria-expanded={open}
        aria-label={open ? "Zwiń reakcje" : "Pokaż reakcje"}
        onClick={() => {
          quick.hide();
          setOpen(!open);
        }}
      >
        <Smiley size={24} aria-hidden />
      </button>
      {(open || picks) && <ReactionBar key={open ? "all" : "quick"} ref={keepOnScreen} picks={open ? undefined : picks!} className="absolute top-full right-0 z-40 rounded-btn bg-raised p-1" onReact={tap} />}
    </div>
  );
}

/** Tory emotek w % szerokości: trzy kolejne nie wchodzą na siebie. */
const LANES = [50, 20, 80, 35, 65];
/** Wspólny śmiech: miejsce (% ekranu), rozmiar w px i opóźnienie w ms; pierwsza, największa, stoi na środku. */
const BURST = [
  [50, 46, 128, 0], [20, 26, 56, 60], [80, 24, 64, 120], [14, 56, 64, 180], [86, 54, 56, 80], [32, 74, 64, 140], [70, 76, 56, 200], [50, 14, 48, 160], [50, 86, 48, 240],
];

/** Reakcje wszystkich nad planszą: duża emotka z nickiem w kolorze nadawcy, bez dotyku i poza układem. Pomiar w mini-grze wstrzymuje je magazyn. */
export function ReactionLayer({ store, nick, color, landscape = false }: { store: ReactionStore; nick: (id: string) => string; color: (id: string) => string | undefined; landscape?: boolean }) {
  const floating = useSyncExternalStore(store.subscribe, store.get, store.get);
  const burst = useSyncExternalStore(store.subscribe, store.getBurst, store.getBurst);
  useEffect(() => {
    if (burst) navigator.vibrate?.(VIBRATE.laugh);
  }, [burst]);
  const layer = (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden" aria-hidden>
      {floating.map((r) => (
        <span key={r.key} className="absolute bottom-[22%] flex -translate-x-1/2 animate-[reaction-float_2.5s_ease-out_forwards] flex-col items-center gap-1" style={{ left: `${LANES[r.key % LANES.length]}%` }}>
          <span className="text-[64px] leading-none">{REACTIONS[r.index]}</span>
          <span className="max-w-24 truncate rounded-full bg-raised px-2 py-0.5 text-xs font-semibold" style={{ color: color(r.id) }}>
            {nick(r.id)}
          </span>
        </span>
      ))}
      {burst && BURST.map(([x, y, size, delay], i) => (
        <span
          key={`${burst.key}:${i}`}
          className="absolute -translate-1/2 animate-[reaction-burst_1.3s_ease-out_both] leading-none"
          style={{ left: `${x}%`, top: `${y}%`, fontSize: size, animationDelay: `${delay}ms` }}
        >
          {REACTIONS[burst.index]}
        </span>
      ))}
    </div>
  );
  // Kampus Tour w pionie jest obrócony: warstwa obraca się razem z nim.
  return landscape ? <div className="landscape pointer-events-none z-50">{layer}</div> : layer;
}

/** Gracze na żywo u tego, kto skończył, i u obserwatora: zamiast samego czekania. */
export function LiveBoard({ store, def, room, progressOf, nick, color, me }: LiveProps & { nick: (id: string) => string; color: (id: string) => string | undefined; me: string }) {
  const live = useSyncExternalStore(store.subscribe, store.get);
  if (!room) return null;
  const rows = [...liveDots(def, room, live, progressOf)].sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  return (
    <ul className="tile flex flex-col gap-1.5 p-3" aria-label="Wyniki na żywo">
      {rows.map((r) => (
        <li key={r.id} className="flex items-center gap-2 text-sm">
          <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color(r.id) }} aria-hidden />
          <span className="min-w-0 flex-1 truncate">{nick(r.id)}{r.id === me && " (ty)"}</span>
          <span className="text-xs text-fg-muted">{r.done ? "skończył" : "gra"}</span>
          <span className="w-8 text-right font-mono font-semibold tabular-nums">{r.score}</span>
        </li>
      ))}
    </ul>
  );
}

/** Wspólny komunikat o ważnej chwili, w kolorze gracza, którego dotyczy. Nieklikalny i poza układem: nie zjada dotknięć ani nie przesuwa gry. */
export function Moment({ store, color }: { store: MomentStore; color: (id: string) => string | undefined }) {
  const moment = useSyncExternalStore(store.subscribe, store.get);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(var(--top)-0.75rem)] z-50 flex justify-center px-4" role="status">
      {moment && (
        <span key={moment.id} className="animate-[moment-in_1.2s_ease-out_forwards] rounded-icon bg-raised px-4 py-1.5 text-sm font-semibold" style={{ color: color(moment.playerId), animationDuration: moment.ms ? `${moment.ms}ms` : undefined }}>
          {moment.text}
        </span>
      )}
    </div>
  );
}

/** Miejsce w bohaterze na linię najlepszej rundy z gry; poza ekranem po partii (np. „Rekordy”) brak, więc linii nie ma. */
export const HeroSlot = createContext<HTMLElement | null>(null);

/**
 * Bohater po partii: tytuł i po wierszu na gracza. `reveal`: miejsca widać od razu jako puste pola, wiersze wchodzą w nie od ostatniego co 0,6 s (razem najwyżej około 2 s, `revealDelay`), tytuł na końcu;
 * dotknięcie gdziekolwiek kończy pokaz, a przyciski działają przez cały czas. `rowsOnly`: same wiersze pod cudzym tytułem (Kampus Tour).
 */
/** `pop`: chwila nagrody (nowy rekord, awans): mój wynik w wierszu dostaje `record-pop` w moim kolorze. `badge`: rekord przy moim nicku. */
export function ResultHero({ hero, winner, me, nick, color, reveal = false, rowsOnly = false, onDone, slot, pop = false, badge = null, burst = false }: {
  hero: Hero;
  winner?: string;
  me: string;
  nick: (id: string) => string;
  color: (id: string) => string | undefined;
  reveal?: boolean;
  rowsOnly?: boolean;
  onDone?: () => void;
  slot?: Ref<HTMLDivElement>;
  pop?: boolean;
  badge?: RecordBadge | null;
  /** Finał serii: konfetti w kolorze mistrza, gdy pojawia się tytuł. */
  burst?: boolean;
}) {
  const count = hero.rows.length;
  const animated = reveal && !rowsOnly;
  const [shown, setShown] = useState(animated ? 1 : count);
  // Pop tylko dla wierszy z pokazu: dotknięcie stawia resztę od razu.
  const [rowPop, setRowPop] = useState(animated);
  useEffect(() => {
    if (!animated) return;
    if (shown >= count) return onDone?.();
    const timer = setTimeout(() => setShown((n) => n + 1), revealDelay(count, shown));
    const finish = () => {
      setRowPop(false);
      setShown(count);
    };
    window.addEventListener("pointerdown", finish);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", finish);
    };
    // `animated` i `onDone` z chwili montażu: rodzic gasi `reveal` właśnie przez `onDone`.
  }, [shown, count]);

  const visible = new Set(revealOrder(hero.rows).slice(0, shown).map((r) => r.id));
  // Tytuł na końcu odsłony; podbicie wyniku dopiero wtedy, bo wiersz zwycięzcy był do tej chwili niewidoczny.
  const titleShown = shown >= count;
  const list = count > 0 && (
    <ol className={`flex flex-col overflow-x-clip ${rowsOnly ? "gap-1 text-sm" : "gap-1"}`}>
      {hero.rows.map((r) => {
        // DESIGN §3.5: zwycięzca to wielki wiersz w swoim kolorze (tekst `bg`), mój wiersz ma obrys w moim kolorze.
        // W trakcie odsłony czekające miejsce to puste pole z samym numerem, a wiersz wchodzi w nie bez przesuwania reszty (L-40).
        const seen = visible.has(r.id);
        const big = !rowsOnly && r.id === winner;
        const win = big && seen;
        const mine = !rowsOnly && !win && seen && r.id === me;
        const muted = win ? "" : "text-fg-muted";
        const wide = r.id === me && !!r.gap;
        // Nick w jednej linii (pełny w `title`), „(ty)” zostaje widoczne; u zwycięzcy, który to ja, „(ty)” powtarzałoby „Wygrywasz!” (22-12).
        const name = (
          <span className={`flex min-w-0 items-baseline ${wide ? "flex-1" : ""} ${r.place === 1 && !win ? "font-semibold" : ""}`}>
            <span className="min-w-0 truncate" title={nick(r.id)}>{nick(r.id)}</span>
            {r.id === me && !win && <span className="shrink-0 font-normal whitespace-pre text-fg-muted"> (ty)</span>}
          </span>
        );
        const score = r.score && (
          <span
            className={`shrink-0 font-mono tabular-nums ${win ? "text-xl" : r.place === 1 ? "font-semibold" : ""} ${pop && titleShown && r.id === me ? "inline-block animate-[record-pop_0.6s_ease-out]" : ""}`}
            style={{ "--glow": color(r.id) } as CSSProperties}
          >
            {r.score}
          </span>
        );
        const mark = badge && titleShown && r.id === me && (
          <span className={`flex shrink-0 items-center gap-1 text-xs font-bold ${win ? "" : "text-success"}`}>
            <Sparkle size={12} weight="fill" className="shrink-0" aria-hidden />
            {BADGE_TEXT[badge]}
          </span>
        );
        // Druga linia tylko po prawej: numer i kropka trzymają się linii nicku. Puste pole stoi jak inne, żeby nie zdradzić mojego miejsca.
        const lined = seen && wide && !mark && !rowsOnly;
        const under = r.gap ? <Gap text={r.gap.replace(/^o /, "")} mine={r.id === me} /> : r.note && <span className={`text-xs font-normal ${muted}`}>{r.note}</span>;
        return (
          <li
            key={r.id}
            className={`flex items-center ${rowsOnly ? "gap-3" : big ? "min-h-16 gap-2.5 rounded-tile px-3.5" : "min-h-11 gap-2.5 rounded-chip px-3.5"} ${win ? `text-xl font-extrabold text-bg ${rowPop ? "animate-[winner-in_0.45s_var(--ease-settle)]" : ""}` : ""} ${seen ? "" : "bg-surface"}`}
            style={win ? { backgroundColor: color(r.id) } : mine ? { boxShadow: `inset 0 0 0 1.5px ${color(r.id)}` } : undefined}
          >
            <span className={`w-5 shrink-0 font-mono tabular-nums ${rowsOnly ? "" : "text-[13px] font-normal"} ${lined ? "mt-1 self-start" : ""} ${muted}`}>{r.place}.</span>
            <span data-row className={`flex min-w-0 flex-1 items-center gap-2.5 ${seen ? (rowPop && !win ? "animate-[row-in_0.22s_var(--ease-settle)]" : "") : "invisible"}`}>
              {!win && <span className={`size-2.5 shrink-0 rounded-full ${lined ? "mt-1.75 self-start" : ""}`} style={{ backgroundColor: color(r.id) }} aria-hidden />}
              {wide ? (
                // Druga linia ma całą szerokość wiersza, więc długa różnica nie ucina nicku.
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex items-baseline gap-2">
                    {name}
                    {score}
                  </span>
                  <span className="flex items-center justify-between gap-2 text-xs">
                    {mark}
                    {under}
                  </span>
                </span>
              ) : (
                <>
                  <span className="flex min-w-0 flex-1 flex-col">
                    {name}
                    {mark}
                  </span>
                  {score && (
                    <span className="flex shrink-0 flex-col items-end">
                      {score}
                      {under}
                    </span>
                  )}
                </>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
  if (rowsOnly) return list || null;

  return (
    <section aria-label="Wynik partii" className="flex flex-col gap-3">
      {/* Największy tekst po partii; podbicie tylko u zwycięzcy, jak dotąd w nagłówku. W trakcie odsłony w jego miejscu stoi spokojny podpis. */}
      <div className="relative grid *:col-start-1 *:row-start-1">
        <h1
          className={`origin-left px-1 text-3xl font-extrabold tracking-[-0.03em] break-words ${titleShown ? (winner === me ? "animate-[title-pop_0.5s_cubic-bezier(0.2,0.8,0.4,1)]" : "") : "invisible"}`}
          style={winner ? { color: color(winner) } : undefined}
        >
          {hero.title}
        </h1>
        {burst && titleShown && winner && <Confetti color={color(winner) ?? "var(--color-accent)"} />}
        {!titleShown && (
          <p className="px-1 text-3xl font-extrabold tracking-[-0.03em] text-fg-muted">
            Wyniki · <span className="font-mono text-2xl tabular-nums">{shown}</span> z <span className="font-mono text-2xl tabular-nums">{count}</span>
          </p>
        )}
      </div>
      {list}
      {slot && <div ref={slot} className={`px-1 text-sm text-fg-muted empty:hidden ${titleShown ? "" : "invisible"}`} />}
    </section>
  );
}

/** Różnica do osoby wyżej: u mnie nazwana, bo przy kilku miejscach sama liczba nie mówi, do kogo (L-45). */
function Gap({ text, mine }: { text: string; mine: boolean }) {
  if (mine) return <span className="ml-auto min-w-0 truncate font-normal text-fg-muted">Do miejsca wyżej · {text}</span>;
  return (
    <span className="flex items-center gap-1 font-mono text-xs font-normal text-fg-muted tabular-nums">
      <ArrowUp size={11} weight="bold" aria-hidden />
      <span className="sr-only">Do miejsca wyżej: </span>
      {text}
    </span>
  );
}

/**
 * Własny ekran gry pod „Szczegółami”. Zawsze ten sam element, także w trakcie partii (bez pudełka, `contents`):
 * `<details>` tylko po partii przemontowałby grę w chwili końca i zgubił wibrację szkody z ostatniego ruchu.
 */
/** `pop`: chwila nagrody w solo, gdzie bohaterem jest pierwszy element ekranu gry (kafel wyniku), w kolorze `glow`. */
export function ResultDetails({ collapsible, label = "Szczegóły", children, pop = false, glow }: { collapsible: boolean; label?: string; children: ReactNode; pop?: boolean; glow?: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!collapsible) setOpen(false);
  }, [collapsible]);
  return (
    <>
      {collapsible && (
        <button type="button" className="tap -ml-2 flex min-h-12 items-center gap-1.5 self-start px-2 text-sm text-fg-muted" aria-expanded={open} onClick={() => setOpen(!open)}>
          <CaretDown size={16} weight="bold" className={`transition-transform duration-180 ${open ? "rotate-180" : ""}`} aria-hidden />
          {label}
        </button>
      )}
      <div
        className={collapsible && !open ? "hidden" : pop ? "contents [&>:first-child]:animate-[record-pop_0.6s_ease-out]" : "contents"}
        style={pop ? ({ "--glow": glow } as CSSProperties) : undefined}
      >
        {children}
      </div>
    </>
  );
}

/** Wyniki mini-gry: wiersz na gracza, w kolejności rankingu po końcu partii. */
export function Scores({ rows }: { rows: { id: string; nick: string; color?: string; me: boolean; score: string | null; detail?: ReactNode }[] }) {
  return (
    <ol className="tile flex flex-col gap-1 p-4">
      {rows.map((r) => (
        <li key={r.id} className="flex items-center gap-3">
          <span className="size-2.5 rounded-full" style={{ backgroundColor: r.color }} aria-hidden />
          <span className="flex-1">
            {r.nick}
            {r.me && <span className="text-fg-muted"> (ty)</span>}
          </span>
          {r.detail}
          <span className={`text-right font-mono tabular-nums ${r.score === null ? "text-fg-muted" : ""}`}>{r.score ?? "gra…"}</span>
        </li>
      ))}
    </ol>
  );
}

/** Komórka `ScoreTable`: `span` łączy kolumny (np. „brak trafień”), `muted` to tekst zamiast liczby, `warn` barwi liczbę (błędy). */
export interface ScoreCell {
  value: ReactNode;
  span?: number;
  muted?: boolean;
  warn?: boolean;
}

/**
 * Drugi wspólny wzorzec wyników (obok `Scores`): gracz i kilka kolumn liczb, gdy jedna liczba nie wystarcza
 * (quizy, Dziesiątki, Stój!, Refleks). Puchar u zwycięzcy, miejsca z remisami po końcu (`ranked`), „(ty)”, „gra…” dla grających.
 */
export function ScoreTable({
  heads,
  rows,
  winner,
  ranked = false,
  note,
  children,
}: {
  heads: ReactNode[];
  /** `cells: null` = gracz jeszcze gra. */
  rows: { id: string; nick: string; color?: string; me: boolean; place?: number; cells: ScoreCell[] | null }[];
  winner?: string;
  ranked?: boolean;
  note?: ReactNode;
  /** Szczegół pod tabelą, np. wykres reakcji w Refleksie. */
  children?: ReactNode;
}) {
  // Jeden grający: jedna duża liczba bez nicku i miejsca, reszta kolumn drobną linią, a wykres i objaśnienie zwinięte (L-41).
  const only = rows.length === 1 ? rows[0].cells : null;
  if (only) {
    const [main, ...rest] = only;
    const after = heads.slice(main.span ?? 1);
    return (
      <section className="tile flex flex-col items-center gap-1 p-5">
        <span className="label">{heads[0]}</span>
        <span className={main.muted ? "text-2xl font-semibold text-fg-muted" : "font-mono text-5xl leading-tight font-semibold tabular-nums"}>{main.value}</span>
        {rest.length > 0 && (
          <p className="flex flex-wrap justify-center gap-x-3 text-sm text-fg-muted">
            {rest.map((c, i) => (
              <span key={i}>
                {after[i]}: <span className={`font-mono tabular-nums ${c.warn ? "text-warning-text" : "text-fg"}`}>{c.value}</span>
              </span>
            ))}
          </p>
        )}
        {(children || note) && (
          <details className="group w-full">
            <summary className="tap flex min-h-12 cursor-pointer list-none items-center justify-center gap-1.5 text-sm text-fg-muted [&::-webkit-details-marker]:hidden">
              <CaretDown size={16} weight="bold" className="transition-transform duration-180 group-open:rotate-180" aria-hidden />
              {children ? "Przebieg" : "Jak liczony jest wynik"}
            </summary>
            {children}
            {note && <p className="text-sm text-fg-muted">{note}</p>}
          </details>
        )}
      </section>
    );
  }
  return (
    <section className="tile flex flex-col gap-3 p-4">
      <table className="w-full border-separate border-spacing-y-1 whitespace-nowrap tabular-nums">
        <thead>
          <tr className="label text-right">
            <th className="w-full px-2 text-left font-normal">Gracz</th>
            {heads.map((head, i) => (
              <th key={i} className="px-1.5 font-normal">
                {head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.id}
              className={`text-right font-mono tabular-nums text-sm ${r.id === winner ? "font-semibold" : ""}`}
              style={r.id === winner ? { backgroundColor: `color-mix(in srgb, ${r.color} 16%, transparent)` } : undefined}
            >
              <td className="max-w-0 rounded-l-chip px-2 py-1.5 text-left font-sans text-base">
                <span className="flex items-center gap-2">
                  {r.id === winner ? (
                    <Trophy size={16} weight="fill" color={r.color} className="w-5 shrink-0" aria-label="Zwycięzca" />
                  ) : ranked && r.place !== undefined ? (
                    <span className="w-5 shrink-0 font-mono tabular-nums" style={{ color: r.color }}>
                      {r.place}.
                    </span>
                  ) : (
                    <span className="mx-[5px] size-2.5 shrink-0 rounded-full" style={{ backgroundColor: r.color }} aria-hidden />
                  )}
                  {/* Nick się zawija, nie ucina: kolumny liczb zostawiają mu mało miejsca. */}
                  <span className="min-w-0 whitespace-normal break-words">
                    {r.nick}
                    {r.me && <span className="text-fg-muted"> (ty)</span>}
                  </span>
                </span>
              </td>
              {r.cells === null ? (
                <td colSpan={heads.length} className="rounded-r-chip px-2 font-sans text-fg-muted">
                  gra…
                </td>
              ) : (
                r.cells.map((c, i) => (
                  <td
                    key={i}
                    colSpan={c.span}
                    className={`${i === r.cells!.length - 1 ? "rounded-r-chip pr-2 pl-1.5" : "px-1.5"} ${c.muted ? "font-sans text-fg-muted" : ""} ${c.warn ? "text-warning-text" : ""}`}
                  >
                    {c.value}
                  </td>
                ))
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {children}
      {note && <p className="text-sm text-fg-muted">{note}</p>}
    </section>
  );
}

/** Statystyki nad planszą mini-gry: osobny kafel na każdą liczbę z podpisem; `warn` (kara, błędy) dostaje ikonę X i `warning-text`. */
export function Stats({ items }: { items: { label: string; value: ReactNode; warn?: boolean }[] }) {
  return (
    <dl className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((item) => (
        <div key={item.label} className="min-w-0 rounded-chip bg-surface px-2.5 py-2">
          <dt className="truncate text-[11px] font-semibold text-fg-muted">{item.label}</dt>
          <dd className={`mt-0.5 flex items-center gap-1 font-mono text-lg leading-tight font-bold tabular-nums ${item.warn ? "text-warning-text" : ""}`}>
            {item.warn && <X size={16} weight="bold" aria-hidden />}
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** „12,3”: jedno miejsce po przecinku, z przecinkiem. */
/** Krok odświeżania pasków czasu; przejście szerokości trwa tyle samo, więc pasek jedzie płynnie i liniowo. */
export const TICK_MS = 250;

/**
 * Pasek czasu liczony z zegara od zamontowania: działa przy prefers-reduced-motion (wtedy skacze co krok) i po powrocie do karty.
 * `fill` rośnie od zera, bez niego maleje. Kolor z `color` albo z klasy `bar`.
 */
export function TimeBar({ ms, fill = false, color, bar = "" }: { ms: number; fill?: boolean; color?: string; bar?: string }) {
  const [start] = useState(() => performance.now());
  const [now, setNow] = useState(start);
  useEffect(() => {
    const id = setInterval(() => setNow(performance.now()), TICK_MS);
    return () => clearInterval(id);
  }, []);
  const done = Math.min(1, (now - start) / ms);
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
      <div className={`h-full transition-[width] duration-250 ease-linear ${bar}`} style={{ width: `${(fill ? done : 1 - done) * 100}%`, backgroundColor: color }} />
    </div>
  );
}

/** Liczba z przecinkiem dziesiętnym i typograficznym minusem; zaokrąglone do zera nie dostaje znaku („0,0”, nie „−0,0”). */
/** „do minuty”, „do 3 minut”: limit całej partii mini-gry w punkcie `time` ekranu Intro. */
export const upTo = (seconds: number) => (seconds === 60 ? "do minuty" : seconds % 60 ? `do ${seconds} s` : `do ${seconds / 60} minut`);

export function decimal(n: number, digits: number): string {
  const text = Math.abs(n).toFixed(digits).replace(".", ",");
  return n < 0 && Number(text.replace(",", ".")) !== 0 ? `−${text}` : text;
}

export const tenth = (n: number) => decimal(n, 1);

/** Kolor według celności błędu: do `perfect` zielony, powyżej `close` ostrzegawczy. */
export const grade = (d: number, perfect: number, close: number) =>
  d <= perfect ? { text: "text-success", stroke: "stroke-success" } : d <= close ? { text: "", stroke: "stroke-fg" } : { text: "text-warning-text", stroke: "stroke-warning-text" };

/** „Najlepsza runda: Ola, Gdańsk, 4 km”; null, gdy gra nie ma błędów do porównania (`best`) albo najlepszej chwili nie ma jednej. */
export function bestRoundLine({ rows, heads, labels, unit, shortUnit, format, best = true }: {
  rows: { id: string; nick: string; errors: number[] }[];
  heads: ReactNode[];
  labels?: string[];
  unit: string;
  shortUnit?: string;
  format: (d: number, round: number, row: string) => ReactNode;
  best?: boolean;
}) {
  const top = best ? bestRound(rows) : null;
  if (!top) return null;
  const head = heads[top.round];
  const name = labels?.[top.round] ?? (typeof head === "number" ? `runda ${head}` : head);
  const cell = format(top.error, top.round, top.id);
  const value = typeof cell === "string" || typeof cell === "number" ? cell : top.error;
  const short = shortUnit ?? unit;
  const nick = rows.find((r) => r.id === top.id)!.nick;
  return `Najlepsza runda: ${nick}, ${name}, ${value}${short === "%" || !short ? short : ` ${short}`}`;
}

/**
 * Tabela rund po mini-grze „na oko”: rundy w kolumnach, gracze w wierszach, w komórce błąd rundy (mniej lepiej).
 * Jedyny najmniejszy błąd w rundzie ma gwiazdkę i tło w kolorze gracza; przy remisie albo jednym graczu nikt.
 */
export function RoundTable({
  heads,
  rows,
  perfect,
  close,
  unit,
  format = tenth,
  legend,
  children,
  goal,
  tone,
  caption,
  labels,
  shortUnit,
  best = true,
}: {
  heads: ReactNode[];
  /** Pusta lista `errors` = gracz nie odpowiedział (limit czasu). `score` (opcjonalny) stoi w wierszu gracza; `null` = gra…. */
  rows: { id: string; nick: string; color?: string; me: boolean; errors: number[]; score?: string | null }[];
  perfect: number;
  close: number;
  /** Czego dotyczy liczba, np. „% tortu”. */
  unit: string;
  /** Zapis błędu w komórce (np. ze znakiem kierunku); domyślnie jedno miejsce po przecinku. */
  format?: (d: number, round: number, row: string) => ReactNode;
  /** Tekst progów pod tabelą; domyślnie progi w procentach. */
  legend?: ReactNode;
  /** Dopisek między tabelą a legendą, np. lista miast w Mapie. */
  children?: ReactNode;
  /** Wiersz celów pod nagłówkami (prawdziwe wartości rund), np. „Cel” w Przytrzymaj. */
  goal?: { label: ReactNode; values: ReactNode[] };
  /** Własny kolor komórki zamiast progów; wyłącza wyróżnienie najlepszego w rundzie (Balon: stuknięcia, nie błąd). */
  tone?: (d: number, round: number) => { className: string; label?: string };
  /** Własny podpis pod tabelą zamiast opisu błędu i progów. */
  caption?: ReactNode;
  /** Nazwy rund do linii najlepszej rundy (miasta w Mapie). */
  labels?: string[];
  /** Jednostka w linii najlepszej rundy, gdy `unit` to cały opis („% tortu do przełożenia”); pusta, gdy zapis komórki ma ją już w sobie. */
  shortUnit?: string;
  /** false: bez linii najlepszej rundy (Balon: stuknięcia, nie błąd; Przytrzymaj: cisza pomiaru). */
  best?: boolean;
}) {
  const slot = useContext(HeroSlot);
  const line = slot && bestRoundLine({ rows, heads, labels, unit, shortUnit, format, best });
  const played = rows.filter((r) => r.errors.length);
  const bestIn = (round: number) => {
    const sorted = [...played].sort((a, b) => a.errors[round] - b.errors[round]);
    return !tone && sorted.length > 1 && sorted[0].errors[round] < sorted[1].errors[round] ? sorted[0].id : null;
  };
  return (
    <section className="tile flex flex-col gap-2 p-3">
      {line && slot && createPortal(<p>{line}</p>, slot)}
      {/* Role tabeli na siatce: czytnik wiąże liczbę z graczem i rundą, a wiersze (`contents`) nie zmieniają układu (L-49). */}
      <div role="table" aria-label="Wyniki rund" className="grid gap-1 text-center font-mono text-xs tabular-nums" style={{ gridTemplateColumns: `repeat(${heads.length}, minmax(0, 1fr))` }}>
        <div role="row" className="contents">
          <span role="columnheader" className="sr-only">Gracz</span>
          {heads.map((head, i) => (
            <span key={i} role="columnheader" className="text-fg-muted">
              {typeof head === "number" && <span className="sr-only">Runda </span>}
              {head}
            </span>
          ))}
        </div>
        {goal && (
          <div role="row" className="contents">
            <span role="rowheader" className="col-span-full text-left font-sans text-sm text-fg-muted">{goal.label}</span>
            {goal.values.map((v, i) => (
              <span key={i} role="cell" className="rounded-card border border-line py-1 text-fg-muted">
                {v}
              </span>
            ))}
          </div>
        )}
        {rows.map((r) => (
          <div key={r.id} role="row" className="contents">
            <span role="rowheader" className="col-span-full mt-1 flex items-center gap-2 text-left font-sans text-sm">
              <span className="size-2 rounded-full" style={{ backgroundColor: r.color }} aria-hidden />
              {r.nick}
              {r.me && <span className="text-fg-muted">(ty)</span>}
              {/* Z wynikiem w wierszu puste rundy mogą być po prostu ukryte (rywal w trakcie), więc bez dopisku. */}
              {!r.errors.length && r.score === undefined && <span className="text-fg-muted">bez odpowiedzi</span>}
              {r.score !== undefined && (
                <span className={`ml-auto font-mono tabular-nums ${r.score === null ? "text-fg-muted" : "font-semibold"}`}>{r.score ?? "gra…"}</span>
              )}
            </span>
            {r.errors.map((d, i) => {
              const own = tone?.(d, i);
              const top = bestIn(i) === r.id;
              return (
                <span
                  role="cell"
                  key={i}
                  aria-label={own?.label}
                  className={`relative rounded-card border py-1 ${own ? own.className : `${grade(d, perfect, close).text} ${d <= perfect ? "font-semibold" : ""}`} ${top ? "" : "border-line"}`}
                  style={top ? { borderColor: r.color, backgroundColor: `color-mix(in srgb, ${r.color} 28%, transparent)` } : undefined}
                >
                  {format(d, i, r.id)}
                  {top && (
                    <>
                      <Star size={10} weight="fill" className="absolute -top-1 -right-0.5" color={r.color} aria-hidden />
                      <span className="sr-only">, najlepszy w rundzie</span>
                    </>
                  )}
                </span>
              );
            })}
          </div>
        ))}
      </div>
      {children}
      <p className="text-xs text-fg-muted">
        {caption ?? (
          <>
            Błąd w każdej rundzie ({unit}){played.length > 1 && "; gwiazdka: najlepszy w rundzie"}. {legend ?? `Zielony: do ${perfect}%, czerwony: ponad ${close}%.`}
          </>
        )}
      </p>
    </section>
  );
}

/** Komórka rundy bez odpowiedzi po limicie czasu: mniejsze pismo, bo kolumna na 360 px mieści trzy cyfry. */
export const NO_ANSWER = <span className="font-sans text-[11px]">brak</span>;

/** Błędy wszystkich rund: brakująca po limicie czasu ma błąd `worst`; bez żadnej odpowiedzi lista zostaje pusta. */
export const withMissing = (errors: number[], rounds: number, worst: number) => (errors.length ? [...errors, ...Array<number>(rounds - errors.length).fill(worst)] : []);

/** Zdanie pod wynikiem, gdy limit czasu uciął partię: ilu rund zabrakło i ile każda kosztuje. */
export function TimeUp({ answered = 0, rounds, cost }: { answered?: number; rounds: number; cost: string }) {
  if (!answered || answered >= rounds) return null;
  return (
    <p className="text-sm text-fg-muted">
      Czas minął. Rundy bez odpowiedzi: {rounds - answered}, {cost}.
    </p>
  );
}

/** Długość z index.css (`--notch`, `--top`) w pikselach. */
export const cssPx = (name: "--notch" | "--top") => (typeof document === "undefined" ? 0 : parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0);

/** Ref dla `.top-bar`: znacznik `data-stuck`, dopóki pasek stoi przyklejony do góry okna. */
export function useStuck<T extends HTMLElement>() {
  const bar = useRef<T>(null);
  useEffect(() => {
    const check = () => bar.current?.toggleAttribute("data-stuck", scrollY > 0 && bar.current.getBoundingClientRect().top <= cssPx("--notch") + 0.5);
    check();
    addEventListener("scroll", check, { passive: true });
    return () => removeEventListener("scroll", check);
  }, []);
  return bar;
}

/** Wysokość tacy trafia do `scroll-padding-bottom`, żeby fokus i pole w edycji nie chowały się pod nią (L-04). */
function measureTray(tray: HTMLDivElement | null) {
  if (!tray) return;
  const root = document.documentElement.style;
  // `scroll-padding` działa dopiero przy zmianie fokusu: gdy klawiatura albo wyższa taca przykryje pole, w którym ktoś już pisze, wysuwamy je sami.
  const uncover = () => {
    const field = document.activeElement;
    if (!field?.matches("input:not([type=range]), textarea") || field.closest(".tray, dialog")) return;
    const seen = visualViewport?.scale === 1 ? visualViewport.offsetTop + visualViewport.height : innerHeight;
    const { top, bottom } = field.getBoundingClientRect();
    const hidden = bottom + 12 - Math.min(tray.getBoundingClientRect().top, seen);
    if (hidden > 0) scrollBy({ top: Math.max(0, Math.min(hidden, top - 8)), behavior: "instant" });
  };
  const size = new ResizeObserver(() => {
    root.setProperty("--tray", `${tray.offsetHeight}px`);
    uncover();
  });
  size.observe(tray);
  addEventListener("resize", uncover);
  visualViewport?.addEventListener("resize", uncover);
  return () => {
    size.disconnect();
    removeEventListener("resize", uncover);
    visualViewport?.removeEventListener("resize", uncover);
    root.removeProperty("--tray");
  };
}

/** Taca: stały dół ekranu z akcjami (`.tray`). Przy otwartej klawiaturze i długiej liście zostaje pod kciukiem; gdy akcji nie ma, mówi, na co czekamy. */
export function StickyBar({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div ref={measureTray} className={`tray -mx-4 flex items-center gap-2 ${className}`}>{children}</div>;
}

/** Notka w tacy, gdy akcji nie ma: na co czekamy (ikona klepsydry w akcencie, nicki pogrubione przez `<b>`). */
export function TrayNote({ children }: { children: ReactNode }) {
  return (
    <p className="flex min-h-13.5 w-full items-center justify-center gap-2 rounded-btn bg-raised px-3.5 text-center text-sm text-fg-muted [&_b]:text-fg" role="status">
      <Hourglass size={20} className="shrink-0 text-accent" aria-hidden />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

/** Po własnym „Dalej” między rundami: jeden nick, a przy kilku osobach sama liczba, żeby notka miała jedną linię (W08). */
export function WaitingNote({ nicks }: { nicks: string[] }) {
  return <TrayNote>{nicks.length === 1 ? <>Czekamy na: <b>{nicks[0]}</b></> : `Czekamy na ${plural(nicks.length, "osobę", "osoby", "osób")}`}</TrayNote>;
}

/** To, czego ekran instrukcji potrzebuje z pokoju; podaje `Game.tsx`, żeby nie przeciągać tego przez propsy każdej gry. */
export const IntroContext = createContext<{
  game: NonNullable<RoomView["game"]>;
  seated: boolean;
  me: string;
  myNick: string;
  myColor: string;
  others: { id: string; nick: string; color: string; began: boolean }[];
  begin: () => void;
  /** Rekord gry do pobicia, jedna linia pod punktami instrukcji. */
  record?: string;
} | null>(null);

/**
 * Ekran instrukcji mini-gry: podgląd, trzy punkty (czas, co zrobić, jak liczone są punkty) i „Start”.
 * Limit gry jeszcze nie tyka; serwer zamyka instrukcję po Start wszystkich albo po INTRO_SECONDS przy 2+ grających.
 * Rewanż solo pomija instrukcję na prośbę serwera, z tym samym zabezpieczeniem przed podwójnym startem.
 */
export function Intro({ time, task, score, preview, onStart }: { time: ReactNode; task: ReactNode; score: ReactNode; preview: ReactNode; onStart: () => void }) {
  const room = useContext(IntroContext);
  const live = room?.game.intro ?? false;
  const [resumed] = useState(!!room && !live);
  const stage = introStage({ seated: room?.seated ?? true, solo: !room || room.others.length === 0, began: room?.game.began.includes(room.me) ?? false, countdown: room?.game.countdown ?? false, intro: live, resumed });
  // Termin od chwili odebrania wiadomości, jak w liczniku tury.
  const { deadline, receivedAt } = useMemo(() => {
    const at = Date.now();
    return { deadline: live && room?.game.msLeft != null ? at + room.game.msLeft : null, receivedAt: at };
  }, [room?.game]);
  const [now, setNow] = useState(Date.now);
  const seen = useRef(live);
  const began = useRef(false);
  const started = useRef(false);

  const group = !!room && room.others.length > 0;

  function startGame() {
    if (started.current) return;
    started.current = true;
    if (group && room?.seated) navigator.vibrate?.(VIBRATE.go);
    onStart();
  }

  // „Gotowy” zgłasza się raz. Przy 2+ grających pomiar rusza dopiero po zamknięciu instrukcji przez serwer (po 3-2-1).
  function ready() {
    if (began.current) return;
    began.current = true;
    if (group) navigator.vibrate?.(VIBRATE.ready);
    room?.begin();
    if (!room || room.others.length === 0) startGame();
  }

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), stage === "countdown" ? 100 : 250);
    return () => clearInterval(id);
  }, [stage === "countdown"]);

  // Po odświeżeniu w trakcie partii instrukcja jest już zamknięta: wtedy nic nie rusza samo (gracz ma „Start”), tyka zwykły limit.
  useEffect(() => {
    if (room && autoStart(room.game)) ready();
    if (live) seen.current = true;
    else if (startsAfterClose({ seen: seen.current, intro: live })) startGame();
  }, [live, room?.game.skipIntro]);

  const seconds = secondsLeft({ deadline, now, receivedAt });
  // 3-2-1 stuka we wszystkich telefonach naraz; oglądający tylko patrzy.
  const beat = stage === "countdown" && room?.seated && seconds > 0 ? seconds : null;
  useEffect(() => {
    if (beat !== null) navigator.vibrate?.(VIBRATE.count);
  }, [beat]);
  const people = !room ? [] : [...room.others, ...(room.seated ? [{ id: room.me, nick: room.myNick, color: room.myColor, began: room.game.began.includes(room.me) }] : [])];
  // Pełny pokój: lista osób zajmuje do trzech linii, więc podgląd oddaje im miejsce (L-43).
  const crowd = people.length > 4;
  const readyCount = people.filter((p) => p.began).length;
  return (
    <>
      {/* W pokoju treść trzyma się góry: lista gotowości rośnie i maleje pod nią, więc nic nie skacze. */}
      <section className={`flex flex-col ${crowd ? "mb-auto gap-1" : group ? "mb-auto gap-2" : "my-auto gap-3.5"}`}>
        <div className={`relative overflow-hidden rounded-preview bg-surface ${crowd ? "h-20" : group ? "h-24" : "h-32"}`} aria-hidden>
          {/* Podglądy gier są rysowane na 128 px wysokości; niższa ramka je pomniejsza, zamiast przycinać. */}
          <div className="relative flex h-32 items-center justify-center overflow-hidden" style={group ? { zoom: crowd ? 0.625 : 0.75 } : undefined}>
            {preview}
          </div>
          {stage === "countdown" && (
            <div className="absolute inset-0 flex items-center justify-center bg-bg/85">
              <span key={seconds} className={`intro-count font-mono leading-none ${seconds > 2 ? "text-5xl" : seconds > 1 ? "text-6xl" : "text-7xl"} font-bold text-accent tabular-nums`}>
                {seconds}
              </span>
            </div>
          )}
        </div>
        <ul className="flex flex-col">
          {(
            [
              [Timer, time],
              [HandTap, task],
              [Trophy, score],
            ] as const
          ).map(([PointIcon, text], i) => (
            <li key={i} className="flex min-h-13 items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-chip bg-raised" aria-hidden>
                <PointIcon size={20} />
              </span>
              <span>{text}</span>
            </li>
          ))}
        </ul>
        {room?.record && <p className={`text-sm text-fg-muted tabular-nums ${group ? "" : "text-center"}`}>{room.record}</p>}
        {group && stage !== "resume" && (
          <div className="flex flex-col gap-1 text-sm">
            <Readers label="Gotowi" people={people.filter((p) => p.began)} />
            <Readers label="Czytają" people={people.filter((p) => !p.began)} />
            <p className="sr-only" role="status">
              Gotowych {readyCount} z {people.length}
            </p>
          </div>
        )}
      </section>
      {/* Akcja i czekanie mają tę samą wysokość, a termin startu zostaje także po „Gotowy”. */}
      <StickyBar className="mt-auto flex-col">
        {stage === "reads" || stage === "resume" ? (
          <button type="button" className="btn btn-primary w-full" onClick={stage === "resume" ? startGame : ready}>
            {group && stage === "reads" ? "Gotowy" : "Start"}
          </button>
        ) : (
          <TrayNote>{stage === "countdown" ? <>Start za <b className="tabular-nums">{seconds}</b></> : stage === "watching" ? "Gracze czytają zasady" : "Czekamy na pozostałych"}</TrayNote>
        )}
        {group && deadline !== null && (
          <p className={`text-sm text-fg-muted tabular-nums ${stage === "countdown" ? "invisible" : ""}`} role="timer">
            Start najpóźniej za {seconds} s
          </p>
        )}
      </StickyBar>
    </>
  );
}

/** Osoby na ekranie instrukcji w jednej z dwóch grup; pusta grupa zostawia wiersz, żeby lista nie skakała. */
function Readers({ label, people }: { label: string; people: { id: string; nick: string; color: string }[] }) {
  return (
    <div className="flex gap-2">
      <span className="w-14 shrink-0 text-fg-muted">{label}</span>
      {people.length === 0 ? (
        <span className="text-fg-muted">nikt</span>
      ) : (
        <ul className="flex min-w-0 flex-wrap gap-x-3">
          {people.map((p) => (
            <li key={p.id} className="flex max-w-28 min-w-0 items-center gap-1.5">
              <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: p.color }} aria-hidden />
              <span className="min-w-0 truncate" title={p.nick}>{p.nick}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Klucze zastane przy montażu (wejście, odświeżenie, reconnect) i obecne od tamtej pory bez przerwy.
 * Klucz, który zniknie (np. rewanż czyści planszę), przestaje być zastany, więc jego ponowne pojawienie jest nowe.
 */
export function seenAtMount<K>(seen: Set<K> | null, present: Iterable<K>): Set<K> {
  const now = new Set(present);
  if (!seen) return now;
  for (const k of seen) if (!now.has(k)) seen.delete(k);
  return seen;
}

/** O tyle musi zmaleć widoczna wysokość, żeby uznać to za klawiaturę, a nie pasek przeglądarki. */
const KEYBOARD_PX = 120;

/** Czy jest otwarta klawiatura: widoczna wysokość wyraźnie mniejsza od największej zauważonej przy tej szerokości. */
export function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const viewport = window.visualViewport;
    const visible = () => viewport?.height ?? window.innerHeight;
    let width = window.innerWidth;
    let tallest = visible();
    const check = () => {
      if (window.innerWidth !== width) {
        width = window.innerWidth;
        tallest = 0;
      }
      tallest = Math.max(tallest, visible());
      setOpen(visible() < tallest - KEYBOARD_PX);
    };
    viewport?.addEventListener("resize", check);
    window.addEventListener("resize", check);
    return () => {
      viewport?.removeEventListener("resize", check);
      window.removeEventListener("resize", check);
    };
  }, []);
  return open;
}

/**
 * Zastany stan pokazujemy od razu; `isNew` mówi, czy element pojawił się po montażu i może dostać animację pojawienia.
 * `null`: stanu jeszcze nie ma, a zastany będzie dopiero pierwszy otrzymany.
 */
export function useFresh<K>(present: Iterable<K> | null) {
  const seen = useRef<Set<K> | null>(null);
  if (present) seen.current = seenAtMount(seen.current, present);
  const initial = seen.current;
  return { isNew: (k: K) => !!initial && !initial.has(k) };
}

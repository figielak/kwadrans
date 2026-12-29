import { ArrowCounterClockwise, ChatCircle, Check, DeviceRotate, SkipForward, SpeakerHigh, SpeakerSlash, X } from "@phosphor-icons/react";
import { CZOLKO_COUNTDOWN_SECONDS, CZOLKO_PLAY_SECONDS, type CzolkoMove, type CzolkoTurn, type CzolkoView, type LobbyPlayer } from "@kwadrans/games";
import { type MouseEvent, useEffect, useMemo, useRef, useState } from "react";
import { plural } from "../screens/format.ts";
import { StickyBar, TrayNote } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { BigWord, Bubble, DeckBack, DeckCard, Pile, Stage } from "./CzolkoPostac.tsx";
import { wordDelay } from "./czolkoLokalna.ts";
import { play, setSound, soundOn, unlockSound } from "./czolkoSound.ts";

/** Błysk po oznaczeniu; następne hasło stoi od razu, gdy kolor zgaśnie. */
const HIT_MS = 350;
const PASS_MS = 200;
/** „Koniec” na telefonie zgadującego, zanim zdejmie go z czoła; dotknięcie skraca. */
const END_MS = 1500;
/** Tyle ostatnich sekund tyka. */
const TICKS = 5;
/** Tyle przyciski stoją po zmianie hasła, żeby podwójne dotknięcie nie zaliczyło następnego. */
const LOCK_MS = 700;
/** Po tylu ms bez odpowiedzi serwera przycisk odblokowuje się (zerwane połączenie). */
const RETRY_MS = 1000;

type Unstamped<M> = M extends CzolkoMove ? Omit<M, "nonce" | "turn"> : never;
type Send = (move: Unstamped<CzolkoMove>) => void;

interface Props {
  view: CzolkoView;
  me: string;
  players: LobbyPlayer[];
  /** Limit fazy z serwera; nowy obiekt przy każdej wiadomości, termin liczony od jego przyjścia. */
  turn: { msLeft: number | null };
  onMove: (move: CzolkoMove) => void;
  /** Cała partia na tym telefonie: przyciski są na ekranie przy czole, a tura nie ma limitu przygotowania. */
  onePhone?: { onSkip: () => void };
}

/** Jak podpowiadać w tej talii. */
export const CLUES: Record<string, string> = {
  ogolne: "Podpowiadajcie na głos. Nie wolno powiedzieć hasła ani jego części.",
  pokaz: "Pokazujcie gestami. Nie wolno nic mówić ani wskazywać liter.",
  dorosli: "Podpowiadajcie na głos. Nie wolno powiedzieć hasła ani jego części.",
};

/** To samo w jednej linii nad hasłem, gdy tura już biegnie. */
const SHORT_CLUES: Record<string, string> = {
  ogolne: "Na głos, bez słów z hasła",
  pokaz: "Tylko gesty, bez mówienia",
  dorosli: "Na głos, bez słów z hasła",
};

/** Czas zgadywania w ms do końca fazy, odświeżany co 100 ms. */
function useLeft(turn: Props["turn"], on: boolean) {
  const deadline = useMemo(() => Date.now() + (turn.msLeft ?? 0), [turn]);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!on) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, [on, deadline]);
  return Math.max(0, deadline - now);
}

/** Pierwsze sekundy fazy to odliczanie, potem czas gry. */
export function clockOf(left: number) {
  const play = CZOLKO_PLAY_SECONDS * 1000;
  return left > play ? { countdown: Math.min(CZOLKO_COUNTDOWN_SECONDS, Math.ceil((left - play) / 1000)), seconds: CZOLKO_PLAY_SECONDS } : { countdown: 0, seconds: Math.ceil(left / 1000) };
}

const wordsText = (n: number) => plural(n, "hasło", "hasła", "haseł");

/** Oznaczanie hasła `index`. Po zmianie hasła przyciski chwilę stoją, żeby podwójne dotknięcie nie zaliczyło następnego. */
function useMarking(index: number, live: boolean, send: Send) {
  const [tapped, setTapped] = useState(-1);
  const [open, setOpen] = useState(index);
  useEffect(() => {
    const id = setTimeout(() => setOpen(index), LOCK_MS);
    return () => clearTimeout(id);
  }, [index]);
  return {
    ready: live && tapped !== index && open === index,
    mark(hit: boolean) {
      setTapped(index);
      // Zgubiony ruch (zerwane połączenie) nie blokuje przycisków na stałe.
      setTimeout(() => setTapped((at) => (at === index ? -1 : at)), RETRY_MS);
      send({ type: "mark", index, hit });
    },
  };
}

/** Dotknięcie liczy się od razu: palec zgadującego leży na brzegu ekranu, a przy dwóch palcach przeglądarka nie wysyła kliknięcia. Klawiatura ma `detail` 0.
 * `on` sprawdza się tu, nie tylko przez `disabled`: Chrome wysyła `pointerdown` także do wyłączonego przycisku. */
const press = (on: boolean, act: () => void) => ({ onPointerDown: () => on && act(), onClick: (e: MouseEvent) => on && e.detail === 0 && act() });

/** Telefon przy czole: samo hasło, czas i licznik. Hasła oznacza ktoś inny, tu widać i słychać skutek; z `send` robi to na tym ekranie. */
function Forehead({ view, left, color, send }: { view: CzolkoView; left: number; color: string; send?: Send }) {
  const [flash, setFlash] = useState<boolean | null>(null);
  const { marks } = view;
  const { countdown, seconds } = clockOf(left);
  const live = countdown === 0 && left > 0;
  const word = view.words[marks.length];

  useEffect(() => {
    if (flash === null) return;
    const id = setTimeout(() => setFlash(null), flash ? HIT_MS : PASS_MS);
    return () => clearTimeout(id);
  }, [flash, marks.length]);

  // Cofnięcie skraca listę, więc nie błyska.
  const seen = useRef(view.marks.length);
  useEffect(() => {
    if (view.marks.length > seen.current) {
      const hit = view.marks[view.marks.length - 1];
      setFlash(hit);
      play(hit ? "hit" : "pass");
      navigator.vibrate?.(VIBRATE[hit ? "guessed" : "passed"]);
    }
    seen.current = view.marks.length;
  }, [view.marks.length]);

  useEffect(() => {
    if (countdown > 0) navigator.vibrate?.(VIBRATE.count);
    else if (left > 0) navigator.vibrate?.(VIBRATE.go);
  }, [countdown]);
  useEffect(() => {
    if (live && seconds <= TICKS) play("tick");
  }, [live, seconds]);

  // Ekran nie gaśnie, dopóki telefon jest przy czole; po powrocie na kartę blokadę trzeba wziąć od nowa.
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let gone = false;
    const take = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock?.request("screen").then((l) => (gone ? void l.release() : (lock = l)), () => {});
    };
    take();
    document.addEventListener("visibilitychange", take);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", take);
      void lock?.release();
    };
  }, []);

  const count = marks.filter(Boolean).length;
  const { ready, mark } = useMarking(marks.length, live && !!word, send ?? (() => {}));
  return (
    <div
      className={`landscape z-50 flex touch-none select-none flex-col gap-2 px-7 pt-2 pb-5 ${flash === null ? "text-bg" : flash ? "bg-success text-bg" : "bg-line-2 text-fg"}`}
      style={flash === null ? { backgroundColor: color } : undefined}
      data-czolko={flash === null ? "word" : flash ? "hit" : "pass"}
    >
      {/* Opaska, za którą wetknięta jest karta. */}
      <div className="absolute inset-x-0 top-[38%] h-1/4 bg-bg" aria-hidden />
      <div className="relative flex h-11 shrink-0 items-center justify-between font-mono font-bold tabular-nums">
        <span className={countdown === 0 && seconds <= TICKS ? "text-5xl leading-none" : "text-3xl"} role="timer">
          {countdown > 0 ? "" : seconds}
        </span>
        {send && countdown === 0 && (
          <button type="button" className={`-my-0.5 flex min-h-12 items-center gap-2 px-4 font-sans text-base font-bold disabled:opacity-50 ${flash === null ? "" : "invisible"}`} disabled={!ready || marks.length === 0} {...press(ready && marks.length > 0, () => send({ type: "undo", index: marks.length - 1 }))}>
            <ArrowCounterClockwise size={18} weight="bold" aria-hidden />
            Cofnij
          </button>
        )}
        <span role="img" className="flex items-center gap-2 text-3xl" aria-label={`Zgadnięte: ${count}`}>
          <Check size={28} weight="bold" aria-hidden />
          {count}
        </span>
      </div>
      {flash === false ? (
        // Rewers, nie słowo: napis widoczny przez ułamek sekundy wyglądał jak kolejne pominięte hasło.
        <DeckBack deck={view.deck} className="relative min-h-0 flex-1" />
      ) : (
        <DeckCard deck={view.deck} big className="relative min-h-0 flex-1">
          {countdown > 0 ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center">
              <p className="font-mono text-8xl leading-none font-bold tabular-nums">{countdown}</p>
              <p className="text-2xl font-bold">Przyłóż telefon do czoła, ekranem do innych</p>
            </div>
          ) : flash ? (
            // Ruch samej pieczątki; kolor zmienia się od razu, a następne hasło stoi nieruchomo.
            <div className="absolute inset-0 grid animate-[winner-in_0.2s_ease-out] place-items-center">
              <p className="-rotate-4 rounded-tile border-[6px] border-current px-8 pt-1 pb-3 text-7xl font-extrabold tracking-[-0.03em] text-paper-chemia">Dobrze!</p>
            </div>
          ) : (
            word && (
              <div className="absolute inset-x-4 inset-y-2">
                <BigWord key={marks.length} word={word} />
              </div>
            )
          )}
        </DeckCard>
      )}
      {/* Boki zostają puste: tam zgadujący trzyma telefon. Tło bywa w akcencie, więc przyciski są jasny i ciemny. */}
      {send && countdown === 0 && (
        <div className={`relative flex shrink-0 gap-3 px-10 ${flash === null ? "" : "invisible"}`}>
          <button type="button" className="btn min-h-18 flex-1 bg-bg text-xl text-fg" disabled={!ready} {...press(ready, () => mark(false))}>
            Pomiń
          </button>
          <button type="button" className="btn btn-player min-h-18 flex-1 bg-fg text-xl" disabled={!ready} {...press(ready, () => mark(true))}>
            Zgadnięte
          </button>
        </div>
      )}
    </div>
  );
}

/** Hasła tury jako karty: zgadnięte z papieru, reszta ciemna; u zgadującego w poprawkach każde da się przełączyć, także w trakcie odsłony (`reveal`). */
function Words({ words, marks, onFix, reveal = false }: { reveal?: boolean; words: string[]; marks: boolean[]; onFix?: (index: number, hit: boolean) => void }) {
  return (
    <ul className="grid grid-cols-2 gap-x-2 gap-y-2.5">
      {words.map((word, i) => {
        const hit = marks[i];
        const look = `flex min-h-12 w-full items-center gap-2 rounded-card border-b-3 px-3 py-1 text-left text-sm leading-tight ${["-rotate-1", "rotate-1", "rotate-0", "-rotate-1"][i % 4]} ${hit ? "border-paper-edge bg-paper font-bold text-paper-ink" : "border-line bg-raised font-semibold text-fg-muted"}`;
        const content = (
          <>
            {hit ? <Check size={18} weight="bold" className="shrink-0" aria-hidden /> : <X size={18} weight="bold" className="shrink-0" aria-hidden />}
            <span className="min-w-0 wrap-anywhere">{word}</span>
            <span className="sr-only">{hit ? ", zgadnięte" : ", niezgadnięte"}</span>
          </>
        );
        return (
          <li key={i} className={`min-w-0 ${reveal ? "motion-safe:animate-[row-in_0.22s_var(--ease-settle)_backwards]" : ""}`} style={reveal ? { animationDelay: `${wordDelay(i, words.length)}ms` } : undefined}>
            {onFix ? (
              <button type="button" className={`${look} press`} aria-pressed={hit} onClick={() => onFix(i, !hit)}>
                {content}
              </button>
            ) : (
              <div className={look}>{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** „Ola: 6 haseł. Najlepsze podpowiedzi: Bartek, +3 pkt.” */
export function turnText(turn: CzolkoTurn, nick: (id: string) => string) {
  const best = turn.best && turn.bonus ? ` Najlepsze podpowiedzi: ${nick(turn.best)}, +${turn.bonus} pkt.` : "";
  return `${nick(turn.guesser)}: ${turn.words.length ? wordsText(turn.count) : "tura pominięta"}.${best}`;
}

/** Poprzednia tura na wejściu następnej: stos zgadniętych kart, a premia wskakuje chwilę po nim, żeby było widać, kto ją dostał. */
function LastTurn({ turn, nick, colorOf }: { turn: CzolkoTurn; nick: (id: string) => string; colorOf: (id: string) => string | undefined }) {
  return (
    <div className="flex animate-[row-in_0.22s_var(--ease-settle)] items-center gap-2 text-sm">
      <Pile count={turn.count} hit />
      <p className="min-w-0 flex-1 leading-tight wrap-anywhere">{turnText({ ...turn, bonus: 0 }, nick)}</p>
      {turn.best && turn.bonus > 0 && (
        <p className="flex max-w-1/2 min-w-0 shrink-0 motion-safe:animate-[stone-pop_0.35s_ease-out_backwards] items-center gap-2 pr-1" style={{ animationDelay: "250ms" }}>
          <span className="sr-only">Najlepsze podpowiedzi:</span>
          <Bubble color={colorOf(turn.best)} className="min-h-9">{nick(turn.best)}</Bubble>
          <span className="shrink-0 font-mono text-base font-bold tabular-nums">+{turn.bonus}</span>
        </p>
      )}
    </div>
  );
}

function SoundSwitch() {
  const [on, setOn] = useState(soundOn);
  const Icon = on ? SpeakerHigh : SpeakerSlash;
  return (
    <button
      type="button"
      className="tap -my-3 flex min-h-12 items-center gap-2 px-2 text-sm font-semibold text-fg-muted"
      aria-pressed={on}
      onClick={() => {
        setSound(!on);
        setOn(!on);
      }}
    >
      <Icon size={20} aria-hidden />
      {on ? "Dźwięk włączony" : "Dźwięk wyłączony"}
    </button>
  );
}

const steps = (clicker: string, onePhone: boolean) => [
  { icon: DeviceRotate, text: "Obróć telefon w poziom i przyłóż do czoła, ekranem do innych." },
  { icon: ChatCircle, text: onePhone ? `Zgaduj na głos. ${clicker} dotyka przycisków na twoim ekranie.` : `Zgaduj na głos. ${clicker} klika „Zgadnięte”.` },
  { icon: SkipForward, text: "Nie wiesz? Powiedz „dalej”." },
];

/** Zgadujący przed startem. Przeglądarka odblokowuje dźwięk tylko z dotknięcia, więc robi to „Zaczynam”. */
function Ready({ color, clicker, send, onSkip }: { color: string; clicker: string; send: Send; onSkip?: () => void }) {
  return (
    <>
      <ol className="tile relative -mt-3 flex flex-col gap-2.5 p-3.5">
        {steps(clicker, !!onSkip).map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-center gap-3 leading-snug font-semibold">
            <Icon size={24} weight="bold" className="shrink-0" style={{ color }} aria-hidden />
            <span className="min-w-0">{text}</span>
          </li>
        ))}
      </ol>
      <StickyBar className="mt-auto">
        {onSkip && (
          <button type="button" className="btn btn-ghost shrink-0" onClick={onSkip}>
            Pomiń turę
          </button>
        )}
        <button
          type="button"
          className="btn btn-player min-w-0 flex-1"
          style={{ backgroundColor: color }}
          onClick={() => {
            unlockSound();
            send({ type: "start" });
          }}
        >
          Zaczynam
        </button>
      </StickyBar>
    </>
  );
}

/** Podpowiadający i obserwator w trakcie zgadywania. */
function Clues({ view, left, color, guesserColor, seated, me, players, send }: { view: CzolkoView; left: number; color: string; guesserColor: string; seated: boolean; me: string; players: LobbyPlayer[]; send: Send }) {
  const { countdown } = clockOf(left);
  const index = view.marks.length;
  const word = view.words[index];
  const mine = view.clicker === me;
  // Klikający zniknął: przyciski przejmuje telefon pierwszej obecnej osoby po zgadującym.
  const online = (id: string) => players.find((p) => p.id === id)?.connected ?? false;
  const from = view.players.indexOf(view.guesser);
  const heir = [...view.players.slice(from + 1), ...view.players.slice(0, from)].find(online);
  const takeOver = view.clicker !== null && !mine && !online(view.clicker) && heir === me;
  useEffect(() => {
    if (takeOver) send({ type: "take" });
  }, [takeOver]);
  const hits = view.marks.filter(Boolean).length;
  const { ready, mark } = useMarking(index, countdown === 0 && left > 0 && !!word, send);
  return (
    <>
      <Stage
        color={guesserColor}
        mood="talk"
        deck={view.deck}
        wide
        className="-mb-3 min-h-52 flex-1"
        aside={
          <>
            <Pile count={index - hits} hit={false} label="pominięte" className="absolute bottom-4 left-0" />
            <Pile count={hits} hit label="zgadnięte" className="absolute right-0 bottom-4" />
          </>
        }
      >
        {countdown > 0 ? <p className="grid h-full place-items-center font-mono text-7xl font-bold tabular-nums">{countdown}</p> : word && <BigWord word={word} />}
      </Stage>
      {/* Obserwator też ma tacę: bez niej popiersie urywało się nad dołem ekranu. */}
      <StickyBar className="mt-auto">
          {!mine ? (
            <TrayNote>
              Klika <b>{players.find((p) => p.id === view.clicker)?.nick ?? "Gracz"}</b>, {seated ? "ty podpowiadasz" : "oglądasz"}
            </TrayNote>
          ) : (
            <div className="flex w-full flex-col gap-1">
            <p className="text-sm font-semibold">Klikasz ty, za wszystkich</p>
            <div className="flex w-full gap-2">
              <button type="button" className="btn btn-ghost min-h-18 flex-1" disabled={!ready} onClick={() => mark(false)}>
                Pomiń
              </button>
              <button type="button" className="btn btn-player min-h-18 flex-1" style={{ backgroundColor: color }} disabled={!ready} onClick={() => mark(true)}>
                Zgadnięte
              </button>
            </div>
            <button type="button" className="tap flex min-h-12 items-center justify-center gap-1.5 text-sm font-semibold text-fg-muted disabled:opacity-40" disabled={!ready || index === 0} onClick={() => send({ type: "undo", index: index - 1 })}>
              <ArrowCounterClockwise size={16} weight="bold" aria-hidden />
              {index > 0 ? `Cofnij: ${view.words[index - 1]}` : "Cofnij"}
            </button>
            </div>
          )}
      </StickyBar>
    </>
  );
}

/** Wynik tury: wielka liczba w kolorze zgadującego. */
function Score({ count, color, title, note }: { count: number; color: string; title: string; note?: string }) {
  return (
    <div className="flex items-center gap-3 px-1">
      <p className="font-mono text-5xl leading-none font-bold tracking-[-0.05em] tabular-nums" style={{ color }}>{count}</p>
      <div className="min-w-0">
        <p className="text-lg leading-tight font-extrabold wrap-anywhere">{title}</p>
        {note && <p className="text-sm text-fg-muted">{note}</p>}
      </div>
    </div>
  );
}

/** Zgadujący po turze: poprawia hasła i wskazuje najlepszą podpowiedź. */
function CheckMine({ view, me, players, color, plain, covered, send }: { view: CzolkoView; me: string; players: LobbyPlayer[]; color: string; plain: boolean; covered: boolean; send: Send }) {
  const [pick, setPick] = useState<string | null>(null);
  const count = view.marks.filter(Boolean).length;
  const others = view.players.filter((id) => id !== me && !view.gone?.includes(id));
  return (
    <>
      <Score count={count} color={color} title="Zgadnięte hasła" note="Coś się nie zgadza? Dotknij karty." />
      <Words words={view.words} marks={view.marks} reveal={!covered} onFix={(index, hit) => send({ type: "fix", index, hit })} />
      <StickyBar className="mt-auto">
        <div className="flex w-full flex-col gap-2">
          {count > 0 && (
            <>
              <p className="text-sm font-semibold">Kto najlepiej podpowiadał? +{Math.ceil(count / 2)} pkt</p>
              <div className={`grid gap-x-2 gap-y-3 pb-2 ${others.length === 2 || others.length === 4 ? "grid-cols-2" : "grid-cols-3"}`}>
                {others.map((id) => {
                  const p = players.find((pl) => pl.id === id);
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`press min-w-0 rounded-chip ${pick === id ? "outline-3 outline-offset-1 outline-fg" : ""}`}
                      aria-pressed={pick === id}
                      onClick={() => setPick(id)}
                    >
                      {/* Na jednym telefonie wszyscy mają ten sam kolor, więc dostaje go tylko wybrana osoba. */}
                      <Bubble color={plain && pick !== id ? undefined : p?.color} on={pick === id} className="min-h-12">{p?.nick ?? "Gracz"}</Bubble>
                    </button>
                  );
                })}
              </div>
            </>
          )}
          <button
            type="button"
            className="btn btn-player w-full"
            style={{ backgroundColor: color }}
            disabled={count > 0 && !pick}
            onClick={() => send(count > 0 ? { type: "best", player: pick! } : { type: "next" })}
          >
            Dalej
          </button>
        </div>
      </StickyBar>
    </>
  );
}

/** Koniec partii: tury po kolei, hasła do rozwinięcia. Sumy stoją w wierszach wyniku. */
export function Turns({ view, nick }: { view: CzolkoView; nick: (id: string) => string }) {
  return (
    <div className="flex flex-col gap-2">
      {view.history.map((turn, i) => (
        <details key={i} className="rounded-chip bg-surface px-3">
          <summary className="flex min-h-12 cursor-pointer items-center py-2 text-sm">{turnText(turn, nick)}</summary>
          <div className="pb-3">
            <Words words={turn.words.map((w) => w.word)} marks={turn.words.map((w) => w.hit)} />
          </div>
        </details>
      ))}
    </div>
  );
}

export function Czolko({ view, me, players, turn, onMove, onePhone }: Props) {
  const send: Send = (move) => onMove({ nonce: view.nonce, turn: view.turn, ...move } as CzolkoMove);
  // Kto wyszedł, znika z pokoju, a jego tury dalej są na liście: nick zostaje z ostatniego widoku.
  const nicks = useRef(new Map<string, string>());
  for (const p of players) nicks.current.set(p.id, p.nick);
  const nick = (id: string) => nicks.current.get(id) ?? "Gracz";
  const color = players.find((p) => p.id === me)?.color ?? "var(--color-fg-muted)";
  const colorOf = (id: string) => players.find((p) => p.id === id)?.color;
  const guesserColor = colorOf(view.guesser) ?? "var(--color-fg-muted)";
  const mine = view.guesser === me && view.phase !== "over";
  const seated = view.players.includes(me);
  const left = useLeft(turn, view.phase === "play");
  const last = view.history.at(-1);

  // Koniec czasu na moich oczach: długi sygnał i „Koniec”, zanim telefon zejdzie z czoła.
  const [ended, setEnded] = useState(false);
  const before = useRef(view.phase);
  useEffect(() => {
    const finished = before.current === "play" && view.phase === "check" && mine;
    before.current = view.phase;
    if (!finished) return setEnded(false);
    play("end");
    navigator.vibrate?.(VIBRATE.timeUp);
    setEnded(true);
    const id = setTimeout(() => setEnded(false), END_MS);
    return () => clearTimeout(id);
  }, [view.phase]);

  if (view.phase === "over") return <Turns view={view} nick={nick} />;
  return (
    <div className="flex flex-1 flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="label">
          Tura {view.turn + 1}/{view.turns}
        </span>
        {mine && view.phase === "ready" ? <SoundSwitch /> : view.phase === "play" && <span className="label">{SHORT_CLUES[view.deck]}</span>}
      </div>
      {view.phase === "ready" && (
        <>
          {last && (!mine || onePhone) && <LastTurn key={`last${view.turn}`} turn={last} nick={nick} colorOf={colorOf} />}
          <Stage key={view.turn} color={guesserColor} mood="think" deck={view.deck} className="max-h-72 min-h-36 flex-1">
            {onePhone ? (
              <h1 className="flex h-full animate-[row-in_0.22s_var(--ease-settle)] flex-col text-center">
                <span className="text-sm font-semibold">Podaj telefon:</span>
                <span className="relative min-h-0 flex-1"><BigWord word={nick(view.guesser)} /></span>
              </h1>
            ) : (
              <BigWord word="?" />
            )}
          </Stage>
          {mine ? (
            <Ready key={`ready${view.turn}`} color={color} clicker={nick(view.next)} send={send} onSkip={onePhone?.onSkip} />
          ) : (
            <>
              <div className="tile relative -mt-3 flex flex-col gap-1 p-4">
                <p className="section-title leading-tight wrap-anywhere">Teraz zgaduje {nick(view.guesser)}</p>
                <p>{seated ? CLUES[view.deck] : "Oglądasz. Hasła pojawią się po starcie."}</p>
                {seated && !last && <p className="text-sm text-fg-muted">Najlepsze podpowiedzi dostają punkty za połowę zgadniętych haseł.</p>}
              </div>
              <StickyBar className="mt-auto">
                <TrayNote>
                  Czekamy, aż <b>{nick(view.guesser)}</b> zacznie
                </TrayNote>
              </StickyBar>
            </>
          )}
        </>
      )}
      {view.phase === "play" &&
        (mine ? <Forehead key={view.turn} view={view} left={left} color={color} send={onePhone && send} /> : <Clues key={view.turn} view={view} left={left} color={color} guesserColor={guesserColor} seated={seated} me={me} players={players} send={send} />)}
      {view.phase === "check" &&
        (mine ? (
          <CheckMine key={view.turn} view={view} me={me} players={players} color={color} plain={!!onePhone} covered={ended} send={send} />
        ) : (
          <>
            <Score count={view.marks.filter(Boolean).length} color={guesserColor} title={`${nick(view.guesser)}: zgadnięte hasła`} />
            <Words reveal words={view.words} marks={view.marks} />
            {seated && (
              <StickyBar className="mt-auto">
                <TrayNote>
                  <b>{nick(view.guesser)}</b> wybiera najlepsze podpowiedzi
                </TrayNote>
              </StickyBar>
            )}
          </>
        ))}
      {ended && (
        <button type="button" className="landscape z-50 flex px-7 pt-15 pb-5" style={{ backgroundColor: color }} onClick={() => setEnded(false)}>
          <span className="absolute inset-x-0 top-[38%] h-1/4 bg-bg" aria-hidden />
          <DeckCard deck={view.deck} big className="relative flex flex-1 flex-col items-center justify-center gap-2">
            <span className="text-8xl leading-none font-extrabold tracking-[-0.03em]">Koniec!</span>
            <span className="text-2xl font-bold">{wordsText(view.marks.filter(Boolean).length)}</span>
          </DeckCard>
        </button>
      )}
    </div>
  );
}

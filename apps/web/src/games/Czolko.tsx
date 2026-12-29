import { ArrowCounterClockwise, ChatCircle, Check, DeviceRotate, SkipForward, SpeakerHigh, SpeakerSlash, X } from "@phosphor-icons/react";
import { CZOLKO_COUNTDOWN_SECONDS, CZOLKO_PLAY_SECONDS, type CzolkoMove, type CzolkoTurn, type CzolkoView, type LobbyPlayer } from "@kwadrans/games";
import { type MouseEvent, useEffect, useMemo, useRef, useState } from "react";
import { plural } from "../screens/format.ts";
import { StickyBar, TrayNote } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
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

/** Podział hasła na linie, przy którym litery są największe na ekranie 16:9; rozmiar jako mniejsza z dwóch granic. */
export function fitWord(word: string): { lines: string[]; size: string } {
  const parts = word.split(" ");
  const splits = parts.length === 1 ? [[word]] : parts.length === 2 ? [[word], parts] : [[word], [parts[0], `${parts[1]} ${parts[2]}`], [`${parts[0]} ${parts[1]}`, parts[2]], parts];
  const bounds = (lines: string[]) => ({ w: 92 / (0.64 * Math.max(...lines.map((l) => l.length))), h: 64 / (1.1 * lines.length) });
  const of = (lines: string[]) => Math.min(bounds(lines).w, (bounds(lines).h * 9) / 16);
  const lines = splits.reduce((best, next) => (of(next) > of(best) ? next : best));
  const { w, h } = bounds(lines);
  return { lines, size: `min(${w.toFixed(1)}cqw, ${h.toFixed(1)}cqh)` };
}

/** Hasło na całą szerokość pojemnika; rodzic ma `relative` i własną wysokość. */
function BigWord({ word }: { word: string }) {
  const { lines, size } = fitWord(word);
  return (
    <div className="absolute inset-0 grid place-items-center" style={{ containerType: "size" }}>
      <p className="text-center leading-[1.1] font-extrabold whitespace-nowrap" style={{ fontSize: size }}>
        {lines.map((line) => (
          <span key={line} className="block">
            {line}
          </span>
        ))}
      </p>
    </div>
  );
}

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

/** Dotknięcie liczy się od razu: palec zgadującego leży na brzegu ekranu, a przy dwóch palcach przeglądarka nie wysyła kliknięcia. Klawiatura ma `detail` 0. */
const press = (act: () => void) => ({ onPointerDown: act, onClick: (e: MouseEvent) => e.detail === 0 && act() });

/** Telefon przy czole: samo hasło, czas i licznik. Hasła oznacza ktoś inny, tu widać i słychać skutek; z `send` robi to na tym ekranie. */
function Forehead({ view, left, send }: { view: CzolkoView; left: number; send?: Send }) {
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
    <div className={`landscape z-50 flex touch-none select-none flex-col p-4 ${flash === null ? "bg-bg text-fg" : flash ? "bg-success text-bg" : "bg-line-2 text-fg"}`} data-czolko={flash === null ? "word" : flash ? "hit" : "pass"}>
      <div className="flex items-center justify-between font-mono font-bold tabular-nums">
        <span className={countdown === 0 && seconds <= TICKS ? "text-5xl" : "text-2xl"} role="timer">
          {countdown > 0 ? "" : seconds}
        </span>
        {send && countdown === 0 && (
          <button type="button" className={`-my-2 flex min-h-12 items-center gap-2 px-4 font-sans text-base font-semibold disabled:opacity-40 ${flash === null ? "" : "invisible"}`} disabled={!ready || marks.length === 0} {...press(() => send({ type: "undo", index: marks.length - 1 }))}>
            <ArrowCounterClockwise size={18} weight="bold" aria-hidden />
            Cofnij
          </button>
        )}
        <span role="img" className="flex items-center gap-2 text-2xl" aria-label={`Zgadnięte: ${count}`}>
          <Check size={24} weight="bold" aria-hidden />
          {count}
        </span>
      </div>
      <div className="relative min-h-0 flex-1">
        {countdown > 0 ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center">
            <p className="font-mono text-8xl font-bold text-accent tabular-nums">{countdown}</p>
            <p className="text-2xl font-bold">Przyłóż telefon do czoła, ekranem do innych</p>
          </div>
        ) : flash ? (
          // Ruch samego napisu; kolor zmienia się od razu, a następne hasło stoi nieruchomo.
          <div className="absolute inset-0 animate-[winner-in_0.2s_ease-out]">
            <BigWord word="Dobrze!" />
          </div>
        ) : flash === false ? (
          // Kropki, nie słowo: napis widoczny przez ułamek sekundy wyglądał jak kolejne pominięte hasło.
          <div className="absolute inset-0 flex items-center justify-center gap-8" role="img" aria-label="Pominięte">
            {[0, 1, 2].map((i) => (
              <span key={i} className="size-14 rounded-full bg-fg" />
            ))}
          </div>
        ) : (
          word && <BigWord key={marks.length} word={word} />
        )}
      </div>
      {/* Boki zostają puste: tam zgadujący trzyma telefon. */}
      {send && countdown === 0 && (
        <div className={`flex gap-3 px-16 ${flash === null ? "" : "invisible"}`}>
          <button type="button" className="btn btn-ghost min-h-18 flex-1 text-xl" disabled={!ready} {...press(() => mark(false))}>
            Pomiń
          </button>
          <button type="button" className="btn btn-primary min-h-18 flex-1 text-xl" disabled={!ready} {...press(() => mark(true))}>
            Zgadnięte
          </button>
        </div>
      )}
    </div>
  );
}

/** Lista haseł tury; u zgadującego w poprawkach każde da się przełączyć, także w trakcie odsłony (`reveal`). */
function Words({ words, marks, onFix, reveal = false }: { reveal?: boolean; words: string[]; marks: boolean[]; onFix?: (index: number, hit: boolean) => void }) {
  return (
    <ul className="grid grid-cols-2 gap-2">
      {words.map((word, i) => {
        const hit = marks[i];
        const look = `flex min-h-12 w-full items-center gap-2 rounded-chip px-3 py-1.5 text-left text-sm font-semibold ${hit ? "bg-raised" : "bg-surface text-fg-muted"}`;
        const content = (
          <>
            {hit ? <Check size={18} weight="bold" className="shrink-0 text-success" aria-hidden /> : <X size={18} weight="bold" className="shrink-0" aria-hidden />}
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

/** Poprzednia tura na wejściu następnej: karta wchodzi, a premia wskakuje chwilę po niej, żeby było widać, kto ją dostał. */
function LastTurn({ turn, nick }: { turn: CzolkoTurn; nick: (id: string) => string }) {
  return (
    <div className="tile flex animate-[row-in_0.22s_var(--ease-settle)] items-center gap-3 p-3 text-sm">
      <p className="min-w-0 flex-1 wrap-anywhere">{turnText({ ...turn, bonus: 0 }, nick)}</p>
      {turn.best && turn.bonus > 0 && (
        <p className="flex min-w-0 max-w-1/2 shrink-0 motion-safe:animate-[stone-pop_0.35s_ease-out_backwards] items-center gap-1.5 rounded-chip bg-raised px-3 py-1.5 font-bold" style={{ animationDelay: "250ms" }}>
          <ChatCircle size={16} weight="fill" className="shrink-0" role="img" aria-label="Najlepsze podpowiedzi:" />
          <span className="min-w-0 truncate">{nick(turn.best)}</span>
          <span className="shrink-0 font-mono tabular-nums">+{turn.bonus}</span>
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
      <ol className="flex flex-col gap-2">
        {steps(clicker, !!onSkip).map(({ icon: Icon, text }) => (
          <li key={text} className="tile flex items-center gap-3 p-2">
            <span className="grid size-12 shrink-0 place-items-center rounded-chip bg-raised" style={{ color }}>
              <Icon size={28} weight="bold" aria-hidden />
            </span>
            <span className="min-w-0 font-semibold">{text}</span>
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
function Clues({ view, left, color, seated, me, players, send }: { view: CzolkoView; left: number; color: string; seated: boolean; me: string; players: LobbyPlayer[]; send: Send }) {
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
  const { ready, mark } = useMarking(index, countdown === 0 && left > 0 && !!word, send);
  return (
    <>
      <div className="tile relative h-44 p-3">
        {countdown > 0 ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <p className="font-mono text-6xl font-bold text-accent tabular-nums">{countdown}</p>
          </div>
        ) : (
          word && <div className="absolute inset-3"><BigWord word={word} /></div>
        )}
      </div>
      <p className="px-1 text-sm text-fg-muted">{CLUES[view.deck]}</p>
      <p className="px-1 font-semibold">
        Zgadnięte: <span className="font-mono tabular-nums">{view.marks.filter(Boolean).length}</span>
      </p>
      {seated && (
        <StickyBar className="mt-auto">
          {!mine ? (
            <TrayNote>
              Klika <b>{players.find((p) => p.id === view.clicker)?.nick ?? "Gracz"}</b>, ty podpowiadasz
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
      )}
    </>
  );
}

/** Zgadujący po turze: poprawia hasła i wskazuje najlepszą podpowiedź. */
function CheckMine({ view, me, players, color, plain, covered, send }: { view: CzolkoView; me: string; players: LobbyPlayer[]; color: string; plain: boolean; covered: boolean; send: Send }) {
  const [pick, setPick] = useState<string | null>(null);
  const count = view.marks.filter(Boolean).length;
  const others = view.players.filter((id) => id !== me && !view.gone?.includes(id));
  return (
    <>
      <div className="px-1">
        <p className="text-xl font-bold">{wordsText(count)}</p>
        <p className="text-sm text-fg-muted">Coś się nie zgadza? Dotknij hasła, żeby je zmienić.</p>
      </div>
      <Words words={view.words} marks={view.marks} reveal={!covered} onFix={(index, hit) => send({ type: "fix", index, hit })} />
      <StickyBar className="mt-auto">
        <div className="flex w-full flex-col gap-2">
          {count > 0 && (
            <>
              <p className="text-sm font-semibold">Kto najlepiej podpowiadał? +{Math.ceil(count / 2)} pkt</p>
              <div className={`grid gap-2 ${others.length === 2 || others.length === 4 ? "grid-cols-2" : "grid-cols-3"}`}>
                {others.map((id) => {
                  const p = players.find((pl) => pl.id === id);
                  return (
                    <button
                      key={id}
                      type="button"
                      className="flex min-h-12 min-w-0 items-center justify-center gap-1.5 rounded-chip border-2 bg-raised px-2 text-sm font-semibold"
                      style={{ borderColor: pick === id ? p?.color : "transparent" }}
                      aria-pressed={pick === id}
                      onClick={() => setPick(id)}
                    >
                      {pick === id ? <Check size={16} weight="bold" className="shrink-0" style={{ color: p?.color }} aria-hidden /> : !plain && <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: p?.color }} aria-hidden />}
                      <span className="min-w-0 truncate">{p?.nick ?? "Gracz"}</span>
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
        {mine && view.phase === "ready" && <SoundSwitch />}
      </div>
      {view.phase === "ready" && (
        <>
          {onePhone && <h1 key={view.turn} className="screen-title animate-[row-in_0.22s_var(--ease-settle)] wrap-anywhere">Podaj telefon: {nick(view.guesser)}</h1>}
          {last && (!mine || onePhone) && <LastTurn key={view.turn} turn={last} nick={nick} />}
          {mine ? (
            <Ready key={view.turn} color={color} clicker={nick(view.next)} send={send} onSkip={onePhone?.onSkip} />
          ) : (
            <div className="tile flex flex-col gap-2 p-4">
              <p className="text-xl font-bold wrap-anywhere">Teraz zgaduje {nick(view.guesser)}</p>
              <p>{seated ? CLUES[view.deck] : "Oglądasz. Hasła pojawią się po starcie."}</p>
              {seated && <p className="text-sm text-fg-muted">Najlepsze podpowiedzi dostają punkty za połowę zgadniętych haseł.</p>}
            </div>
          )}
        </>
      )}
      {view.phase === "play" &&
        (mine ? <Forehead key={view.turn} view={view} left={left} send={onePhone && send} /> : <Clues key={view.turn} view={view} left={left} color={color} seated={seated} me={me} players={players} send={send} />)}
      {view.phase === "check" &&
        (mine ? (
          <CheckMine key={view.turn} view={view} me={me} players={players} color={color} plain={!!onePhone} covered={ended} send={send} />
        ) : (
          <>
            <p className="px-1 text-xl font-bold">
              {nick(view.guesser)}: {wordsText(view.marks.filter(Boolean).length)}
            </p>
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
        <button type="button" className="landscape z-50 grid place-items-center bg-bg" onClick={() => setEnded(false)}>
          <span className="text-8xl font-extrabold">Koniec!</span>
        </button>
      )}
    </div>
  );
}

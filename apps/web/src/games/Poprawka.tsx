import { ArrowLeft, ArrowsClockwise, Asterisk, Atom, Bed, BookOpen, Check, Exam, Fire, Flask, type Icon, Lightning, MathOperations, SealWarning, Student, Swap } from "@phosphor-icons/react";
import {
  type LobbyPlayer,
  POPRAWKA_CARDS,
  POPRAWKA_KOLOKWIUM_DRAW,
  POPRAWKA_MAX_HAND,
  POPRAWKA_SUBJECTS,
  poprawkaAfter,
  poprawkaFits,
  poprawkaInGame,
  type PoprawkaEvent,
  type PoprawkaMove,
  type PoprawkaSubject,
  type PoprawkaSymbol,
  poprawkaSwapTargets,
  poprawkaTurnLimit,
  type PoprawkaView,
} from "@kwadrans/games";
import { type CSSProperties, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { plural } from "../screens/format.ts";
import { StickyBar, useFresh } from "../screens/ui.tsx";
import { useHarm, useStrike } from "../vibrate.ts";
import { advance, DECK, LAND_MS, type Mark, type Memo, PILE, scatter, seatSpots, showOf, type Spot, strikeKey } from "./poprawkaShow.ts";

interface Props {
  view: PoprawkaView;
  me: string;
  players: LobbyPlayer[];
  onMove: (move: PoprawkaMove) => void;
  /** Miejsca po partii z serwera (remisy); bez nich ekran ich nie zgaduje. */
  places?: Record<string, number> | null;
}

/** Lokalny szkic: uniesiona karta, a przy Przepisywaniu także przedmiot; serwer dowiaduje się dopiero z ruchu. */
export type Draft = { card?: number; subject?: PoprawkaSubject };
export type Stored = { key: string; draft: Draft };

/** Przedmiot to ikona i litera; przyciemniony tusz tylko pomaga, bo kolor na platformie znaczy gracza. */
export const SUBJECT: Record<PoprawkaSubject, { name: string; letter: string; Icon: Icon; ink: string }> = {
  matma: { name: "Matma", letter: "M", Icon: MathOperations, ink: "text-paper-matma" },
  fizyka: { name: "Fizyka", letter: "F", Icon: Atom, ink: "text-paper-fizyka" },
  chemia: { name: "Chemia", letter: "C", Icon: Flask, ink: "text-paper-chemia" },
  polski: { name: "Polski", letter: "P", Icon: BookOpen, ink: "text-paper-polski" },
};

/** Karty z efektem; ocen tu nie ma, bo ich symbol to liczba. */
const EFFECT: Partial<Record<PoprawkaSymbol, { name: string; Icon: Icon }>> = {
  kolokwium: { name: "Kolokwium", Icon: Exam },
  dziekanka: { name: "Dziekanka", Icon: Bed },
  zmiana: { name: "Zmiana planu", Icon: ArrowsClockwise },
  termin: { name: "Termin zerowy", Icon: Lightning },
  warunek: { name: "Warunek", Icon: SealWarning },
  przepisywanie: { name: "Przepisywanie", Icon: Swap },
  sesja: { name: "Sesja", Icon: Student },
};

const grade = (symbol: PoprawkaSymbol) => symbol.replace(".", ",");
const cards = (n: number) => plural(n, "karta", "karty", "kart");
type Nick = (id: string) => string;

/** „Matma 4,5”, „Kolokwium, Fizyka”, „Sesja”. */
export function cardName(id: number): string {
  const { symbol, subject } = POPRAWKA_CARDS[id];
  const effect = EFFECT[symbol];
  if (!effect) return `${SUBJECT[subject!].name} ${grade(symbol)}`;
  return subject ? `${effect.name}, ${SUBJECT[subject].name}` : effect.name;
}

/** Klucz szkicu: nonce, tura i faza, więc nowa tura, dobranie i rewanż kasują wybór. */
export const draftKey = (view: PoprawkaView) => `${view.nonce}:${view.turn}:${view.phase}`;
export const currentDraft = (stored: Stored, view: PoprawkaView): Draft => (stored.key === draftKey(view) ? stored.draft : {});

/** Następna osoba w bieżącym kierunku, z pominięciem osób poza grą. */
export const nextPlayer = (view: PoprawkaView) => poprawkaAfter(view, view.current);

/** Co wolno teraz zrobić z ręką: ekran tylko podpowiada, o legalności decyduje serwer. */
export function options(view: PoprawkaView, me: string, draft: Draft) {
  const active = view.phase !== "over" && view.current === me;
  const fitting = active ? view.hand.filter((id) => poprawkaFits(id, view.top, view.subject) && (view.phase !== "drawn" || id === view.drawn)) : [];
  // Po dobraniu nie ma czego wybierać: pasująca karta unosi się sama.
  const wanted = view.phase === "drawn" ? (draft.card ?? view.drawn) : draft.card;
  const card = wanted !== undefined && wanted !== null && fitting.includes(wanted) ? wanted : null;
  const wild = card !== null && POPRAWKA_CARDS[card].subject === null;
  const targets = card !== null && POPRAWKA_CARDS[card].symbol === "przepisywanie" ? poprawkaSwapTargets(view.counts, poprawkaInGame(view), me) : [];
  return { active, fitting, card, wild, targets };
}

/** Ruch `play` ze szkicu albo null, gdy brakuje przedmiotu lub osoby. */
export function playMove(view: PoprawkaView, me: string, draft: Draft, target?: string): PoprawkaMove | null {
  const { card, wild, targets } = options(view, me, draft);
  if (card === null || (wild && !draft.subject)) return null;
  if (targets.length ? !target || !targets.includes(target) : target !== undefined) return null;
  return { type: "play", card, ...(wild && { subject: draft.subject }), ...(target && { target }), nonce: view.nonce, turn: view.turn };
}

/** Jedno zdanie o ostatnim ruchu, bez form rodzajowych. Tylko to, co widzi cały stół. */
export function eventText(event: PoprawkaEvent, nick: Nick, duel: boolean): string {
  const who = nick(event.player);
  const drew = Object.entries(event.drew);
  const drawn = drew.map(([id, n]) => `${nick(id)} dobiera ${n}`).join(", ");
  if (event.action === "draw") return drew.length ? `${who} dobiera 1` : `${who}: nie ma czego dobrać`;
  if (event.action === "pass") return `${who} kończy turę`;
  if (event.action === "timeout") return drew.length ? `${who}: koniec czasu, dobiera 1` : `${who}: koniec czasu`;
  const { symbol } = POPRAWKA_CARDS[event.card!];
  const played = `${who}: ${EFFECT[symbol] ? EFFECT[symbol].name : cardName(event.card!)}`;
  const subject = event.subject ? `, ${SUBJECT[event.subject].name}` : "";
  if (symbol === "kolokwium") return `${played}, ${drawn || "bez dobierania"}`;
  if (event.skipped) return `${played}, ${nick(event.skipped)} traci turę`;
  if (symbol === "zmiana" && !duel) return `${played}, gramy w drugą stronę`;
  if (symbol === "warunek") return `${played}${subject}, dobiera 1`;
  if (symbol === "sesja") return `${played}${subject}, ${drew.length > 1 ? "pozostali dobierają po 1" : drawn || "bez dobierania"}`;
  if (event.swap) return `${played}${subject}, zamiana rąk: ${nick(event.swap[0])} i ${nick(event.swap[1])}`;
  return `${played}${subject}`;
}

/** Klucz szkody od rywala: Kolokwium, Sesja albo zamiana, w których tracę. */
export function harmKey(view: PoprawkaView, me: string): string | null {
  const e = view.event;
  if (!e || e.action !== "play" || e.player === me) return null;
  return e.drew[me] || e.swap?.includes(me) ? `${view.nonce}:${e.seq}` : null;
}

/** Zdanie nad ręką: co zrobi uniesiona karta albo co teraz wolno. */
export function hint(view: PoprawkaView, me: string, draft: Draft, nick: Nick): string {
  const { active, fitting, card, targets } = options(view, me, draft);
  if (!active) return `Masz ${plural(view.hand.length, "kartę", "karty", "kart")}`;
  if (card === null) {
    if (view.phase === "drawn") return "Dobrana karta nie pasuje";
    if (view.phase === "extra") return "Zagraj jeszcze jedną kartę";
    const full = view.hand.length >= POPRAWKA_MAX_HAND;
    if (fitting.length) return full ? "Wybierz kartę albo zakończ turę" : "Wybierz kartę albo dobierz";
    return full ? "Nic nie pasuje, a ręka jest pełna" : "Nic nie pasuje, dobierz kartę";
  }
  const { symbol, subject } = POPRAWKA_CARDS[card];
  const next = nick(nextPlayer(view));
  const name = cardName(card);
  if (subject && view.hand.length === 1) return `${name}: ostatnia karta, wygrywasz`;
  if (symbol === "kolokwium") return `${name}: ${next} dobiera ${POPRAWKA_KOLOKWIUM_DRAW}`;
  if (symbol === "dziekanka" || (symbol === "zmiana" && poprawkaInGame(view).length === 2)) return `${name}: ${next} traci turę`;
  if (symbol === "zmiana") return `${name}: gramy w drugą stronę`;
  if (symbol === "termin") return `${name}: grasz jeszcze raz`;
  if (symbol === "warunek") return "Warunek: wybierz przedmiot, dobierzesz 1";
  if (symbol === "sesja") return "Sesja: wybierz przedmiot, reszta dobierze po 1";
  if (symbol === "przepisywanie") {
    // Przedmiot bywa już wybrany, gdy jedyna osoba do zamiany właśnie wyszła.
    if (!targets.length) return `Przepisywanie: nikt nie ma mniej kart, ${draft.subject ? "zmieniasz" : "wybierz"} sam przedmiot`;
    return draft.subject ? "Przepisywanie: z kim zamieniasz się rękami?" : "Przepisywanie: najpierw przedmiot";
  }
  return name;
}

/** Lico karty: na górze przedmiot (ikona i litera), pod nim ocena albo ikona efektu. */
function Face({ id, big = false }: { id: number; big?: boolean }) {
  const { symbol, subject } = POPRAWKA_CARDS[id];
  const effect = EFFECT[symbol];
  const mark = subject && SUBJECT[subject];
  return (
    <span className={`flex flex-col items-center justify-center ${big ? "gap-1.5" : "gap-0.5"} ${mark ? mark.ink : ""}`} aria-hidden="true">
      <span className={`flex items-center gap-0.5 font-bold leading-none ${big ? "text-base" : "text-xs"}`}>
        {mark ? (
          <>
            <mark.Icon size={big ? 22 : 15} weight="bold" />
            {mark.letter}
          </>
        ) : (
          <Asterisk size={big ? 22 : 15} weight="bold" />
        )}
      </span>
      {effect ? <effect.Icon size={big ? 40 : 23} weight="fill" /> : <span className={`font-mono leading-none font-semibold tabular-nums ${big ? "text-[min(2rem,22cqh)]" : "text-lg"}`}>{grade(symbol)}</span>}
      {big && effect && <span className="px-1 text-center text-[10px] leading-tight font-bold">{effect.name}</span>}
    </span>
  );
}

const MARK: Record<Mark, Icon | null> = { draw: null, skip: Bed, turn: ArrowsClockwise, extra: Lightning, swap: Swap };

/** Droga lotu w procentach stołu, więc działa przy każdej jego wysokości. */
const path = (from: Spot, to: Spot) => ({ "--dx": `${from.x - to.x}cqw`, "--dy": `${from.y - to.y}cqh` });
const place = ({ x, y }: Spot): CSSProperties => ({ left: `${x}%`, top: `${y}%` });

/** Wachlarz zakrytych kart: od razu widać, kto jest blisko końca. Powyżej 9 kart gęstnieje, dokładna liczba stoi obok nicku. */
function Fan({ count, last }: { count: number; last: boolean }) {
  const shown = Math.min(count, 9);
  const step = Math.min(13, 72 / Math.max(1, shown));
  return (
    <span className={`relative block h-7 w-16 ${last ? "animate-[poprawka-last_1.2s_ease-in-out_infinite]" : ""}`} aria-hidden="true">
      {Array.from({ length: shown }, (_, i) => (
        <span key={i} className="card-back absolute top-0.5 left-1/2 -ml-2 h-6 w-4 origin-[50%_170%]" style={{ transform: `rotate(${(i - (shown - 1) / 2) * step}deg)` }} />
      ))}
    </span>
  );
}

/** Rywal przy stole: wachlarz, nick i liczba kart; w swojej turze w pigułce swojego koloru. */
function Seat({ id, at, view, player, hit, asleep }: { id: string; at: Spot; view: PoprawkaView; player: LobbyPlayer | undefined; hit: boolean; asleep: boolean }) {
  const count = view.counts[id];
  const out = !!view.gone?.includes(id);
  const last = count === 1 && !out;
  const turn = view.current === id;
  return (
    <div data-seat={id} className="absolute w-19 -translate-x-1/2 -translate-y-1/2" style={{ ...place(at), "--pc": player?.color } as CSSProperties}>
      <div className={`flex flex-col items-center ${asleep || out ? "opacity-50" : ""} ${hit ? "animate-[poprawka-hit_0.4s_ease-out]" : ""}`} style={hit ? { animationDelay: `${LAND_MS}ms` } : undefined}>
        <span className="relative">
          <Fan count={count} last={last} />
          {/* Na karcie, nie pod nickiem: przy niskim stole stos zasłoniłby napis. */}
          {last && (
            <span data-last={id} className="absolute top-2 left-1/2 -translate-x-1/2 rounded-full bg-fg px-1.5 text-[11px] leading-4 font-bold whitespace-nowrap text-bg">
              ostatnia karta
            </span>
          )}
        </span>
        <span className={`relative flex max-w-full items-center gap-1 rounded-full px-1.5 text-xs leading-4.5 ${turn ? "font-bold text-bg" : "bg-surface text-fg"}`} style={turn ? { backgroundColor: player?.color } : undefined}>
          <span className="truncate">{player?.nick ?? "?"}</span>
          {!out && <span className="font-mono tabular-nums">{count}</span>}
        </span>
      </div>
      {out && <span className="block text-center text-[11px] leading-4">poza grą</span>}
    </div>
  );
}

/** Stół: rywale dookoła, talia, rozrzucony stos i strzałki kierunku. Skutki ostatniego ruchu lecą nad nim, tylko gdy są świeże. */
function Table({ view, me, players, memo, fresh }: { view: PoprawkaView; me: string; players: LobbyPlayer[]; memo: Memo; fresh: boolean }) {
  const spots = seatSpots(view.players, me);
  const colorOf = (id: string) => players.find((p) => p.id === id)?.color;
  const { event } = view;
  const show = event && fresh ? showOf(event, view.players, me) : null;
  const strong = !!show && (show.marks.length > 0 || memo.combo > 1);
  const turnColor = colorOf(view.current);
  return (
    <div className="relative max-h-84 min-h-34 w-full flex-1">
      {/* Osobna warstwa: na elemencie rozciąganym przez flex Chromium liczy cqh jako 0. */}
      <div className="card-table absolute inset-0">
      <div className="card-felt absolute inset-x-3 inset-y-1.5" aria-hidden="true" />
      {/* Kierunek: strzałki po obwodzie w kolorze osoby z turą; Zmiana planu przewraca je na drugą stronę. */}
      <svg data-dir={view.dir} viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-x-[21%] top-[29%] overflow-visible h-[62%] w-[58%] transition-transform duration-500" style={{ transform: `scaleX(${view.dir})`, color: turnColor }} aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke">
          <path d="M4 62 A47 47 0 0 1 32 7" vectorEffect="non-scaling-stroke" />
          <path d="M68 7 A47 47 0 0 1 96 62" vectorEffect="non-scaling-stroke" />
          <path d="M25 5 L33 6.5 L29 17" vectorEffect="non-scaling-stroke" />
          <path d="M89 57 L96 64 L100 53" vectorEffect="non-scaling-stroke" />
        </g>
      </svg>

      {view.players.filter((id) => id !== me).map((id) => (
        <Seat
          // Trafienie montuje miejsce od nowa, żeby drugie z rzędu też drgnęło.
          key={show?.hit.includes(id) ? `${id}:${event!.seq}` : id}
          id={id}
          at={spots[id]}
          view={view}
          player={players.find((p) => p.id === id)}
          hit={!!show?.hit.includes(id)}
          asleep={event?.skipped === id}
        />
      ))}

      <div className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1" style={place(DECK)}>
        <span className="relative block h-[min(4.25rem,44cqh)] w-[min(3rem,31cqh)]" aria-hidden="true">
          {[2, 1, 0].filter((i) => view.deck > i * 8).map((i) => (
            <span key={i} className="card-back absolute inset-0" style={{ transform: `translate(${i * 2}px, ${i * 2}px)` }} />
          ))}
        </span>
        <span role="img" className="font-mono text-[11px] leading-none text-fg tabular-nums" aria-label={`Talia: ${view.deck}`}>
          {view.deck}
        </span>
      </div>

      {show?.from && (
        <span
          key={`wave${event!.seq}`}
          className="absolute -mt-8 -ml-8 size-16 animate-[poprawka-wave_0.5s_ease-out_both] rounded-full border-3"
          style={{ ...place(PILE), borderColor: colorOf(event!.player), "--reach": strong ? 3.4 : 2, animationDelay: `${LAND_MS - 60}ms` } as CSSProperties}
          aria-hidden="true"
        />
      )}
      {memo.pile.map((entry, i) => {
        const { angle, x, y } = scatter(entry);
        const top = i === memo.pile.length - 1;
        const landing = top && !!show?.from;
        return (
          <div
            key={entry.seq}
            data-top={top ? entry.id : undefined}
            role={top ? "img" : undefined}
            aria-label={top ? `Na stosie: ${cardName(entry.id)}` : undefined}
            aria-hidden={top ? undefined : true}
            className="absolute"
            style={{ ...place(PILE), marginLeft: x, marginTop: y, zIndex: i }}
          >
            <div className="-translate-x-1/2 -translate-y-1/2">
              <div
                className={`paper-card flex h-[min(6.25rem,62cqh)] w-[min(4.75rem,47cqh)] items-center justify-center ${top ? "" : "paper-dim"} ${landing ? "animate-[poprawka-land_0.4s_ease-in]" : ""}`}
                style={{ transform: `rotate(${angle}deg)`, "--rot": `${angle}deg`, ...(landing && path(show!.from!, PILE)) } as CSSProperties}
              >
                <Face id={entry.id} big />
              </div>
            </div>
          </div>
        );
      })}

      {show && (
        <div key={event!.seq} className="pointer-events-none absolute inset-0 z-10" aria-hidden="true">
          {show.flights.map(({ from, to, delay }, i) => (
            <span key={i} className="absolute -mt-5 -ml-3.5" style={place(to)}>
              <span className="card-back block h-10 w-7 animate-[poprawka-deal_0.45s_ease-in-out_both]" style={{ ...path(from, to), animationDelay: `${delay}ms` } as CSSProperties} />
            </span>
          ))}
          {show.marks.map(({ at, mark, text, delay }, i) => {
            const Sign = MARK[mark];
            return (
              <span key={i} className="absolute -translate-x-1/2 -translate-y-1/2" style={place(at)}>
                <span className="flex animate-[poprawka-stamp_1.4s_ease-out_both] items-center gap-1 rounded-chip bg-fg px-2.5 py-1 font-mono text-2xl leading-none font-extrabold text-bg tabular-nums" style={{ animationDelay: `${delay}ms` }}>
                  {Sign ? <Sign size={30} weight="fill" /> : text}
                  {mark === "extra" && memo.combo > 1 && `×${memo.combo}`}
                </span>
              </span>
            );
          })}
          {memo.combo > 1 && show.marks.every((m) => m.mark !== "extra") && (
            <span className="absolute -translate-x-1/2 -translate-y-1/2" style={place({ x: 76, y: 42 })}>
              <span className="block animate-[poprawka-stamp_1.4s_ease-out_both] rounded-chip bg-fg px-2.5 py-1 font-mono text-2xl leading-none font-extrabold text-bg tabular-nums" style={{ animationDelay: `${LAND_MS}ms` }}>
                ×{memo.combo}
              </span>
            </span>
          )}
        </div>
      )}
      </div>
    </div>
  );
}

/** Pod stołem: co teraz pasuje i co się przed chwilą stało. */
function Status({ view, nick }: { view: PoprawkaView; nick: Nick }) {
  const { name, Icon } = SUBJECT[view.subject];
  const { symbol, subject } = POPRAWKA_CARDS[view.top];
  return (
    <div className="flex flex-col gap-0.5">
      <p data-subject={view.subject} className="flex items-center gap-1.5 leading-6">
        <span className="text-sm text-fg-muted">Pasuje</span>
        <Icon size={20} weight="bold" className="shrink-0" aria-hidden="true" />
        <span className="min-w-0 truncate font-bold">
          {name}
          {subject && <span className="font-normal text-fg-muted"> albo {EFFECT[symbol]?.name ?? grade(symbol)}</span>}
        </span>
        <span role="img" className="ml-auto shrink-0 font-mono text-xs text-fg-muted tabular-nums" aria-label={`Tura ${view.turn} z ${poprawkaTurnLimit(view.players.length)}`}>
          {view.turn}/{poprawkaTurnLimit(view.players.length)}
        </span>
      </p>
      <p className="min-h-5 text-sm leading-5" role="status" data-event>
        {view.event ? eventText(view.event, nick, view.players.length === 2) : "Dołóż ten sam przedmiot albo symbol."}
      </p>
    </div>
  );
}

const CONFETTI = Array.from({ length: 36 }, (_, i) => {
  const angle = i * 2.4;
  const far = 90 + ((i * 47) % 130);
  return { x: Math.cos(angle) * far, y: Math.sin(angle) * far * 1.3, delay: 250 + (i % 5) * 25 };
});

/** Ostatnia karta uderza w środek ekranu, zanim widać wynik. Nic nie blokuje: dotknięcia przechodzą do przycisków pod spodem. */
function Finale({ card, name, color }: { card: number; name: string; color: string | undefined }) {
  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-50 flex animate-[poprawka-finale_1.8s_ease-out_forwards] flex-col items-center justify-center gap-8 bg-bg" style={{ "--pc": color } as CSSProperties} aria-hidden="true">
      <div className="relative">
        {CONFETTI.map(({ x, y, delay }, i) => (
          <span
            key={i}
            className="absolute top-1/2 left-1/2 h-3 w-2 animate-[poprawka-confetti_1.2s_ease-out_both]"
            style={{ backgroundColor: i % 3 === 2 ? "var(--color-fg)" : color, "--dx": `${x}px`, "--dy": `${y}px`, animationDelay: `${delay}ms` } as CSSProperties}
          />
        ))}
        <div className="paper-card paper-win relative flex h-44 w-34 animate-[poprawka-slam_0.45s_ease-in] items-center justify-center" style={{ transform: "rotate(-6deg)" }}>
          <Face id={card} big />
        </div>
      </div>
      <p className="max-w-full truncate px-4 text-3xl font-extrabold" style={{ color }}>
        {name} bez kart!
      </p>
    </div>,
    document.body,
  );
}

interface HandProps {
  view: PoprawkaView;
  me: string;
  players: LobbyPlayer[];
  draft: Draft;
  onDraft: (draft: Draft) => void;
  onMove: (move: PoprawkaMove) => void;
  /** Karty, które przyszły na oczach gracza (dobranie, zamiana). */
  isNew?: (id: number) => boolean;
  /** Moje zagrania z rzędu bez dobierania; pokazywane od trzech. */
  streak?: number;
}

/** Rząd akcji: „Dobierz” i „Zagraj”, a przy karcie bez przedmiotu w tym samym miejscu wybór przedmiotu, potem osoby. Bez hooków, żeby dało się go sprawdzić bez DOM. */
export function Actions({ view, me, players, draft, onDraft, onMove }: HandProps) {
  const { active, card, wild, targets } = options(view, me, draft);
  const color = players.find((p) => p.id === me)?.color;
  const stamp = { nonce: view.nonce, turn: view.turn };
  const send = playMove(view, me, draft);
  const back = (to: Draft, label: string) => (
    <button type="button" className="btn btn-ghost size-13 shrink-0 px-0" aria-label={label} onClick={() => onDraft(to)}>
      <ArrowLeft size={20} weight="bold" aria-hidden="true" />
    </button>
  );

  if (wild && !draft.subject) {
    return (
      <div className="flex gap-1.5" role="group" aria-label="Przedmiot">
        {/* Dobranej karty nie da się odłożyć na bok, więc zamiast powrotu jest „Zostaw”. */}
        {view.phase === "drawn" ? (
          <button type="button" className="btn btn-ghost min-h-13 shrink-0 px-2 text-sm" onClick={() => onMove({ type: "pass", ...stamp })}>
            Zostaw
          </button>
        ) : (
          back({}, "Wróć do ręki")
        )}
        {POPRAWKA_SUBJECTS.map((subject) => {
          const { name, Icon } = SUBJECT[subject];
          const move = playMove(view, me, { ...draft, card: card!, subject });
          return (
            <button
              key={subject}
              type="button"
              className="btn btn-player min-h-13 min-w-0 flex-1 flex-col gap-0.5 px-0 text-xs"
              style={{ backgroundColor: color }}
              onClick={() => (move ? onMove(move) : onDraft({ card: card!, subject }))}
            >
              <Icon size={20} weight="bold" aria-hidden="true" />
              {name}
            </button>
          );
        })}
      </div>
    );
  }

  if (targets.length) {
    return (
      <div className="flex gap-1.5" role="group" aria-label="Z kim się zamieniasz">
        {back({ card: card! }, "Wróć do przedmiotu")}
        <div className={`grid min-w-0 flex-1 gap-1.5 ${targets.length > 2 ? "grid-cols-3" : "grid-cols-2"}`}>
          {targets.map((id) => {
            const p = players.find((pl) => pl.id === id);
            return (
              <button
                key={id}
                type="button"
                className="btn btn-player min-h-12 min-w-0 flex-col gap-0 px-1 text-sm"
                style={{ backgroundColor: p?.color }}
                onClick={() => {
                  const move = playMove(view, me, draft, id);
                  if (move) onMove(move);
                }}
              >
                <span className="w-full truncate">{p?.nick ?? "?"}</span>
                <span className="text-xs font-medium">{cards(view.counts[id])}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const full = view.hand.length >= POPRAWKA_MAX_HAND;
  const skip = view.phase === "drawn" ? "Zostaw" : view.phase === "extra" || full ? "Koniec tury" : "Dobierz";
  return (
    <div className="flex gap-1.5">
      <button type="button" className={`btn flex-1 ${active && card === null ? "btn-player" : "btn-ghost"}`} style={active && card === null ? { backgroundColor: color } : undefined} disabled={!active} onClick={() => onMove({ type: view.phase === "play" ? "draw" : "pass", ...stamp })}>
        {skip}
      </button>
      <button type="button" className="btn btn-player flex-1" style={{ backgroundColor: color }} disabled={!send} onClick={() => send && onMove(send)}>
        Zagraj
      </button>
    </div>
  );
}

/** Ręka w tacy: 6 kolumn, do 18 kart w trzech rzędach, po przedmiocie i symbolu. Bez hooków, żeby dało się ją sprawdzić bez DOM. */
export function HandControls(props: HandProps) {
  const { view, me, players, draft, onDraft, isNew = () => false, streak = 0 } = props;
  const { active, fitting, card } = options(view, me, draft);
  const nick = (id: string) => players.find((p) => p.id === id)?.nick ?? "?";
  const color = players.find((p) => p.id === me)?.color;
  return (
    <StickyBar className="mt-auto">
      <div className="flex w-full flex-col gap-2.5">
        <div className="flex min-h-5 items-center justify-between gap-2 text-sm leading-5">
          <p data-hint>{hint(view, me, draft, nick)}</p>
          {streak >= 3 && card === null && (
            <span key={streak} data-streak={streak} className={`flex shrink-0 items-center gap-1 rounded-full px-2 font-bold text-bg ${isNew(-streak) ? "animate-[stone-pop_0.35s_ease-out]" : ""}`} style={{ backgroundColor: color }}>
              <Fire size={14} weight="fill" aria-hidden="true" />
              Seria <span className="font-mono tabular-nums">{streak}</span>
            </span>
          )}
        </div>
        <div className="grid grid-cols-6 gap-1.5" role="group" aria-label="Twoja ręka" style={{ "--pc": color } as CSSProperties}>
          {/* Id rosną po przedmiocie, potem po symbolu, a karty bez przedmiotu są na końcu. */}
          {[...view.hand].sort((a, b) => a - b).map((id) => {
            const on = card === id;
            const fits = fitting.includes(id);
            return (
              <button
                key={id}
                type="button"
                data-card={id}
                className={`paper-card relative flex h-13 items-center justify-center transition-transform duration-180 ${on ? "paper-lift" : active ? (fits ? "-translate-y-1" : "paper-dim") : ""} ${isNew(id) ? "animate-[poprawka-draw_0.45s_ease-out_backwards]" : ""}`}
                // Opóźnienie stałe dla karty: zmienione w trakcie cofnęłoby animację.
                style={isNew(id) ? { animationDelay: `${LAND_MS + (id % 5) * 50}ms` } : undefined}
                aria-pressed={on}
                aria-label={`${cardName(id)}${active && !fits ? ", nie pasuje" : ""}`}
                disabled={!fits}
                onClick={() => onDraft(on && view.phase !== "drawn" ? {} : { card: id })}
              >
                <Face id={id} />
                {on && <Check size={12} weight="bold" className="absolute top-0.5 right-0.5" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
        <Actions {...props} />
      </div>
    </StickyBar>
  );
}

/** Koniec: komu co zostało w ręce, od najmniejszej. */
function Final({ view, players, me, nick, places }: { view: PoprawkaView; players: LobbyPlayer[]; me: string; nick: Nick; places?: Props["places"] }) {
  const out = (id: string) => !!view.gone?.includes(id);
  const rows = [...view.players].sort((a, b) => Number(out(a)) - Number(out(b)) || view.counts[a] - view.counts[b]);
  return (
    <ul className="tile flex flex-col gap-3 p-3">
      {rows.map((id) => (
        <li key={id} data-player={id} className="flex flex-col gap-1.5">
          <span className="flex items-center gap-2 text-sm">
            <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: players.find((p) => p.id === id)?.color }} aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate">
              {places?.[id] ? `${places[id]}. ` : ""}
              {nick(id)}
              {id === me && <span className="text-fg-muted"> (ty)</span>}
            </span>
            <span className="text-fg-muted">{out(id) ? "poza grą" : view.counts[id] ? cards(view.counts[id]) : "bez kart"}</span>
          </span>
          {!!view.hands?.[id]?.length && (
            <span className="grid grid-cols-6 gap-1.5">
              {[...view.hands[id]].sort((a, b) => a - b).map((card) => (
                <span key={card} data-left={card} role="img" aria-label={cardName(card)} className="paper-card flex h-13 items-center justify-center">
                  <Face id={card} />
                </span>
              ))}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

export function PoprawkaBoard({ view, me, players, onMove, places, draft, onDraft }: Props & { draft: Draft; onDraft: (draft: Draft) => void }) {
  // Zastane po wejściu albo odświeżeniu leży od razu; animuje się tylko to, co stało się przy graczu.
  const seq = view.event?.seq ?? 0;
  const events = useFresh([seq]);
  const memoRef = useRef<Memo | null>(null);
  const memo = (memoRef.current = advance(memoRef.current, view, me));
  // Seria jako ujemny klucz obok id kart: jeden licznik nowości na rękę.
  const hand = useFresh([...view.hand, -memo.streak]);
  useHarm(harmKey(view, me));
  useStrike(strikeKey(view, me));
  const nick = (id: string) => players.find((p) => p.id === id)?.nick ?? "?";

  if (view.phase === "over") {
    const winner = view.players.find((id) => view.counts[id] === 0);
    return (
      <>
        {winner && events.isNew(seq) && <Finale card={view.top} name={nick(winner)} color={players.find((p) => p.id === winner)?.color} />}
        <Final view={view} players={players} me={me} nick={nick} places={places} />
      </>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-2">
      <Table view={view} me={me} players={players} memo={memo} fresh={events.isNew(seq)} />
      <Status view={view} nick={nick} />
      {view.players.includes(me) && <HandControls view={view} me={me} players={players} draft={draft} onDraft={onDraft} onMove={onMove} isNew={hand.isNew} streak={memo.streak} />}
    </div>
  );
}

export function Poprawka(props: Props) {
  const key = draftKey(props.view);
  const [stored, setStored] = useState<Stored>({ key, draft: {} });
  return <PoprawkaBoard {...props} draft={currentDraft(stored, props.view)} onDraft={(draft) => setStored({ key, draft })} />;
}

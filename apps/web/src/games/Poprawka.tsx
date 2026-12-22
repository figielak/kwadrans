import { ArrowClockwise, ArrowCounterClockwise, ArrowLeft, ArrowsClockwise, Asterisk, Atom, Bed, BookOpen, Check, Exam, Flask, type Icon, Lightning, MathOperations, SealWarning, Student, Swap } from "@phosphor-icons/react";
import {
  type LobbyPlayer,
  POPRAWKA_CARDS,
  POPRAWKA_KOLOKWIUM_DRAW,
  POPRAWKA_MAX_HAND,
  POPRAWKA_SUBJECTS,
  poprawkaFits,
  type PoprawkaEvent,
  type PoprawkaMove,
  type PoprawkaSubject,
  type PoprawkaSymbol,
  poprawkaSwapTargets,
  poprawkaTurnLimit,
  type PoprawkaView,
} from "@kwadrans/games";
import { type CSSProperties, useState } from "react";
import { plural } from "../screens/format.ts";
import { StickyBar, useFresh } from "../screens/ui.tsx";
import { useHarm } from "../vibrate.ts";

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

/** Następna osoba w bieżącym kierunku. */
export const nextPlayer = (view: PoprawkaView) => {
  const n = view.players.length;
  return view.players[(view.players.indexOf(view.current) + view.dir + n) % n];
};

/** Co wolno teraz zrobić z ręką: ekran tylko podpowiada, o legalności decyduje serwer. */
export function options(view: PoprawkaView, me: string, draft: Draft) {
  const active = view.phase !== "over" && view.current === me;
  const fitting = active ? view.hand.filter((id) => poprawkaFits(id, view.top, view.subject) && (view.phase !== "drawn" || id === view.drawn)) : [];
  // Po dobraniu nie ma czego wybierać: pasująca karta unosi się sama.
  const wanted = view.phase === "drawn" ? (draft.card ?? view.drawn) : draft.card;
  const card = wanted !== undefined && wanted !== null && fitting.includes(wanted) ? wanted : null;
  const wild = card !== null && POPRAWKA_CARDS[card].subject === null;
  const targets = card !== null && POPRAWKA_CARDS[card].symbol === "przepisywanie" ? poprawkaSwapTargets(view.counts, view.players, me) : [];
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
  if (symbol === "dziekanka" || (symbol === "zmiana" && view.players.length === 2)) return `${name}: ${next} traci turę`;
  if (symbol === "zmiana") return `${name}: gramy w drugą stronę`;
  if (symbol === "termin") return `${name}: grasz jeszcze raz`;
  if (symbol === "warunek") return "Warunek: wybierz przedmiot, dobierzesz 1";
  if (symbol === "sesja") return "Sesja: wybierz przedmiot, reszta dobierze po 1";
  if (symbol === "przepisywanie") {
    if (!targets.length) return "Przepisywanie: nikt nie ma mniej kart, wybierz sam przedmiot";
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
      {effect ? <effect.Icon size={big ? 40 : 23} weight="fill" /> : <span className={`font-mono leading-none font-semibold tabular-nums ${big ? "text-4xl" : "text-lg"}`}>{grade(symbol)}</span>}
      {big && effect && <span className="px-1 text-center text-xs leading-tight font-bold">{effect.name}</span>}
    </span>
  );
}

/** Stos z wierzchnią kartą; obok to, co musi pasować, kierunek i talia. `small`: ręka w trzech rzędach, stos oddaje jej miejsce. */
function Table({ view, nick, fresh, small }: { view: PoprawkaView; nick: Nick; fresh: boolean; small: boolean }) {
  const { name, Icon } = SUBJECT[view.subject];
  const Turn = view.dir === 1 ? ArrowClockwise : ArrowCounterClockwise;
  const symbol = POPRAWKA_CARDS[view.top].symbol;
  return (
    <div className={`flex items-center gap-5 px-1 ${small ? "" : "py-2"}`}>
      <div
        key={view.top}
        data-top={view.top}
        role="img"
        aria-label={`Na stosie: ${cardName(view.top)}`}
        className={`paper-card flex ${small ? "h-24" : "h-31"} w-24 shrink-0 items-center justify-center ${fresh ? "animate-[stone-pop_0.35s_ease-out]" : ""}`}
      >
        <Face id={view.top} big />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="label">Pasuje</span>
        <span data-subject={view.subject} className="flex items-center gap-1.5 text-lg leading-tight font-bold">
          <Icon size={22} weight="bold" className="shrink-0" aria-hidden="true" />
          <span>
            {name}
            {POPRAWKA_CARDS[view.top].subject && <span className="font-normal text-fg-muted"> albo {EFFECT[symbol]?.name ?? grade(symbol)}</span>}
          </span>
        </span>
        <span className="flex min-w-0 items-center gap-1.5 text-sm">
          <Turn size={16} weight="bold" className="shrink-0" aria-hidden="true" />
          <span className="truncate">
            <span className="text-fg-muted">Potem </span>
            {nick(nextPlayer(view))}
          </span>
        </span>
        <span className="text-xs text-fg-muted">
          Talia <span className="font-mono tabular-nums">{view.deck}</span> · tura{" "}
          <span className="font-mono tabular-nums">
            {view.turn}/{poprawkaTurnLimit(view.players.length)}
          </span>
        </span>
      </div>
    </div>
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
  const { view, me, players, draft, onDraft, isNew = () => false } = props;
  const { active, fitting, card } = options(view, me, draft);
  const nick = (id: string) => players.find((p) => p.id === id)?.nick ?? "?";
  const color = players.find((p) => p.id === me)?.color;
  return (
    <StickyBar className="mt-auto">
      <div className="flex w-full flex-col gap-2.5">
        <p className="min-h-5 text-sm leading-5" data-hint>
          {hint(view, me, draft, nick)}
        </p>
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
                className={`paper-card relative flex h-13 items-center justify-center transition-transform duration-180 ${on ? "paper-lift" : active && !fits ? "paper-dim" : ""} ${isNew(id) ? "animate-[stone-pop_0.35s_ease-out]" : ""}`}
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
  const rows = [...view.players].sort((a, b) => view.counts[a] - view.counts[b]);
  return (
    <ul className="tile flex flex-col gap-3 p-3">
      {rows.map((id) => (
        <li key={id} data-player={id} className="flex flex-col gap-1.5">
          <span className="flex items-center gap-2 text-sm">
            <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: players.find((p) => p.id === id)?.color }} aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate">
              {places ? `${places[id]}. ` : ""}
              {nick(id)}
              {id === me && <span className="text-fg-muted"> (ty)</span>}
            </span>
            <span className="text-fg-muted">{view.counts[id] ? cards(view.counts[id]) : "bez kart"}</span>
          </span>
          {!!view.hands?.[id].length && (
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
  const pile = useFresh([view.top]);
  const hand = useFresh(view.hand);
  useHarm(harmKey(view, me));
  const nick = (id: string) => players.find((p) => p.id === id)?.nick ?? "?";
  const seated = view.players.includes(me);

  if (view.phase === "over") return <Final view={view} players={players} me={me} nick={nick} places={places} />;

  const small = view.hand.length > 12;
  const last = view.players.filter((id) => view.counts[id] === 1);
  return (
    <div className="flex flex-1 flex-col gap-3">
      <Table view={view} nick={nick} fresh={pile.isNew(view.top)} small={small} />
      <p className={`${small ? "min-h-5" : "min-h-10"} text-sm leading-5`} role="status" data-event>
        {view.event ? eventText(view.event, nick, view.players.length === 2) : "Dołóż kartę z tym samym przedmiotem albo symbolem."}
      </p>
      {last.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {last.map((id) => (
            <li key={id} data-last={id} className="flex max-w-full items-center gap-1.5 rounded-chip bg-surface px-2.5 py-1.5 text-sm font-semibold">
              <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: players.find((p) => p.id === id)?.color }} aria-hidden="true" />
              <span className="min-w-0 truncate">{nick(id)}</span>
              <span className="shrink-0">ostatnia karta</span>
            </li>
          ))}
        </ul>
      )}
      {seated && <HandControls view={view} me={me} players={players} draft={draft} onDraft={onDraft} onMove={onMove} isNew={hand.isNew} />}
    </div>
  );
}

export function Poprawka(props: Props) {
  const key = draftKey(props.view);
  const [stored, setStored] = useState<Stored>({ key, draft: {} });
  return <PoprawkaBoard {...props} draft={currentDraft(stored, props.view)} onDraft={(draft) => setStored({ key, draft })} />;
}

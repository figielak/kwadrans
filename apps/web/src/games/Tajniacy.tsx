import { tajniacyTeamsReady, type LobbyPlayer, type TajniacyCard as Card, type TajniacyTeam as Team, type TajniacyView as View } from "@kwadrans/games";
import { ArrowsLeftRight, ChatCircleDots, Check, ClockCounterClockwise, Crown, Eye, Skull, X } from "@phosphor-icons/react";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { plural } from "../screens/format.ts";
import { calm } from "../screens/motion.ts";
import { Sheet, StickyBar, TrayNote, useFresh } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { TAJNIACY_COVERS as covers, TAJNIACY_TEAMS as ink } from "./colors.ts";
import { CoverCard, Figure, MARKS, spy } from "./TajniacyArt.tsx";

const teams = ["red", "blue"] as const;
const names = { red: "Czerwoni", blue: "Niebiescy", neutral: "Neutralny", assassin: "Zabójca" };
const wordCount = (n: number) => plural(n, "hasło", "hasła", "haseł");
const teamLabel = (t: Team) => <span className="font-bold" style={{ color: ink[t] }}><span aria-hidden>{MARKS[t]}</span> {names[t]}</span>;
/** Najdłuższe hasła (9 liter) mają zmieścić się na karcie szerokości 62 px. */
const wordSize = (word: string) => (word.length >= 8 ? "text-[11px]" : word.length >= 6 ? "text-xs" : "text-sm");
/** Karty leżą na stole, a nie w tabeli: każda jest przekręcona o ułamek stopnia, zawsze tak samo. */
const tilt = (i: number) => `rotate(${((i * 7) % 5 - 2) * 0.4}deg)`;

/** Odkrycie: karta agenta spada 0,4 s, a stołu dotyka po około 0,2 s. */
const HIT_MS = 200;
/** Koniec partii: tyle samo hasło leży jeszcze zakryte. */
const HOLD_MS = 450;

/** Uderzenie karty agenta: po trafieniu odskakują tylko sąsiednie karty, po agencie rywala drga cała plansza, a przechodzień nie rusza niczego. */
function jolt(board: HTMLElement, index: number, kind: Card, active: Team) {
  if (calm() || document.hidden) return;
  const nudge = (node: Element | undefined, x: number, y: number) =>
    // `translate`, nie `transform`: przekręcenie karty zostaje, a po ruchu nic nie trzeba przywracać.
    node?.animate([{ translate: "0 0" }, { translate: `${x}px ${y}px`, offset: 0.3 }, { translate: `${x * -0.4}px ${y * -0.4}px`, offset: 0.65 }, { translate: "0 0" }], { duration: 180, delay: HIT_MS, easing: "ease-out" });
  if (kind !== active) {
    if (kind !== "neutral") nudge(board, 4, 2);
    return;
  }
  const [row, col] = [Math.floor(index / 5), index % 5];
  for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
    if ((x || y) && row + y >= 0 && row + y < 5 && col + x >= 0 && col + x < 5) nudge(board.children[index + y * 5 + x], x * 3, y * 3);
  }
}

interface Props {
  view: View;
  players: LobbyPlayer[];
  me: string;
  canMove: boolean;
  onMove: (move: object) => void;
}

export function Tajniacy({ view: v, me, players, canMove, onMove }: Props) {
  const mine = players.find((p) => p.id === me);
  const own = v.teams[me];
  const send = (type: string, extra = {}) => onMove({ type, ...extra, nonce: v.nonce, rev: v.rev });
  const primary = { backgroundColor: mine?.color, color: "var(--color-bg)" };
  const history = useRef<HTMLDialogElement>(null);
  // Wybór dotyczy jednej decyzji: po cudzym strzale albo zmianie tury (`rev`) przepada.
  const [choice, setChoice] = useState<{ rev: number; value: number } | null>(null);
  const chosen = choice?.rev === v.rev ? choice.value : null;
  const choose = (value: number | null) => {
    if (value !== null) navigator.vibrate?.(VIBRATE.place);
    setChoice(value === null ? null : { rev: v.rev, value });
  };
  const fresh = useFresh(v.revealed.flatMap((kind, i) => (kind ? [i] : [])));
  const dealt = useFresh(v.words);
  const hints = useFresh([v.history.length]);
  // Po partii plansza leży w „Szczegółach”: rozwinięcie nie rozdaje jej od nowa, stąd `!over` niżej.
  const board = useRef<HTMLDivElement>(null);
  // Tylko odkrycie na moich oczach: po wejściu i odświeżeniu zastane karty leżą.
  const shown = useRef(v.revealed);
  useEffect(() => {
    const was = shown.current;
    shown.current = v.revealed;
    const index = v.revealed.findIndex((kind, i) => kind !== null && was[i] === null);
    // Koniec partii ma własną odsłonę w wyniku.
    if (index < 0 || !was.length || v.phase === "over" || !board.current) return;
    const kind = v.revealed[index]!;
    jolt(board.current, index, kind, v.history.at(-1)!.team);
    // Kto właśnie dostał ruch, ma już wibrację tury.
    if (kind === own && !canMove) navigator.vibrate?.(VIBRATE.line);
  }, [v.revealed]);
  const person = (id: string) => players.find((p) => p.id === id);
  const captain = !!own && v.captains[own] === me;

  if (v.phase === "teams") return <Teams v={v} me={me} person={person} send={send} primary={primary} />;

  const hint = v.history.at(-1);
  const guessing = v.phase === "guess" && canMove;
  const writing = v.phase === "clue" && canMove;
  const last = hint?.picks.at(-1);
  const over = v.phase === "over";
  return (
    <section className="-mt-2 flex min-w-0 flex-col gap-1.5">
      <div className="flex items-center gap-1.5">
        {teams.map((t) => <Score key={t} v={v} team={t} active={!over && t === v.active} />)}
        <button type="button" className="btn-icon shrink-0" aria-label="Historia wskazówek i składy" onClick={() => history.current?.showModal()}><ClockCounterClockwise size={23} /></button>
      </div>
      <div className="flex items-center justify-between gap-1 text-xs text-fg-muted">
        <span>{!own ? "Oglądasz" : captain ? "Szef wywiadu" : "Agent w terenie"}{own && <> · {teamLabel(own)}</>}</span>
        {v.key && <span className="flex items-center gap-1"><Eye size={14} /> Tajny klucz</span>}
      </div>
      <div ref={board} className="grid grid-cols-5 gap-x-1 gap-y-1.5" role="group" aria-label="Plansza">
        {v.words.map((word, i) => (
          <WordCard
            key={i}
            index={i}
            word={word}
            revealed={v.revealed[i]}
            secret={v.key?.[i]}
            dealt={!over && dealt.isNew(word)}
            isNew={!over && fresh.isNew(i)}
            selected={guessing && chosen === i}
            color={mine?.color}
            onPick={guessing && !v.revealed[i] ? () => choose(chosen === i ? null : i) : undefined}
          />
        ))}
      </div>
      {writing ? (
        // Słowo pada na głos; telefon potrzebuje tylko liczby, bo z niej liczy próby.
        <div className="flex flex-col gap-1.5">
          <p className="text-center text-xs text-fg-muted">Powiedz na głos jedno słowo i ilu haseł dotyczy</p>
          {chosen === null ? (
            <div className="grid grid-cols-5 gap-1" role="group" aria-label="Liczba haseł">
              {Array.from({ length: v.remaining[v.active] }, (_, i) => (
                <button type="button" key={i} className="min-h-12 rounded-chip bg-raised font-mono text-lg font-bold tabular-nums press" aria-label={wordCount(i + 1)} onClick={() => choose(i + 1)}>{i + 1}</button>
              ))}
            </div>
          ) : (
            <div className="flex gap-2">
              <button type="button" className="btn btn-ghost" onClick={() => choose(null)}>Zmień</button>
              <button type="button" className="btn min-w-0 flex-1" style={primary} onClick={() => send("clue", { count: chosen })}>Powiedziane · {wordCount(chosen)}</button>
            </div>
          )}
        </div>
      ) : (
        <>
          {v.phase === "guess" && hint && (
            <div key={v.history.length} role="status" className={`flex min-h-11 items-center gap-2 rounded-chip bg-surface px-3 ${hints.isNew(v.history.length) ? "animate-[row-in_0.22s_var(--ease-settle)]" : ""}`}>
              <ChatCircleDots size={22} weight="fill" className="shrink-0" style={{ color: ink[hint.team] }} aria-hidden />
              <strong className="flex-1 text-lg whitespace-nowrap">{wordCount(hint.count)}</strong>
              <span className="flex items-center gap-1" aria-hidden>
                {Array.from({ length: hint.count + 1 }, (_, i) => (
                  <span key={i} className="size-2 rounded-full" style={i < v.guessesLeft ? { backgroundColor: ink[hint.team] } : { boxShadow: "inset 0 0 0 1px var(--color-fg-subtle)" }} />
                ))}
              </span>
              <span className="shrink-0 text-xs text-fg-muted">Próby: {v.guessesLeft}</span>
            </div>
          )}
          {guessing && hint ? (
            <div className="flex items-center gap-2">
              {hint.picks.length > 0 && <button type="button" className="btn btn-ghost" onClick={() => send("pass")}>Pas</button>}
              {chosen === null ? <p className="flex min-h-13.5 flex-1 items-center justify-center text-sm text-fg-muted">Wybierz hasło na planszy</p> :
                <button type="button" className="btn min-w-0 flex-1" style={primary} onClick={() => send("guess", { index: chosen })}>Odkryj „{v.words[chosen]}”</button>}
            </div>
          ) : !over && (
            <p className="text-center text-sm text-fg-muted" role="status">
              {v.phase === "clue" ? `Wskazówkę podaje ${person(v.captains[v.active]!)?.nick ?? "nieobecny szef"}` : `Zgadują ${names[v.active].toLowerCase()}`}
            </p>
          )}
          {last !== undefined && !guessing && !over && <p className="text-center text-sm">Odkryto „{v.words[last]}” · {names[v.revealed[last]!]}</p>}
        </>
      )}
      <Sheet dialogRef={history} label="Historia wskazówek i składy">
        <div className="flex items-center justify-between">
          <h2 className="section-title">Wskazówki</h2>
          <button type="button" className="btn-icon" aria-label="Zamknij" onClick={() => history.current?.close()}><X size={20} /></button>
        </div>
        <ol className="flex flex-col gap-2 pb-4">
          {[...v.history].reverse().map((h, i) => (
            <li key={v.history.length - i} className="flex items-center gap-3 rounded-chip bg-raised p-2.5">
              <span className="spy-cover grid size-11 shrink-0 place-items-center font-mono text-lg font-bold tabular-nums" style={spy(h.team)}>{h.count}</span>
              <div className="min-w-0 flex-1 text-sm">
                <p>{teamLabel(h.team)} · {wordCount(h.count)}</p>
                <p className="mt-1 flex flex-wrap gap-1">
                  {h.picks.length ? h.picks.map((j) => <Chip key={j} word={v.words[j]} kind={v.revealed[j]!} />) : <span className="text-fg-muted">Bez strzału</span>}
                </p>
              </div>
            </li>
          ))}
          {!hint && <li className="text-sm text-fg-muted">Nie było jeszcze wskazówek.</li>}
        </ol>
        {teams.map((t) => <p key={t} className="py-1 text-sm wrap-anywhere">{teamLabel(t)} · {roster(v, t).map((p) => `${person(p)?.nick}${v.captains[t] === p ? " (szef)" : ""}`).join(", ")}</p>)}
      </Sheet>
    </section>
  );
}

const roster = (v: View, team: Team) => v.players.filter((id) => v.teams[id] === team && !v.gone.includes(id));

/** Odkryte hasło w historii: kolor i znak karty. */
function Chip({ word, kind }: { word: string; kind: Card }) {
  return (
    <span className="spy-cover inline-flex items-center gap-1 rounded-pip px-1.5 py-0.5 text-xs font-semibold" style={spy(kind)} title={names[kind]}>
      <span className="text-[9px]" aria-hidden>{MARKS[kind]}</span>{word}
    </span>
  );
}

/** Drużyna nad planszą: ile haseł zostało. Drużyna z turą ma pełną kartę w swoim kolorze, druga czeka przygaszona. */
function Score({ v, team, active }: { v: View; team: Team; active: boolean }) {
  const count = useFresh([v.remaining[team]]);
  const total = v.remaining[team] + v.revealed.filter((kind) => kind === team).length;
  return (
    <div className={`flex h-12 min-w-0 flex-1 items-end gap-1 overflow-hidden rounded-chip pr-2.5 transition-colors duration-180 ${active ? "" : "bg-surface"}`} style={active ? { backgroundColor: covers[team] } : { color: ink[team] }}>
      <Figure kind={team} cut={active ? covers[team] : "var(--color-surface)"} className={`-ml-0.5 h-9 w-10 shrink-0 transition-transform duration-180 ease-spring ${active ? "" : "translate-y-1.5"}`} />
      <span className="flex min-w-0 flex-1 flex-col gap-1.5 self-center">
        <span className="truncate text-xs leading-none font-bold" >{names[team]}</span>
        <span className="flex gap-0.5" aria-hidden>
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className="h-2 min-w-0 max-w-1.5 flex-1 rounded-full" style={i < v.remaining[team] ? { backgroundColor: active ? "var(--color-paper)" : ink[team] } : { boxShadow: `inset 0 0 0 1px ${active ? "var(--color-paper)" : "var(--color-line-2)"}` }} />
          ))}
        </span>
      </span>
      <span key={v.remaining[team]} role="img" className={`self-center font-mono text-xl font-bold text-fg tabular-nums ${count.isNew(v.remaining[team]) ? "animate-[stone-pop_0.35s_ease-out]" : ""}`} aria-label={`Pozostało ${v.remaining[team]}`}>{v.remaining[team]}</span>
    </div>
  );
}

/** Jedno hasło: papierowa karta, u szefa zabarwiona kluczem, a po odkryciu przykryta kartą agenta. */
function WordCard({ index, word, revealed, secret, dealt, isNew, selected, color, onPick }: {
  index: number; word: string; revealed: Card | null; secret?: Card; dealt: boolean; isNew: boolean; selected: boolean; color?: string; onPick?: () => void;
}) {
  const kind = revealed ?? secret;
  const label = kind ? `${word}, ${names[kind]}${revealed ? ", odkryte" : ""}` : word;
  const paper = `paper-card bg-none relative flex h-full w-full items-center justify-center text-center ${secret ? `spy-key ${secret === "assassin" ? "spy-assassin" : ""}` : ""} ${selected ? "paper-lift" : ""}`;
  const face = (
    <>
      {secret && (
        <span aria-hidden className="absolute inset-x-0 top-1 grid place-items-center text-[10px] leading-none" style={secret === "assassin" ? undefined : { color: `color-mix(in srgb, ${covers[secret]} 80%, var(--color-paper-ink))` }}>
          {secret === "assassin" ? <Skull weight="fill" size={14} /> : MARKS[secret]}
        </span>
      )}
      <span className={`leading-none font-bold tracking-[-0.01em] ${secret ? "mt-2.5" : ""} ${wordSize(word)}`}>{word}</span>
    </>
  );
  const style = { ...(secret && spy(secret)), "--pc": color } as CSSProperties;
  return (
    // Papier bez szumu (`bg-none`): 25 małych haseł ma być jak najjaśniejszych. Klucz i strzał zmieniają tylko wnętrze: karta agenta zostaje zamontowana, więc nie spada drugi raz.
    <div
      className={`relative h-[clamp(48px,calc((100dvh-416px)/5),68px)] min-w-0 ${dealt ? "animate-[row-in_0.22s_var(--ease-settle)_both]" : ""}`}
      // Rozdanie idzie po skosie od lewego górnego rogu, razem 0,5 s.
      style={{ transform: tilt(index), animationDelay: dealt && !calm() ? `${(Math.floor(index / 5) + (index % 5)) * 35}ms` : undefined }}
      role={onPick ? undefined : "img"} aria-label={onPick ? undefined : label}>
      {revealed ? null : onPick ? (
        <button type="button" className={`${paper} transition-transform duration-180`} style={style} aria-label={label} aria-pressed={selected} onClick={onPick}>{face}</button>
      ) : (
        <div className={paper} style={style}>{face}</div>
      )}
      {revealed && <CoverCard kind={revealed} word={word} size={word.length >= 8 ? "text-[10px]" : "text-[11px]"} className={`h-full w-full ${isNew ? "animate-[spy-cover_0.4s_ease-out]" : ""}`} />}
    </div>
  );
}

/** Składy przed rozdaniem: dwie teczki z postacią drużyny, miejscem szefa i listą agentów. */
function Teams({ v, me, person, send, primary }: { v: View; me: string; person: (id: string) => LobbyPlayer | undefined; send: (type: string, extra?: object) => void; primary: CSSProperties }) {
  const own = v.teams[me];
  // Osoba, która właśnie zmieniła drużynę albo została szefem, wchodzi na swoje nowe miejsce.
  const place = (id: string) => `${v.teams[id]}:${v.captains[v.teams[id]] === id}:${id}`;
  const moved = useFresh(v.players.map(place));
  const seat = (id: string, boss = false) => (
    <li key={place(id)} className={`${moved.isNew(place(id)) ? (boss ? "animate-[stone-pop_0.35s_ease-out]" : "animate-[row-in_0.22s_var(--ease-settle)]") : ""} flex min-w-0 items-center gap-2 text-sm ${boss ? "min-h-12 rounded-chip bg-raised px-2" : "min-h-7 px-2"}`}>
      {boss ? <Crown size={18} weight="fill" className="shrink-0 text-gold" aria-label="Szef" /> : <span className="mx-1 size-2.5 shrink-0 rounded-full" style={{ backgroundColor: person(id)?.color }} aria-hidden />}
      <span className={`truncate ${boss ? "font-bold" : ""}`} title={person(id)?.nick}>{person(id)?.nick}</span>
      {me === id && <span className="shrink-0 text-xs text-fg-muted">(ty)</span>}
      {v.ready.includes(id) && <Check size={16} weight="bold" className="ml-auto shrink-0 animate-[stone-pop_0.35s_ease-out] text-success" aria-label="Gotowe" />}
    </li>
  );
  const enough = teams.every((t) => roster(v, t).length >= 2);
  const valid = tajniacyTeamsReady(v);
  const waiting = v.players.filter((id) => !v.gone.includes(id) && !v.ready.includes(id)).length;
  return (
    <>
      <div className="grid grid-cols-2 items-start gap-2">
        {teams.map((t) => {
          const boss = v.captains[t];
          return (
            <section key={t} className="min-w-0 overflow-hidden rounded-tile bg-surface" style={own === t ? { boxShadow: `inset 0 0 0 2px ${covers[t]}` } : undefined} aria-label={names[t]}>
              <div className="relative h-17 overflow-hidden px-3 pt-2.5" style={{ backgroundColor: covers[t] }}>
                <Figure kind={t} cut={covers[t]} className="absolute -right-2 bottom-0 h-13 w-18 text-paper" />
                <h2 className="relative text-[17px] leading-none font-extrabold tracking-[-0.02em]">{names[t]} <span className="align-middle text-[11px]" aria-hidden>{MARKS[t]}</span></h2>
              </div>
              <ul className="flex flex-col gap-0.5 p-2">
                {boss ? seat(boss, true) : (
                  <li>
                    {own === t ? (
                      <button type="button" className="press flex min-h-12 w-full items-center justify-center gap-1.5 rounded-chip border-[1.5px] border-dashed border-fg-subtle text-sm font-semibold" onClick={() => send("captain")}>
                        <Crown size={18} aria-hidden />Zostań szefem
                      </button>
                    ) : (
                      <p className="flex min-h-12 items-center justify-center gap-1.5 rounded-chip border-[1.5px] border-dashed border-line-2 text-sm text-fg-muted"><Crown size={18} aria-hidden />Brakuje szefa</p>
                    )}
                  </li>
                )}
                {roster(v, t).filter((id) => id !== boss).map((id) => seat(id))}
                {own && own !== t && (
                  <li>
                    <button type="button" className="press flex min-h-12 w-full items-center justify-center gap-1.5 rounded-chip text-sm font-semibold" style={{ color: ink[t] }} onClick={() => send("team", { team: t })}>
                      <ArrowsLeftRight size={18} aria-hidden />Przejdź tutaj
                    </button>
                  </li>
                )}
                {own === t && boss === me && (
                  <li><button type="button" className="press min-h-12 w-full rounded-chip text-sm text-fg-muted" onClick={() => send("captain")}>Oddaj rolę szefa</button></li>
                )}
              </ul>
            </section>
          );
        })}
      </div>
      {v.players.length <= 6 && <p className="text-center text-sm text-balance text-fg-muted">Szef zna klucz i podpowiada. Agenci odkrywają hasła.</p>}
      <StickyBar className="mt-auto">
        {own && valid && !v.ready.includes(me) ? (
          <button type="button" className="btn w-full" style={primary} onClick={() => send("ready")}>Potwierdź skład</button>
        ) : (
          <TrayNote>{!own ? "Oglądasz. Gracze ustalają składy" : !enough ? "W każdej drużynie potrzeba 2 osób" : !valid ? "Każda drużyna potrzebuje szefa" : `Skład potwierdzony, jeszcze ${plural(waiting, "osoba", "osoby", "osób")}`}</TrayNote>
        )}
      </StickyBar>
    </>
  );
}

/**
 * Wynik: karta zwycięskiej drużyny z hasłem, które rozstrzygnęło, i dwa składy.
 * `live`: koniec na moich oczach. Hasło leży jeszcze chwilę zakryte, spada na nie karta agenta, a kolor zwycięzców rozlewa się od niej. Razem około 1,1 s; taca działa od początku.
 */
export function TajniacySummary({ view: v, me, nick, color, live, onDone }: { view: View; me: string; nick: (id: string) => string; color: (id: string) => string | undefined; live: boolean; onDone: () => void }) {
  const [show] = useState(() => live && !calm());
  const own = v.teams[me];
  const team = v.won!;
  const last = v.history.at(-1)!;
  const index = last.picks.at(-1)!;
  const word = v.words[index];
  const kind = v.revealed[index]!;
  const reason = kind === "assassin" ? "Zabójca" : last.team === team ? "Ostatni agent" : "Rywal odkrył ostatniego agenta";
  // Przegrani czują uderzenie karty; nagrodę wygranych daje `Game.tsx` po odsłonie. Odświeżenie niczego nie powtarza.
  const [witnessed] = useState(live);
  useEffect(() => {
    if (!witnessed) return;
    const hit = setTimeout(() => {
      if (own && own !== team) navigator.vibrate?.(VIBRATE.harm);
    }, show ? HOLD_MS + HIT_MS : 0);
    const done = setTimeout(onDone, show ? HOLD_MS + HIT_MS + 280 : 0);
    return () => {
      clearTimeout(hit);
      clearTimeout(done);
    };
  }, []);
  const after = (ms: number): CSSProperties | undefined => (show ? { animationDelay: `${HOLD_MS + ms}ms` } : undefined);
  const enter = show ? "animate-[row-in_0.22s_var(--ease-settle)_both]" : "";
  return (
    <section className="flex flex-col gap-2" aria-label="Wynik partii">
      <div className="relative overflow-hidden rounded-tile bg-raised px-4 pt-3.5 pb-4">
        <div className={`absolute inset-0 ${show ? "animate-[spy-flood_0.45s_ease-out_both]" : ""}`} style={{ backgroundColor: covers[team], ...after(HIT_MS) }} aria-hidden>
          <Figure kind={team} cut={covers[team]} className="absolute -right-6 bottom-0 h-24 w-32 text-paper" />
        </div>
        <h1 className={`relative text-[30px] leading-none font-extrabold tracking-[-0.03em] ${enter}`} style={after(HIT_MS + 220)}>{own === team ? "Wygrywacie!" : `Wygrywają ${names[team].toLowerCase()}`}</h1>
        <p className={`relative mt-1.5 text-sm font-semibold ${enter}`} style={after(HIT_MS + 280)}>{reason}</p>
        <div className="paper-card relative mt-2 grid h-17 w-25 -rotate-3 place-items-center bg-none p-0.5 pb-1">
          <span className="col-start-1 row-start-1 text-sm font-bold" aria-hidden>{word}</span>
          <CoverCard kind={kind} word={word} size="text-sm" className={`col-start-1 row-start-1 h-full w-full ${show ? "animate-[spy-cover_0.4s_ease-out_both]" : ""}`} style={after(0)} />
        </div>
      </div>
      {[team, ...teams.filter((t) => t !== team)].map((t) => (
        <div key={t} className={`tile flex flex-col gap-1 px-3 py-2.5 ${enter}`} style={after(HIT_MS + 280)}>
          <div className="flex items-center justify-between">
            {teamLabel(t)}
            <span className="text-xs text-fg-muted">Pozostało <b className="font-mono text-sm text-fg tabular-nums">{v.remaining[t]}</b></span>
          </div>
          <ul className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
            {roster(v, t).sort((a, b) => Number(b === v.captains[t]) - Number(a === v.captains[t])).map((id) => (
              <li key={id} className="flex min-w-0 items-center gap-1.5">
                {v.captains[t] === id ? <Crown size={14} weight="fill" className="shrink-0 text-gold" aria-label="Szef" /> : <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color(id) }} aria-hidden />}
                <span className={`wrap-anywhere ${id === me ? "font-bold" : ""}`}>{nick(id)}{id === me && " (ty)"}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

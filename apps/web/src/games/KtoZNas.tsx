import { ktoZNas } from "@kwadrans/games";
import { ArrowLeft, CaretRight, Check, Key, UsersThree, X } from "@phosphor-icons/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useKtoZNas } from "../ktoZNasNet.ts";
import type { SavedParty } from "../party.ts";
import { useAwake } from "../screens/awake.ts";
import { onRadioKeys } from "../screens/radios.ts";
import { Screen, Sheet, StickyBar, TimePill, Toast, TrayNote, useSeconds, useToast } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { byNick, columns, finalTitle, hitText, keepsResult, people, revealText, STOPPED } from "./ktoZNasShow.ts";

const { CATEGORIES, MAX_PLAYERS, MIN_PLAYERS, QUESTION_SECONDS, ROUNDS } = ktoZNas;
type Action = ktoZNas.Action;
type Tile = ktoZNas.Tile;
type View = ktoZNas.View;
type Act = (action: Action) => void;
const NAME = "Kto z nas?";
/** Na tyle sekund przed końcem telefon sam wysyła wybraną, ale niepotwierdzoną odpowiedź. */
const AUTO_SEND_SECONDS = 2;

/** „Kto z nas?” zamiast sali: zbiórka, pytania i wynik. Pyta serwer sama, a `onDone` wraca na salę z numerem opuszczonej gry. */
export function KtoZNas({ party, onDone, onGone }: { party: SavedParty; onDone: (left: string | null) => void; onGone: (why: "ended" | "lost") => void }) {
  const { view: latest, ready, silent, act } = useKtoZNas(party, onGone);
  const [toast, showToast] = useToast();
  const [busy, setBusy] = useState(false);
  const shown = useRef<View | null>(null);
  if (!keepsResult(shown.current, latest)) shown.current = latest;
  useAwake();

  const send = async (action: Action) => {
    setBusy(true);
    try {
      await act(action);
    } catch (error) {
      showToast((error as Error).message);
    }
    setBusy(false);
  };
  const leave = async (id: string) => {
    // Bez odpowiedzi serwera i tak wracam na salę; najwyżej zostanę na liście do końca gry.
    await act({ type: "leave", id }).catch(() => {});
    onDone(id);
  };
  return <KtoZNasScreen view={shown.current} next={shown.current === latest ? null : latest} ready={ready} silent={silent} busy={busy} toast={toast} onAct={send} onLeave={leave} onDone={() => onDone(shown.current?.id ?? null)} />;
}

/** Sam ekran, bez sieci. `next`: gra założona już po tej, której wynik oglądam. */
export function KtoZNasScreen({ view, next = null, ready = true, silent = false, busy = false, toast = null, onAct, onLeave, onDone }: {
  view: View | null;
  next?: View | null;
  ready?: boolean;
  silent?: boolean;
  busy?: boolean;
  toast?: string | null;
  onAct: Act;
  onLeave: (id: string) => void;
  onDone: () => void;
}) {
  const me = view?.me ?? null;
  const running = view?.joined && (view.phase === "question" || view.phase === "reveal");
  // Zbiórka i tabela mogą być dłuższe niż ekran. Nowy etap zaczyna się przy nagłówku.
  useLayoutEffect(() => { window.scrollTo(0, 0); }, [view?.id, view?.phase, view?.round]);
  const mine = view?.phase === "reveal" && !!view.reveal?.leaders.some((p) => p.id === me);
  return (
    <Screen name="ktoZNas" dropped={silent}>
      <Toast text={toast} />
      {/* Telefon wskazanej osoby świeci kolorem: cały stół widzi, o kogo chodzi. */}
      {mine && <div key={view.round} className="bf-flood bf-flood-in bg-accent" aria-hidden />}
      {running ? (
        <div className="flex h-[calc(100dvh-var(--top))] flex-col gap-3.5">
          <Match view={view} me={me} lit={mine} busy={busy} onAct={onAct} onLeave={() => onLeave(view.id)} />
        </div>
      ) : !ready ? (
        <p role="status" className="py-6 text-center text-fg-muted">Wczytywanie…</p>
      ) : view?.phase === "over" ? (
        <Over view={view} next={next} me={me} busy={busy} onAct={onAct} onDone={onDone} />
      ) : (
        <Gather view={view} me={me} busy={busy} onAct={onAct} onBack={() => (view?.joined ? onLeave(view.id) : onDone())} />
      )}
    </Screen>
  );
}

/** Zbiórka: nikt nie trafia do gry, dopóki sam nie dołączy. Bez założonej gry ten sam ekran ją zakłada. */
function Gather({ view, me, busy, onAct, onBack }: { view: View | null; me: number | null; busy: boolean; onAct: Act; onBack: () => void }) {
  const [picked, setPicked] = useState(CATEGORIES[0].id);
  const waiting = !view || view.phase === "lobby";
  const hosting = !view || (view.joined && view.host === me);
  const category = view?.category ?? picked;
  const chosen = CATEGORIES.find((c) => c.id === category)!;
  const host = view?.players.find((p) => p.id === view.host);
  const missing = MIN_PLAYERS - (view?.players.length ?? 0);
  const pick = (id: string) => {
    if (!view) setPicked(id);
    else if (id !== category) onAct({ type: "category", id: view.id, category: id });
  };
  return (
    <>
      <button type="button" className="-ml-2 flex min-h-12 items-center gap-1.5 self-start px-2 text-sm text-fg-muted" onClick={onBack}>
        <ArrowLeft size={16} weight="bold" aria-hidden />
        {view?.joined ? "Wyjdź na salę" : "Na salę"}
      </button>
      <section className="tile flex flex-col gap-2 p-4">
        <h1 className="screen-title">{NAME}</h1>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm leading-snug">
          <li>{ROUNDS} pytań, na każde {QUESTION_SECONDS} sekund.</li>
          <li>Wskazujesz osobę, która najbardziej pasuje, a potem typujesz, kto dostanie najwięcej głosów. Trafiony typ to 1 pkt.</li>
          <li>Głosy są anonimowe. Wszyscy widzą tylko, kto wygrał pytanie i iloma głosami.</li>
          <li>Wskazać można tylko osoby, które same dołączyły.</li>
        </ul>
      </section>
      {waiting && (
        <section className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="label shrink-0">Pytania</h2>
            <p id="ktozn-hint" className="text-right text-xs text-fg-muted" aria-live="polite">{chosen.hint}</p>
          </div>
          {hosting ? (
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Pytania" onKeyDown={onRadioKeys}>
              {CATEGORIES.map((c) => (
                <button key={c.id} type="button" role="radio" tabIndex={c.id === category ? 0 : -1} aria-checked={c.id === category} aria-describedby={c.id === category ? "ktozn-hint" : undefined} disabled={busy} className={`flex min-h-12 items-center justify-center gap-1 rounded-chip border-2 px-1 text-center text-sm leading-tight font-semibold press ${c.id === category ? "border-accent bg-accent-soft" : "border-transparent bg-surface"}`} onClick={() => pick(c.id)}>
                  {c.id === category && <Check size={16} weight="bold" className="shrink-0" aria-hidden />}
                  {c.name}
                </button>
              ))}
            </div>
          ) : (
            <p className="rounded-chip bg-surface px-3.5 py-3 font-semibold">{chosen.name}</p>
          )}
        </section>
      )}
      {view && waiting && (
        <section className="flex flex-col gap-1.5" aria-labelledby="ktozn-people">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="ktozn-people" className="label">W grze</h2>
            <span className="font-mono text-[13px] text-fg-muted tabular-nums">{view.players.length} z {MAX_PLAYERS}</span>
          </div>
          <ul className="flex flex-wrap gap-2">
            {view.players.map((p) => (
              <li key={p.id} className="flex min-h-9 max-w-full items-center gap-1.5 rounded-chip bg-surface px-3 text-sm font-semibold">
                <span className="min-w-0 truncate">{p.nick}</span>
                {p.id === me && <span className="shrink-0 font-normal text-fg-muted">(ty)</span>}
                {p.id === view.host && <Key size={14} weight="fill" className="shrink-0" role="img" aria-label="Prowadzi" />}
              </li>
            ))}
          </ul>
        </section>
      )}
      <StickyBar className="mt-auto flex-wrap">
        {!view ? (
          <button type="button" className="btn btn-primary flex-1" disabled={busy} onClick={() => onAct({ type: "open", category })}>Zbierz chętnych</button>
        ) : !waiting ? (
          <TrayNote>Gra już trwa. Dołączysz do następnej.</TrayNote>
        ) : !view.joined ? (
          <button type="button" className="btn btn-primary flex-1" disabled={busy || view.players.length >= MAX_PLAYERS} onClick={() => onAct({ type: "join", id: view.id })}>{view.players.length >= MAX_PLAYERS ? "Komplet" : "Dołącz"}</button>
        ) : hosting ? (
          <>
            {missing > 0 && <p className="basis-full text-center text-sm text-fg-muted">Brakuje jeszcze: {people(missing)}. Inni dołączają na sali.</p>}
            <button type="button" className="btn btn-primary flex-1" disabled={busy || missing > 0} onClick={() => onAct({ type: "start", id: view.id })}>
              Zaczynamy{missing <= 0 && ` · ${people(view.players.length)}`}
            </button>
          </>
        ) : (
          <TrayNote>Grę zaczyna <b>{host?.nick}</b></TrayNote>
        )}
      </StickyBar>
    </>
  );
}

function Match({ view, me, lit, busy, onAct, onLeave }: { view: View; me: number | null; lit: boolean; busy: boolean; onAct: Act; onLeave: () => void }) {
  const exit = useRef<HTMLDialogElement>(null);
  const seconds = useSeconds(view.msLeft ?? 0);
  const asking = view.phase === "question";
  const first = useRef(true);
  useEffect(() => {
    // Zastana po odświeżeniu odsłona nie wibruje drugi raz.
    if (asking) navigator.vibrate?.(VIBRATE.turn);
    else if (lit && !first.current) navigator.vibrate?.(VIBRATE.lines);
    first.current = false;
  }, [view.round, asking]);
  const ink = lit ? "text-accent-ink" : "text-fg-muted";
  return (
    <>
      <div className="-mt-2 flex items-center gap-2">
        <p className={`mr-auto text-sm font-semibold ${ink}`}>Pytanie <span className="font-mono tabular-nums">{view.round + 1}</span> z <span className="font-mono tabular-nums">{view.rounds}</span></p>
        <p className={`text-sm ${ink}`}>Masz <span className="font-mono font-bold tabular-nums">{view.score}</span> pkt</p>
        {asking && <TimePill seconds={seconds} />}
        <button type="button" className={`btn-icon -mr-2 ${lit ? "text-accent-ink" : ""}`} aria-label="Wyjdź z gry" onClick={() => exit.current?.showModal()}>
          <X size={22} aria-hidden />
        </button>
      </div>
      {asking ? <Question key={`${view.id}:${view.round}`} view={view} me={me} seconds={seconds} busy={busy} onAct={onAct} /> : <Shown view={view} seconds={seconds} />}
      <Sheet dialogRef={exit} label="Wyjdź z gry">
        <div className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">Wyjść z gry?</h2>
          <p className="text-sm text-fg-muted">Twoje punkty przepadną, a inni nie będą mogli cię wskazać. Wrócisz dopiero w następnej grze.</p>
          <button type="button" className="btn btn-ghost w-full" onClick={onLeave}>Wyjdź na salę</button>
          {view.host === me && <button type="button" className="btn btn-ghost w-full" onClick={() => onAct({ type: "stop", id: view.id })}>Przerwij grę wszystkim</button>}
          <button type="button" className="btn btn-primary w-full" onClick={() => exit.current?.close()}>Gram dalej</button>
        </div>
      </Sheet>
    </>
  );
}

/** Dwa wybory z tej samej listy. Dotknięcie tylko zaznacza, wysyła „Gotowe”, a oddana odpowiedź znika z ekranu, żeby nikt jej nie podejrzał. */
function Question({ view, me, seconds, busy, onAct }: { view: View; me: number | null; seconds: number; busy: boolean; onAct: Act }) {
  const [picks, setPicks] = useState<{ vote: number | null; guess: number | null }>(view.mine ?? { vote: null, guess: null });
  const [step, setStep] = useState<"vote" | "guess">("vote");
  const [editing, setEditing] = useState(false);
  const nickOf = (id: number | null) => view.players.find((p) => p.id === id)?.nick;
  // Wskazana osoba mogła w międzyczasie wyjść z gry.
  const ready = !!nickOf(picks.vote) && !!nickOf(picks.guess);
  const sent = view.mine?.vote === picks.vote && view.mine?.guess === picks.guess;
  const send = () => {
    if (!ready) return;
    setEditing(false);
    if (!sent) onAct({ type: "vote", id: view.id, round: view.round, vote: picks.vote!, guess: picks.guess! });
  };
  const ending = seconds <= AUTO_SEND_SECONDS;
  useEffect(() => {
    if (ending && ready && !sent && !busy) send();
  }, [ending, ready, picks]);
  const question = <h1 className={`font-extrabold tracking-[-0.02em] text-balance ${view.players.length > 21 ? "text-xl leading-tight" : "text-2xl leading-tight"}`}>{view.question}</h1>;

  if (sent && ready && !editing) {
    return (
      <>
        {question}
        <section className="tile my-auto flex flex-col items-center gap-2 text-center" role="status">
          <Check size={40} weight="bold" className="text-success" aria-hidden />
          <p className="text-xl font-bold">Odpowiedź oddana</p>
          <p className="text-fg-muted">
            Odpowiedziało <span className="font-mono tabular-nums">{view.answered}</span> z <span className="font-mono tabular-nums">{view.total}</span> osób
          </p>
        </section>
        <StickyBar className="mt-auto">
          <button type="button" className="btn btn-ghost flex-1" onClick={() => { setEditing(true); setStep("vote"); }}>Zmień odpowiedź</button>
        </StickyBar>
      </>
    );
  }
  const choose = (id: number) => {
    setPicks({ ...picks, [step]: id });
    if (step === "vote") setStep("guess");
  };
  const tab = (key: "vote" | "guess", label: string) => (
    <button type="button" role="tab" aria-selected={step === key} className={`tap flex min-h-12 min-w-0 flex-col justify-center rounded-chip px-3 text-left leading-tight ${step === key ? "bg-raised" : ""}`} onClick={() => setStep(key)}>
      <span className="text-xs text-fg-muted">{label}</span>
      <span className="w-full truncate text-sm font-bold">{nickOf(picks[key]) ?? "wybierz"}</span>
    </button>
  );
  const many = view.players.length > 21;
  return (
    <>
      {question}
      <div className="grid grid-cols-2 gap-1 rounded-chip bg-surface" role="tablist" aria-label="Twoja odpowiedź">
        {tab("vote", "1. Kto pasuje")}
        {tab("guess", "2. Kto wygra")}
      </div>
      <p className="-my-1.5 text-sm text-fg-muted">{step === "vote" ? "Kto według ciebie najbardziej pasuje?" : "Kto dostanie najwięcej głosów?"}</p>
      <ul aria-label="Osoby w grze" className={`grid min-h-24 shrink gap-1 overflow-y-auto overscroll-contain ${columns(view.players.length)}`}>
        {byNick(view.players).map((p) => {
          const on = picks[step] === p.id;
          return (
            <li key={p.id} className="min-w-0">
              <button type="button" aria-pressed={on} title={p.nick} className={`flex min-h-12 w-full items-center justify-center gap-1 rounded-chip border-2 px-1 press ${many ? "text-xs" : "text-sm"} ${on ? "border-accent bg-accent-soft" : "border-transparent bg-surface"}`} onClick={() => choose(p.id)}>
                {on && <Check size={14} weight="bold" className="shrink-0" aria-hidden />}
                <span className="min-w-0 truncate font-bold">{p.nick}</span>
                {p.id === me && <span className="shrink-0 text-fg-muted">(ty)</span>}
              </button>
            </li>
          );
        })}
      </ul>
      <StickyBar className="mt-auto">
        <button type="button" className="btn btn-primary flex-1" disabled={busy || !ready} onClick={send}>{ready ? "Gotowe" : nickOf(picks.vote) ? "Wskaż jeszcze, kto wygra" : "Wskaż osobę"}</button>
      </StickyBar>
    </>
  );
}

/** Odsłona: prawda stoi od razu, a dotyczy wszystkich naraz. */
function Shown({ view, seconds }: { view: View; seconds: number }) {
  if (!view.reveal) return null;
  const { title, note } = revealText(view.reveal);
  return (
    <>
      <section className="tile my-auto flex flex-col items-center gap-3 text-center" role="status">
        <p className="text-lg leading-snug text-balance text-fg-muted">{view.reveal.question}</p>
        <h1 className="max-w-full text-4xl leading-tight font-extrabold tracking-[-0.03em] text-balance wrap-anywhere">{title}</h1>
        <p className="text-lg">{note}</p>
        <p className={`flex items-center gap-1.5 font-semibold ${view.hit ? "text-success" : "text-fg-muted"}`}>
          {view.hit && <Check size={18} weight="bold" aria-hidden />}
          {hitText(view)}
        </p>
      </section>
      <StickyBar className="mt-auto">
        <TrayNote>{view.round + 1 < view.rounds ? "Następne pytanie" : "Wyniki"} za <b className="tabular-nums">{seconds}</b> s</TrayNote>
      </StickyBar>
    </>
  );
}

function Over({ view, next, me, busy, onAct, onDone }: { view: View; next: View | null; me: number | null; busy: boolean; onAct: Act; onDone: () => void }) {
  const joinable = next?.phase === "lobby" && next.players.length < MAX_PLAYERS;
  return (
    <>
      <p className="text-sm font-semibold text-fg-muted">{NAME} · koniec gry</p>
      <h1 className="text-3xl font-extrabold tracking-[-0.03em] text-balance wrap-anywhere">{view.stopped ? "Bez wyniku" : finalTitle(view.rows, me)}</h1>
      {view.stopped ? (
        <p className="tile">{STOPPED[view.stopped]}</p>
      ) : (
        <>
          <ol className="tile flex flex-col divide-y divide-line px-3 py-1">
            {view.rows.map((row) => (
              <li key={row.id} className="flex min-h-11 items-center gap-3">
                <span className="w-7 shrink-0 font-mono text-sm text-fg-muted tabular-nums">{row.place}.</span>
                <span className={`min-w-0 flex-1 truncate ${row.place === 1 || row.id === me ? "font-bold" : ""}`}>
                  {row.nick}
                  {row.id === me && <span className="font-normal text-fg-muted"> (ty)</span>}
                </span>
                {row.points !== null && <span className="shrink-0 text-xs text-fg-muted tabular-nums">impreza +{row.points}</span>}
                <span className="w-14 shrink-0 text-right font-mono font-bold tabular-nums">{row.score} pkt</span>
              </li>
            ))}
          </ol>
          <p className="text-sm text-fg-muted">Punkt za każde z {view.rounds} pytań, w którym typ był trafiony. W tabeli są osoby, które odpowiedziały choć raz.</p>
        </>
      )}
      <StickyBar className="mt-auto flex-wrap">
        {next && <p className="basis-full text-center text-sm text-fg-muted">{joinable ? `Zbiera się następna gra, jest ${people(next.players.length)}.` : next.phase === "lobby" ? "Następna gra ma już komplet." : "Następna gra już trwa."}</p>}
        <button type="button" className={`btn flex-1 ${next && !joinable ? "btn-primary" : "btn-ghost"}`} onClick={onDone}>Na salę</button>
        {joinable && <button type="button" className="btn btn-primary flex-1" disabled={busy} onClick={() => onAct({ type: "join", id: next.id })}>Dołącz</button>}
        {!next && <button type="button" className="btn btn-primary flex-1" disabled={busy} onClick={() => onAct({ type: "open", category: view.category })}>Jeszcze raz</button>}
      </StickyBar>
    </>
  );
}

/** Wiersz na sali: zaprasza do zbiórki albo mówi, że gra trwa. */
export function KtoZNasTile({ tile, onOpen }: { tile: Tile | null; onOpen: () => void }) {
  const live = tile && tile.phase !== "over" ? tile : null;
  const gathering = live?.phase === "lobby";
  const note = !live ? `Gra całej sali, ${MIN_PLAYERS}-${MAX_PLAYERS} osób`
    : gathering ? `Zaprasza ${live.host} · ${people(live.players)} w grze`
    : `Trwa, pytanie ${live.round + 1} z ${live.rounds} · ${people(live.players)}`;
  return (
    <button type="button" data-glide="kto-z-nas" data-spot="kto-z-nas" className={`flex min-h-12 items-center gap-3 rounded-btn px-3 py-2 text-left press ${gathering ? "bg-raised" : "bg-surface"}`} onClick={onOpen}>
      <UsersThree size={22} className={`shrink-0 ${gathering ? "text-accent" : "text-fg-muted"}`} aria-hidden />
      <span className="flex min-w-0 flex-1 flex-col leading-tight">
        <span className="text-sm font-bold">{NAME}</span>
        <span className="truncate text-xs text-fg-muted">{note}</span>
      </span>
      {(gathering || live?.joined) && <span className="shrink-0 text-sm font-semibold">{live.joined ? "Wróć" : "Dołącz"}</span>}
      <CaretRight size={14} className="shrink-0 text-fg-muted" aria-hidden />
    </button>
  );
}

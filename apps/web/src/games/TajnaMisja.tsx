import { defaultLook, MAFIA_COLORS, tajnaMisja as rules, type PartyMember } from "@kwadrans/games";
import { ArrowLeft, Fingerprint, MagnifyingGlass, SealCheck } from "@phosphor-icons/react";
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { missionRequest } from "../net.ts";
import { type SavedParty, usePoll } from "../party.ts";
import { plural } from "../screens/format.ts";
import { Screen, StickyBar, Toast, useToast } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { usePeek } from "./Mafia.tsx";
import { EMBLEM, Spy } from "./PodPrzykrywkaPostac.tsx";

type View = rules.View;
type Send = (action: rules.Action) => void;
const { MIN_PLAYERS, MISSIONS_EACH, TRIES } = rules;
const refusal: Record<rules.Refusal, string> = {
  phase: "Gra się zmieniła. Sprawdź bieżący etap.", forbidden: "Tylko prowadzący lub administrator może to zrobić.",
  few: "Do startu potrzeba pięciu osób.", full: "W grze jest już komplet osób.", left: "Po wyjściu trzeba poczekać na następną grę.",
  unknown: "Ta osoba jest już poza grą.", witness: "Wybierz innego świadka.", done: "To zadanie jest już rozstrzygnięte.",
  tries: "Nie masz już prób.", tried: "To zadanie było już przez ciebie zgadywane.", protected: "Tej misji nie można już zdemaskować.",
};
const color = (id: number) => MAFIA_COLORS[(id - 1) % MAFIA_COLORS.length];
/** Postacie uczestników imprezy; przychodzą obok gry, bo zadania ich nie potrzebują. */
const Looks = createContext<Record<number, string>>({});
const useLook = () => {
  const looks = useContext(Looks);
  return (id: number) => looks[id] ?? defaultLook(String(id));
};
const primary = "btn btn-primary flex-1";
const secondary = "btn btn-ghost flex-1";
const title = "text-lg font-bold leading-tight";
const note = "text-sm text-fg-muted";

export function TajnaMisja({ party, onBack, onGone }: { party: SavedParty; onBack: () => void; onGone: (why: "ended" | "lost") => void }) {
  const [toast, showToast] = useToast();
  const [busy, setBusy] = useState(false);
  // Starszy odczyt gry nie może cofnąć potwierdzonego ruchu.
  const revision = useRef(0);
  const [reply, setReply] = useState<{ game: View | null; looks?: Record<number, string>; version: number } | null>(null);
  const { view, refresh, silent } = usePoll(party.code, async () => {
    const version = revision.current;
    const result = await missionRequest(party);
    if (typeof result === "string") return result;
    return "view" in result ? { view: { ...result.view, version } } : "silent";
  }, onGone);
  const current = reply && (!view || view.version < reply.version) ? reply : view;
  const send = async (action: rules.Action) => {
    if (busy) return;
    setBusy(true);
    const result = await missionRequest(party, action);
    setBusy(false);
    if (result === "ended" || result === "lost") return onGone(result);
    if (result === "silent") showToast("Brak połączenia. Sprawdź stan gry.");
    else if ("refusal" in result) showToast(refusal[result.refusal]);
    else {
      setReply({ ...result.view, version: ++revision.current });
      if (action.type === "leave") return onBack();
      if (action.type === "join" || action.type === "start") navigator.vibrate?.(VIBRATE.ready);
    }
    refresh();
  };
  return (
    <Screen name="tajnaMisja" dropped={silent}>
      <Toast text={toast} />
      <button type="button" className="-ml-2 flex min-h-12 items-center gap-2 self-start px-2 text-sm text-fg-muted" onClick={onBack}>
        <ArrowLeft size={18} aria-hidden /> Na salę
      </button>
      {current ? <Looks value={current.looks ?? {}}><MissionScreen key={current.game?.id} game={current.game} busy={busy} send={send} onBack={onBack} /></Looks> : <p role="status">Wczytywanie…</p>}
    </Screen>
  );
}

function People({ players, selected, pick }: { players: PartyMember[]; selected?: number | null; pick?: (id: number) => void }) {
  const look = useLook();
  return (
    <ul className="grid grid-cols-3 gap-2">
      {players.map(({ id, nick }) => {
        const person = <><Spy color={color(id)} look={look(id)} className="mx-auto size-12" /><span className="block truncate text-sm font-bold">{nick}</span></>;
        return <li key={id} className="min-w-0 text-center">{pick ? <button type="button" aria-pressed={selected === id} className={`w-full rounded-chip border-2 p-2 press ${selected === id ? "border-accent bg-accent-soft" : "border-transparent bg-surface"}`} onClick={() => pick(id)}>{person}</button> : person}</li>;
      })}
    </ul>
  );
}

function Briefing({ game, send, busy }: { game: View | null; send: Send; busy: boolean }) {
  const missing = MIN_PLAYERS - (game?.players.length ?? 0);
  return (
    <>
      <section className="tile flex flex-col gap-3 p-4">
        <Spy color="var(--color-accent)" look={EMBLEM} side="agent" className="mx-auto size-24" />
        <h1 className="screen-title text-center">Tajna misja</h1>
        <p>Wykonaj po cichu trzy zadania podczas imprezy. Za każde potwierdzone przez świadka dostajesz <b>2 pkt</b>.</p>
        <p>Przyłap kogoś przed zgłoszeniem zadania. Masz trzy próby, każde trafienie daje <b>1 pkt</b>.</p>
        <p className={note}>Możesz grać przy innych stołach. Po zadania i prośby świadków wracaj na salę.</p>
      </section>
      {game?.phase === "lobby" && game.leads && <button type="button" className="min-h-12 text-sm text-fg-muted underline" disabled={busy} onClick={() => send({ type: "end", id: game.id })}>Odwołaj zbiórkę</button>}
      {game && <>
        <h2 className={title}>{game.phase === "playing" ? "Grają" : "Gotowi"} · {game.players.length}</h2>
        <People players={game.players} />
      </>}
      <StickyBar className="mt-auto flex-wrap">
        {!game ? <button type="button" disabled={busy} className={primary} onClick={() => send({ type: "open" })}>Utwórz grę</button> : <>
          {game.left ? <p className={note}>Po wyjściu możesz dołączyć dopiero do następnej gry.</p> : !game.joined ?
            <button type="button" className={primary} disabled={busy} onClick={() => send({ type: "join", id: game.id })}>Dołącz do gry</button> :
            <button type="button" className={secondary} disabled={busy} onClick={() => send({ type: "leave", id: game.id })}>Wyjdź z gry</button>}
          {game.phase === "lobby" && game.leads && <button type="button" className={primary} disabled={busy || missing > 0} onClick={() => send({ type: "start", id: game.id })}>Rozdaj misje</button>}
          {game.phase === "lobby" && <p className="basis-full text-center text-sm text-fg-muted">{missing > 0 ? `Brakuje jeszcze: ${plural(missing, "osoba", "osoby", "osób")}` : `Prowadzi ${game.players.find((p) => p.id === game.host)?.nick}`}</p>}
        </>}
      </StickyBar>
    </>
  );
}

function Secret({ mission, me }: { mission: NonNullable<View["mission"]>; me: number }) {
  const peek = usePeek();
  const look = useLook();
  return (
    <button type="button" aria-label="Przytrzymaj, żeby zobaczyć zadanie" {...peek.props}
      className="flex min-h-44 touch-none flex-col items-center justify-center gap-2 rounded-tile border border-line-2 bg-surface p-4 text-center select-none">
      <span className="label">Misja {mission.n + 1} z {MISSIONS_EACH}</span>
      {peek.open ? <span className="text-xl leading-tight font-bold text-balance">{mission.text}</span> : <>
        <Spy color={color(me)} look={look(me)} side="agent" className="size-20" />
        <span className="flex items-center gap-2 text-sm font-bold"><Fingerprint size={22} aria-hidden /> Przytrzymaj, żeby zobaczyć</span>
      </>}
    </button>
  );
}

type Panel = "home" | "probe" | "leave" | "end" | { report: number };
export function MissionScreen({ game: g, send, busy, onBack }: { game: View | null; send: Send; busy: boolean; onBack: () => void }) {
  const [panel, setPanel] = useState<Panel>("home");
  const [selected, setSelected] = useState<number | null>(null);
  const go = (next: Panel) => { setSelected(null); setPanel(next); };
  useLayoutEffect(() => { window.scrollTo(0, 0); }, [panel, g?.phase, g?.joined]);
  useEffect(() => {
    if (g?.phase === "playing" && g.probe) go("home");
  }, [g?.probe?.target]);
  if (!g || g.phase === "lobby" || (g.phase === "playing" && !g.joined && panel !== "end")) return (
    <>
      {g?.phase === "playing" && g.leads && <button type="button" className="btn btn-ghost" onClick={() => go("end")}>Ogłoś finał</button>}
      <Briefing game={g} send={send} busy={busy} />
    </>
  );
  if (g.phase === "over") return <Final game={g} busy={busy} send={send} onBack={onBack} />;
  const { id, me, mission, probe } = g;
  const cancel = <button type="button" className={secondary} onClick={() => go("home")}>Anuluj</button>;
  if (panel === "leave" || panel === "end") {
    const end = panel === "end";
    return <>
      <h1 className="screen-title">{end ? "Ogłosić finał?" : "Opuścić grę?"}</h1>
      <p>{end ? `Na potwierdzenie czeka: ${g.pending}. Bez potwierdzenia zadanie daje 0 pkt. Uczestnicy zobaczą zadania pozostałych osób.` : "Stracisz zadania i punkty. Do tej gry już nie wrócisz. Jeśli chcesz tylko schować misję, wybierz „Na salę”."}</p>
      <StickyBar className="mt-auto">{cancel}<button type="button" disabled={busy} className={primary} onClick={() => send({ type: panel, id })}>{end ? "Ogłoś finał" : "Opuść grę"}</button></StickyBar>
    </>;
  }
  if (panel !== "home") {
    const witness = typeof panel === "object";
    const person = g.players.find((p) => p.id === selected);
    return <>
      <h1 className="screen-title">{witness ? "Kto to widział?" : "Kogo podejrzewasz?"}</h1>
      <p className={note}>{witness ? "Świadek zobaczy to zadanie. Po zgłoszeniu dostaniesz następne." : "Po wskazaniu osoby wybierzesz jedną z trzech misji. Nie można już zmienić osoby."}</p>
      <People players={g.players.filter((p) => p.id !== me)} selected={selected} pick={setSelected} />
      <StickyBar className="mt-auto flex-wrap">
        {person && <p className="basis-full truncate text-center font-bold">{person.nick}</p>}
        {cancel}
        <button type="button" className={primary} disabled={busy || !person} onClick={() => {
          if (!person) return;
          send(witness ? { type: "report", id, mission: panel.report, witness: person.id } : { type: "probe", id, target: person.id });
          go("home");
        }}>{witness ? "Wyślij prośbę" : "Sprawdź"}</button>
      </StickyBar>
    </>;
  }
  return <>
    <div className="-mt-2 flex items-center justify-between gap-2"><h1 className="screen-title">Tajna misja</h1><b className="font-mono tabular-nums text-accent">{g.score} pkt</b></div>
    {g.asks.map((ask) => (
      <section className="tile flex flex-col gap-2 p-4" key={`${ask.player.id}:${ask.mission}`}>
        <h2 className={title}>{ask.player.nick} prosi o potwierdzenie</h2>
        <p>{ask.text}</p>
        <div className="flex gap-2">{[false, true].map((ok) => <button key={String(ok)} type="button" className={ok ? primary : secondary} disabled={busy} onClick={() => send({ type: "answer", id, player: ask.player.id, mission: ask.mission, ok })}>{ok ? "Potwierdzam" : "Odmawiam"}</button>)}</div>
      </section>
    ))}
    {mission ? <Secret mission={mission} me={me} key={mission.n} /> : <p className="tile p-4 font-bold">To już wszystkie twoje zadania.</p>}
    {probe ? <section className="flex flex-col gap-2">
      <h2 className={title}>{probe.nick} · które zadanie?</h2>
      <p className={note}>Wybór zużyje jedną próbę. Pozostało: {g.tries}.</p>
      {probe.options.map((text, pick) => <button type="button" className="min-h-12 rounded-btn bg-surface p-3 text-left font-semibold press" key={text} disabled={busy} onClick={() => send({ type: "accuse", id, attempt: TRIES - g.tries, pick })}>{text}</button>)}
    </section> : <>
      {g.slipped && <p className={note}>{g.slipped} nie ma już tej misji. Próba wraca do ciebie.</p>}
      {g.tries > 0 && <button type="button" className="btn btn-ghost" onClick={() => go("probe")}><MagnifyingGlass size={20} aria-hidden /> Demaskuj · {g.tries}/{TRIES}</button>}
    </>}
    {g.attempts.map((a, i) => <p key={i} className="flex items-center justify-between gap-2 text-sm"><b>{a.nick}</b>{a.hit ? "Trafienie +1 pkt" : "Pudło"}</p>)}
    {g.past.map((m) => <section key={m.n} className="tile p-3">
      <h2 className="font-bold">Misja {m.n + 1} · {{ confirmed: "Potwierdzona +2 pkt", refused: "Odmowa", reported: "Czeka na świadka", burned: "Spalona" }[m.status]}</h2>
      <p className={note}>{m.who}</p>
      {m.lost && <button type="button" className="btn btn-ghost w-full" onClick={() => go({ report: m.n })}>Zmień świadka</button>}
    </section>)}
    {!g.past.length && !g.attempts.length && <p className={note}>„Na salę” chowa zadanie. Możesz grać przy stole i wrócić tu w każdej chwili.</p>}
    <div className="flex gap-2">
      <button type="button" className={secondary} onClick={() => go("leave")}>Opuść grę</button>
      {g.leads && <button type="button" className={secondary} onClick={() => go("end")}>Ogłoś finał</button>}
    </div>
    <StickyBar className="mt-auto">
      {mission ? <button type="button" className={primary} disabled={busy} onClick={() => go({ report: mission.n })}><SealCheck size={22} aria-hidden /> Zgłoś wykonanie</button> : <button type="button" className={primary} onClick={onBack}>Na salę</button>}
    </StickyBar>
  </>;
}

function Final({ game, busy, send, onBack }: { game: View; busy: boolean; send: Send; onBack: () => void }) {
  const look = useLook();
  return <>
    <p className="label">Tajna misja · finał</p>
    <h1 className="screen-title">{game.stopped ? "Bez wyniku" : "Koniec misji"}</h1>
    {!game.stopped && <p className={note}>Do tabeli trafiają osoby, które zgłaszały lub zgadywały zadania. {game.reveal && "Dotknij imienia pod tabelą, żeby zobaczyć zadania."}</p>}
    {game.stopped && <p>{game.stopped === "idle" ? "Do wyniku potrzeba co najmniej dwóch osób, które zgłaszały lub zgadywały zadania." : "Zbiórka odwołana."}</p>}
    {game.rows.map((row) => <div key={row.id} className="flex items-center gap-2 rounded-tile bg-surface px-3 py-2">
      <b className="font-mono tabular-nums">{row.place}.</b>
      <Spy color={color(row.id)} look={look(row.id)} side={row.place === 1 ? "agent" : "majority"} show className="size-12 shrink-0" />
      <div className="min-w-0 flex-1"><b className="block truncate">{row.nick}</b><span className={note}>Impreza +{row.points ?? 0}</span></div>
      <b>{row.score} pkt</b>
    </div>)}
    {game.reveal?.map((p) => <details className="tile p-3" key={p.id}>
      <summary className="min-h-12 cursor-pointer py-3 font-bold">{p.nick} · zadania</summary>
      {p.missions.map((m) => <div key={m.text} className="border-t border-line py-2"><p>{m.text}</p>
        <p className={note}>{{ confirmed: "Potwierdzenie", burned: "Demaskacja", open: "Bez zgłoszenia", unconfirmed: "Bez potwierdzenia" }[m.result]}{m.who && ` · ${m.who}`}</p></div>)}
    </details>)}
    <StickyBar className="mt-auto"><button type="button" className={secondary} onClick={onBack}>Na salę</button><button type="button" disabled={busy} className={primary} onClick={() => send({ type: "open" })}>Jeszcze raz</button></StickyBar>
  </>;
}

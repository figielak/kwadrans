import { CZOLKO_KIM, CZOLKO_LOCAL_MAX, type CzolkoView, czolko, LOCAL_MIN, type LocalRow, type MemberId, type PartyPerson, type PartyView } from "@kwadrans/games";
import { ArrowLeft, Check, X } from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { localId, type LocalOut, localUsed, saveLocal, saveLocalUsed, savedLocal, startLocal } from "../net.ts";
import type { SavedParty } from "../party.ts";
import { looksOf } from "../screens/Bust.tsx";
import { plural } from "../screens/format.ts";
import { personStatus } from "../screens/hall.ts";
import { RulesButton } from "../screens/HowToPlay.tsx";
import { onRadioKeys } from "../screens/radios.ts";
import { Screen, Sheet, StickyBar, Toast, useToast } from "../screens/ui.tsx";
import { Czolko, Turns } from "./Czolko.tsx";
import { BigWord, DECK_ICONS, Stage } from "./CzolkoPostac.tsx";
import { actLocal, type LocalMatch, localSeconds, localTurns, newLocal, rotate, skipLocal, tickLocal, usedWords } from "./czolkoLokalna.ts";

interface Props {
  party: SavedParty;
  view: PartyView | null;
  silent: boolean;
  /** Odpowiedzi serwera na wysłane wyniki, po numerze partii. */
  results: Record<string, LocalRow[] | "refused">;
  /** Wynik albo przerwanie; czeka w telefonie, dopóki serwer nie odpowie. */
  onResult: (result: LocalOut) => void;
  onDone: () => void;
}

/** Czółko na jednym telefonie dla osób z imprezy: wybór, partia i wynik. Po starcie działa bez internetu. */
export function CzolkoLocal({ party, view, silent, results, onResult, onDone }: Props) {
  const [match, setMatch] = useState(() => savedLocal(party));
  const [busy, setBusy] = useState(false);
  const [toast, showToast] = useToast();
  const latest = useRef(match);
  const keep = (next: LocalMatch | null) => {
    latest.current = next;
    saveLocal(next);
    setMatch(next);
  };
  /** Zmiana liczona od najnowszego stanu, bo dotknięcie i koniec czasu mogą przyjść w tej samej chwili. */
  const update = (change: (match: LocalMatch) => LocalMatch) => {
    const before = latest.current;
    const next = before && change(before);
    if (!next || next === before) return;
    if (next.state.history.length > before.state.history.length) saveLocalUsed(party, usedWords(localUsed(party), next));
    keep(next);
  };

  useEffect(() => {
    const deadline = match?.deadline;
    if (deadline == null) return;
    // Zegar telefonu może się cofnąć, a minutnik odezwać o milisekundę za wcześnie: wtedy czeka dalej, zamiast zostawić turę na 0 s.
    let id: ReturnType<typeof setTimeout>;
    const wait = () => {
      id = setTimeout(() => (Date.now() < deadline ? wait() : update((m) => tickLocal(m, Date.now()))), Math.min(1000, Math.max(0, deadline - Date.now())));
    };
    wait();
    return () => clearTimeout(id);
  }, [match?.deadline]);
  const over = match?.state.phase === "over";
  // Po odświeżeniu wysyła się drugi raz; serwer oddaje wtedy zapisane punkty.
  useEffect(() => {
    if (over) onResult({ party: party.key, id: match.id, turns: localTurns(match), seconds: localSeconds(match) });
  }, [over, match?.id]);

  const start = async (people: LocalMatch["people"], deck: string) => {
    if (busy) return;
    setBusy(true);
    const id = localId();
    try {
      await startLocal(party, id, people.map((p) => p.id));
      keep(newLocal({ party: party.key, id, people }, deck, localUsed(party), crypto.getRandomValues(new Uint32Array(1))[0], Date.now()));
    } catch (error) {
      // Mogła zginąć sama odpowiedź: bez tego wybrane osoby „grałyby” na sali przez godzinę.
      onResult({ party: party.key, id, stop: true });
      showToast((error as Error).message);
    }
    setBusy(false);
  };
  const leave = () => {
    keep(null);
    onDone();
  };

  if (!match) return <Pick view={view} silent={silent} busy={busy} toast={toast} onStart={start} onBack={onDone} />;
  if (over) return <Result match={match} answer={results[match.id]} busy={busy} toast={toast} onAgain={() => start(rotate(match.people), match.state.deck)} onDone={leave} />;
  const stop = () => {
    onResult({ party: party.key, id: match.id, stop: true });
    leave();
  };
  return <Play match={match} update={update} onStop={stop} />;
}

const lookOf = (match: LocalMatch) => looksOf(match.people.map((p) => ({ ...p, id: String(p.id) })));
const nickOf = (match: LocalMatch) => (id: string) => match.people.find((p) => String(p.id) === id)?.nick ?? "Gracz";

function Play({ match, update, onStop }: { match: LocalMatch; update: (change: (match: LocalMatch) => LocalMatch) => void; onStop: () => void }) {
  const exit = useRef<HTMLDialogElement>(null);
  const points = useRef<HTMLDialogElement>(null);
  const { state, deadline } = match;
  const view = czolko.playerView(state, "") as CzolkoView;
  const turn = useMemo(() => ({ msLeft: deadline === null ? null : deadline - Date.now() }), [deadline]);
  // Osób bywa więcej niż kolorów, więc nikt nie ma własnego.
  const players = match.people.map((p) => ({ id: String(p.id), nick: p.nick, look: p.look, color: "var(--color-accent)", connected: true, ready: true }));
  const totals = match.people.map((p) => ({ ...p, points: view.totals[String(p.id)] })).sort((a, b) => b.points - a.points);
  return (
    <Screen name="phone" dropped={false}>
      <div className="flex items-center justify-between">
        <h2 className="section-title">Czółko</h2>
        <button type="button" className="ml-auto min-h-12 px-3 text-sm font-semibold text-fg-muted" onClick={() => points.current?.showModal()}>Punkty</button>
        <button type="button" className="btn-icon -mr-2" aria-label="Przerwij partię" onClick={() => exit.current?.showModal()}>
          <X size={22} aria-hidden />
        </button>
      </div>
      <Czolko key={state.nonce} view={view} me={view.guesser} players={players} turn={turn} onMove={(move) => update((m) => actLocal(m, move, Date.now()))} onePhone={{ onSkip: () => update((m) => skipLocal(m, Date.now())) }} />
      <Sheet dialogRef={points} label="Punkty">
        <div className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">Punkty</h2>
          <ul className="flex flex-col divide-y divide-line">
            {totals.map((p) => (
              <li key={p.id} className="flex min-h-9 items-center justify-between gap-3">
                <span className="min-w-0 truncate">{p.nick}</span>
                <span className="font-mono font-bold tabular-nums">{p.points}</span>
              </li>
            ))}
          </ul>
          <button type="button" className="btn btn-primary w-full" onClick={() => points.current?.close()}>Zamknij</button>
        </div>
      </Sheet>
      <Sheet dialogRef={exit} label="Przerwij partię">
        <div className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">Przerwać partię?</h2>
          <p className="text-sm text-fg-muted">Punkty z tej partii przepadną.</p>
          <button type="button" className="btn btn-ghost w-full" onClick={onStop}>Przerwij partię</button>
          <button type="button" className="btn btn-primary w-full" onClick={() => exit.current?.close()}>Gramy dalej</button>
        </div>
      </Sheet>
    </Screen>
  );
}

/** Bez „Kim jestem?”: na wspólnym telefonie każdy zobaczyłby swoje hasło. */
const MODES = czolko.modes!.filter((m) => m.id !== CZOLKO_KIM);

function Pick({ view, silent, busy, toast, onStart, onBack }: { view: PartyView | null; silent: boolean; busy: boolean; toast: string | null; onStart: (people: LocalMatch["people"], deck: string) => void; onBack: () => void }) {
  const [deck, setDeck] = useState(MODES.find((m) => m.default)!.id);
  const [picked, setPicked] = useState<MemberId[] | null>(null);
  const playing = (p: PartyPerson) => view!.tables.some((t) => t.code === p.table && t.phase === "playing");
  const people = view?.people ?? [];
  // Kto w międzyczasie zaczął grać przy stole, wypada z wyboru.
  const chosen = (picked ?? (view ? [view.me] : [])).flatMap((id) => people.find((p) => p.id === id && !playing(p)) ?? []);
  const full = chosen.length >= CZOLKO_LOCAL_MAX;
  const toggle = (id: MemberId) => {
    const ids = chosen.map((p) => p.id);
    setPicked(ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]);
  };
  return (
    <Screen name="phonePick" dropped={silent}>
      <Toast text={toast} />
      <button type="button" className="-ml-2 flex min-h-12 items-center gap-1.5 self-start px-2 text-sm text-fg-muted" onClick={onBack}>
        <ArrowLeft size={16} weight="bold" aria-hidden />
        Na salę
      </button>
      <section className="tile flex flex-col gap-2 p-3">
        <h1 className="screen-title">Czółko na jednym telefonie</h1>
        <div className="flex items-center gap-3">
          <p className="min-w-0 flex-1 text-sm leading-snug">Telefon krąży. Zgadujący trzyma go przy czole, a osoba, która zgaduje następna, dotyka przycisków na ekranie.</p>
          <RulesButton before gameId="czolko" onOpen={() => {}} />
        </div>
      </section>
      <section className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="label shrink-0">Talia</h2>
          <p id="deck-hint" className="text-right text-xs text-fg-muted" aria-live="polite">{MODES.find((m) => m.id === deck)!.hint}</p>
        </div>
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Talia" onKeyDown={onRadioKeys}>
          {MODES.map((m) => {
            const Mark = DECK_ICONS[m.id];
            return (
            <button key={m.id} type="button" role="radio" tabIndex={deck === m.id ? 0 : -1} aria-checked={deck === m.id} aria-describedby={deck === m.id ? "deck-hint" : undefined} className={`flex min-h-12 items-center justify-center gap-1.5 rounded-chip border-2 px-1 text-center text-sm leading-tight font-semibold press ${deck === m.id ? "border-accent bg-accent-soft" : "border-transparent bg-surface"}`} onClick={() => setDeck(m.id)}>
              {deck === m.id ? <Check size={18} weight="bold" className="shrink-0" aria-hidden /> : <Mark size={18} weight="fill" className="shrink-0 text-fg-muted" aria-hidden />}
              {m.name}
            </button>
            );
          })}
        </div>
      </section>
      <section className="flex flex-col gap-1.5" aria-labelledby="phone-people">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="phone-people" className="label shrink-0">Kto gra</h2>
          <p className="text-right text-xs text-fg-muted">zaznacz w kolejności siedzenia</p>
        </div>
        {!view && <p role="status" className="py-6 text-center text-fg-muted">Wczytywanie…</p>}
        <ul className="grid grid-cols-2 gap-2">
          {people.map((p) => {
            const at = chosen.findIndex((c) => c.id === p.id);
            const away = playing(p);
            return (
              <li key={p.id} className="min-w-0">
                <button type="button" aria-pressed={at >= 0} disabled={away || (full && at < 0)} className={`flex min-h-12 w-full items-center gap-2 rounded-chip border-2 px-2 py-1 text-left press disabled:opacity-40 ${at >= 0 ? "border-accent bg-accent-soft" : "border-transparent bg-surface"}`} onClick={() => toggle(p.id)}>
                  <span className={`grid size-7 shrink-0 place-items-center rounded-full font-mono text-sm font-bold tabular-nums ${at >= 0 ? "bg-accent text-bg" : "bg-raised"}`} aria-hidden>{at >= 0 ? at + 1 : ""}</span>
                  <span className="flex min-w-0 flex-col leading-tight">
                    <span className="truncate text-sm font-bold">{p.nick}</span>
                    {away && <span className="truncate text-xs">gra: {personStatus(p, view!.tables)}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      <StickyBar className="mt-auto flex-wrap">
        {chosen.length < LOCAL_MIN && <p className="basis-full text-center text-sm text-fg-muted">{people.length < LOCAL_MIN && view ? "Na imprezie muszą być co najmniej 3 osoby." : `Zaznacz od ${LOCAL_MIN} do ${CZOLKO_LOCAL_MAX} osób.`}</p>}
        <button type="button" className="btn btn-primary flex-1" disabled={busy || chosen.length < LOCAL_MIN} onClick={() => onStart(chosen.map(({ id, nick, look }) => ({ id, nick, look })), deck)}>
          Zaczynamy{chosen.length >= LOCAL_MIN && ` · ${plural(chosen.length, "osoba", "osoby", "osób")}`}
        </button>
      </StickyBar>
    </Screen>
  );
}

function Result({ match, answer, busy, toast, onAgain, onDone }: { match: LocalMatch; answer?: LocalRow[] | "refused"; busy: boolean; toast: string | null; onAgain: () => void; onDone: () => void }) {
  const nick = nickOf(match);
  const view = czolko.playerView(match.state, "") as CzolkoView;
  const places = czolko.places!(match.state);
  const rows = [...match.state.players].sort((a, b) => places[a] - places[b]);
  const first = rows.filter((id) => places[id] === 1);
  const gained = Array.isArray(answer) ? new Map(answer.map((row) => [String(row.id), row.points])) : null;
  return (
    <Screen name="phoneOver" dropped={false}>
      <Toast text={toast} />
      <p className="text-center text-sm text-fg-muted">Czółko · koniec partii</p>
      {/* Zwycięzca nosi swoje punkty na czole; poniżej ta sama liczba stoi w tabeli dla porównania. */}
      <Stage look={lookOf(match)(first[0])} color="var(--color-accent)" mood="happy" deck={match.state.deck} className="-mb-3.5 h-48 shrink-0">
        <BigWord word={first.length === 1 ? `${view.totals[first[0]]} pkt` : "Remis"} />
      </Stage>
      <h1 className="tile relative animate-[winner-in_0.45s_ease-out] p-3 text-center text-[28px] leading-tight font-extrabold tracking-[-0.03em] text-balance wrap-anywhere">{first.length === 1 ? `Wygrywa ${nick(first[0])}` : `Remis: ${first.map(nick).join(", ")}`}</h1>
      <ol className="tile flex flex-col divide-y divide-line px-3 py-1">
        {rows.map((id) => (
          <li key={id} className="flex min-h-10 items-center gap-3">
            <span className="w-6 shrink-0 font-mono text-sm text-fg-muted tabular-nums">{places[id]}.</span>
            <span className={`min-w-0 flex-1 truncate ${places[id] === 1 ? "font-bold" : ""}`}>{nick(id)}</span>
            {gained && <span className="shrink-0 text-xs text-fg-muted tabular-nums">impreza +{gained.get(id)}</span>}
            <span className="w-14 shrink-0 text-right font-mono font-bold tabular-nums">{view.totals[id]} pkt</span>
          </li>
        ))}
      </ol>
      {!gained && (
        <p role="status" className="rounded-chip bg-raised px-4 py-3 text-sm">
          {answer === "refused" ? "Impreza nie przyjęła tego wyniku, więc nie dodał punktów." : "Wysyłamy wynik na imprezę. Bez internetu wyśle się sam, gdy połączenie wróci."}
        </p>
      )}
      <Turns view={view} nick={nick} />
      <StickyBar className="mt-auto">
        <button type="button" className="btn btn-ghost flex-1" onClick={onDone}>Na salę</button>
        <button type="button" className="btn btn-primary flex-1" disabled={busy} onClick={onAgain}>Jeszcze raz</button>
      </StickyBar>
    </Screen>
  );
}

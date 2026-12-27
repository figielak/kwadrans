import { GAMES, initials, type MemberId, PARTY_MAX_TABLES, type PartyAdminAction, type PartyPerson, type PartyRoom, type PartyView } from "@kwadrans/games";
import { CaretRight, Crown, GameController, Plus, ShareNetwork, SignOut, Television } from "@phosphor-icons/react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { plural } from "./format.ts";
import { endNote, hallRows, personStatus, tableState } from "./hall.ts";
import { GameScene } from "./scenes.tsx";
import { VIBRATE } from "../vibrate.ts";
import { partyLink, useShare } from "./share.tsx";
import { Screen, Sheet, StickyBar, Toast, useFresh, useToast } from "./ui.tsx";

/**
 * Sala imprezy (DESIGN §3.9): kod, stoły, czołówka z moim wierszem i osoby. Widok przychodzi co 3 s, więc kolejność stołów i osób
 * jest stała (założenia i dołączenia): nic nie ucieka spod palca. Osoby nie mają kolorów, bo jest ich więcej niż kolorów graczy.
 */
export function Hall({ code, view, silent, notice, onTable, onAdmin, onLeave }: {
  code: string;
  view: PartyView | null;
  silent: boolean;
  notice?: string;
  /** Siada przy stole, a bez kodu zakłada nowy; odrzuca z komunikatem dla gracza. */
  onTable: (code?: string, invite?: MemberId) => Promise<void>;
  onAdmin: (action: PartyAdminAction) => Promise<void>;
  onLeave: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [toast, showToast] = useToast();
  const { element: copied, copy } = useShare();
  const [picked, setPicked] = useState<MemberId | null>(null);
  const personSheet = useRef<HTMLDialogElement>(null);
  const endSheet = useRef<HTMLDialogElement>(null);
  const fresh = useFresh(view ? view.people.map((p) => p.id) : []);
  /** „Nie teraz”: numery zaproszeń schowanych w tym telefonie. */
  const [declined, setDeclined] = useState<number[]>([]);
  const invites = (view?.invites ?? []).filter((invite) => !declined.includes(invite.id));
  // Jedno drgnięcie na zaproszenie, nie na każde odpytanie sali.
  const newest = Math.max(0, ...invites.map((invite) => invite.id));
  useEffect(() => {
    if (newest) navigator.vibrate?.(VIBRATE.turn);
  }, [newest]);
  const sit = async (table?: string, invite?: MemberId) => {
    if (busy) return;
    personSheet.current?.close();
    setBusy(true);
    try {
      await onTable(table, invite);
    } catch (error) {
      showToast((error as Error).message);
    }
    setBusy(false);
  };
  const alone = view?.people.length === 1;
  const labels = initials(view?.people.map((p) => p.nick) ?? []);
  const person = view?.people.find((p) => p.id === picked);
  const playing = view?.tables.filter((t) => t.phase === "playing").length ?? 0;
  const crowded = (view?.tables.length ?? 0) >= PARTY_MAX_TABLES;

  return (
    <Screen name="hall" dropped={silent}>
      <Toast text={toast} />
      {copied}
      <Header code={code} name={view?.name || "Impreza"} big={alone} onLeave={onLeave} />
      {notice && <p role="status" className="rounded-chip bg-raised px-4 py-3 text-sm">{notice}</p>}
      {invites.map((invite) => (
        <section key={invite.id} role="status" className="flex animate-[stone-pop_0.35s_ease-out] flex-col gap-3 rounded-tile bg-raised p-4">
          <p className="leading-tight">
            <b className="wrap-anywhere">{invite.from}</b> zaprasza cię do stołu
            <span className="block text-sm text-fg-muted">{(invite.gameId && GAMES[invite.gameId]?.name) || "Wybierają grę"}</span>
          </p>
          <div className="flex gap-2">
            <button type="button" className="btn btn-ghost flex-1" onClick={() => setDeclined([...declined, invite.id])}>Nie teraz</button>
            <button type="button" className="btn btn-primary flex-1" disabled={busy} onClick={() => sit(invite.table)}>Dosiądź się</button>
          </div>
        </section>
      ))}
      {!view && !silent && <p role="status" className="py-6 text-center text-fg-muted">Wczytywanie…</p>}

      {view && (
        <>
          <section className="flex flex-col gap-2" aria-labelledby="hall-tables">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="hall-tables" className="section-title">Stoły</h2>
              {playing > 0 && <span className="label">{playing === 1 ? "trwa" : "trwają"} {plural(playing, "partia", "partie", "partii")}</span>}
            </div>
            {view.tables.length === 0 && (
              <p className="tile flex items-center gap-3 p-4 text-sm text-fg-muted">
                <GameController size={24} className="shrink-0" aria-hidden />
                Nikt teraz nie gra. {view.matches ? "Otwórz stół, a inni się dosiądą." : "Otwórz pierwszy stół, a inni się dosiądą."}
              </p>
            )}
            {view.tables.map((table) => <TableTile key={table.code} table={table} disabled={busy} onSit={() => sit(table.code)} />)}
          </section>

          {view.matches > 0 && (
            <section className="flex flex-col gap-2" aria-labelledby="hall-points">
              <div className="flex items-baseline justify-between gap-3">
                <h2 id="hall-points" className="section-title">Punkty</h2>
                <span className="label">{plural(view.matches, "partia", "partie", "partii")}</span>
              </div>
              <ol className="flex flex-col divide-y divide-line rounded-tile bg-surface px-3.5">
                {hallRows(view.standings, view.me).map((row) => (
                  <li key={row.id} className={`flex min-h-11 items-center gap-3 text-sm ${row.id === view.me ? "font-bold" : ""}`}>
                    <span className="flex w-7 shrink-0 font-mono text-fg-muted tabular-nums">
                      {row.place === 1 && row.points > 0 ? <Crown size={18} weight="fill" className="text-gold" role="img" aria-label="1. miejsce" /> : `${row.place}.`}
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      {row.nick}
                      {row.id === view.me && " (ty)"}
                    </span>
                    <span className="font-mono font-bold tabular-nums">{row.points}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <section className="flex flex-col gap-2" aria-labelledby="hall-people">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="hall-people" className="section-title">Osoby</h2>
              <span className="font-mono text-[13px] text-fg-muted tabular-nums">{view.people.length}</span>
            </div>
            <ul className="grid grid-cols-2 gap-2">
              {view.people.map((p, i) => (
                <li key={p.id} className={`min-w-0 ${fresh.isNew(p.id) ? "animate-[stone-pop_0.35s_ease-out]" : ""}`}>
                  <button
                    type="button"
                    data-spot={`osoba-${p.id}`}
                    className="flex min-h-13 w-full items-center gap-2 rounded-btn bg-surface px-2 py-1.5 text-left press"
                    onClick={() => {
                      setPicked(p.id);
                      personSheet.current?.showModal();
                    }}
                  >
                    <Avatar label={labels[i]} admin={p.admin} away={p.status === "away"} />
                    <span className="flex min-w-0 flex-1 flex-col leading-tight">
                      <span className="truncate text-sm font-bold">{p.nick}</span>
                      <span className="truncate text-xs text-fg-muted">{p.id === view.me ? "ty" : personStatus(p, view.tables)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <button type="button" className="flex min-h-12 items-center gap-3 rounded-btn bg-surface px-3 py-2 text-left press" onClick={() => copy(`${location.origin}/impreza/${code}`, "Skopiowano adres na telewizor")}>
            <Television size={22} className="shrink-0 text-fg-muted" aria-hidden />
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className="text-sm font-bold">Tabela na telewizorze</span>
              <span className="text-xs text-fg-muted wrap-anywhere">
                Otwórz tam {location.host}/impreza/{code}
              </span>
            </span>
          </button>
          {view.admin && (
            <button type="button" className="min-h-12 self-center px-4 text-sm text-fg-muted underline underline-offset-4" onClick={() => endSheet.current?.showModal()}>
              Zakończ imprezę
            </button>
          )}
        </>
      )}

      <StickyBar className="mt-auto flex-wrap">
        {crowded && <p className="basis-full text-center text-sm text-fg-muted">Jest już {PARTY_MAX_TABLES} stołów. Dosiądź się do któregoś.</p>}
        <button type="button" className="btn btn-primary flex-1" disabled={busy || !view || crowded} onClick={() => sit()}>
          <Plus size={20} weight="bold" aria-hidden />
          Nowy stół
        </button>
      </StickyBar>

      <Sheet dialogRef={personSheet} label={person?.nick ?? "Osoba"}>
        {view && person && <PersonCard key={person.id} person={person} view={view} busy={busy} onSit={sit} onTogether={crowded ? undefined : () => sit(undefined, person.id)} onAdmin={onAdmin} onClose={() => personSheet.current?.close()} />}
      </Sheet>
      <Sheet dialogRef={endSheet} label="Zakończ imprezę">
        {view?.admin && <Confirm title="Zakończyć imprezę?" note={endNote(view.tables)} action="Zakończ imprezę" safe="Bawimy się dalej" onAct={() => onAdmin({ type: "end" })} onClose={() => endSheet.current?.close()} />}
      </Sheet>
    </Screen>
  );
}

/** Pierwsza osoba ma duży kod do podania; gdy są goście, kod zwija się obok udostępniania. */
function Header({ code, name, big, onLeave }: { code: string; name: string; big?: boolean; onLeave: () => void }) {
  const { element, share, copy } = useShare();
  const send = () => share(partyLink(code), "Skopiowano link do imprezy");
  return (
    <header className="flex flex-col gap-2">
      {element}
      <div className="-mx-2 flex items-center gap-1">
        <button type="button" className="btn-icon" aria-label="Wyjdź z imprezy" onClick={onLeave}>
          <SignOut size={22} aria-hidden />
        </button>
        <h1 className={`min-w-0 flex-1 text-xl leading-tight font-extrabold tracking-[-0.02em] wrap-anywhere ${big ? "text-center" : ""}`}>{name}</h1>
        {big ? (
          <button type="button" className="btn-icon" aria-label="Udostępnij link do imprezy" onClick={send}>
            <ShareNetwork size={22} aria-hidden />
          </button>
        ) : (
          <button type="button" className="flex min-h-12 shrink-0 items-center gap-2 px-2" aria-label={`Kod imprezy ${code}, udostępnij link`} onClick={send}>
            <span className="font-mono text-lg font-bold tracking-[0.06em] tabular-nums">{code}</span>
            <ShareNetwork size={16} weight="bold" aria-hidden />
          </button>
        )}
      </div>
      {big && (
        <div className="flex flex-col items-center text-center">
          <button type="button" className="px-3 font-mono text-[46px] leading-tight font-bold tracking-[0.06em] tabular-nums" aria-label={`Kod imprezy ${code}, kopiuj`} onClick={() => copy(code, "Skopiowano kod imprezy")}>
            {code}
          </button>
          <p className="text-sm text-fg-muted">Podaj ten kod gościom. Wpisują go na ekranie głównym, tak jak kod pokoju.</p>
        </div>
      )}
    </header>
  );
}

function Avatar({ label, admin, away }: { label: string; admin: boolean; away: boolean }) {
  return (
    <span className="relative shrink-0">
      <span className={`grid size-9 place-items-center rounded-full bg-raised text-[13px] font-extrabold ${away ? "opacity-40" : ""}`} aria-hidden>
        {label}
      </span>
      {admin && (
        <span className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-bg text-gold">
          <Crown size={12} weight="fill" role="img" aria-label="Administrator" />
        </span>
      )}
    </span>
  );
}

/** Stół, przy którym trwa partia, ma obrazek gry, jaśniejsze tło i czas w akcencie; czekający stoi ciszej. */
function TableTile({ table, disabled, onSit }: { table: PartyRoom; disabled: boolean; onSit: () => void }) {
  const { title, note, action, open } = tableState(table);
  const playing = table.phase === "playing";
  const labels = initials(table.players.map((p) => p.nick));
  return (
    <button type="button" data-spot={`stol-${table.code}`} className={`flex w-full items-center gap-3 rounded-tile p-3 text-left press disabled:opacity-60 ${playing ? "bg-raised" : "bg-surface"}`} disabled={disabled || !open} onClick={onSit}>
      {table.gameId ? (
        <GameScene id={table.gameId} className={`w-20 shrink-0 ${playing ? "" : "opacity-60"}`} />
      ) : (
        <span className="grid aspect-[8/5] w-20 shrink-0 place-items-center rounded-card bg-bg text-fg-muted" aria-hidden>
          <GameController size={24} />
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-1 leading-tight">
        <span className="flex items-baseline justify-between gap-2">
          <span className="min-w-0 truncate text-base font-bold">{title}</span>
          <span className="flex shrink-0 items-center gap-1 text-sm font-semibold">
            {action}
            {open && <CaretRight size={14} className="text-fg-muted" aria-hidden />}
          </span>
        </span>
        <span className="flex items-center gap-1.5">
          <span className="flex shrink-0 -space-x-1.5" aria-hidden>
            {labels.map((label, i) => (
              <span key={i} className={`grid size-6 place-items-center rounded-full border-2 text-[10px] font-extrabold ${playing ? "border-raised bg-surface" : "border-surface bg-raised"} ${table.players[i].connected ? "" : "text-fg-subtle"}`}>{label}</span>
            ))}
          </span>
          <span className="truncate text-sm">{table.players.map((p) => p.nick).join(", ")}</span>
        </span>
        <span className={`flex items-center gap-1.5 text-xs ${playing ? "font-semibold text-accent" : "text-fg-muted"}`}>
          {playing && <span className="size-2 shrink-0 rounded-full bg-accent" aria-hidden />}
          <span className="truncate">{note}</span>
        </span>
      </span>
    </button>
  );
}

type Step = "remove" | "release";

/** Okno osoby: wynik, dosiadanie się i, dla administratora, rola, nick i usunięcie. */
function PersonCard({ person, view, busy, onSit, onTogether, onAdmin, onClose }: { person: PartyPerson; view: PartyView; busy: boolean; onSit: (table: string) => void; onTogether?: () => void; onAdmin: (action: PartyAdminAction) => Promise<void>; onClose: () => void }) {
  const [step, setStep] = useState<Step | null>(null);
  const [error, setError] = useState("");
  const row = view.standings.find((r) => r.id === person.id);
  const table = view.tables.find((t) => t.code === person.table);
  const me = person.id === view.me;
  // Kto gra, do tego się dosiadasz; kto jest wolny, z tym otwierasz stół, a jego telefon dostaje zaproszenie.
  const together = !me && person.status === "hall" ? onTogether : undefined;
  const joinable = !me && table && table.free > 0;
  if (step) {
    const text = {
      remove: { title: `Usunąć: ${person.nick}?`, note: "Zniknie z listy i z tabeli, a miejsce przy stole się zwolni. Może wrócić tym samym kodem i nickiem.", action: "Usuń z imprezy" },
      release: { title: `Zwolnić nick: ${person.nick}?`, note: "Dla kogoś, kto zmienił telefon. Kto teraz wpisze kod imprezy i ten nick, przejmie punkty. Obecny telefon straci miejsce, także przy stole.", action: "Zwolnij nick" },
    }[step];
    return <Confirm {...text} safe="Anuluj" onAct={() => onAdmin({ type: step, member: person.id })} onClose={onClose} />;
  }
  const grant = async () => {
    setError("");
    try {
      await onAdmin({ type: "grant", member: person.id });
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-bold wrap-anywhere">{person.nick}{me && " (ty)"}</h2>
        <p className="text-sm text-fg-muted">
          {person.admin && "Administrator · "}
          {personStatus(person, view.tables)}
        </p>
      </div>
      <dl className="grid grid-cols-3 gap-2 text-center">
        <Fact name="punkty">{row?.points ?? 0}</Fact>
        <Fact name="wygrane">{row?.wins ?? 0}</Fact>
        <Fact name="partie">{row?.matches ?? 0}</Fact>
      </dl>
      {view.admin && (
        <div className="flex flex-col gap-2">
          {!person.admin && (
            <button type="button" className="btn btn-ghost w-full" onClick={grant}>
              <Crown size={18} aria-hidden />
              Nadaj rolę administratora
            </button>
          )}
          {!me && (
            <div className="flex gap-2">
              <button type="button" className="btn btn-ghost min-w-0 flex-1 px-2" onClick={() => setStep("release")}>Zwolnij nick</button>
              <button type="button" className="btn btn-ghost min-w-0 flex-1 px-2" onClick={() => setStep("remove")}>Usuń z imprezy</button>
            </div>
          )}
          {error && <p role="alert" className="text-sm text-warning-text">{error}</p>}
        </div>
      )}
      <div className="flex gap-2">
        <button type="button" className={`btn flex-1 ${joinable || together ? "btn-ghost" : "btn-primary"}`} onClick={onClose}>Zamknij</button>
        {together && (
          <button type="button" className="btn btn-primary flex-1" disabled={busy} onClick={together}>Zagraj razem</button>
        )}
        {joinable && (
          <button type="button" className="btn btn-primary flex-1" disabled={busy} onClick={() => onSit(table.code)}>{tableState(table).action}</button>
        )}
      </div>
    </div>
  );
}

const Fact = ({ name, children }: { name: string; children: ReactNode }) => (
  <div className="flex flex-col-reverse rounded-chip bg-raised py-2">
    <dt className="text-xs text-fg-muted">{name}</dt>
    <dd className="font-mono text-xl font-bold tabular-nums">{children}</dd>
  </div>
);

/** Potwierdzenie: bezpieczna akcja jest wypełniona, a odmowa serwera staje w oknie, bo toast byłby pod nim. */
function Confirm({ title, note, action, safe, onAct, onClose }: { title: string; note: string; action: string; safe: string; onAct: () => Promise<void>; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => void (alive.current = false);
  }, []);
  const act = async () => {
    setBusy(true);
    setError("");
    try {
      await onAct();
      onClose();
    } catch (e) {
      if (alive.current) setError((e as Error).message);
    }
    if (alive.current) setBusy(false);
  };
  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-lg font-bold wrap-anywhere">{title}</h2>
      <p className="text-sm text-fg-muted">{note}</p>
      {error && <p role="alert" className="text-sm text-warning-text">{error}</p>}
      <button type="button" className="btn btn-ghost w-full" disabled={busy} onClick={act}>{action}</button>
      <button type="button" className="btn btn-primary w-full" onClick={onClose}>{safe}</button>
    </div>
  );
}

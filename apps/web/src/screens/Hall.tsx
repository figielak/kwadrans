import { GAMES, initials, lookOr, type MemberId, PARTY_MAX_TABLES, type PartyAdminAction, type PartyPerson, type PartyRoom, type PartyView } from "@kwadrans/games";
import { CaretDown, CaretRight, DeviceRotate, GameController, Key, Plus, ShareNetwork, SignOut, SmileySticker, Television, UsersThree } from "@phosphor-icons/react";
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { plural } from "./format.ts";
import { endNote, hallGroups, hallLine, hallRows, largeTables, newAtTables, personStatus, seatKey, tableState } from "./hall.ts";
import { BigTableTile, Crowd, PartyLights } from "./HallScene.tsx";
import { Bust } from "./Bust.tsx";
import { useLookEditor } from "./LookSheet.tsx";
import { calm, ease, FLY_MS } from "./motion.ts";
import { Podium } from "./Podium.tsx";
import { GameScene } from "./scenes.tsx";
import { EMBLEM, Spy } from "../games/PodPrzykrywkaPostac.tsx";
import { KtoZNasTile } from "../games/KtoZNas.tsx";
import { VIBRATE } from "../vibrate.ts";
import { partyLink, useShare } from "./share.tsx";
import { Screen, Sheet, StickyBar, Toast, useFresh, useToast } from "./ui.tsx";

/**
 * Sala imprezy (DESIGN §3.9): światła i goście, duży stół, małe stoły, gry bez stołu, podium i zwinięta lista wszystkich. Widok przychodzi co 3 s, więc kolejność osób i stołów
 * w grupie jest stała, a stół zmienia grupę dopiero po puszczeniu palca (`useCalmView`). Kolor gracza ma tylko osoba przy stole; na scenie jest strojem, a na liście go nie ma, bo osób jest więcej niż kolorów.
 */
export function Hall({ code, view: latest, silent, notice, onTable, onPhone, onKtoZNas, onMissions, onLook, onAdmin, onLeave }: {
  code: string;
  view: PartyView | null;
  silent: boolean;
  notice?: string;
  /** Siada przy stole, a bez kodu zakłada nowy, z `large` duży; odrzuca z komunikatem dla gracza. */
  onTable: (code?: string, invite?: MemberId, large?: boolean) => Promise<void>;
  /** Czółko na tym jednym telefonie. */
  onPhone: () => void;
  /** „Kto z nas?”: zbiórka albo gra całej sali. */
  onKtoZNas: () => void;
  onMissions: () => void;
  /** Zmiana własnej postaci; odrzuca z komunikatem dla gracza. */
  onLook: (look: string) => Promise<void>;
  onAdmin: (action: PartyAdminAction) => Promise<void>;
  onLeave: () => void;
}) {
  const { view, spots, settled, measure } = useCalmView(latest);
  const [busy, setBusy] = useState(false);
  const [toast, showToast] = useToast();
  const { element: copied, copy } = useShare();
  const [picked, setPicked] = useState<MemberId | null>(null);
  const personSheet = useRef<HTMLDialogElement>(null);
  const endSheet = useRef<HTMLDialogElement>(null);
  const everyone = useRef<HTMLDetailsElement>(null);
  const fresh = useFresh(view ? view.people.map((p) => p.id) : null);
  const arrived = useArrivals(view);
  /** „Nie teraz”: numery zaproszeń schowanych w tym telefonie. */
  const [declined, setDeclined] = useState<number[]>([]);
  const invites = (view?.invites ?? []).filter((invite) => !declined.includes(invite.id));
  // Jedno drgnięcie na zaproszenie, nie na każde odpytanie sali.
  const newest = Math.max(0, ...invites.map((invite) => invite.id));
  useEffect(() => {
    if (newest) navigator.vibrate?.(VIBRATE.turn);
  }, [newest]);
  const sit = async (table?: string, invite?: MemberId, large?: boolean) => {
    if (busy) return;
    personSheet.current?.close();
    setBusy(true);
    try {
      await onTable(table, invite, large);
    } catch (error) {
      showToast((error as Error).message);
    }
    setBusy(false);
  };
  const alone = view?.people.length === 1;
  // Szara jak na liście: kolor daje dopiero stół.
  const self = view?.people.find((p) => p.id === view.me);
  const [editor, editLook] = useLookEditor(lookOr(self?.look, self?.nick ?? ""), "var(--color-fg-muted)", (look) => {
    onLook(look).catch((error: Error) => showToast(error.message));
  });
  const person = view?.people.find((p) => p.id === picked);
  const { sit: open, busy: taken } = hallGroups(view?.tables ?? []);
  const playing = taken.filter((t) => t.phase === "playing").length;
  const tile = (table: PartyRoom) => <TableTile key={table.code} table={table} arrived={arrived} disabled={busy} onSit={() => settled() && sit(table.code)} />;
  const points = view ? hallRows(view.standings, view.me) : null;
  const large = largeTables(view?.tables ?? []);
  // Ktoś właśnie zajął duży stół: sala ma wstać od telefonów, więc jedno drgnięcie.
  const called = large.gathering && arrived.has(large.gathering.code) ? large.gathering.code : null;
  useEffect(() => {
    if (called) navigator.vibrate?.(VIBRATE.turn);
  }, [called]);
  const leaders = new Set(view?.standings.filter((row) => row.points > 0 && row.place === 1).map((row) => row.id));
  const pick = (id: MemberId) => {
    if (!settled()) return;
    setPicked(id);
    personSheet.current?.showModal();
  };
  const showEveryone = () => {
    if (!settled() || !everyone.current) return;
    everyone.current.open = true;
    everyone.current.scrollIntoView({ behavior: calm() ? "auto" : "smooth" });
  };
  const personTile = (p: PartyPerson, spot: string, note: string) => (
    <li key={p.id} className={`min-w-0 ${fresh.isNew(p.id) ? "animate-[stone-pop_0.35s_ease-out]" : ""}`}>
      <button
        type="button"
        data-spot={`${spot}-${p.id}`}
        className="flex min-h-13 w-full items-center gap-2 rounded-btn bg-surface px-2 py-1.5 text-left press"
        onClick={() => pick(p.id)}
      >
        <Avatar person={p} admin={p.admin} away={p.status === "away"} />
        <span className="flex min-w-0 flex-1 flex-col leading-tight">
          <span className="truncate text-sm font-bold">{p.nick}</span>
          <span className="truncate text-xs text-fg-muted">{note}</span>
        </span>
      </button>
    </li>
  );
  // Zbiórka dotyczy całej sali i trwa krótko, więc na ten czas wiersz przechodzi nad stoły.
  const mission = view?.tajnaMisja;
  const asks = mission?.asks ?? 0;
  useEffect(() => {
    if (asks) navigator.vibrate?.(VIBRATE.turn);
  }, [asks]);
  const missionTile = mission && (
    <button type="button" data-glide="tajna-misja" data-spot="tajna-misja" className="flex min-h-12 items-center gap-3 rounded-btn bg-raised px-3 py-2 text-left press" disabled={busy} onClick={() => settled() && onMissions()}>
      <Spy color="var(--color-accent)" look={EMBLEM} side="agent" className="size-12 shrink-0" />
      <span className="min-w-0 flex-1">
        <strong className="block text-sm">Tajna misja</strong>
        <span className={`block text-xs ${asks ? "text-accent" : "text-fg-muted"}`}>
          {asks ? `Do potwierdzenia: ${asks}` : mission.phase === "over" ? "Finał" : `${mission.phase === "lobby" ? "Zbiórka" : "W toku"} · ${plural(mission.players, "osoba", "osoby", "osób")}`}
        </span>
      </span>
      <span className="text-sm font-bold">{mission.phase === "over" ? "Wyniki" : mission.joined ? "Wróć" : "Dołącz"}</span>
      <CaretRight size={16} aria-hidden />
    </button>
  );
  // Gra całej sali w toku ma wiersz nad stołami; niezaczęte stoją niżej jako kafle „Bez stołu”.
  const asking = view?.ktoZNas && view.ktoZNas.phase !== "over" ? view.ktoZNas : null;
  // Partia na jednym telefonie stoi na sali jak stół, ale serwer jej do limitu nie liczy.
  const crowded = (view?.tables.filter((t) => !t.phone).length ?? 0) >= PARTY_MAX_TABLES;

  return (
    <Screen name="hall" dropped={silent}>
      <PartyLights cheer={`${view?.people.length ?? 0}/${view?.matches ?? 0}`} />
      <Toast text={toast} />
      {editor}
      {copied}
      <Header code={code} name={view?.name || "Impreza"} line={view?.matches ? hallLine(view.standings, view.me) : null} big={alone} onLeave={onLeave} />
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
        <div ref={spots} className="contents">
          <Crowd people={view.people} me={view.me} leader={leaders} isNew={fresh.isNew} onPick={pick} onMore={showEveryone} />
          {missionTile}
          {asking && <KtoZNasTile tile={asking} onOpen={() => settled() && onKtoZNas()} />}
          {(!alone || large.all.length > 0) && (
            <section className="flex flex-col gap-2" aria-label="Duży stół">
              {large.all.map((table) => <BigTableTile key={table.code} table={table} people={view.people} arrived={arrived.has(table.code)} isNew={(nick) => arrived.has(seatKey(table.code, nick))} disabled={busy} onSit={() => settled() && sit(table.code)} />)}
              {large.all.length === 0 && <BigTableTile people={view.people} disabled={busy || crowded} onSit={() => settled() && sit(undefined, undefined, true)} />}
              {/* Pierwszy stół już gra albo jest pełny, a na sali może czekać druga grupa. */}
              {large.all.length > 0 && !large.gathering && (
                <button type="button" data-glide="large-next" data-spot="duzy-stol" className="btn btn-ghost w-full" disabled={busy || crowded} onClick={() => settled() && sit(undefined, undefined, true)}>
                  <Plus size={18} weight="bold" aria-hidden />
                  Drugi duży stół
                </button>
              )}
            </section>
          )}
          {/* Obie grupy to jedna lista: stół, który zmienia grupę, zostaje tym samym przyciskiem. */}
          <section className="flex flex-col gap-2 empty:hidden" aria-label="Małe stoły">
            {alone && view.tables.length === 0 && <EmptyTable disabled={busy} onSit={() => settled() && sit()} />}
            {open.length > 0 && <h2 key="open" data-glide="open" className="section-title">Możesz usiąść</h2>}
            {[
              ...open.map(tile),
              taken.length > 0 && (
                <div key="taken" data-glide="taken" className={`flex items-baseline justify-between gap-3 ${open.length ? "mt-2" : ""}`}>
                  <h2 className="section-title">{playing ? "Grają" : "Pełne stoły"}</h2>
                  {playing > 0 && <span className="label">{plural(playing, "partia", "partie", "partii")}</span>}
                </div>
              ),
              ...taken.map(tile),
            ]}
          </section>

          {!alone && (
            <section className="flex flex-col gap-2" aria-labelledby="hall-together">
              <h2 id="hall-together" data-glide="together" className="section-title">Bez stołu</h2>
              <div className="grid auto-cols-fr grid-flow-col gap-2">
                {!asking && <TogetherTile spot="kto-z-nas" name="Kto z nas?" note="4-30 osób" picture={<UsersThree size={34} className="text-accent" />} onClick={() => settled() && onKtoZNas()} />}
                {!mission && <TogetherTile spot="tajna-misja" name="Tajna misja" note="5-30 osób" picture={<Spy color="var(--color-accent)" look={EMBLEM} side="agent" className="size-12" />} onClick={() => settled() && onMissions()} />}
                <TogetherTile spot="telefon" name="Czółko" note="Jeden telefon" picture={<DeviceRotate size={32} className="text-accent" />} onClick={() => settled() && onPhone()} />
              </div>
            </section>
          )}

          {view.matches > 0 && points && points.top.length > 0 && (
            <section className="flex flex-col gap-2" aria-labelledby="hall-points">
              <div data-glide="points" className="flex items-baseline justify-between gap-3">
                <h2 id="hall-points" className="section-title">Punkty</h2>
                <span className="label">{plural(view.matches, "partia", "partie", "partii")}</span>
              </div>
              <div data-glide="podium">
                <Podium live standings={points.top.map((row) => ({ ...row, look: view!.people.find((p) => p.id === row.id)?.look }))} className="h-36" />
              </div>
              {points.mine && (
                <p data-glide="mine" className="flex min-h-11 items-center gap-3 rounded-chip bg-surface px-3.5 text-sm font-bold">
                  <span className="shrink-0 font-mono text-fg-muted tabular-nums">{points.mine.place}.</span>
                  <span className="min-w-0 flex-1 truncate">{points.mine.nick} (ty)</span>
                  <span className="font-mono tabular-nums">{points.mine.points}</span>
                </p>
              )}
            </section>
          )}

          {!alone && (
            <details ref={everyone} className="group flex flex-col" onToggle={measure}>
              <summary data-glide="everyone" className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-btn bg-surface px-3.5 py-2 text-sm font-bold press [&::-webkit-details-marker]:hidden">
                Wszyscy · {view.people.length}
                <CaretDown size={18} className="text-fg-muted transition-transform duration-180 group-open:rotate-180" aria-hidden />
              </summary>
              <ul className="mt-2 grid grid-cols-2 gap-2">{view.people.map((p) => personTile(p, "osoba", p.id === view.me ? "ty" : personStatus(p, view.tables)))}</ul>
            </details>
          )}

          <button type="button" data-glide="tv" className="flex min-h-12 items-center gap-3 rounded-btn bg-surface px-3 py-2 text-left press" onClick={() => copy(`${location.origin}/impreza/${code}`, "Skopiowano adres na telewizor")}>
            <Television size={22} className="shrink-0 text-fg-muted" aria-hidden />
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className="text-sm font-bold">Tabela na telewizorze</span>
              <span className="text-xs text-fg-muted wrap-anywhere">
                Otwórz tam {location.host}/impreza/{code}
              </span>
            </span>
          </button>
          {view.admin && (
            <button type="button" data-glide="end" className="min-h-12 self-center px-4 text-sm text-fg-muted underline underline-offset-4" onClick={() => endSheet.current?.showModal()}>
              Zakończ imprezę
            </button>
          )}
        </div>
      )}

      <StickyBar className="mt-auto flex-wrap">
        {crowded && <p className="basis-full text-center text-sm text-fg-muted">Jest już {PARTY_MAX_TABLES} stołów. Dosiądź się do któregoś.</p>}
        <button type="button" className="btn btn-primary flex-1" disabled={busy || !view || crowded} onClick={() => sit()}>
          <Plus size={20} weight="bold" aria-hidden />
          {alone ? "Nowy stół" : "Nowy stół do 6 osób"}
        </button>
      </StickyBar>

      <Sheet dialogRef={personSheet} label={person?.nick ?? "Osoba"}>
        {view && person && <PersonCard key={person.id} person={person} view={view} busy={busy} onSit={sit} onTogether={crowded ? undefined : () => sit(undefined, person.id)} onAdmin={onAdmin} onClose={() => personSheet.current?.close()} onLook={() => { personSheet.current?.close(); editLook(); }} />}
      </Sheet>
      <Sheet dialogRef={endSheet} label="Zakończ imprezę">
        {view?.admin && <Confirm title="Zakończyć imprezę?" note={endNote(view.tables, view.ktoZNas) + (mission?.phase === "playing" ? " Tajna misja rozliczy się teraz. Bez potwierdzenia zadanie daje 0 pkt." : "")} action="Zakończ imprezę" safe="Bawimy się dalej" onAct={() => onAdmin({ type: "end" })} onClose={() => endSheet.current?.close()} />}
      </Sheet>
    </Screen>
  );
}

/** Gra bez stołu, której nikt jeszcze nie zaczął. */
const TogetherTile = ({ spot, name, note, picture, onClick }: { spot: string; name: string; note: string; picture: ReactNode; onClick: () => void }) => (
  <button type="button" data-spot={spot} className="flex min-w-0 flex-col items-center gap-0.5 rounded-tile bg-surface px-1 pt-2 pb-3 text-center press" onClick={onClick}>
    <span className="grid h-12 place-items-center" aria-hidden>{picture}</span>
    <span className="text-sm leading-tight font-bold">{name}</span>
    <span className="text-xs text-fg-muted">{note}</span>
  </button>
);

/** Szyld sali: nazwa i moje miejsce. Pierwsza osoba ma duży kod do podania; gdy są goście, kod zwija się obok udostępniania. */
function Header({ code, name, line, big, onLeave }: { code: string; name: string; line: string | null; big?: boolean; onLeave: () => void }) {
  const { element, share, copy } = useShare();
  const send = () => share(partyLink(code), "Skopiowano link do imprezy");
  const text = useCodeFlight(big);
  return (
    <header className="flex flex-col gap-1">
      {element}
      <div className="-mx-2 flex items-center justify-between">
        <button type="button" className="btn-icon" aria-label="Wyjdź z imprezy" onClick={onLeave}>
          <SignOut size={22} aria-hidden />
        </button>
        {big ? (
          <button type="button" className="btn-icon" aria-label="Udostępnij link do imprezy" onClick={send}>
            <ShareNetwork size={22} aria-hidden />
          </button>
        ) : (
          <button type="button" className="flex min-h-12 shrink-0 items-center gap-2 px-2" aria-label={`Kod imprezy ${code}, udostępnij link`} onClick={send}>
            <span ref={text} className="font-mono text-lg font-bold tracking-[0.06em] tabular-nums">{code}</span>
            <ShareNetwork size={16} weight="bold" aria-hidden />
          </button>
        )}
      </div>
      <h1 className={`text-center ${big ? "text-[28px]" : "text-[40px]"} leading-none font-extrabold tracking-[-0.04em] text-balance wrap-anywhere`}>{name}</h1>
      {!big && line && <p className="pt-1 text-center text-sm font-semibold tabular-nums">{line}</p>}
      {big && (
        <div className="flex flex-col items-center text-center">
          <button type="button" className="px-3 font-mono text-[46px] leading-tight font-bold tracking-[0.06em] tabular-nums" aria-label={`Kod imprezy ${code}, kopiuj`} onClick={() => copy(code, "Skopiowano kod imprezy")}>
            <span ref={text} className="inline-block">{code}</span>
          </button>
          <p className="text-sm text-fg-muted">Podaj ten kod gościom. Wpisują go na ekranie głównym, tak jak kod pokoju.</p>
        </div>
      )}
    </header>
  );
}

/** Pierwszy gość zwija duży kod do rogu: mały startuje z miejsca i wielkości dużego. Odwrotnie (wejście na pustą salę, wyjście gości) kod od razu stoi. */
function useCodeFlight(big = false) {
  const text = useRef<HTMLSpanElement>(null);
  const large = useRef<{ x: number; y: number; width: number } | null>(null);
  useLayoutEffect(() => {
    const node = text.current;
    if (!node) return;
    const box = node.getBoundingClientRect();
    // Środek w układzie strony, żeby przewinięcie między odpytaniami nie przesunęło startu.
    const at = { x: box.left + box.width / 2, y: box.top + box.height / 2 + scrollY, width: box.width };
    const from = large.current;
    large.current = big ? at : null;
    if (big || !from || calm()) return;
    node.animate([{ transform: `translate(${from.x - at.x}px, ${from.y - at.y}px) scale(${from.width / at.width})` }, { transform: "none" }], { duration: FLY_MS, easing: ease("travel") });
  });
  return text;
}

function Avatar({ person, admin, away }: { person: PartyPerson; admin: boolean; away: boolean }) {
  return (
    <span className="relative shrink-0">
      <Bust look={lookOr(person.look, person.nick)} color="var(--color-fg-muted)" className={`size-10 ${away ? "opacity-40" : ""}`} />
      {admin && (
        <span className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-bg">
          <Key size={12} weight="fill" role="img" aria-label="Administrator" />
        </span>
      )}
    </span>
  );
}

/** Tyle ms po przestawieniu kafli dotknięcie jeszcze celuje w poprzedni układ, więc się nie liczy. */
const SETTLE_MS = 300;
type Spot = { x: number; y: number };
/**
 * Miejsce na stronie bez trwających przejazdów. Suma po rodzicach, bo kafel wskakującej osoby (`stone-pop`) na czas animacji sam jest punktem odniesienia:
 * samo `offsetLeft` dawało wtedy 0, następny widok udawał przestawienie, a pierwsze dotknięcie po czyimś przyjściu przepadało.
 */
function spotOf(node: HTMLElement): Spot {
  const at = { x: 0, y: 0 };
  for (let n: HTMLElement | null = node; n; n = n.offsetParent as HTMLElement | null) {
    at.x += n.offsetLeft;
    at.y += n.offsetTop;
  }
  return at;
}
const NOBODY = new Set<string>();

/**
 * Stoły i osoby zmieniają miejsce same, co odpytanie sali: pod palcem stoją, a po puszczeniu przejeżdżają.
 * Reszta kolumny (`data-glide`: nagłówki, podium, wiersze pod nim) jedzie razem z nimi. `data-glide` dostaje tylko element bez przejeżdżających dzieci, bo ruch by się zsumował.
 */
function useCalmView(latest: PartyView | null) {
  const [held, setHeld] = useState(false);
  const shown = useRef(latest);
  if (!held) shown.current = latest;
  const spots = useRef<HTMLDivElement>(null);
  const places = useRef(new Map<string, Spot>());
  const movedAt = useRef(-SETTLE_MS);
  useEffect(() => {
    let timer = 0;
    const hold = () => {
      clearTimeout(timer);
      setHeld(true);
    };
    // Kliknięcie przychodzi tuż po puszczeniu, więc układ czeka jeszcze chwilę.
    const release = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => setHeld(false), 100);
    };
    // Przewijanie kończy zdarzenia wskaźnika (`pointercancel`), choć palec dalej leży: jego koniec mówi dopiero `touchend`.
    const events = [["pointerdown", hold], ["pointerup", release], ["touchend", release], ["touchcancel", release]] as const;
    for (const [type, act] of events) window.addEventListener(type, act);
    return () => {
      clearTimeout(timer);
      for (const [type, act] of events) window.removeEventListener(type, act);
    };
  }, []);
  // Rozwinięcie listy samo przestawia to, co pod nią: nowe miejsca zapamiętujemy bez przejazdu.
  const measure = () => {
    // `offsetTop`, nie prostokąt: trwający przejazd i przewinięcie nie zmieniają pomiaru. Zwinięta lista stoi w miejscu.
    const nodes = [...(spots.current?.querySelectorAll<HTMLElement>("[data-spot], [data-glide]") ?? [])].filter((node) => !node.closest("details:not([open]) > ul"));
    const now = nodes.map((node) => ({ node, key: node.dataset.spot ?? `glide:${node.dataset.glide}`, ...spotOf(node) }));
    places.current = new Map(now.map(({ key, x, y }) => [key, { x, y }]));
    return now;
  };
  useLayoutEffect(() => {
    const from = places.current;
    for (const { node, key, ...at } of measure()) {
      const before = from.get(key);
      const x = before ? before.x - at.x : 0;
      const y = before ? before.y - at.y : 0;
      if (!x && !y) continue;
      // Nagłówek ani podium nie są celem dotknięcia, więc same nie wstrzymują stołów i osób.
      if (node.dataset.spot) movedAt.current = performance.now();
      if (!calm()) node.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }], { duration: 260, easing: ease("settle") });
    }
  });
  return { view: shown.current, spots, settled: () => performance.now() - movedAt.current > SETTLE_MS, measure };
}

/** Nowe stoły i krzesła z ostatniego widoku; przy następnym nic z nich nie jest już nowe, więc przesiadka po czyimś wyjściu ani powrót stołu z partii nie udaje dosiadania. */
function useArrivals(view: PartyView | null) {
  const last = useRef<{ view: PartyView; arrived: Set<string> } | null>(null);
  if (view && last.current?.view !== view) last.current = { view, arrived: newAtTables(last.current?.view.tables ?? null, view.tables) };
  return last.current?.arrived ?? NOBODY;
}

/** Krzesła w kolejności siadania: naprzeciw siebie, najpierw środkowe. Liczby to numery miejsc przy stole. */
const CHAIRS = { top: [2, 0, 4], bottom: [5, 1, 3] };

/** Stół z wolnym miejscem widziany z góry: blat z grą i krzesła dookoła. Trwająca partia i komplet to niższy wiersz. */
function TableTile({ table, arrived, disabled, onSit }: { table: PartyRoom; arrived: Set<string>; disabled: boolean; onSit: () => void }) {
  const { title, note, action, open } = tableState(table);
  const playing = table.phase === "playing";
  const seated = open && !playing;
  const isNew = (nick: string) => arrived.has(seatKey(table.code, nick));
  const nicks = table.players.map((p) => p.nick).join(", ");
  const scene = `${seated ? "w-20" : "w-16"} shrink-0`;
  const picture = table.gameId ? (
    <GameScene id={table.gameId} className={scene} />
  ) : (
    <span className={`grid aspect-[8/5] place-items-center rounded-card bg-bg text-fg-muted ${scene}`} aria-hidden>
      <GameController size={24} />
    </span>
  );
  const act = (
    <span className={`flex shrink-0 items-center gap-1 text-sm font-semibold ${open ? "" : "text-fg-muted"}`}>
      {action}
      {open && <CaretRight size={14} className="text-fg-muted" aria-hidden />}
    </span>
  );
  return (
    <button
      type="button"
      data-spot={`stol-${table.code}`}
      aria-label={`${title}, ${nicks}, ${note}, ${action}`}
      className={`flex w-full text-left press ${arrived.has(table.code) ? "animate-[row-in_0.22s_var(--ease-settle)]" : ""} ${seated ? "flex-col gap-1 py-2" : `items-center gap-3 rounded-btn px-3 py-2 ${open ? "bg-surface" : "border border-line"}`} ${disabled ? "opacity-60" : ""}`}
      disabled={disabled || !open}
      onClick={onSit}
    >
      {seated ? (
        <>
          <Chairs side="top" players={table.players} seats={table.players.length + table.free} isNew={isNew} />
          <span className="flex items-center gap-3 rounded-tile bg-raised p-3">
            {picture}
            <span className="flex min-w-0 flex-1 flex-col gap-1.5 leading-tight">
              <span className="truncate text-[17px] font-bold">{title}</span>
              <span className="flex items-center justify-between gap-2">
                <span className="truncate text-xs text-fg-muted">{note}</span>
                {act}
              </span>
            </span>
          </span>
          <Chairs side="bottom" players={table.players} seats={table.players.length + table.free} isNew={isNew} />
        </>
      ) : (
        <>
          {picture}
          <span className="flex min-w-0 flex-1 flex-col gap-0.5 leading-tight">
            <span className="flex items-baseline justify-between gap-2">
              <span className="min-w-0 truncate text-[15px] font-bold">{title}</span>
              {act}
            </span>
            <span className="flex flex-wrap gap-x-2.5 text-[13px] text-fg-muted">
              {table.players.map((p, i) => (
                <span key={i} className="flex min-w-0 items-center gap-1">
                  <span className="size-2 shrink-0 rounded-full border-[1.5px]" style={{ borderColor: p.color, backgroundColor: p.connected ? p.color : undefined }} aria-hidden></span>
                  <span className="min-w-0 truncate">{p.nick}</span>
                </span>
              ))}
            </span>
            <span className={`text-xs ${playing ? "font-semibold text-accent" : "text-fg-muted"}`}>{note}</span>
          </span>
        </>
      )}
    </button>
  );
}

/** Pusta sala zaprasza stołem, przy którym nikt jeszcze nie siedzi. */
function EmptyTable({ disabled, onSit }: { disabled: boolean; onSit: () => void }) {
  return (
    <button type="button" className="flex w-full flex-col gap-1 py-2 text-left press" aria-label="Zajmij pierwsze miejsce. Nikt teraz nie gra." disabled={disabled} onClick={onSit}>
      <Chairs side="top" players={[]} seats={6} />
      <span className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-tile bg-raised p-3 text-center leading-tight">
        <span className="text-[17px] font-bold">Zajmij pierwsze miejsce</span>
        <span className="text-[13px] text-fg-muted">Nikt teraz nie gra, inni się dosiądą</span>
      </span>
      <Chairs side="bottom" players={[]} seats={6} />
    </button>
  );
}

const Chairs = ({ side, players, seats, isNew }: { side: keyof typeof CHAIRS; players: PartyRoom["players"]; seats: number; isNew?: (nick: string) => boolean }) => (
  <span className="grid grid-cols-3 gap-2 px-4">
    {CHAIRS[side].map((seat) => <Chair key={seat} side={side} player={players[seat]} there={seat < seats} arrived={!!players[seat] && !!isNew?.(players[seat].nick)} />)}
  </span>
);

/** Krzesło z oparciem od zewnątrz: zajęte ma nick i kolor gracza z pokoju, wolne przerywany obrys; rozłączona osoba trzyma miejsce samym obrysem. Kto właśnie usiadł, dosuwa się od zewnątrz. */
function Chair({ side, player, there, arrived }: { side: keyof typeof CHAIRS; player?: PartyRoom["players"][number]; there: boolean; arrived: boolean }) {
  if (!there) return <span />;
  const back = side === "top" ? "rounded-t-chip rounded-b-pip" : "rounded-t-pip rounded-b-chip";
  if (!player) return <span data-seat="free" className={`h-7 border-[1.5px] border-dashed border-line-2 ${back}`} />;
  return (
    <span
      data-seat="taken"
      className={`h-7 truncate border-[1.5px] px-2 text-center text-xs leading-[25px] ${back} ${arrived ? `animate-[chair-in_0.22s_var(--ease-settle)] ${side === "top" ? "[--from:-8px]" : "[--from:8px]"}` : ""} ${player.connected ? "font-bold text-bg" : "text-fg-muted"}`}
      style={player.connected ? { borderColor: player.color, backgroundColor: player.color } : { borderColor: player.color }}
    >
      {player.nick}
    </span>
  );
}

type Step = "remove" | "release";

/** Okno osoby: wynik, dosiadanie się i, dla administratora, rola, nick i usunięcie. */
function PersonCard({ person, view, busy, onSit, onTogether, onAdmin, onClose, onLook }: { person: PartyPerson; view: PartyView; busy: boolean; onSit: (table: string) => void; onTogether?: () => void; onAdmin: (action: PartyAdminAction) => Promise<void>; onClose: () => void; onLook: () => void }) {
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
      {me && (
        <button type="button" className="btn btn-ghost w-full" onClick={onLook}>
          <SmileySticker size={20} aria-hidden />
          Zmień postać
        </button>
      )}
      {view.admin && (
        <div className="flex flex-col gap-2">
          {!person.admin && (
            <button type="button" className="btn btn-ghost w-full" onClick={grant}>
              <Key size={18} aria-hidden />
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

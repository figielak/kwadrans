import { ArrowLeft, CaretRight, ClockCounterClockwise, Confetti, Fire, Info, Play, Plus, Shuffle, SignIn, Trophy, Warning } from "@phosphor-icons/react";
import { cleanNick, GAMES, lookOr, MINI_GAME_IDS, NICK_MAX, type RecordRow, type RybyTileView, ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH, rudeNick, SOLO_GAME_IDS } from "@kwadrans/games";
import { type ComponentType, useEffect, useRef, useState } from "react";
import type { Room } from "@colyseus/sdk";
import { ICONS } from "./Lobby.tsx";
import { MiniGameGrid } from "./MiniGames.tsx";
import { PartyReturn, PartySheet } from "./PartySheet.tsx";
import { Bust } from "./Bust.tsx";
import { Profile } from "./Profile.tsx";
import { formatBest, plural, Records } from "./Records.tsx";
import { Screen, StickyBar, useFresh } from "./ui.tsx";
import { dailyStreakText } from "./profile.ts";
import { dailyStatus, goalText, homeGoals, rybyTile } from "./home.ts";
import { GamePreview, PREVIEWS } from "../games/previews.tsx";
import { Ryba } from "../games/RybyRyba.tsx";
import { codeFromUrl, createParty, createRoom, createRoomWith, type Daily, errorText, fetchDaily, fetchRecords, fetchRooms, fetchRybyTile, findPlace, forgetRecent, gameFromUrl, hintOnce, joinParty, joinRoom, lastParty, NO_ROOM, PartyRefusal, recentRooms, reopenParty, savedLook, saveNick, savedNick } from "../net.ts";
import { partyInLink } from "../link.ts";
import type { SavedParty } from "../party.ts";

/** Wklejony link `/?kod=ABCD` daje sam kod, nie litery z adresu. */
const onlyCodeChars = (s: string) =>
  [...(s.match(/kod=(\w+)/i)?.[1] ?? s).toUpperCase()].filter((c) => ROOM_CODE_ALPHABET.includes(c)).join("").slice(0, ROOM_CODE_LENGTH);

const relative = new Intl.RelativeTimeFormat("pl", { style: "short" });
function ago(at: number) {
  const minutes = Math.round((Date.now() - at) / 60_000);
  if (minutes < 1) return "przed chwilą";
  return minutes < 60 ? relative.format(-minutes, "minute") : relative.format(-Math.round(minutes / 60), "hour");
}

/** Znak aplikacji: zaokrąglony kwadrat `raised` z kwadransem w akcencie (to samo co `public/icon.svg`, bez tła). */
const Logo = () => (
  <span className="relative size-6 shrink-0 overflow-hidden rounded-lg bg-raised" aria-hidden>
    <span className="absolute top-0 right-0 size-3 bg-accent" />
  </span>
);

/** Błąd pod polem: kolor ostrzeżenia zawsze z ikoną i tekstem, bo sam odcień czerwieni nie odróżnia go od akcentu. */
const Problem = ({ id, children }: { id?: string; children: string }) => (
  <p id={id} role="alert" className="flex items-center gap-1.5 text-sm text-warning-text empty:hidden">
    {children && (
      <>
        <Warning size={16} weight="fill" className="shrink-0" aria-hidden />
        {children}
      </>
    )}
  </p>
);

/** Dlaczego nick się nie nadaje; pusty tekst, gdy jest dobry. */
const nickProblem = (nick: string) => (cleanNick(nick) ? "" : rudeNick(nick) ? "Wybierz inny nick." : `Wpisz nick (do ${NICK_MAX} znaków).`);

/** Adres otwartej gry „Na ryby”: odświeżenie wraca do niej, a nie na ekran główny. */
const RYBY_HASH = "#ryby";

type Busy = "create" | "join" | "solo" | "ryby" | "party" | null;
type SoloFrom = Parameters<typeof createRoom>[2];
/** Akcja wybrana bez nicku: czeka na jego wpisanie i rusza sama (L-51). */
type Wanted = { action: Exclude<Busy, null>; arg: string; from?: SoloFrom };
const WANTED: Record<Wanted["action"], { what: (arg: string) => string; button: string }> = {
  solo: { what: (id) => `zagrać: ${GAMES[id]?.name ?? "gra"}`, button: "Zagraj" },
  ryby: { what: () => "zagrać: Na ryby", button: "Zagraj" },
  create: { what: (id) => `utworzyć pokój${id ? `: ${GAMES[id].name}` : ""}`, button: "Utwórz" },
  party: { what: () => "zrobić imprezę", button: "Dalej" },
  join: { what: (code) => `dołączyć do ${code}`, button: "Dołącz" },
};

/** Mały kafel drugiego planu: ikona albo podgląd i nazwa, która może się zawinąć. */
const SMALL_TILE = "flex min-h-13 min-w-0 items-center gap-2 rounded-btn bg-surface px-2 py-1.5 text-left text-sm leading-tight font-bold press disabled:opacity-40";

export function Home({ onRoom, onParty, notice: closedNotice }: { onRoom: (room: Room) => void; onParty: (party: SavedParty) => void; notice?: string }) {
  const [nick, setNick] = useState(savedNick);
  // Zapamiętany nick to jedna linijka; pole widać tylko za pierwszym razem albo po „zmień”.
  const [editing, setEditing] = useState(() => !cleanNick(savedNick()));
  // Po zapisaniu nicku jedno zdanie tłumaczy kółko w nagłówku; przy kolejnym wejściu już go nie ma.
  const [named, setNamed] = useState(false);
  const [code, setCode] = useState(() => onlyCodeChars(codeFromUrl()));
  // Zapamiętany nick mógł powstać, zanim zaczęliśmy odrzucać wulgarne.
  const [nickError, setNickError] = useState(() => (savedNick() ? nickProblem(savedNick()) : ""));
  const [roomError, setRoomError] = useState("");
  // Pokój zamknięty po drodze to informacja o tym, co się stało, a nie błąd wpisanego kodu; znika przy następnej próbie.
  const [notice, setNotice] = useState(closedNotice);
  const [soloError, setSoloError] = useState("");
  const [createError, setCreateError] = useState("");
  const [wanted, setWanted] = useState<Wanted | null>(() => {
    // Link z grą bez zapamiętanego nicku: pole nicku od razu mówi, po co jest.
    const game = cleanNick(savedNick()) ? null : gameFromUrl();
    return game ? { action: "create", arg: game } : null;
  });
  const linkUsed = useRef(false);
  const partySheet = useRef<HTMLDialogElement>(null);
  const [partyError, setPartyError] = useState("");
  /** Ostatnia impreza tego telefonu; wiersz powrotu pojawia się, gdy serwer ją potwierdzi. */
  const [last, setLast] = useState<{ party: SavedParty; ended: boolean } | null>(null);
  const nickField = useRef<HTMLInputElement>(null);
  /** Cały kod zaznaczony: komórki to pokazują, bo prawdziwe pole jest przezroczyste. */
  const [picked, setPicked] = useState(false);
  const [busy, setBusy] = useState<Busy>(null);
  const [screen, setScreen] = useState<"records" | "all" | "profile" | "ryby" | null>(() => (location.hash === RYBY_HASH && cleanNick(savedNick()) ? "ryby" : null));
  /** „Na ryby” to osobny plik, pobierany dopiero przy wejściu do gry. */
  const [Ryby, setRyby] = useState<ComponentType<{ onExit: () => void }> | null>(null);
  const [recent, setRecent] = useState(recentRooms);
  /** Do których z ostatnich pokoi da się wrócić (kod → liczba graczy); dopóki serwer nie odpowie, sekcji nie ma. */
  const [alive, setAlive] = useState<Record<string, number>>({});
  const [daily, setDaily] = useState<Daily | null>(null);
  /** Rekordy do podpowiedzi i kafli; undefined do odpowiedzi serwera, null, gdy nie odpowie. */
  const [records, setRecords] = useState<Record<string, RecordRow[]> | null>();

  useEffect(() => {
    fetchDaily(savedNick()).then(setDaily);
    fetchRecords().then(setRecords);
    // Wracać jest do czego tylko tam, gdzie byli inni gracze.
    const codes = recentRooms().filter((r) => r.players >= 2).map((r) => r.code);
    if (codes.length > 0) fetchRooms(codes).then(setAlive);
    const party = lastParty();
    if (party) findPlace(party.code).then((place) => (place === "party" || place === "mine") && setLast({ party, ended: place === "mine" }));
    // Wejście z linku od razu ustawia kursor w polach kodu.
    if (codeFromUrl()) document.getElementById("room-code")?.focus();
    const game = gameFromUrl();
    if (game) {
      // StrictMode uruchamia efekt dwa razy, a pokój ma powstać jeden.
      if (cleanNick(savedNick()) && !linkUsed.current) void go("create", game);
      linkUsed.current = true;
    } else if (partyInLink(location.search)) void go("party");
    else if (location.hash === RYBY_HASH) void go("ryby");
  }, []);

  const [tile, setTile] = useState<RybyTileView | null>(null);
  // Także po powrocie z gry: wiadomość mogła być już przeczytana, a podejście zaczęte.
  useEffect(() => {
    if (screen !== null) return;
    let alive = true;
    fetchRybyTile().then((got) => alive && setTile(got));
    return () => void (alive = false);
  }, [screen]);

  useEffect(() => {
    if (wanted) nickField.current?.focus();
  }, [wanted]);

  function checkNick() {
    const clean = cleanNick(nick);
    setNickError(nickProblem(nick));
    if (!clean) setEditing(true);
    return clean;
  }

  /** `arg`: kod pokoju przy dołączaniu, id mini-gry przy grze solo, id gry z linku albo nic przy tworzeniu pokoju. */
  async function go(action: Exclude<Busy, null>, arg = action === "join" ? code : "", from?: SoloFrom) {
    const clean = cleanNick(nick);
    setRoomError("");
    setSoloError("");
    setCreateError("");
    setNickError(rudeNick(nick) ? nickProblem(nick) : "");
    setNotice(undefined);
    if (!clean) {
      // Pole nicku jest na ekranie głównym, także gdy wybór padł na liście gier albo w rekordach.
      setScreen(null);
      setEditing(true);
      return setWanted({ action, arg, from });
    }
    setWanted(null);
    saveNick(clean);
    setNick(clean);
    setEditing(false);
    if (action === "party") {
      setPartyError("");
      partySheet.current?.showModal();
      return partySheet.current?.querySelector<HTMLElement>("[data-first]")?.focus();
    }
    setBusy(action);
    if (action === "ryby") {
      try {
        const game = await import("../games/Ryby.tsx");
        setRyby(() => game.Ryby);
        setScreen("ryby");
        history.replaceState(null, "", `/${RYBY_HASH}`);
      } catch {
        setSoloError("Nie udało się wczytać gry. Odśwież stronę i spróbuj jeszcze raz.");
        setScreen(null);
      }
      return setBusy(null);
    }
    try {
      if (action === "join" && (await joinedParty(arg, clean))) return;
      onRoom(action === "join" ? await joinRoom(arg, clean) : action === "create" && arg ? await createRoomWith(clean, arg) : await createRoom(clean, action === "solo" ? arg : undefined, from));
      history.replaceState(null, "", "/");
    } catch (e) {
      if (e instanceof PartyRefusal && e.refusal === "nick") {
        // Kod jest dobry, do zmiany jest tylko nick: pole otwiera się od razu, a po wpisaniu dołączenie rusza samo.
        setBusy(null);
        setEditing(true);
        setNickError(e.message);
        return setWanted({ action, arg });
      }
      const text = errorText(e);
      // Pokój z listy ostatnich już nie istnieje, więc nie ma po co go dalej pokazywać.
      if (text === NO_ROOM) {
        forgetRecent(arg);
        setRecent(recentRooms());
      }
      ({ solo: setSoloError, ryby: setSoloError, join: setRoomError, create: setCreateError, party: setPartyError })[action](text);
      setScreen(null);
      setBusy(null);
    }
  }
  /** Kod wspólny dla imprez i pokoi: true, gdy prowadził do imprezy i już na niej jestem. */
  async function joinedParty(code: string, nick: string) {
    const place = await findPlace(code);
    if (place === "silent") throw new Error("Brak połączenia z serwerem.");
    if (place === "ended") throw new PartyRefusal("ended");
    if (place === "room") return false;
    const party = place === "mine" ? reopenParty(code) : await joinParty(code, nick);
    if (party) onParty(party);
    return !!party;
  }
  async function makeParty(name: string) {
    const clean = cleanNick(nick);
    if (!clean || busy) return;
    setPartyError("");
    setBusy("party");
    try {
      onParty(await createParty(clean, name));
    } catch (e) {
      setPartyError(errorText(e));
      setBusy(null);
    }
  }
  /** Nowa treść pola kodu: błąd dotyczył poprzedniej, więc znika (L-54). Ostatni znak dołącza od razu; kod z linku czeka na przycisk. */
  // Wpisany znak wskakuje w pole; kod z linku stoi od razu.
  const typed = useFresh([...code].map((c, i) => `${i}${c}`));
  function enterCode(text: string) {
    const next = onlyCodeChars(text);
    setCode(next);
    setPicked(false);
    if (next !== code) {
      setRoomError("");
      if (wanted?.action === "join") setWanted(null);
    }
    if (next.length === ROOM_CODE_LENGTH && next !== code && !busy) go("join", next);
  }
  const play = (gameId: string, from: SoloFrom = "list") => go("solo", gameId, from);

  const me = cleanNick(nick);
  if (screen === "ryby") {
    const exit = () => {
      history.replaceState(null, "", "/");
      setScreen(null);
    };
    return Ryby ? <Ryby onExit={exit} /> : <main className="min-h-[100dvh]" aria-busy />;
  }
  if (screen === "records") return <Records nick={me} busy={!!busy} onBack={() => setScreen(null)} onPlay={(id) => play(id, "records")} />;
  if (screen === "profile" && me) {
    const editNick = () => {
      setScreen(null);
      setWanted(null);
      setEditing(true);
    };
    return <Profile nick={me} me={me} onBack={() => setScreen(null)} onEditNick={editNick} changelog />;
  }
  if (screen === "all") {
    return (
      <Screen name="solo-list" dropped={false}>
        <button type="button" className="-ml-2 flex min-h-12 items-center gap-1.5 self-start px-2 text-sm text-fg-muted" onClick={() => setScreen(null)}>
          <ArrowLeft size={16} weight="bold" aria-hidden />
          Wróć
        </button>
        <h1 className="screen-title">Mini-gry</h1>
        <p role="status" className="text-sm text-fg-muted">
          {busy === "solo" ? "Uruchamianie…" : "Dotknij gry, żeby zagrać samemu."}
        </p>
        {records === null && <p className="text-sm text-fg-muted">Nie udało się wczytać rekordów.</p>}
        <MiniGameGrid records={records} nick={me} disabled={!!busy} onPick={(id) => play(id)} />
      </Screen>
    );
  }

  // Do dwóch celów pod rekordy (cudzy do pobicia, mój do obrony), bez gry dnia.
  const goals = homeGoals({ records, me: me ?? "", skip: daily?.gameId ?? null });

  const DailyIcon = (daily && ICONS[daily.gameId]) || Play;
  const full = code.length === ROOM_CODE_LENGTH;
  const back = recent.filter((r) => r.players >= 2 && alive[r.code]);

  // Pigułka serii: od 2 dni seria, po przerwie łączna liczba dni (`dailyStreakText`), bez komunikatów o stracie.
  const streak = daily ? dailyStreakText(daily.me).replace(" · ", "") : "";

  const fishing = rybyTile(tile);

  const solo = (
    <section key="solo" aria-labelledby="solo" className="flex flex-col gap-2">
      <h2 id="solo" className="section-title">
        Sam
      </h2>
      {/* Bohater ekranu: nieruchoma klatka podglądu gry (jak na kaflach mini-gier), nazwa i zasada albo miejsce dziś; seria od 2 dni. */}
      {daily && (
        <button
          type="button"
          className="tile flex w-full items-center gap-3 bg-raised p-2.5 text-left press disabled:opacity-40"
          disabled={!!busy}
          onClick={() => play(daily.gameId, "daily")}
        >
          {PREVIEWS[daily.gameId] ? <GamePreview id={daily.gameId} still className="w-24 shrink-0" /> : <DailyIcon size={32} className="shrink-0" aria-hidden />}
          <span className="flex min-w-0 flex-1 flex-col gap-0.5 leading-tight">
            <span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <span className="label">Wyzwanie dnia</span>
              {streak && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-bold whitespace-nowrap text-accent">
                  <Fire size={12} weight="fill" aria-hidden />
                  {streak}
                </span>
              )}
            </span>
            <span className="flex items-center gap-2">
              <span className="min-w-0 flex-1 text-xl leading-tight font-bold">{GAMES[daily.gameId].name}</span>
              <Play size={22} weight="fill" className="shrink-0 text-accent" aria-hidden />
            </span>
            <span className="text-sm leading-tight text-fg-muted">{busy === "solo" ? "Uruchamianie…" : dailyStatus(daily, me ?? "")}</span>
          </span>
        </button>
      )}
      {/* Cele: gra i mój wynik, pod spodem zdanie o rywalu z jego wynikiem; dotknięcie od razu startuje grę. */}
      {goals.length > 0 && (
        <ul className="flex flex-col">
          {goals.map(({ id, kind, own, target, who }) => {
            const GoalIcon = ICONS[id] ?? Play;
            return (
              <li key={id} className="border-b border-line">
                <button type="button" className="flex min-h-12 w-full items-center gap-2.5 text-left" disabled={!!busy} onClick={() => play(id, "records")}>
                  <GoalIcon size={18} className="shrink-0 text-fg-muted" aria-hidden />
                  <span className="flex min-w-0 flex-1 flex-col py-1 leading-tight">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-semibold">{GAMES[id].name}</span>
                      <span className="shrink-0 text-sm text-fg-muted">
                        ty <span className="font-mono text-[13px] text-fg tabular-nums">{formatBest(id, own)}</span>
                      </span>
                    </span>
                    {/* Ucina się najwyżej nick, nigdy wynik. */}
                    <span className="flex text-sm text-fg-muted">
                      <span className="truncate">{goalText(kind, who)}</span>
                      <span className="shrink-0 whitespace-pre"> · <span className="font-mono text-[13px] tabular-nums">{formatBest(id, target)}</span></span>
                    </span>
                  </span>
                  <CaretRight size={14} className="shrink-0 text-fg-muted" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {/* Reszta gier dla jednej osoby: dwa niskie rzędy, żeby dłuższe gry nie chowały się pod tacą. */}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" data-spot="ryby" className={SMALL_TILE} disabled={!!busy} onClick={() => go("ryby")}>
          <span className="grid aspect-[8/5] w-14 shrink-0 place-items-center overflow-hidden rounded-card bg-bg" aria-hidden>
            <Ryba id="karp" length={44} />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="flex items-center gap-1.5">
              Na ryby
              {fishing.dot && <span className="size-2 shrink-0 rounded-full bg-accent" aria-hidden />}
            </span>
            <span className="text-xs font-normal whitespace-nowrap text-fg-muted">{busy === "ryby" ? "Wczytuję…" : fishing.text}</span>
          </span>
        </button>
        <div className="flex gap-2">
          <button type="button" data-spot="wszystkie" className={`${SMALL_TILE} flex-1`} disabled={!!busy} onClick={() => setScreen("all")}>
            <span className="min-w-0">
              Wszystkie mini-gry <span className="font-mono text-xs font-normal text-fg-muted tabular-nums">{MINI_GAME_IDS.length}</span>
            </span>
          </button>
          <button
            type="button"
            className={`${SMALL_TILE} w-14 shrink-0 flex-col justify-center gap-0.5 px-0 text-[11px]`}
            aria-label="Losowa gra"
            disabled={!!busy}
            onClick={() => play(MINI_GAME_IDS[Math.floor(Math.random() * MINI_GAME_IDS.length)], "random")}
          >
            <Shuffle size={20} aria-hidden />
            <span aria-hidden>Losowa</span>
          </button>
        </div>
        {/* Dłuższych gier solo nie ma na liście mini-gier ani w losowaniu. */}
        {SOLO_GAME_IDS.filter((id) => GAMES[id].long).map((id) => (
          <button key={id} type="button" className={SMALL_TILE} disabled={!!busy} onClick={() => play(id)}>
            <GamePreview id={id} still on="surface" scale={0.35} className="w-14 shrink-0" />
            <span className="flex min-w-0 flex-col">
              {GAMES[id].name}
              <span className="text-xs font-normal text-fg-muted">kilka minut</span>
            </span>
          </button>
        ))}
      </div>
      {soloError && <Problem>{soloError}</Problem>}
    </section>
  );

  // Powrót stoi nad wszystkim, bo po zerwanym połączeniu to najpilniejsza akcja, a bez żywego pokoju go nie ma.
  const reopen = () => {
    const party = reopenParty(last!.party.code);
    if (party) onParty(party);
  };
  const returning = (last || back.length > 0) && (
    <section key="returning" className="flex flex-col gap-2">
      {/* Obok komunikatu o wyrzuceniu lista musi powiedzieć, że to osobny wybór (L-55). */}
      {notice && <h2 className="label">Dostępne pokoje</h2>}
      {last && <PartyReturn party={last.party} ended={last.ended} disabled={!!busy} onOpen={reopen} />}
      <ul aria-label="Wróć do pokoju" className="flex flex-col gap-2 empty:hidden">
        {back.map((r) => (
          <li key={r.code}>
            <button type="button" className="flex min-h-14 w-full items-center gap-3 rounded-btn bg-raised px-3 py-2 text-left press disabled:opacity-40" disabled={!!busy} onClick={() => go("join", r.code)}>
              <ClockCounterClockwise size={22} className="shrink-0 text-accent" aria-hidden />
              <span className="flex min-w-0 flex-1 flex-col leading-tight">
                <span className="font-bold">
                  Wróć do <span className="font-mono text-[15px] tabular-nums">{r.code}</span> · {(r.gameId && GAMES[r.gameId]?.name) || "Lobby"}
                </span>
                <span className="truncate text-sm text-fg-muted">
                  {plural(alive[r.code], "osoba", "osoby", "osób")} w pokoju · {ago(r.at)}
                </span>
              </span>
              <CaretRight size={14} className="shrink-0 text-fg-muted" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );

  const friends = (
    <section key="friends" aria-labelledby="friends" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 id="friends" className="section-title">
          Ze znajomymi
        </h2>
        <label htmlFor="room-code" className="label">
          Masz kod od znajomych?
        </label>
      </div>
      <form
        id="join-form"
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (full) go("join");
        }}
      >
        {/* Zły kod raz potrząsa polami. */}
        <div className={`relative grid grid-cols-4 gap-2 ${roomError ? "animate-[shake_0.3s_ease-out]" : ""}`}>
          {/* Jedno prawdziwe pole nad komórkami: wklejanie linku, klawiatura i czytniki działają jak w zwykłym polu. */}
          <input
            id="room-code"
            className="peer absolute inset-0 z-10 size-full cursor-text text-base opacity-0"
            value={code}
            inputMode="text"
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            aria-invalid={!!roomError}
            aria-describedby="room-error"
            onSelect={(e) => {
              // Pola nie widać, więc sam kursor zostaje na końcu: dotknięcie komórki nie może wstawiać znaku w środek kodu. Zaznaczenie zostaje, żeby dało się zastąpić cały kod.
              const { selectionStart: from, selectionEnd: to, value } = e.currentTarget;
              if (from === to && to !== value.length) e.currentTarget.setSelectionRange(value.length, value.length);
              setPicked(from !== to);
            }}
            onBlur={() => setPicked(false)}
            onPaste={(e) => {
              // Wklejony kod albo link zastępuje to, co było, zamiast dopisać się za czwartym znakiem.
              const text = e.clipboardData.getData("text");
              if (!onlyCodeChars(text)) return;
              e.preventDefault();
              enterCode(text);
            }}
            onChange={(e) => enterCode(e.target.value)}
          />
          {Array.from({ length: ROOM_CODE_LENGTH }, (_, i) => (
            <span
              key={i}
              aria-hidden
              className={`flex h-14 min-w-0 items-center justify-center rounded-btn font-mono text-[26px] font-bold tabular-nums ${picked && code[i] ? "bg-accent-soft" : code[i] ? "bg-raised" : "bg-surface"} ${
                roomError ? "ring-2 ring-warning ring-inset" : code[i] ? "" : "ring-[1.5px] ring-fg-subtle ring-inset"
              } ${i === Math.min(code.length, ROOM_CODE_LENGTH - 1) ? "peer-focus:ring-2 peer-focus:ring-accent peer-focus:ring-inset" : ""}`}
            >
              {code[i] ? <span key={code[i]} className={typed.isNew(`${i}${code[i]}`) ? "animate-[stone-pop_0.35s_ease-out]" : ""}>{code[i]}</span> : <span className="text-fg-subtle">·</span>}
            </span>
          ))}
        </div>
        {roomError && (
          <div className="flex items-center justify-between gap-2">
            <Problem id="room-error">{roomError}</Problem>
            {code && (
              <button
                type="button"
                className="min-h-12 shrink-0 px-3 text-sm font-semibold"
                onClick={() => {
                  enterCode("");
                  document.getElementById("room-code")?.focus();
                }}
              >
                Wyczyść
              </button>
            )}
          </div>
        )}
      </form>
    </section>
  );

  return (
    <Screen name="home" dropped={false}>
      <header className="-mt-3 -mr-2 flex items-center gap-2">
        <Logo />
        <h1 className="flex-1 text-[22px] font-extrabold tracking-[-0.03em] lowercase">Kwadrans</h1>
        {/* Publiczne strony gier: w nagłówku, bo pod „Sam” przy 360×640 nie ma już miejsca nad tacą. */}
        <a href="/gry" className={`label inline-flex min-h-12 shrink-0 items-center whitespace-nowrap ${editing ? "mr-2" : ""}`}>
          Poznaj wszystkie gry
        </a>
        {!editing && (
          <button type="button" data-spot="profil" className="grid size-12 shrink-0 place-items-center rounded-full disabled:opacity-40" aria-label={`Twój profil: ${nick}`} disabled={!!busy} onClick={() => setScreen("profile")}>
            <span className="flex size-10 items-end justify-center overflow-hidden rounded-full bg-raised">
              <Bust look={lookOr(savedLook(), nick)} color="var(--color-fg-muted)" className="size-9" />
            </span>
          </button>
        )}
      </header>

      {editing && (
        <form
          className="tile flex flex-col gap-2 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            const clean = checkNick();
            if (!clean) return;
            if (wanted) return void go(wanted.action, wanted.arg, wanted.from);
            saveNick(clean);
            setNick(clean);
            setEditing(false);
            // Objaśnienie kółka raz na urządzenie, przy pierwszym zapisie nicku.
            setNamed(hintOnce("nick"));
          }}
        >
          <label htmlFor="nick" className="label">
            {wanted ? `Wpisz nick, żeby ${WANTED[wanted.action].what(wanted.arg)}` : "Nick"}
          </label>
          <div className="flex gap-2">
            <input
              ref={nickField}
              id="nick"
              className="field"
              value={nick}
              maxLength={NICK_MAX}
              autoComplete="nickname"
              enterKeyHint="done"
              aria-invalid={!!nickError}
              aria-describedby="nick-error"
              onChange={(e) => {
                setNick(e.target.value);
                setNickError("");
              }}
            />
            <button type="submit" className="btn btn-ghost shrink-0">
              {wanted ? WANTED[wanted.action].button : "Zapisz"}
            </button>
          </div>
          <Problem id="nick-error">{nickError}</Problem>
        </form>
      )}

      {named && !editing && (
        <p role="status" className="text-sm text-fg-muted">
          Grasz jako <span className="font-semibold text-fg">{nick}</span>. Kółko u góry otwiera twój profil, tam też zmienisz nick.
        </p>
      )}

      {notice && (
        <p role="status" className="tile flex items-center gap-2 p-4 text-sm">
          <Info size={18} className="shrink-0 text-fg-muted" aria-hidden />
          {notice}
        </p>
      )}

      {/* Żywy pokój jest najpilniejszy, potem pola kodu (użytkownik: wyglądało lepiej na górze), potem „Sam”; link z kodem ustawia w polach kursor. */}
      {[returning, friends, solo]}

      {/* Taca: „Rekordy” wąsko z obrysem, jedna wypełniona akcja: „Utwórz pokój”, a z pełnym kodem „Dołącz” (wtedy „Utwórz pokój” to obrys). */}
      <StickyBar className="mt-auto flex-wrap">
        {createError && (
          <div className="basis-full">
            <Problem>{createError}</Problem>
          </div>
        )}
        <button type="button" className="btn btn-ghost w-16 shrink-0 flex-col gap-px p-0 text-[11px]" aria-label="Rekordy i rankingi" disabled={!!busy} onClick={() => setScreen("records")}>
          <Trophy size={20} aria-hidden />
          <span aria-hidden>Rekordy</span>
        </button>
        {/* Druga akcja obok „Utwórz pokój”; z pełnym kodem ustępuje miejsca przyciskowi „Dołącz”. */}
        {!full && (
          <button type="button" className="btn btn-ghost w-16 shrink-0 flex-col gap-px p-0 text-[11px]" aria-label="Zrób imprezę" disabled={!!busy} onClick={() => go("party")}>
            <Confetti size={20} aria-hidden />
            <span aria-hidden>Impreza</span>
          </button>
        )}
        <button type="button" className={`btn min-w-0 ${full ? "btn-ghost shrink-0" : "btn-primary flex-1"}`} disabled={!!busy} onClick={() => go("create")}>
          {busy === "create" ? (
            "Tworzenie…"
          ) : (
            <>
              {!full && <Plus size={20} weight="bold" aria-hidden />}
              <span className="whitespace-nowrap">Utwórz pokój</span>
            </>
          )}
        </button>
        {full && (
          <button type="submit" form="join-form" className="btn btn-primary min-w-0 flex-1" disabled={!!busy}>
            {busy !== "join" && <SignIn size={20} weight="bold" aria-hidden />}
            {busy === "join" ? "Łączenie…" : "Dołącz"}
          </button>
        )}
      </StickyBar>
      <PartySheet dialogRef={partySheet} busy={busy === "party"} error={partyError} onCreate={makeParty} />
    </Screen>
  );
}

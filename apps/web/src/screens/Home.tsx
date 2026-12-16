import { ArrowLeft, CaretRight, ClockCounterClockwise, Fire, Info, Play, Plus, Shuffle, SignIn, Trophy, Warning } from "@phosphor-icons/react";
import { cleanNick, GAMES, initials, MINI_GAME_IDS, NICK_MAX, type RecordRow, ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH, standing } from "@kwadrans/games";
import { useEffect, useState } from "react";
import type { Room } from "@colyseus/sdk";
import { Changelog, VERSION } from "./Changelog.tsx";
import { ICONS } from "./Lobby.tsx";
import { MiniGameGrid } from "./MiniGames.tsx";
import { Profile } from "./Profile.tsx";
import { formatBest, Records } from "./Records.tsx";
import { Screen, StickyBar } from "./ui.tsx";
import { dailyStreakText } from "./profile.ts";
import { codeFromUrl, createRoom, type Daily, errorText, fetchDaily, fetchRecords, fetchRooms, forgetRecent, joinRoom, NO_ROOM, recentRooms, saveNick, savedNick } from "../net.ts";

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

type Busy = "create" | "join" | "solo" | null;
type SoloFrom = Parameters<typeof createRoom>[2];

export function Home({ onRoom, notice: closedNotice }: { onRoom: (room: Room) => void; notice?: string }) {
  const [nick, setNick] = useState(savedNick);
  // Zapamiętany nick to jedna linijka; pole widać tylko za pierwszym razem albo po „zmień”.
  const [editing, setEditing] = useState(() => !savedNick());
  // Po zapisaniu nicku jedno zdanie tłumaczy kółko w nagłówku; przy kolejnym wejściu już go nie ma.
  const [named, setNamed] = useState(false);
  const [code, setCode] = useState(() => onlyCodeChars(codeFromUrl()));
  const [nickError, setNickError] = useState("");
  const [roomError, setRoomError] = useState("");
  // Pokój zamknięty po drodze to informacja o tym, co się stało, a nie błąd wpisanego kodu; znika przy następnej próbie.
  const [notice, setNotice] = useState(closedNotice);
  const [soloError, setSoloError] = useState("");
  const [busy, setBusy] = useState<Busy>(null);
  const [screen, setScreen] = useState<"records" | "all" | "changelog" | "profile" | null>(null);
  const [recent, setRecent] = useState(recentRooms);
  /** Które z ostatnich pokoi jeszcze istnieją (kod → liczba graczy); dopóki serwer nie odpowie, sekcji nie ma. */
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
  }, []);

  function checkNick() {
    const clean = cleanNick(nick);
    setNickError(clean ? "" : `Wpisz nick (do ${NICK_MAX} znaków).`);
    if (!clean) setEditing(true);
    return clean;
  }

  /** `arg`: kod pokoju przy dołączaniu, id mini-gry przy grze solo. */
  async function go(action: Exclude<Busy, null>, arg = code, from?: SoloFrom) {
    const clean = checkNick();
    setRoomError("");
    setSoloError("");
    setNotice(undefined);
    if (!clean) return;
    setBusy(action);
    try {
      onRoom(action === "join" ? await joinRoom(arg, clean) : await createRoom(clean, action === "solo" ? arg : undefined, from));
      history.replaceState(null, "", "/");
    } catch (e) {
      const text = errorText(e);
      // Pokój z listy ostatnich już nie istnieje, więc nie ma po co go dalej pokazywać.
      if (text === NO_ROOM) {
        forgetRecent(arg);
        setRecent(recentRooms());
      }
      (action === "solo" ? setSoloError : setRoomError)(text);
      setScreen(null);
      setBusy(null);
    }
  }
  const play = (gameId: string, from: SoloFrom = "list") => go("solo", gameId, from);

  const me = cleanNick(nick);
  if (screen === "records") return <Records nick={me} onBack={() => setScreen(null)} onPlay={(id) => play(id, "records")} />;
  if (screen === "changelog") return <Changelog onBack={() => setScreen(null)} />;
  if (screen === "profile" && me) {
    const editNick = () => {
      setScreen(null);
      setEditing(true);
    };
    return <Profile nick={me} me={me} onBack={() => setScreen(null)} onEditNick={editNick} />;
  }
  if (screen === "all") {
    return (
      <Screen dropped={false}>
        <button type="button" className="-ml-2 flex min-h-12 items-center gap-1.5 self-start px-2 text-sm text-fg-muted" onClick={() => setScreen(null)}>
          <ArrowLeft size={16} weight="bold" aria-hidden />
          Wróć
        </button>
        <h1 className="text-[28px] font-extrabold tracking-[-0.03em]">Mini-gry</h1>
        <p role="status" className="text-sm text-fg-muted">
          {busy === "solo" ? "Uruchamianie…" : "Dotknij gry, żeby zagrać samemu."}
        </p>
        {records === null && <p className="text-sm text-fg-muted">Nie udało się wczytać rekordów.</p>}
        <MiniGameGrid records={records} nick={me} disabled={!!busy} onPick={(id) => play(id)} />
      </Screen>
    );
  }

  // Dwie gry pod rekordy: cudzy rekord, do którego mam najbliżej (najwyższe miejsce poza pierwszym), i mój, którego broni się przed największą liczbą rywali.
  // ponytail: bliskość liczona miejscem, nie różnicą wyniku (gry mają różne jednostki); do zmiany, gdyby podpowiedzi były nietrafione
  const mine = MINI_GAME_IDS.filter((id) => id !== daily?.gameId).flatMap((id) => {
    const rows = records?.[id] ?? [];
    const order = GAMES[id].record!;
    const at = me ? standing(rows, me, order) : null;
    // Zero w grze, w której wyższy wynik jest lepszy, to brak rekordu: nie ma czego bić ani bronić.
    return at && (order.lower || rows[0].best > 0) ? [{ id, at, top: rows[0] }] : [];
  });
  const chase = mine.filter((g) => g.at.place > 1).sort((a, b) => a.at.place - b.at.place || b.at.of - a.at.of)[0];
  const defend = mine.filter((g) => g.at.place === 1 && g.at.of > 1).sort((a, b) => b.at.of - a.at.of)[0];
  const picks = [
    chase && { id: chase.id, reason: "Do pobicia", own: formatBest(chase.id, chase.at.best), value: formatBest(chase.id, chase.top.best) },
    defend && { id: defend.id, reason: "Do obrony", own: null, value: formatBest(defend.id, defend.at.best) },
  ].filter((p) => !!p);

  const DailyIcon = (daily && ICONS[daily.gameId]) || Play;
  const today = daily && me ? standing(daily.rows, me, GAMES[daily.gameId].record!) : null;
  const full = code.length === ROOM_CODE_LENGTH;
  const back = recent.filter((r) => r.players >= 2 && alive[r.code]);

  // Pigułka serii: od 2 dni seria, po przerwie łączna liczba dni (`dailyStreakText`), bez komunikatów o stracie.
  const streak = daily ? dailyStreakText(daily.me).replace(" · ", "") : "";

  const solo = (
    <section key="solo" aria-labelledby="solo" className="flex flex-col gap-2">
      <h2 id="solo" className="text-[22px] font-extrabold tracking-[-0.02em]">
        Sam
      </h2>
      {daily && (
        <button
          type="button"
          className="tile flex min-h-18 w-full items-center gap-3 bg-raised px-3.5 py-3 text-left transition-transform duration-180 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-40"
          disabled={!!busy}
          onClick={() => play(daily.gameId, "daily")}
        >
          <DailyIcon size={28} className="shrink-0" aria-hidden />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5 leading-tight">
            <span className="label truncate">Wyzwanie dnia</span>
            <span className="truncate text-[17px] font-bold">{GAMES[daily.gameId].name}</span>
            <span className="truncate text-xs text-fg-muted">
              {busy === "solo"
                ? "Uruchamianie…"
                : daily.rows.length === 0
                  ? "Zdobądź pierwszy wynik dnia"
                  : today?.place === 1
                    ? `Prowadzisz: ${formatBest(daily.gameId, today.best)}`
                    : `Lider ${daily.rows[0].nick} ${formatBest(daily.gameId, daily.rows[0].best)} · ty: ${today ? formatBest(daily.gameId, today.best) : "brak"}`}
            </span>
          </span>
          {streak ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent-soft px-2.5 py-1.5 text-xs font-bold whitespace-nowrap text-accent first-letter:uppercase">
              <Fire size={14} weight="fill" aria-hidden />
              {streak}
            </span>
          ) : (
            <Play size={18} weight="fill" className="shrink-0 text-accent" aria-label="Zagraj" />
          )}
        </button>
      )}
      {picks.length > 0 && (
        <ul className="flex flex-col">
          {picks.map(({ id, reason, own, value }) => {
            const PickIcon = ICONS[id] ?? Play;
            return (
              <li key={id} className="border-b border-line">
                <button type="button" className="flex min-h-12 w-full items-center gap-2.5 text-left" disabled={!!busy} onClick={() => play(id, "records")}>
                  <PickIcon size={18} className="shrink-0 text-fg-muted" aria-hidden />
                  <span className="flex min-w-0 flex-1 flex-col py-1.5 leading-tight">
                    <span className="truncate">{GAMES[id].name}</span>
                    <span className="truncate text-sm text-fg-muted">
                      {reason}
                      {own && (
                        <>
                          {" · masz "}
                          <span className="font-mono text-xs tabular-nums">{own}</span>
                        </>
                      )}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-[13px] font-bold tabular-nums">{value}</span>
                  <CaretRight size={14} className="shrink-0 text-fg-muted" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className="flex min-h-13 items-center justify-center gap-2 rounded-btn bg-surface px-2 font-semibold transition-transform duration-180 active:scale-[0.98] disabled:opacity-40"
          disabled={!!busy}
          onClick={() => play(MINI_GAME_IDS[Math.floor(Math.random() * MINI_GAME_IDS.length)], "random")}
        >
          <Shuffle size={20} className="shrink-0" aria-hidden />
          Losowa gra
        </button>
        {/* Link, nie przycisk: nie proponuje drugiej czynności, tylko prowadzi do listy; tekst może się zawinąć przy dużej czcionce. */}
        <button type="button" className="flex min-h-12 items-center justify-center px-1 text-center text-sm leading-tight font-bold text-accent disabled:opacity-40" disabled={!!busy} onClick={() => setScreen("all")}>
          <span>
            Wszystkie mini-gry (<span className="font-mono text-[13px] tabular-nums">{MINI_GAME_IDS.length}</span>)
          </span>
        </button>
      </div>
      <Problem>{soloError}</Problem>
    </section>
  );

  const friends = (
    <section key="friends" aria-labelledby="friends" className="flex flex-col gap-2">
      <h2 id="friends" className="text-[22px] font-extrabold tracking-[-0.02em]">
        Ze znajomymi
      </h2>
      {/* Powrót stoi nad wszystkim, bo po zerwanym połączeniu to najpilniejsza akcja, a bez żywego pokoju go nie ma. */}
      {back.length > 0 && (
        <ul aria-label="Wróć do pokoju" className="flex flex-col">
          {back.map((r) => (
            <li key={r.code} className="border-b border-line">
              <button type="button" className="flex min-h-12 w-full items-center gap-2.5 py-1.5 text-left disabled:opacity-40" disabled={!!busy} onClick={() => go("join", r.code)}>
                <ClockCounterClockwise size={18} className="shrink-0 text-fg-muted" aria-hidden />
                <span className="min-w-0 flex-1 truncate">
                  Wróć do <b className="font-mono text-[13px] tabular-nums">{r.code}</b>
                  <span className="text-fg-muted">
                    {" · "}
                    {(r.gameId && GAMES[r.gameId]?.name) || "Lobby"} · {alive[r.code]} os. · {ago(r.at)}
                  </span>
                </span>
                <CaretRight size={14} className="shrink-0 text-fg-muted" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        id="join-form"
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (full) go("join");
        }}
      >
        <label htmlFor="room-code" className="label">
          Masz kod od znajomych?
        </label>
        <div className="relative grid grid-cols-4 gap-2">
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
              // Pola nie widać, więc kursor zostaje na końcu: dotknięcie komórki nie może wstawiać znaku w środek kodu.
              const end = e.currentTarget.value.length;
              if (e.currentTarget.selectionStart !== end) e.currentTarget.setSelectionRange(end, end);
            }}
            onChange={(e) => {
              const next = onlyCodeChars(e.target.value);
              setCode(next);
              // Ostatni znak kodu dołącza od razu; kod z linku czeka na przycisk.
              if (next.length === ROOM_CODE_LENGTH && next !== code && !busy) go("join", next);
            }}
          />
          {Array.from({ length: ROOM_CODE_LENGTH }, (_, i) => (
            <span
              key={i}
              aria-hidden
              className={`flex h-15 min-w-0 items-center justify-center rounded-btn font-mono text-[26px] font-bold tabular-nums ${code[i] ? "bg-raised" : "bg-surface"} ${
                roomError
                  ? "ring-2 ring-warning ring-inset"
                  : i === Math.min(code.length, ROOM_CODE_LENGTH - 1)
                    ? "peer-focus:ring-2 peer-focus:ring-accent peer-focus:ring-inset"
                    : ""
              }`}
            >
              {code[i] ?? <span className="text-fg-subtle">·</span>}
            </span>
          ))}
        </div>
        <Problem id="room-error">{roomError}</Problem>
      </form>
    </section>
  );

  return (
    <Screen dropped={false}>
      <header className="-mt-3 -mr-2 flex items-center gap-2">
        <Logo />
        <h1 className="flex-1 text-[22px] font-extrabold tracking-[-0.03em] lowercase">Kwadrans</h1>
        {!editing && (
          <button type="button" className="grid size-12 place-items-center rounded-full disabled:opacity-40" aria-label={`Twój profil: ${nick}`} disabled={!!busy} onClick={() => setScreen("profile")}>
            <span className="grid size-9 place-items-center rounded-full bg-raised text-[15px] font-extrabold" aria-hidden>
              {initials([nick])[0]}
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
            saveNick(clean);
            setNick(clean);
            setEditing(false);
            setNamed(true);
          }}
        >
          <label htmlFor="nick" className="label">
            Nick
          </label>
          <div className="flex gap-2">
            <input
              id="nick"
              className="field"
              value={nick}
              maxLength={NICK_MAX}
              autoComplete="nickname"
              enterKeyHint="done"
              aria-invalid={!!nickError}
              aria-describedby="nick-error"
              onChange={(e) => setNick(e.target.value)}
            />
            <button type="submit" className="btn btn-ghost shrink-0">
              Zapisz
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

      {/* Najwięcej radości daje gra z innymi, więc znajomi są na górze zawsze, także przy wejściu z linku. */}
      {[friends, solo]}

      <footer className="mt-auto flex justify-center">
        <button type="button" className="min-h-12 px-2 text-sm text-fg-muted disabled:opacity-40" disabled={!!busy} onClick={() => setScreen("changelog")}>
          Wersja <span className="font-mono text-[13px] tabular-nums">{VERSION}</span> · Co nowego
        </button>
      </footer>

      {/* Taca: „Rekordy” wąsko z obrysem, jedna wypełniona akcja: „Utwórz pokój”, a z pełnym kodem „Dołącz” (wtedy „Utwórz pokój” to obrys). */}
      <StickyBar>
        <button type="button" className="btn btn-ghost w-16 shrink-0 flex-col gap-px p-0 text-[11px]" aria-label="Rekordy i rankingi" disabled={!!busy} onClick={() => setScreen("records")}>
          <Trophy size={20} aria-hidden />
          <span aria-hidden>Rekordy</span>
        </button>
        <button type="button" className={`btn min-w-0 ${full ? "btn-ghost shrink-0" : "btn-primary flex-1"}`} disabled={!!busy} onClick={() => go("create")}>
          {busy === "create" ? (
            "Tworzenie…"
          ) : (
            <>
              {!full && <Plus size={20} weight="bold" aria-hidden />}
              Utwórz pokój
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
    </Screen>
  );
}

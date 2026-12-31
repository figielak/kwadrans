import { Check, Crown, Play, Shuffle, Trophy } from "@phosphor-icons/react";
import { GAMES, MAX_PLAYERS, nickKey, type RecordRow, type RoomView, standing, tableRecord } from "@kwadrans/games";
import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { GamePreview, PREVIEWS } from "../games/previews.tsx";
import { fetchRecords } from "../net.ts";
import { VIBRATE } from "../vibrate.ts";
import { BLURBS, TASKS } from "./blurbs.ts";
import { ICONS, MINI_GAMES, StartBar, WishMarks, wishDots } from "./Lobby.tsx";
import { Duels } from "./Duels.tsx";
import { forYouNow, type ForYouReason } from "./forYou.ts";
import { formatBest, formatGap, formatRecord, plural, RecordList } from "./Records.tsx";
import { calm, ease, useFlight, useShow } from "./motion.ts";
import { GuestWish } from "./Wishes.tsx";
import { cssPx, PlayerDots, Screen, type Send, TopBar, useStuck } from "./ui.tsx";

interface Props {
  view: RoomView;
  me: string;
  dropped: boolean;
  send: Send;
  onLeave: () => void;
  onBack: () => void;
  onRecords: () => void;
}

/** Nagłówki sekcji na liście, po sześć gier, czyli dwa pełne rzędy; gra spoza tej listy trafia do „Inne”, więc nowa nigdy nie znika. */
const CATEGORIES: [string, string[]][] = [
  ["Refleks i czas", ["refleks", "stoj", "stoper", "przytrzymaj", "zaslona", "rytm"]],
  ["Pamięć i wiedza", ["simon", "w-pamieci", "kubki", "zakupy", "rok", "mapa"]],
  ["Liczby", ["liczenie", "kropki", "dziesiatki", "sudoku", "schulte", "kat"]],
  ["Precyzja", ["kolo", "srodek", "kolor", "tort", "nozyczki", "wieza"]],
  ["Uwaga i ryzyko", ["stroop", "inny", "obrot", "literowka", "sledzenie", "balon"]],
];
const SORTED = CATEGORIES.flatMap(([, ids]) => ids);
export const SECTIONS = [...CATEGORIES, ["Inne", MINI_GAMES.map((g) => g.id).filter((id) => !SORTED.includes(id))] as [string, string[]]]
  .map(([title, ids]) => [title, ids.filter((id) => GAMES[id])] as const)
  .filter(([, ids]) => ids.length > 0);

/** Rekordy z serwera: undefined do odpowiedzi, null, gdy serwer nie odpowie (wtedy kafle nie mają miejsc). */
type Loaded = Record<string, RecordRow[]> | null | undefined;

/** Zamiast rekordów, póki ich nie ma: czasownik przy wczytywaniu, zdanie przy błędzie. */
const notLoaded = (records: null | undefined) => (records === null ? "Nie udało się wczytać rekordów." : "Wczytywanie…");

/** Skróty kategorii nad listą: pełna nazwa stoi przy samej grupie. */
const SHORT: Record<string, string> = { "Refleks i czas": "Refleks", "Pamięć i wiedza": "Pamięć", "Uwaga i ryzyko": "Uwaga" };

interface TileProps {
  id: string;
  color?: string;
  /** Wybór gracza (gra gospodarza, życzenie gościa); undefined na liście solo, gdzie dotknięcie od razu startuje grę. */
  picked?: boolean;
  /** Pokaz „Losuj”: `on` to kafel, na którym właśnie stoi obrys, `off` to pozostałe. */
  hop?: "on" | "off";
  disabled?: boolean;
  wishes?: ReturnType<typeof wishDots>[string];
  /** Gdzie stoi kafel: ta sama gra bywa w obu miejscach naraz. */
  place: "game" | "for-you";
  /** Turniej: własny znak w rogu zamiast ptaszka, pełny opis dla czytnika i podgląd zawsze nieruchomy. */
  sign?: ReactNode;
  label?: string;
  dim?: boolean;
  /** Stała dolna linia: miejsce w rekordach albo powód propozycji. */
  children?: ReactNode;
  onPick: (gameId: string, tile: HTMLElement) => void;
}

/** Jeden kafel mini-gry dla siatki i „Dla was teraz”: nieruchoma klatka podglądu, nazwa i linia pod nią. Wybrany się animuje, ma obrys i ptaszka. */
export function MiniTile({ id, color, picked, hop, disabled, wishes, place, sign, label, dim, children, onPick }: TileProps) {
  const TileIcon = ICONS[id] ?? Play;
  const on = picked && !hop;
  return (
    <button
      type="button"
      aria-pressed={picked}
      aria-label={label}
      disabled={disabled}
      data-game={place === "game" ? id : undefined}
      data-for-you={place === "for-you" ? id : undefined}
      data-spot={place === "game" ? id : `dla-was:${id}`}
      className={`relative flex min-h-20 min-w-0 flex-col items-start gap-1 rounded-btn bg-raised p-2 text-left press ${hop === "off" ? "opacity-50" : dim ? "opacity-60" : ""}`}
      style={hop === "on" ? { boxShadow: "inset 0 0 0 3px var(--color-fg)" } : on ? { boxShadow: `inset 0 0 0 2px ${color ?? "var(--color-fg)"}` } : undefined}
      onClick={(e) => onPick(id, e.currentTarget)}
    >
      <span data-thumb className="block w-full">
        {PREVIEWS[id] ? <GamePreview id={id} color={color} still={!on || !!label} /> : <TileIcon size={20} weight={on ? "fill" : "regular"} aria-hidden />}
      </span>
      <span className="text-sm leading-tight font-bold">{GAMES[id].name}</span>
      <span className="mt-auto flex min-h-3.5 max-w-full items-center gap-1 text-[11px] leading-tight text-fg-muted">{children}</span>
      {(on || sign) && (
        <span className="absolute top-1.5 left-1.5 grid size-5 place-items-center rounded-full text-bg" style={{ backgroundColor: color ?? "var(--color-fg)" }} aria-hidden>
          {sign ?? <Check size={12} weight="bold" />}
        </span>
      )}
      <WishMarks wishes={wishes} />
    </button>
  );
}

interface GridProps {
  records: Loaded;
  nick: string | null;
  color?: string;
  picked?: string | null;
  /** Kafel, na którym stoi pokaz „Losuj”. */
  hop?: string | null;
  disabled?: boolean;
  /** Życzenia gości: gra → kropki graczy. */
  wishes?: ReturnType<typeof wishDots>;
  onPick: TileProps["onPick"];
}

/** Kafle wszystkich mini-gier w kategoriach, z przyklejonymi skrótami i miejscem gracza w rekordach; w pokoju wybiera grę, na ekranie głównym od razu ją startuje. */
export function MiniGameGrid({ records, nick, color, picked, hop, disabled, wishes, onPick }: GridProps) {
  const [section, setSection] = useState(SECTIONS[0][0]);
  const bar = useStuck<HTMLElement>();
  useEffect(() => {
    const onScroll = () => {
      // Ostatnia kategoria bywa za krótka, żeby dojechać pod skróty, więc na końcu strony wygrywa ona.
      const end = scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
      const seen = SECTIONS.filter(([title]) => (document.getElementById(`s-${title}`)?.getBoundingClientRect().top ?? Infinity) < 110 + cssPx("--notch"));
      setSection((end ? SECTIONS : seen).at(-1)?.[0] ?? SECTIONS[0][0]);
    };
    addEventListener("scroll", onScroll, { passive: true });
    return () => removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <nav ref={bar} data-chips aria-label="Kategorie" className="top-bar -mx-4 flex gap-1 px-4 pt-1 pb-1">
        {SECTIONS.map(([title]) => (
          <button
            key={title}
            type="button"
            aria-label={title}
            aria-current={section === title || undefined}
            className={`min-h-12 min-w-0 flex-1 rounded-chip text-xs font-semibold ${section === title ? "bg-raised text-fg" : "text-fg-muted"}`}
            onClick={() => document.getElementById(`s-${title}`)?.scrollIntoView({ behavior: calm() ? "auto" : "smooth" })}
          >
            {SHORT[title] ?? title}
          </button>
        ))}
      </nav>
      {SECTIONS.map(([title, ids]) => (
        <section key={title} id={`s-${title}`} aria-labelledby={`t-${title}`} className="scroll-mt-[calc(4rem+env(safe-area-inset-top))]">
          <h2 id={`t-${title}`} className="label mb-2 px-1">
            {title}
          </h2>
          <div className="grid grid-cols-3 gap-2">
            {ids.map((id) => {
              const place = records && nick && GAMES[id].record && standing(records[id] ?? [], nick, GAMES[id].record)?.place;
              return (
                <MiniTile
                  key={id}
                  id={id}
                  place="game"
                  color={color}
                  picked={picked === undefined ? undefined : picked === id}
                  hop={hop ? (hop === id ? "on" : "off") : undefined}
                  disabled={disabled}
                  wishes={wishes?.[id]}
                  onPick={onPick}
                >
                  {/* Moje miejsce w rekordach; bez nicku i przed odpowiedzią serwera linia jest pusta, ale zajmuje miejsce. */}
                  {place ? (
                    <>
                      {place === 1 && <Crown size={12} weight="fill" className="shrink-0 text-gold" aria-hidden />}
                      <span className="whitespace-nowrap">
                        <span className="font-mono tabular-nums">{place}.</span> miejsce
                      </span>
                    </>
                  ) : (
                    records && nick && "Bez wyniku"
                  )}
                </MiniTile>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}

/** Nick w mianowniku i liczba osobno, bo odmiana nicków i jednostek w zdaniu zgrzytała. */
const reasonText = (gameId: string, reason: ForYouReason) =>
  reason.kind === "new" ? `${reason.nick} · bez wyniku` : reason.kind === "lead" ? `${reason.nick} prowadzi · ${formatGap(gameId, reason).replaceAll(" ", "\u00a0")}` : "Dziś nie grane";

/**
 * „Dla was teraz”: trzy kafle w jednym rzędzie, każdy z powodem; dotknięcie działa jak kafel z listy.
 * Trójka zmienia się dopiero po partii albo ze składem, więc dotknięta karta nie znika spod palca.
 */
function ForYou({ view, records, picked, color, wishes, onPick }: { view: RoomView; records: Loaded; picked: string | null; color?: string; wishes: ReturnType<typeof wishDots>; onPick: TileProps["onPick"] }) {
  const nicks = view.players.map((p) => p.nick);
  const { played, games } = view.evening;
  const picks = useMemo(
    () =>
      records
        ? forYouNow({
            nicks,
            played,
            // Gra sprzed chwili nie wraca jako propozycja; bieżącego wyboru celowo tu nie ma.
            current: played.at(-1) ?? null,
            ids: SECTIONS.flatMap(([, ids]) => ids),
            orders: Object.fromEntries(MINI_GAMES.flatMap((g) => (GAMES[g.id].record ? [[g.id, GAMES[g.id].record!]] : []))),
            records,
          })
        : [],
    [records, nicks.join("\n"), games],
  );
  if (nicks.length < 2 || (records && picks.length === 0)) return null;
  return (
    <section aria-labelledby="for-you" aria-busy={records === undefined}>
      <h2 id="for-you" className="section-title mb-2 px-1">
        Dla was teraz
      </h2>
      {records === null ? (
        <p role="status" className="px-1 text-sm text-fg-muted">
          {notLoaded(null)}
        </p>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {/* Puste miejsca na czas wczytywania, żeby lista pod spodem nie zjechała spod palca. */}
          {!records && [0, 1, 2].map((i) => <div key={i} className="h-34 rounded-btn bg-surface" />)}
          {picks.map(({ gameId, reason }) => (
            <MiniTile key={gameId} id={gameId} place="for-you" color={color} picked={picked === gameId} wishes={wishes[gameId]} onPick={onPick}>
              <span className="line-clamp-2 min-h-7 wrap-anywhere">{reasonText(gameId, reason)}</span>
            </MiniTile>
          ))}
        </div>
      )}
      {records === undefined && (
        <span role="status" className="sr-only">
          {notLoaded(undefined)}
        </span>
      )}
    </section>
  );
}

/** Odstępy skoków „Losuj” w ms: coraz wolniej, razem około 1,1 s. */
const HOPS = [50, 55, 65, 75, 90, 110, 140, 200, 300];

/** Lista mini-gier: gospodarz wybiera jedną i daje start, gość widzi opis wybranej. Zasady mini-gier są narzucone z góry. */
export function MiniGames({ view, me, dropped, send, onLeave, onBack, onRecords }: Props) {
  const isHost = view.hostId === me;
  const self = view.players.find((p) => p.id === me);
  const [records, setRecords] = useState<Loaded>();
  useEffect(() => {
    fetchRecords().then(setRecords);
  }, []);
  const wishes = wishDots(view);
  const myWish = view.wishes[me];
  const thumb = useRef<HTMLDivElement>(null);
  const drawButton = useRef<HTMLButtonElement>(null);
  const flight = useFlight();
  const show = useShow();
  /** Trwa „Losuj”: serwer zna już wynik, a ekran do końca pokazu trzyma poprzedni wybór. */
  const [draw, setDraw] = useState<{ before: string | null; hop: string } | null>(null);
  const shown = draw ? draw.before : view.gameId;
  const def = shown ? GAMES[shown] : undefined;
  const DefIcon = (def && ICONS[def.id]) || Play;
  const top = def && records?.[def.id]?.[0];
  // Rekord stołu: najlepszy z obecnych, gdy nie jest rekordem gry (solo w pokoju go nie ma).
  const atTable = def && records && view.players.length > 1 ? tableRecord(records[def.id] ?? [], view.players.map((p) => p.nick), def.record!) : null;
  // Gość bez wybranej gry dotyka gier jak życzeń; wybiera gospodarz. Drugie dotknięcie zdejmuje życzenie.
  const browsing = !isHost && !def;

  // Miniatura z dotkniętego kafla leci do tacy, a taca rośnie: kafel, który by przykryła, wysuwa się nad nią.
  const revealPick = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const tile = revealPick.current;
    revealPick.current = null;
    if (!shown || !isHost) return;
    // „Losuj” bez wybranej gry to szeroki przycisk, który po wyborze znika; klawiatura zostaje przy losowaniu.
    if (tile && document.activeElement === document.body) drawButton.current?.focus({ preventScroll: true });
    const leave = flight.land(thumb.current);
    if (tile?.isConnected) {
      const { top, bottom } = tile.getBoundingClientRect();
      const limit = (document.querySelector(".tray")?.getBoundingClientRect().top ?? innerHeight) - 8;
      const ceiling = tile.dataset.game ? (document.querySelector("[data-chips]")?.getBoundingClientRect().bottom ?? 0) : 8;
      const delta = bottom > limit ? bottom - limit : top < ceiling ? top - ceiling : 0;
      if (delta) scrollBy({ top: delta, behavior: calm() ? "auto" : "smooth" });
    }
    return leave;
  }, [shown]);

  // Gospodarz wybrał, gdy przeglądałem listę: karta gry wjeżdża od góry ekranu. Zastana przy wejściu po prostu stoi.
  const [arrived, setArrived] = useState(false);
  const wasBrowsing = useRef(browsing);
  useLayoutEffect(() => {
    if (wasBrowsing.current && !isHost && !browsing) {
      setArrived(true);
      scrollTo(0, 0);
    }
    wasBrowsing.current = browsing;
  }, [browsing]);

  function pick(gameId: string, tile: HTMLElement) {
    if (isHost && gameId === view.gameId) return;
    navigator.vibrate?.(VIBRATE.pick);
    if (!isHost) return send("wish", { id: myWish === gameId ? null : gameId });
    flight.take(tile.querySelector("[data-thumb]"));
    revealPick.current = tile;
    send("pickGame", { gameId });
  }

  /** Wybór idzie do serwera od razu, a obrys skacze po widocznych kaflach i staje na wylosowanym; dotknięcie kończy pokaz. */
  function random() {
    const others = MINI_GAMES.filter((g) => g.id !== view.gameId);
    const winner = others[Math.floor(Math.random() * others.length)].id;
    const tile = document.querySelector<HTMLElement>(`[data-game="${winner}"]`);
    send("pickGame", { gameId: winner });
    if (!tile) return;
    tile.scrollIntoView({ block: "center", behavior: "instant" });
    const end = () => {
      setDraw(null);
      navigator.vibrate?.(VIBRATE.drawn);
      flight.take(tile.querySelector("[data-thumb]"));
      revealPick.current = tile;
      if (!calm()) tile.animate([{ transform: "scale(0.94)" }, { transform: "scale(1.08)", offset: 0.5 }, { transform: "none" }], { duration: 320, easing: ease("settle") });
    };
    if (calm()) return end();
    const ceiling = document.querySelector("[data-chips]")!.getBoundingClientRect().bottom;
    const floor = document.querySelector(".tray")!.getBoundingClientRect().top;
    const visible = [...document.querySelectorAll<HTMLElement>("[data-game]")]
      .filter((t) => t.getBoundingClientRect().top >= ceiling - 8 && t.getBoundingClientRect().bottom <= floor + 8)
      .map((t) => t.dataset.game!)
      .filter((id) => id !== winner);
    if (visible.length < 2) return end();
    const before = draw ? draw.before : view.gameId;
    let timer: ReturnType<typeof setTimeout>;
    let last = "";
    let step = 0;
    const next = () => {
      if (step === HOPS.length) return show.finish();
      const pool = visible.filter((id) => id !== last);
      last = pool[Math.floor(Math.random() * pool.length)];
      setDraw({ before, hop: last });
      navigator.vibrate?.(VIBRATE.hop);
      timer = setTimeout(next, HOPS[step++]);
    };
    show.start(end, () => clearTimeout(timer));
    next();
  }

  return (
    <Screen name="mini" dropped={dropped}>
      <TopBar code={view.code} onBack={isHost || browsing ? onBack : undefined} onLeave={onLeave}>
        <PlayerDots view={view} />
      </TopBar>

      <div className="flex items-center gap-2 px-1">
        <div className="mr-auto">
          <h1 className="screen-title">Mini-gry</h1>
          <p className="font-mono text-xs text-fg-muted tabular-nums">
            {plural(MINI_GAMES.length, "gra", "gry", "gier")} · 1-{MAX_PLAYERS} osób
          </p>
        </div>
        <button type="button" className="btn btn-ghost size-12 shrink-0 p-0" onClick={onRecords} aria-label="Rekordy wszystkich mini-gier">
          <Trophy size={18} weight="bold" aria-hidden />
        </button>
      </div>

      {browsing && <p className="px-1 text-sm text-fg-muted">Dotknij gry, w którą chcesz zagrać. Wybiera gospodarz.</p>}
      {(isHost || browsing) && (
        <ForYou
          view={view}
          records={records}
          color={self?.color}
          picked={isHost ? shown : (myWish ?? null)}
          wishes={wishes}
          onPick={pick}
        />
      )}
      {(isHost || browsing) && (
        <MiniGameGrid
          records={records}
          nick={self?.nick ?? null}
          color={self?.color}
          picked={isHost ? shown : (myWish ?? null)}
          hop={draw?.hop}
          wishes={wishes}
          onPick={pick}
        />
      )}

      {!isHost && def && (
        <>
          <section className={`tile flex flex-col gap-2.5 p-4 ${arrived ? "animate-[card-in_0.35s_ease-out]" : ""}`} aria-live="polite">
            <h2 className="text-xl leading-tight font-bold">{def.name}</h2>
            {/* Podpis, bo podgląd woła „Teraz!” jak prawdziwa próba. */}
            <figure className="mx-auto flex w-48 flex-col gap-1 text-center">
              {PREVIEWS[def.id] ? <GamePreview id={def.id} color={self?.color} on="surface" /> : <DefIcon size={28} weight="fill" className="mx-auto" aria-hidden />}
              <figcaption className="text-xs text-fg-muted">Podgląd</figcaption>
            </figure>
            <p className="text-sm text-fg-muted">{BLURBS[def.id]}</p>
            {atTable && (
              <p className="text-sm text-fg-muted">
                Rekord stołu: {atTable.nick} <span className="font-mono text-fg tabular-nums">{formatRecord(def.id, atTable)}</span>
              </p>
            )}
            <Duels view={view} me={me} gameId={def.id} />
          </section>
          <section className="tile flex flex-col gap-2 p-4">
            <h2 className="label">Rekordy · {def.name}</h2>
            {records ? (
              <RecordList gameId={def.id} rows={records[def.id] ?? []} me={self?.nick ?? null} color={self?.color} />
            ) : (
              <p role="status" className="text-sm text-fg-muted">
                {notLoaded(records)}
              </p>
            )}
          </section>
        </>
      )}

      {/* Wybrana gra leży w tacy razem z przyciskiem: miniatura z kafla ląduje tam, gdzie zaraz będzie „Zagraj”. */}
      <StartBar
        view={view}
        me={me}
        send={send}
        busy={draw ? "Losuję…" : undefined}
        idle={
          browsing ? (
            <GuestWish view={view} me={me} send={send} />
          ) : isHost &&
          !def && (
            <button ref={drawButton} type="button" className="btn btn-ghost w-full" onClick={random}>
              <Shuffle size={18} weight="bold" aria-hidden />
              {draw ? "Losuję…" : "Losuj grę"}
            </button>
          )
        }
        note={
          isHost &&
          def && (
            <div className="flex items-center gap-3">
              <div ref={thumb} className="w-24 shrink-0">
                {PREVIEWS[def.id] ? <GamePreview key={def.id} id={def.id} color={self?.color} on="surface" /> : <DefIcon size={32} weight="fill" aria-hidden />}
              </div>
              <div className="flex min-w-0 flex-col gap-0.5" aria-live="polite">
                <p className="truncate text-lg leading-tight font-bold">{def.name}</p>
                <p className="truncate text-sm leading-tight text-fg-muted">{TASKS[def.id]}</p>
                {/* Najpierw rekord stołu, bo to z tymi osobami zaraz gramy. */}
                <p className="truncate text-xs text-fg-muted">
                  {atTable || top ? (
                    <>
                      {atTable ? "Stół" : "Rekord"}: <span className="font-mono text-[11px] text-fg tabular-nums">{formatBest(def.id, (atTable ?? top)!.best)}</span> ({self && nickKey((atTable ?? top)!.nick) === nickKey(self.nick) ? "ty" : (atTable ?? top)!.nick})
                    </>
                  ) : records ? (
                    "Nikt jeszcze nie grał"
                  ) : (
                    notLoaded(records)
                  )}
                </p>
              </div>
            </div>
          )
        }
        aside={
          isHost && (
            <button ref={drawButton} type="button" className="btn btn-ghost size-13.5 shrink-0 p-0" onClick={random} aria-label="Losuj inną grę">
              <Shuffle size={18} weight="bold" aria-hidden />
            </button>
          )
        }
      />
    </Screen>
  );
}

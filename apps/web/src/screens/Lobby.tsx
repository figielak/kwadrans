import {
  Angle,
  ArrowsClockwise,
  Boat,
  Brain,
  Buildings,
  Cake,
  CalendarBlank,
  Calculator,
  Cards, CardsThree,
  Check,
  DeviceRotate,
  CircleDashed,
  CirclesThree,
  Crown,
  Detective,
  Fingerprint,
  Gavel,
  DiceFive,
  DotsNine,
  GameController,
  Eyedropper,
  EyeSlash,
  GlobeHemisphereEast,
  Golf,
  GridFour,
  PintGlass,
  GridNine,
  Path,
  HandPalm,
  Balloon,
  Bird,
  HandTap,
  HandWaving,
  type Icon,
  Lightning,
  LineSegment,
  MagnifyingGlass,
  MapTrifold,
  Medal,
  Metronome,
  MoonStars,
  NumberCircleZero,
  NumberSquareOne,
  OrangeSlice,
  Palette,
  PuzzlePiece,
  PencilSimple,
  SmileySticker,
  Play,
  Plus,
  ShareNetwork,
  SignOut,
  Scissors,
  ShoppingCart,
  SquaresFour,
  Stack,
  Sunglasses,
  Target,
  TextAa,
  Timer,
  Trophy,
  X,
} from "@phosphor-icons/react";
import { canPick, DEFAULT_LENGTH, GAMES, initials, isMainGame, lookOr, LARGE_SEATS, type LobbyPlayer, nickKey, MAX_PLAYERS, MINI_GAME_IDS, roomColors, QUICK_SERIES_LENGTH, type RoomView, ZAWODY_IDS } from "@kwadrans/games";
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { BigTable } from "./BigTable.tsx";
import { Bust } from "./Bust.tsx";
import { useDuelScores } from "./Duels.tsx";
import { useInvite } from "./Invite.tsx";
import { carry, keepScenes } from "./motion.ts";
import { GameScene } from "./scenes.tsx";
import { GuestWish, WishStrip } from "./Wishes.tsx";
import { saveLook } from "../net.ts";
import { useLookEditor } from "./LookSheet.tsx";
import { VIBRATE } from "../vibrate.ts";
import { onRadioKeys } from "./radios.ts";
import { roomLink, useShare } from "./share.tsx";
import { plural } from "./format.ts";
import { Screen, type Send, StickyBar, TopBar, TrayNote, useFresh } from "./ui.tsx";

/** Gry główne z planszą (Zawody mają własną grupę); reszta, także nowe, trafia do „Towarzyskich”. */
const BOARD_GAMES = new Set(["kampus-tour", "chinczyk", "labirynt", "kropki-i-kreski", "memory", "piec-w-rzedzie", "statki", "klocki", "sloik"]);

type MainGame = { name: string; minPlayers: number; maxPlayers: number };

/** Gry, które nie zmieszczą tylu osób, jako jedno zdanie zamiast wyszarzonych kafli. */
function tooManyNote(games: MainGame[], count: number): string | null {
  const byLimit = new Map<string, string[]>();
  for (const g of games) {
    const limit = `${g.minPlayers === g.maxPlayers ? "tylko" : "max"} ${g.maxPlayers} os.`;
    byLimit.set(limit, [...(byLimit.get(limit) ?? []), g.name]);
  }
  if (byLimit.size === 0) return null;
  return `Nie dla ${count} osób: ${[...byLimit].map(([limit, names]) => `${names.join(", ")} (${limit})`).join("; ")}`;
}

interface Props {
  view: RoomView | null;
  me: string;
  dropped: boolean;
  send: Send;
  onLeave: () => void;
  onMini: () => void;
}

export function Lobby({ view, ...props }: Props) {
  if (view?.party?.large) return <BigTable view={view} {...props} />;
  if (view) return <OpenLobby view={view} {...props} />;
  return (
    <Screen dropped={props.dropped}>
      <p role="status" className="py-6 text-center text-fg-muted">
        Wczytywanie…
      </p>
    </Screen>
  );
}

function OpenLobby({ view, me, dropped, send, onLeave, onMini }: Props & { view: RoomView }) {
  const tiles = useRef<HTMLDivElement>(null);
  // Grę wybiera gospodarz, a ekran zmienia się wszystkim: scenka leci z kafla także u gościa.
  useLayoutEffect(() => {
    const node = tiles.current;
    return () => keepScenes(node);
  }, []);
  const isHost = view.hostId === me;
  const wishes = wishDots(view);
  const myWish = view.wishes[me];
  const alone = view.players.length === 1;
  // Gość nie wybiera gry, tylko wskazuje, w co chce grać; drugie dotknięcie zdejmuje życzenie.
  const wish = (id: string) => send("wish", { id: myWish === id ? null : id });
  const count = view.players.length;
  const main = Object.values(GAMES).filter((g) => isMainGame(g.id) && canPick(g.id, view.party));
  // Gry, do których brakuje osób, dalej można wybrać, więc stoją na końcu swojej grupy.
  const fitting = main.filter((g) => count <= g.maxPlayers).sort((a, b) => Number(count < a.minPlayers) - Number(count < b.minPlayers));
  const groups = [
    { title: "Zawody", games: fitting.filter((g) => ZAWODY_IDS.includes(g.id)) },
    { title: "Planszowe", games: fitting.filter((g) => BOARD_GAMES.has(g.id)) },
    { title: "Towarzyskie", games: fitting.filter((g) => !BOARD_GAMES.has(g.id) && !ZAWODY_IDS.includes(g.id)) },
  ].filter((group) => group.games.length > 0);
  const note = tooManyNote(main.filter((g) => count > g.maxPlayers), count);

  return (
    <Screen name="lobby" dropped={dropped}>
      {/* Tytuł tylko dla czytników: od niego zaczyna się nowe lobby. */}
      <h1 className="sr-only">{view.party ? "Stół imprezy" : `Pokój ${view.code}`}</h1>
      {/* Sam w pokoju kod jest treścią ekranu (trzeba go przekazać); od dwóch osób zwija się do paska, a gry wchodzą w pierwszy ekran. */}
      {alone && !view.party ? <Code code={view.code} onLeave={onLeave} /> : <TopBar code={view.code} onLeave={onLeave} />}
      <Players view={view} me={me} send={send} />

      {/* Gospodarz: kafle prowadzą do turnieju i listy mini-gier (zbiory, nie pojedyncze gry), gry główne otwierają ekran gry (Setup.tsx).
          Gość dotyka gier, żeby pokazać, w co chce grać (kropka jego koloru); decyduje gospodarz. */}
      <section className="flex flex-col gap-2">
        <h2 className="sr-only">Zestawy</h2>
        {isHost ? (
          <div className="grid grid-cols-2 gap-2">
            <SetTile icon={GameController} name="Mini-gry" spot="mini" hint={`${MINI_GAMES.length} gier`} onClick={onMini} />
            <SetTile icon={Trophy} name="Turniej" spot="turniej" hint="Ustaw liczbę i gry" onClick={() => send("pickTournament", { length: DEFAULT_LENGTH })} />
          </div>
        ) : (
          <SetTile icon={GameController} name="Mini-gry" spot="mini" hint={`${MINI_GAMES.length} gier, także solo`} onClick={onMini} />
        )}
      </section>
      {alone && <p className="text-sm text-fg-muted">Przygaszone gry ruszą, gdy ktoś dołączy.</p>}
      <div ref={tiles} className="contents">
        {groups.map(({ title, games }) => (
          <section key={title}>
            <h2 className="label mb-2">{title}</h2>
            {title === "Zawody" && isHost && <CupTile dim={alone} onClick={() => send("pickCup")} />}
            <div className="grid grid-cols-3 gap-2">
              {games.map((g) => (
                <GameTile
                  key={g.id}
                  game={g}
                  players={count}
                  picked={isHost ? undefined : myWish === g.id}
                  color={view.players.find((p) => p.id === me)?.color}
                  wishes={wishes[g.id]}
                  onClick={(tile) => {
                    navigator.vibrate?.(VIBRATE.pick);
                    if (isHost) {
                      carry(tile.querySelector("[data-scene]"));
                      send("pickGame", { gameId: g.id });
                    }
                    else wish(g.id);
                  }}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
      {note && <p className="text-sm text-fg-muted">{note}</p>}
      {/* W tym samym miejscu, gdzie na ekranie gry jest „Zagraj”. */}
      <StickyBar className="mt-auto">{isHost ? <HostTray view={view} send={send} alone={alone} /> : <GuestWish view={view} me={me} send={send} />}</StickyBar>
    </Screen>
  );
}

/** Taca gospodarza: sam zaprasza znajomych, a od dwóch osób rozpoczyna serię, która rusza od razu, bez zgłaszania gotowości. */
function HostTray({ view, send, alone }: { view: RoomView; send: Send; alone: boolean }) {
  const { element, invite } = useInvite(view.code);
  if (alone) {
    return (
      <>
        {element}
        <button type="button" className="btn btn-ghost shrink-0 flex-col gap-0 px-2 leading-tight" onClick={() => send("quickSeries")}>
          <span className="text-[13px]">Rozpocznij serię</span>
          <span className="text-[11px] font-normal text-fg-muted">{QUICK_SERIES_LENGTH} gier, teraz sam</span>
        </button>
        <button type="button" className="btn btn-primary min-w-0 flex-1 px-2 leading-tight" onClick={invite}>
          <ShareNetwork size={20} weight="bold" className="shrink-0" aria-hidden />
          {view.party ? "Zaproś do stołu" : "Zaproś znajomych"}
        </button>
      </>
    );
  }
  return (
    <div className="flex w-full min-w-0 flex-col gap-2.5">
      <WishStrip view={view} send={send} />
      <button type="button" className="btn btn-primary w-full flex-col gap-0 leading-tight" onClick={() => send("quickSeries")}>
        <span className="flex items-center gap-2">
          <Lightning size={18} weight="fill" aria-hidden />
          Rozpocznij serię · {QUICK_SERIES_LENGTH} gier
        </span>
        <span className="text-xs font-semibold">Wszyscy od razu</span>
      </button>
    </div>
  );
}

/** Igrzyska: cała grupa Zawodów naraz, więc szeroki kafel nad jej grami. */
function CupTile({ dim, onClick }: { dim: boolean; onClick: () => void }) {
  return (
    <button type="button" data-spot="igrzyska" className={`tile mb-2 flex min-h-16 w-full items-center gap-3 p-3 text-left press`} onClick={onClick}>
      <Medal size={26} className={dim ? "opacity-40" : ""} aria-hidden />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={`text-sm leading-tight font-bold ${dim ? "text-fg-muted" : ""}`}>Igrzyska</span>
        <span className="text-xs text-fg-muted">Wszystkie Zawody w skrócie</span>
      </span>
      <span className="font-mono text-[11px] text-fg-muted tabular-nums">2-{MAX_PLAYERS} os.</span>
    </button>
  );
}

/** Życzenia gości jako kropki przy grach: gra → kto jej chce, z inicjałem takim jak na awatarze (liczonym dla całego pokoju). Kto wyszedł, nie ma kropki, nawet gdy serwer jeszcze trzyma jego życzenie. */
export function wishDots(view: Pick<RoomView, "players" | "wishes">): Record<string, Wish[]> {
  const dots: Record<string, Wish[]> = {};
  const labels = initials(view.players.map((p) => p.nick));
  for (const [i, p] of view.players.entries()) {
    const game = view.wishes[p.id];
    if (game) (dots[game] ??= []).push({ id: p.id, nick: p.nick, label: labels[i], color: p.color });
  }
  return dots;
}

/**
 * Lobby bez wybranej gry: rząd zaokrąglonych kwadratów w kolorach graczy (co najmniej pięć kolumn), kolor zmienia się po dotknięciu własnego,
 * wolne miejsce zaprasza. Gospodarz ma koronę, własny awatar pierścień w swoim kolorze.
 */
function PlayerRow({ view, me, send }: { view: RoomView; me: string; send: Send }) {
  const [editing, setEditing] = useState(false);
  /** Własny awatar: po wyborze koloru paleta znika, więc fokus wraca tutaj. */
  const own = useRef<HTMLButtonElement>(null);
  const [kickId, setKickId] = useState<string | null>(null);
  const { element, invite } = useInvite(view.code);
  const isHost = view.hostId === me;
  const kickTarget = view.players.find((p) => p.id === kickId);
  const free = view.players.length < (view.party?.large ? LARGE_SEATS : MAX_PLAYERS);
  const duels = useDuelScores(view, me);
  const duel = (p: LobbyPlayer) => (p.id === me ? undefined : duels[nickKey(p.nick)]);
  // Kto dołączył przy mnie, wskakuje do rzędu; zastani stoją od razu.
  const fresh = useFresh(view.players.map((p) => p.id));
  // Korona wskakuje u tego, kto przejął rolę po gospodarzu.
  const hosts = useFresh([view.hostId]);

  const cell = "flex min-h-12 w-full min-w-0 flex-col items-center gap-1.5 pt-2 text-center";
  const avatar = "relative grid aspect-square w-full max-w-14 shrink-0 place-items-center rounded-btn";
  return (
    <section>
      <h2 className="sr-only">Gracze</h2>
      {element}
      <ul className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${view.players.length > MAX_PLAYERS ? 5 : Math.max(5, view.players.length + Number(free))}, minmax(0, 1fr))` }} aria-label="Gracze w pokoju">
        {view.players.map((p, i) => {
          const mine = p.id === me;
          const host = p.id === view.hostId;
          const body = (
            <>
              <span className={avatar}>
                <span
                  className={`block size-full overflow-hidden rounded-btn pt-1 transition-[opacity,background-color,box-shadow] duration-180 ${p.connected ? "" : "opacity-40"} ${(mine && editing) || p.id === kickId ? "outline-2 outline-offset-4 outline-fg" : ""}`}
                  // Własny awatar: pierścień w swoim kolorze, oddzielony od kwadratu paskiem tła.
                  style={{ backgroundColor: `color-mix(in srgb, ${p.color} 30%, var(--color-bg))`, boxShadow: mine ? `0 0 0 2px var(--color-bg), 0 0 0 4px ${p.color}` : undefined }}
                  aria-hidden
                >
                  <Bust look={lookOr(p.look, p.nick)} color={p.color} className="size-full" />
                </span>
                {host && (
                  <span className={`absolute -top-2 -right-1 grid size-6 place-items-center rounded-full bg-bg text-gold ${hosts.isNew(p.id) ? "animate-[stone-pop_0.35s_ease-out]" : ""}`}>
                    <Crown size={15} weight="fill" aria-label="Gospodarz" />
                  </span>
                )}
                {isHost && !p.connected && (
                  <span className="absolute -right-1 -bottom-1 grid size-6 place-items-center rounded-full bg-bg">
                    <X size={14} weight="bold" aria-hidden />
                  </span>
                )}
              </span>
              <span className="w-full truncate text-xs leading-tight font-semibold" title={p.nick}>{p.nick}</span>
              {!p.connected && <span className="w-full truncate text-[11px] leading-tight text-fg-muted">rozłączony</span>}
              {p.connected && duel(p) && (
                <span role="img" className="font-mono text-[11px] leading-tight font-semibold tabular-nums" aria-label={`Ty : ${p.nick} ${duel(p)!.mine}:${duel(p)!.theirs}`}>
                  {duel(p)!.mine}:{duel(p)!.theirs}
                </span>
              )}
              {mine && p.connected && (
                <span className="flex items-center gap-1 text-[11px] leading-tight text-fg-muted">
                  ty <PencilSimple size={11} weight="bold" aria-hidden />
                </span>
              )}
            </>
          );
          return (
            <li key={p.id} className={`min-w-0 ${fresh.isNew(p.id) ? "animate-[stone-pop_0.35s_ease-out]" : ""}`}>
              {mine ? (
                <button ref={own} type="button" className={cell} aria-expanded={editing} aria-label={`${p.nick} (ty)${host ? ", gospodarz" : ""}, zmień kolor i postać`} onClick={() => { setEditing(!editing); setKickId(null); }}>
                  {body}
                </button>
              ) : isHost ? (
                <button type="button" className={cell} aria-expanded={p.id === kickId} aria-label={`${p.nick}, wyrzuć z pokoju`} onClick={() => { setKickId(p.id === kickId ? null : p.id); setEditing(false); }}>
                  {body}
                </button>
              ) : (
                <div className={cell}>{body}</div>
              )}
            </li>
          );
        })}
        {free && (
          <li className="min-w-0">
            <button type="button" className={cell} onClick={invite}>
              <span className={`${avatar} border-[1.5px] border-dashed border-line-2 text-fg-muted`}>
                <Plus size={22} aria-hidden />
              </span>
              <span className="w-full truncate text-xs leading-tight font-semibold text-fg-muted">Zaproś</span>
            </button>
          </li>
        )}
      </ul>
      {/* Bilans przychodzi po chwili, więc podpis ma swoje miejsce od razu i nie spycha kafli spod palca. */}
      {view.players.length > 1 && <p className={`mt-1 text-[11px] text-fg-muted ${view.players.some((p) => p.connected && duel(p)) ? "" : "invisible"}`}>Pojedynki · ty pierwszy</p>}
      {editing && <ColorPicker view={view} me={me} send={send} onPicked={() => { setEditing(false); own.current?.focus(); }} />}
      {kickTarget && (
        <div className="mt-2 flex flex-col gap-2 rounded-btn bg-surface p-3">
          {/* Osobna linia: nick to najważniejsza informacja tej decyzji, więc nie może się uciąć. */}
          <p className="text-center text-sm wrap-anywhere">Wyrzucić <b>{kickTarget.nick}</b>?</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setKickId(null)}>Anuluj</button>
            <button
              type="button"
              className="btn btn-ghost text-warning-text"
              onClick={() => {
                send("kick", { id: kickTarget.id });
                setKickId(null);
              }}
            >
              Wyrzuć
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

/** Lista graczy z miejscami, gotowością i wyborem koloru; wspólna dla lobby i ekranu gry. */
/** `duels`: bilans z rywalem po `nickKey` (ekran gry): stoi pod jego awatarem zamiast osobnej pigułki, która nie mieściła się nad tacą (22-12). */
export function Players({ view, me, send, duels = {} }: { view: RoomView; me: string; send: Send; duels?: Record<string, { mine: number; theirs: number }> }) {
  const [editing, setEditing] = useState(false);
  /** Własny awatar: po wyborze koloru paleta znika, więc fokus wraca tutaj. */
  const own = useRef<HTMLButtonElement>(null);
  const isHost = view.hostId === me;
  const def = picked(view);
  if (!def) return <PlayerRow view={view} me={me} send={send} />;
  const watching = view.players.filter((p) => !view.seats.includes(p.id));
  const isReady = (p: LobbyPlayer) => p.ready || p.id === view.hostId;
  // Gotowość zgłaszają tylko goście (tak liczy też StartBar); sam gospodarz nie ma na kogo czekać, więc licznika nie ma.
  const guests = view.seats.map((id) => view.players.find((p) => p.id === id)!).filter((p) => p.id !== view.hostId);
  // Znak gotowości wskakuje tylko u tego, kto zgłosił się przy mnie.
  const fresh = useFresh(guests.filter(isReady).map((p) => p.id));
  const hosts = useFresh([view.hostId]);
  // Grający najpierw, oglądający przygaszeni na końcu rzędu.
  const order = [...view.players].sort((a, b) => Number(!view.seats.includes(a.id)) - Number(!view.seats.includes(b.id)));
  const seatedMe = view.seats.includes(me);
  const duel = (p: LobbyPlayer) => {
    const d = duels[nickKey(p.nick)];
    return d ? `${d.mine}:${d.theirs}` : null;
  };
  const cell = "flex min-h-12 w-full min-w-0 flex-col items-center gap-1.5 pt-2 text-center";
  // Gracze jak w lobby: rząd awatarów zamiast listy wierszy, żeby tryby i start mieściły się na 360×640 (22-10, W09).
  return (
    <section>
      <div className="mb-1 flex items-baseline justify-between">
        <h2 className="label">Gracze</h2>
        {/* Bez podpisu „1:0” pod samym nickiem rywala czytało się na jego korzyść. */}
        {order.some((p) => p.id !== me && duel(p)) && <span className="mr-auto pl-2 text-[11px] text-fg-muted">Pojedynki · ty pierwszy</span>}
        {guests.length > 0 && (
          <span className="text-xs text-fg-muted">
            Gotowi goście <span className="font-mono text-[11px] tabular-nums">{guests.filter(isReady).length}/{guests.length}</span>
          </span>
        )}
      </div>
      <ul className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${view.players.length > MAX_PLAYERS ? 5 : Math.max(5, view.players.length)}, minmax(0, 1fr))` }} aria-label="Gracze przy grze">
        {order.map((p) => {
          const seated = view.seats.includes(p.id);
          const mine = p.id === me;
          const host = p.id === view.hostId;
          // Status jednym słowem pod nickiem; gotowość to znak przy awatarze, gospodarz ma koronę.
          const status = !p.connected ? "rozłączony" : !seated ? "ogląda" : !isReady(p) ? "czeka" : null;
          const body = (
            <>
              <span className={`relative grid aspect-square w-full max-w-14 shrink-0 place-items-center rounded-btn ${seated && !host && p.ready && fresh.isNew(p.id) ? "animate-[dot-hop_0.35s_ease-out]" : ""}`}>
                <span
                  className={`block size-full overflow-hidden rounded-btn pt-1 transition-[opacity,background-color,box-shadow] duration-180 ${p.connected && seated ? "" : "opacity-40"} ${mine && editing ? "outline-2 outline-offset-4 outline-fg" : ""}`}
                  style={{ backgroundColor: `color-mix(in srgb, ${p.color} 30%, var(--color-bg))`, boxShadow: mine ? `0 0 0 2px var(--color-bg), 0 0 0 4px ${p.color}` : undefined }}
                  aria-hidden
                >
                  <Bust look={lookOr(p.look, p.nick)} color={p.color} className="size-full" />
                </span>
                {host && (
                  <span className={`absolute -top-2 -right-1 grid size-6 place-items-center rounded-full bg-bg text-gold ${hosts.isNew(p.id) ? "animate-[stone-pop_0.35s_ease-out]" : ""}`}>
                    <Crown size={15} weight="fill" aria-label="Gospodarz" />
                  </span>
                )}
                {seated && !host && p.ready && (
                  <span className={`absolute -right-1 -bottom-1 grid size-6 place-items-center rounded-full bg-bg ${fresh.isNew(p.id) ? "animate-[stone-pop_0.35s_ease-out]" : ""}`}>
                    <Check size={15} weight="bold" className="text-success" aria-label="gotowe" />
                  </span>
                )}
              </span>
              <span className="w-full truncate text-xs leading-tight font-semibold" title={p.nick}>{p.nick}</span>
              {/* Linia stanu ma stałą wysokość także bez słowa, więc bilanse stoją na jednym poziomie. */}
              <span className="flex h-3.5 w-full items-center justify-center gap-1 text-[11px] leading-tight text-fg-muted">
                {status ? (
                  <span className="truncate">{status}</span>
                ) : (
                  mine && (
                    <>
                      ty <PencilSimple size={11} weight="bold" aria-hidden />
                    </>
                  )
                )}
              </span>
              {!mine && duel(p) && (
                <span role="img" className="font-mono text-[11px] leading-tight font-semibold tabular-nums" aria-label={`Ty : ${p.nick} ${duel(p)}`}>
                  {duel(p)}
                </span>
              )}
            </>
          );
          return (
            <li key={p.id} className="min-w-0">
              {mine ? (
                <button ref={own} type="button" className={cell} aria-expanded={editing} aria-label={`${p.nick} (ty)${host ? ", gospodarz" : ""}, zmień kolor i postać`} onClick={() => setEditing(!editing)}>
                  {body}
                </button>
              ) : isHost ? (
                <button type="button" className={cell} aria-pressed={seated} aria-label={`${p.nick}: ${seated ? "gra" : "ogląda"}`} onClick={() => send("toggleSeat", { id: p.id })}>
                  {body}
                </button>
              ) : (
                <div className={cell}>{body}</div>
              )}
            </li>
          );
        })}
      </ul>
      {editing && (
        <>
          <ColorPicker view={view} me={me} send={send} onPicked={() => { setEditing(false); own.current?.focus(); }} />
          {/* Gospodarz przenosi siebie tutaj: dotknięcie własnego awatara otwiera kolory. */}
          {isHost && (
            <button type="button" className="btn btn-ghost mt-2 w-full" onClick={() => { send("toggleSeat", { id: me }); setEditing(false); }}>
              {seatedMe ? "Przejdź do oglądających" : "Wróć do grających"}
            </button>
          )}
        </>
      )}
      {/* Jedna linia pod rzędem: ile osób gra i (u gospodarza) jak przenieść. Podpowiedź tylko, gdy ktoś ogląda: wtedy przenoszenie ma sens. */}
      {(view.players.length > def.maxPlayers || (isHost && watching.length > 0)) && (
        <p className="mt-1 text-xs text-fg-muted">
          {`${plural(view.seats.length, "osoba gra", "osoby grają", "osób gra")} · ${plural(watching.length, "ogląda", "oglądają", "ogląda")}`}
          {isHost && watching.length > 0 && ". Dotknij gracza, żeby zamienić."}
        </p>
      )}
    </section>
  );
}

/** Dolny pasek: start u gospodarza, gotowość u gościa z miejscem, informacja u oglądających. */
/** `note` to linia nad przyciskiem w tym samym pasku (podsumowanie Turnieju); `aside` stoi obok akcji (ponowne losowanie mini-gry). */
/** `busy`: trwa pokaz „Losuj”, więc zamiast akcji stoi podpis; `idle` zastępuje cały pasek, gdy nic nie wybrano. */
export function StartBar({ view, me, send, note, aside, busy, idle }: { busy?: string; idle?: ReactNode; view: RoomView; me: string; send: Send; note?: ReactNode; aside?: ReactNode }) {
  const isHost = view.hostId === me;
  const def = picked(view);
  const hostNick = view.players.find((p) => p.id === view.hostId)?.nick ?? "gospodarz";
  const guests = view.seats.filter((id) => id !== view.hostId);
  const unready = view.players.filter((p) => guests.includes(p.id) && !p.ready);
  const meSeated = view.seats.includes(me);
  const meReady = !!view.players.find((p) => p.id === me)?.ready;
  const startBlocker = !def
    ? "Dotknij gry, żeby ją wybrać"
    : view.seats.length < def.minPlayers
      ? `Zaznacz ${def.minPlayers} graczy do gry`
      : unready.length > 2
        ? `Czekamy na ${plural(unready.length, "osobę", "osoby", "osób")}`
        : unready.length > 0
          ? `Czekamy na: ${unready.map((p) => p.nick).join(" i ")}`
          : null;
  // Ostatni gość potwierdził przy mnie: „Zagraj” wskakuje w miejsce notki.
  const waited = useRef(false);
  if (unready.length > 0) waited.current = true;
  const complete = isHost && !startBlocker && waited.current;
  useEffect(() => {
    if (complete) navigator.vibrate?.(VIBRATE.ready);
  }, [complete]);
  // Ptaszek w tacy wskakuje tylko po zgłoszeniu na moich oczach, nie po odświeżeniu.
  const unsent = useRef(false);
  if (!meReady) unsent.current = true;
  // Zmiana gry, trybu albo zestawu kasuje moją gotowość; bez słowa wyglądałoby to jak błąd.
  const [again, setAgain] = useState(false);
  const wasReady = useRef(meReady);
  const undone = useRef(false);
  useEffect(() => {
    if (meReady) setAgain(false);
    else if (wasReady.current) setAgain(!undone.current);
    wasReady.current = meReady;
    undone.current = false;
  }, [meReady]);

  if (idle) return <StickyBar className="mt-auto">{idle}</StickyBar>;
  const action = busy ? (
      <TrayNote>{busy}</TrayNote>
    ) : isHost && !startBlocker ? (
      <button type="button" className={`btn btn-primary w-full ${waited.current ? "animate-[stone-pop_0.35s_ease-out]" : ""}`} onClick={() => send("start")}>
        <Play size={20} weight="fill" aria-hidden />
        <span className="truncate">Zagraj: {def!.name}</span>
      </button>
    ) : isHost ? (
      // Zwykły podpis zamiast wyszarzonego przycisku: nie udaje czegoś, co da się nacisnąć.
      <TrayNote>{startBlocker}</TrayNote>
    ) : def && meSeated ? (
      meReady ? (
        // Status i cofnięcie osobno: stan nie udaje przycisku, a napis nie zależy od długości nicku.
        <div className="flex w-full items-center gap-3">
          <p className="flex min-h-12 min-w-0 flex-1 items-center gap-2 px-1 text-sm">
            <Check size={20} weight="bold" className={`shrink-0 text-success ${unsent.current ? "animate-[stone-pop_0.35s_ease-out]" : ""}`} aria-hidden />
            <span className="truncate">Zgłoszone, czekamy na start</span>
          </p>
          <button type="button" className="btn btn-ghost shrink-0" onClick={() => { undone.current = true; send("ready", { ready: false }); }}>
            Cofnij
          </button>
        </div>
      ) : (
        <button type="button" className="btn btn-primary w-full" onClick={() => { navigator.vibrate?.(VIBRATE.ready); send("ready", { ready: true }); }}>
          <HandWaving size={20} weight="fill" aria-hidden />
          <span className="truncate">Zgłaszam gotowość</span>
        </button>
      )
    ) : (
      <TrayNote>
        {def ? "Oglądasz. Czekamy, aż " : "Czekamy, aż "}
        <b>{hostNick}</b>
        {def ? " zacznie" : " wybierze grę"}
      </TrayNote>
    );

  return (
    <StickyBar className="mt-auto">
      {note || (again && meSeated) ? (
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {note}
          {again && meSeated && (
            <p role="status" className="text-center text-sm">
              Wybór się zmienił, potwierdź jeszcze raz.
            </p>
          )}
          <div className="flex items-center gap-2">
            {action}
            {aside}
          </div>
        </div>
      ) : (
        <>
          {action}
          {aside}
        </>
      )}
    </StickyBar>
  );
}

/** To, co gospodarz wybrał do grania: gra albo turniej (wszyscy w pokoju, także solo). */
export function picked(view: RoomView): { name: string; minPlayers: number; maxPlayers: number } | undefined {
  if (view.tournament?.cup) return { name: "Igrzyska", minPlayers: 2, maxPlayers: MAX_PLAYERS };
  if (view.tournament) return { name: "Turniej", minPlayers: 1, maxPlayers: MAX_PLAYERS };
  return view.gameId ? GAMES[view.gameId] : undefined;
}

/** Mini-gry z rejestru (gry solo, minPlayers 1); reszta to gry główne. */
export const MINI_GAMES = MINI_GAME_IDS.map((id) => GAMES[id]);

type Wish = { id: string; nick: string; label: string; color: string };
/** Tyle kółek 20 px mieści się w kaflu 104 px obok ikony; przy większej liczbie dwa i licznik reszty. */
const WISHES_SHOWN = 3;

/** Kółka z inicjałami chętnych; przy większej liczbie dwa i licznik reszty. Nowe wskakuje, więc kafel trzyma je zamontowane także puste. */
export function WishDots({ wishes }: { wishes: Wish[] }) {
  const fresh = useFresh(wishes.map((w) => w.id));
  if (wishes.length === 0) return null;
  const shown = wishes.length > WISHES_SHOWN ? wishes.slice(0, WISHES_SHOWN - 1) : wishes;
  const mark = "grid size-5 place-items-center rounded-full leading-none font-extrabold";
  return (
    <span className="flex" aria-hidden>
      {shown.map((w) => (
        <span key={w.id} className={`${mark} text-bg ${w.label.length > 1 ? "text-[10px]" : "text-[11px]"} ${fresh.isNew(w.id) ? "animate-[stone-pop_0.35s_ease-out]" : ""}`} style={{ backgroundColor: w.color }}>
          {w.label}
        </span>
      ))}
      {wishes.length > shown.length && <span className={`${mark} bg-bg text-[10px] text-fg`}>+{wishes.length - shown.length}</span>}
    </span>
  );
}

/** Życzenia gości w rogu kafla, dla czytników ekranu nicki. */
export function WishMarks({ wishes = [] }: { wishes?: Wish[] }) {
  return (
    <>
      <span className="pointer-events-none absolute top-1.5 right-1.5">
        <WishDots wishes={wishes} />
      </span>
      {wishes.length > 0 && <span className="sr-only">Chcą zagrać: {wishes.map((w) => w.nick).join(", ")}</span>}
    </>
  );
}

/** Zbiór gier (Mini-gry, Turniej): niski kafel w jednej linii, żeby gry główne weszły w pierwszy widok. */
function SetTile({ icon: TileIcon, name, hint, spot, onClick }: { icon: Icon; name: string; hint: string; spot: string; onClick: () => void }) {
  return (
    <button type="button" data-spot={spot} className="tile flex min-h-14 w-full min-w-0 items-center gap-2.5 px-3 py-2 text-left press" onClick={onClick}>
      <TileIcon size={22} className="shrink-0" aria-hidden />
      <span className="flex min-w-0 flex-col">
        <span className="text-sm leading-tight font-bold">{name}</span>
        <span className="text-[11px] leading-tight text-fg-muted">{hint}</span>
      </span>
    </button>
  );
}

/**
 * Kafel gry głównej (DESIGN §3.2): scenka, nazwa i zakres osób na `surface`, bez koloru na grę. Za mało osób przygasza scenkę, ale grę dalej da się wybrać.
 * `picked`: życzenie gościa jako pierścień w jego kolorze i ptaszek.
 */
export function GameTile({ game: g, players, picked, color, wishes, onClick }: { game: { id: string; name: string; minPlayers: number; maxPlayers: number }; players: number; picked?: boolean; color?: string; wishes?: Wish[]; onClick: (tile: HTMLElement) => void }) {
  const missing = g.minPlayers - players;
  return (
    <button
      type="button"
      aria-pressed={picked}
      data-spot={g.id}
      className={`tile relative flex min-h-23 min-w-0 flex-col items-start gap-1 rounded-btn p-2 text-left press`}
      style={picked ? { boxShadow: `inset 0 0 0 2px ${color ?? "var(--color-fg)"}` } : undefined}
      onClick={(e) => onClick(e.currentTarget)}
    >
      <span data-scene className={`block w-full ${missing > 0 ? "opacity-40" : ""}`}>
        <GameScene id={g.id} />
      </span>
      <span className={`text-sm leading-tight font-bold break-words ${missing > 0 ? "text-fg-muted" : ""}`}>{g.name}</span>
      {/* Sam w pokoju tłumaczy to jedno zdanie nad listą, zamiast tego samego podpisu na każdym kaflu. */}
      <span className="mt-auto font-mono text-[11px] text-fg-muted tabular-nums">{missing > 0 && players > 1 ? `brakuje ${missing} ${missing === 1 ? "gracza" : "graczy"}` : seats(g)}</span>
      {picked && (
        <span className="absolute top-1.5 left-1.5 grid size-5 place-items-center rounded-full text-bg" style={{ backgroundColor: color ?? "var(--color-fg)" }} aria-hidden>
          <Check size={12} weight="bold" />
        </span>
      )}
      <WishMarks wishes={wishes} />
    </button>
  );
}

export const ICONS: Record<string, Icon> = {
  "piec-w-rzedzie": GridNine,
  labirynt: Path,
  "kropki-i-kreski": DotsNine,
  statki: Boat,
  chinczyk: DiceFive,
  memory: Cards,
  "kampus-tour": Buildings,
  "panstwa-miasta": GlobeHemisphereEast,
  kalambury: PencilSimple,
  podrobka: Detective,
  "anonimowe-wyznania": Fingerprint,
  "ranking-znajomych": Medal,
  "piec-sekund": Timer,
  "bez-filtra": CardsThree,
  tajniacy: Fingerprint,
  mafia: MoonStars,
  "pod-przykrywka": Sunglasses,
  czolko: DeviceRotate,
  licytacja: Gavel,
  poprawka: CardsThree,
  kapsle: Target,
  minigolf: Golf,
  "wyscig-kurczakow": Bird,
  refleks: Lightning,
  simon: SquaresFour,
  stoper: Timer,
  schulte: NumberSquareOne,
  sudoku: GridFour,
  stroop: Palette,
  liczenie: Calculator,
  kolo: CircleDashed,
  kolor: Eyedropper,
  kropki: DotsNine,
  rok: CalendarBlank,
  srodek: LineSegment,
  stoj: HandPalm,
  sledzenie: CirclesThree,
  kubki: PintGlass,
  wieza: Stack,
  rytm: Metronome,
  inny: MagnifyingGlass,
  obrot: ArrowsClockwise,
  literowka: TextAa,
  mapa: MapTrifold,
  kat: Angle,
  przytrzymaj: HandTap,
  balon: Balloon,
  "w-pamieci": Brain,
  dziesiatki: NumberCircleZero,
  tort: Cake,
  zakupy: ShoppingCart,
  zaslona: EyeSlash,
  nozyczki: Scissors,
  sloik: OrangeSlice,
  klocki: PuzzlePiece,
};

export function seats(g: { minPlayers: number; maxPlayers: number }, limit: number = MAX_PLAYERS) {
  const max = Math.min(g.maxPlayers, limit);
  return g.minPlayers === max ? `${g.minPlayers} os.` : `${g.minPlayers}-${max} os.`;
}

/** Jedno zdanie o grze dla gościa, zanim zgłosi gotowość. */
export const BLURBS: Record<string, string> = {
  "piec-w-rzedzie": "Na zmianę stawiacie kamienie na planszy 15×15, wygrywa pięć w linii.",
  "kropki-i-kreski": "Rysujecie kreski między kropkami, a kto zamknie kwadrat, bierze go i rysuje dalej.",
  labirynt: "W turze idziesz pionkiem albo stawiasz ściankę, wygrywa pierwszy po drugiej stronie.",
  statki: "Rozstawiasz flotę i strzelacie na zmianę, wygrywa ten, kto zatopi wszystko.",
  chinczyk: "Rzucasz kostką i prowadzisz pionki do domku, odsyłając rywali na start.",
  memory: "Odkrywacie po dwie karty, para zostaje u ciebie i daje kolejny ruch.",
  "kampus-tour": "Kupujesz pola kampusu, rozbudowujesz je i zbierasz czynsz, wygrywa najbogatszy.",
  "panstwa-miasta": "Wszyscy naraz piszą słowa na jedną literę, potem głosujecie nad odpowiedziami.",
  kalambury: "Po kolei rysujecie hasło palcem, a reszta zgaduje: im szybciej, tym więcej punktów.",
  poprawka: "Dokładasz kartę pasującą przedmiotem albo symbolem, wygrywa pierwsza pusta ręka.",
  licytacja: "Wszyscy naraz licytują nagrodę zakrytą kartą, a równe karty się znoszą.",
  kapsle: "Strzelacie kapslami jednocześnie w pola z punktami, które co rundę się zmieniają.",
  "wyscig-kurczakow": "Kurczak biegnie sam, ty ładujesz skoki przez rzekę, płotki i walący się most.",
  minigolf: "Każdy trafia do tego samego dołka swoją piłką, wygrywa najmniej uderzeń.",
  sloik: "Upuszczacie te same owoce, każdy do swojego słoika, a dwa jednakowe łączą się w większy.",
  klocki: "Układacie te same klocki, każdy na swojej planszy, a pełny rząd albo kolumna znika.",
  "anonimowe-wyznania": "Odpowiedz w tajemnicy i zgadnij, ile osób przyzna się do tego samego.",
  "ranking-znajomych": "Ułóż podium znajomych i sprawdź, ile miejsc pokrywa się z wyborem stołu.",
  "piec-sekund": "Wymień trzy przykłady w pięć sekund, a kolejna osoba oceni odpowiedź i przejmie turę.",
  "bez-filtra": "Czarny humor czytany na głos: sędzia odkrywa wasze anonimowe odpowiedzi, reszta słucha.",
  podrobka: "Każdy odpowiada na swoje pytanie, ale jedna osoba dostała inne i trzeba ją wskazać.",
  tajniacy: "Po wskazówkach szefa odkryjcie swoich agentów i omińcie zabójcę.",
  mafia: "Mafia nocą usuwa jedną osobę, a miasto w dzień szuka jej w rozmowie i głosuje.",
  "pod-przykrywka": "Większość ma to samo słowo i po skojarzeniach szuka agentów, którzy dostali inne.",
  czolko: "Przykładasz telefon do czoła i zgadujesz hasło, a reszta podpowiada na głos.",
  refleks: "Dotknij pola, gdy zmieni kolor. 12 zmian, liczy się średnia z 11 najlepszych, falstart to 1000 ms.",
  simon: "Powtarzasz coraz dłuższą i szybszą sekwencję 4 kolorów. Liczy się najdłuższa seria.",
  stoper: "Licznik znika po 3 s, a ty zatrzymujesz go równo po 5, 10 i 7 sekundach. Wygrywa najmniejsza średnia odchyłka.",
  sudoku: "Plansza 4×4 do uzupełnienia cyframi 1-4, w każdym wierszu, kolumnie i bloku raz. Liczy się czas, zła cyfra dodaje 5 s.",
  schulte: "Siatka 5×5 z liczbami 1-25, dotykasz po kolei. Liczy się czas, pomyłka dodaje 2 s.",
  stroop: "Nazwa koloru napisana innym kolorem. Wybierasz kolor liter, nie słowo, a przez ostatnie 10 s na odwrót. 30 s.",
  liczenie: "30 s szybkich działań z czterema odpowiedziami. Pomyłka blokuje na sekundę.",
  kolo: "Rysujesz palcem koło, do 10 prób. Liczy się średnia z trzech najlepszych, wynik to procent idealności.",
  kolor: "Widzisz kolor przez 2 s, potem odtwarzasz go suwakami. 5 rund, w dwóch ostatnich widzisz dwa kolory naraz. Wygrywa najmniejszy błąd.",
  kropki: "Kropki migają przez 1,5 s, wpisujesz, ile ich było. 10 rund, wygrywa najmniejsza suma błędów.",
  rok: "Widzisz wydarzenie, ustawiasz jego rok suwakiem. 10 rund, wygrywa najmniejsza suma odchyłek.",
  srodek: "Prosta, łuk albo łamana, dotykasz dokładnie połowy linii. 10 rund, najgorsza odpada, wygrywa najmniejsza suma błędów.",
  stoj: "Zielone pole dotykasz, czerwonego nie wolno. 30 s, tempo rośnie, szybkie trafienie to 2 punkty, błąd zabiera 4.",
  kubki: "Kulka pod jednym z trzech kubków, kubki się tasują. Wskazujesz właściwy, z każdą rundą szybciej. Pierwsza pomyłka kończy.",
  sledzenie: "Kulki lecą po polu, trzy z nich są celami. Widzisz je krótko, potem śledzisz ruch i wskazujesz te trzy.",
  rytm: "Metronom gra 4 uderzenia i cichnie, a ty stukasz dalej 6 razy w tym samym tempie. 3 tempa, wygrywa najmniejsza średnia odchyłka.",
  inny: "Siatka identycznych symboli, jeden różni się obrotem, odcieniem, rozmiarem albo kształtem. 30 s, siatka rośnie, a czasem trafia się mała i łatwa.",
  literowka: "Cztery słowa, jedno z błędem ortograficznym. Dotykasz błędnego, a przez ostatnie 10 s jedynego poprawnego. 30 s, pomyłka zabiera punkt.",
  obrot: "Dwie figury z klocków: ta sama obrócona czy lustrzane odbicie? 30 s, ostatnie 10 s na skos, pomyłka zabiera punkt.",
  mapa: "Nazwa miasta, wskazujesz je na konturze Polski. 10 rund, od dużych miast do mniejszych, wygrywa najmniejsza suma kilometrów.",
  kat: "Kąt miga przez 1,5 s, wpisujesz jego miarę w stopniach. 10 rund, wygrywa najmniejsza suma błędów.",
  przytrzymaj: "Pole świeci się od 1 do 5 s, a ty trzymasz palec tak samo długo. 5 rund, w ostatniej sumujesz dwa błyski, wygrywa najmniejsza suma odchyłek.",
  nozyczki: "Jednym ruchem palca przecinasz kształt na dwie równe części. 5 kształtów, także z dziurą i z dwóch wysp, wygrywa najmniejsza suma błędów.",
  tort: "Okrągły tort dzielisz cięciami na 3 do 7 równych kawałków. 5 tortów, w dwóch jedna porcja ma być podwójna, wygrywa najmniejsza suma błędów.",
  zaslona: "Kulka toczy się ze stałą prędkością i znika za zasłoną. Dotykasz w chwili, gdy powinna dotrzeć do mety. 8 rund, na koniec dwie kulki naraz, wygrywa najmniejsza suma odchyłek.",
  zakupy: "Przez 10 s widzisz listę 10 przedmiotów, potem wskazujesz je na półce z 20, wśród podobnych. Zły przedmiot zabiera punkt, przy remisie wygrywa szybszy.",
  dziesiatki: "Siatka liczb od 1 do 9. Dotykasz dwóch, które razem dają 10, a w ich miejsce wchodzą nowe. 30 s, liczą się pary.",
  "w-pamieci": "Liczba i kolejne działania migają po kolei, wyniku nie widać. Wpisujesz, ile wyszło. Ciąg jest coraz dłuższy, pierwsza pomyłka kończy grę.",
  balon: "Pompujesz balon stuknięciami, każde to punkt. Zgarniasz punkty, kiedy chcesz, ale pęknięty balon daje 0. 10 balonów, liczy się suma.",
  wieza: "Klocek jeździ w poziomie, zatrzymujesz go nad poprzednim. To, co wystaje, zostaje ucięte, a trzy idealne trafienia z rzędu poszerzają klocek. Liczy się wysokość wieży.",
};

/** Mini-gra w kilku słowach do tacy gospodarza: jedna linia bez ucięcia na 360 px, cały opis jest na instrukcji. */
export const TASKS: Record<string, string> = {
  refleks: "Reaguj na 12 zmian koloru",
  simon: "Powtórz ciąg czterech pól",
  stoper: "Zatrzymaj po 5, 10 i 7 s",
  sudoku: "Uzupełnij planszę 4×4",
  schulte: "Znajdź po kolei od 1 do 25",
  stroop: "Wskaż kolor liter, nie słowo",
  liczenie: "Licz szybko przez 30 s",
  kolo: "Narysuj idealne koło",
  kolor: "Odtwórz 5 kolorów z pamięci",
  kropki: "Oszacuj, ile kropek mignęło",
  rok: "Umieść 10 wydarzeń w czasie",
  srodek: "Traf w połowę linii",
  stoj: "Dotykaj zielonych pól",
  kubki: "Pilnuj kubka z kulką",
  sledzenie: "Śledź trzy kulki naraz",
  rytm: "Utrzymaj tempo metronomu",
  inny: "Znajdź symbol, który odstaje",
  literowka: "Znajdź słowo z błędem",
  obrot: "Obrót czy lustro?",
  mapa: "Wskaż miasta na mapie",
  kat: "Oszacuj miarę kąta",
  przytrzymaj: "Trzymaj palec równie długo",
  nozyczki: "Przetnij kształt na pół",
  tort: "Podziel tort po równo",
  zaslona: "Wyczuj, gdzie jest kulka",
  zakupy: "Zapamiętaj listę zakupów",
  dziesiatki: "Łącz pary dające 10",
  "w-pamieci": "Licz w pamięci coraz dłużej",
  balon: "Pompuj, zanim pęknie",
  wieza: "Układaj klocki równo",
};

/** Nazwy kolorów z MAFIA_COLORS (ta sama kolejność), dla czytników ekranu. */
const COLOR_NAMES = ["niebieski", "żółty", "zielony", "fioletowy", "morski", "różowy", "liliowy", "limonkowy", "błękitny", "piaskowy", "pomarańczowy", "srebrny", "miętowy", "oliwkowy", "łososiowy"];

/** Wybór własnego koloru: zajęte przez innych są przygaszone, nieaktywne i podpisane inicjałem właściciela. */
function ColorPicker({ view, me, send, onPicked }: { view: RoomView; me: string; send: Send; onPicked?: () => void }) {
  const self = view.players.find((p) => p.id === me);
  const mine = self?.color;
  const [editor, editLook] = useLookEditor(lookOr(self?.look, self?.nick ?? ""), mine ?? "var(--color-fg-muted)", (look) => {
    saveLook(look);
    send("pickLook", { look });
  });
  const colors = roomColors(view.party?.large);
  const def = picked(view);
  const labels = initials(view.players.map((p) => p.nick));
  return (
    <div className={def ? "mt-1" : "mt-3"}>
      {/* Same próbki, bez podpisu nad nimi (aria-label zostaje): rozwijają się po dotknięciu własnego awatara. */}
      <div className={`grid ${colors.length > MAX_PLAYERS ? "grid-cols-5" : "grid-cols-6"} gap-1 rounded-btn bg-surface p-2`} role="radiogroup" aria-label="Twój kolor" onKeyDown={onRadioKeys}>
        {colors.map((color, i) => {
          const owner = view.players.find((p) => p.color === color);
          const taken = !!owner && owner.id !== me;
          return (
            <button
              key={color}
              type="button"
              role="radio"
              tabIndex={color === mine ? 0 : -1}
              aria-checked={color === mine}
              aria-label={taken ? `${COLOR_NAMES[i]}, zajęty: ${owner.nick}` : COLOR_NAMES[i]}
              disabled={taken}
              className="grid min-h-12 place-items-center"
              onClick={() => {
                send("pickColor", { color });
                onPicked?.();
              }}
            >
              <span
                className="grid aspect-square w-full max-w-12 place-items-center rounded-icon text-xs font-bold text-fg-muted"
                style={{
                  backgroundColor: taken ? `color-mix(in srgb, ${color} 25%, transparent)` : color,
                  boxShadow: color === mine ? "0 0 0 2px var(--color-surface), 0 0 0 4px var(--color-fg)" : undefined,
                }}
              >
                {color === mine && <Check size={18} weight="bold" className="text-bg" aria-hidden />}
                {taken && <span aria-hidden>{labels[view.players.indexOf(owner)]}</span>}
              </span>
            </button>
          );
        })}
      </div>
      {colors.every((c) => c === mine || view.players.some((p) => p.color === c)) && <p className="mt-1 text-center text-sm text-fg-muted">Wszystkie kolory zajęte</p>}
      <button type="button" className="btn btn-ghost mt-2 w-full" onClick={editLook}>
        <SmileySticker size={20} aria-hidden />
        Zmień postać
      </button>
      {editor}
    </div>
  );
}

/**
 * Sam w pokoju kod jest plakatem (DESIGN §3.2): mono 46 px na środku nagłówka, po bokach „Wyjdź” i „Udostępnij”.
 * Dotknięcie kodu kopiuje sam kod, przycisk obok udostępnia link.
 */
function Code({ code, onLeave }: { code: string; onLeave: () => void }) {
  const { element, share, copy } = useShare();

  return (
    <section className="flex flex-col gap-2">
      {element}
      <div className="-mx-2 flex items-center gap-1">
        <button type="button" className="btn-icon" aria-label="Wyjdź" onClick={onLeave}>
          <SignOut size={22} aria-hidden />
        </button>
        <div className="flex min-w-0 flex-1 flex-col items-center">
          <h2 className="text-[11px] font-semibold text-fg-muted">Kod pokoju</h2>
          <button type="button" className="font-mono text-[46px] leading-tight font-bold tracking-[0.06em] tabular-nums" onClick={() => copy(code, "Skopiowano kod pokoju")} aria-label={`Kod pokoju ${code}, kopiuj`}>
            {[...code].map((char, i) => (
              <span key={i} aria-hidden>
                {char}
              </span>
            ))}
          </button>
        </div>
        <button type="button" className="btn-icon" aria-label="Udostępnij link do pokoju" onClick={() => share(roomLink(code), "Skopiowano link do pokoju")}>
          <ShareNetwork size={22} aria-hidden />
        </button>
      </div>
      <p className="text-center text-sm text-fg-muted">Podaj kod znajomym, żeby dołączyli. Dotknij go, żeby skopiować.</p>
    </section>
  );
}

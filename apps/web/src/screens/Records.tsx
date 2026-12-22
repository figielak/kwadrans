import { ArrowLeft, ArrowUp, CaretDown, Crown, Medal, Play, Sparkle, Trophy } from "@phosphor-icons/react";
import { compareRecords, CUP_ID, GAMES, SOLO_GAME_IDS, nickKey, type RecordRow, SOLO, TOURNAMENT_ID } from "@kwadrans/games";
import { type CSSProperties, type KeyboardEvent, type ReactNode, useEffect, useState } from "react";
import { MiniGame } from "../games/MiniGame.tsx";
import { GamePreview, PREVIEWS } from "../games/previews.tsx";
import { fetchRanking, fetchRecords, fetchTopRecord, type RankingRow } from "../net.ts";
import { ICONS } from "./Lobby.tsx";
import { easyLoot, type Entry, gapBetween, recordSections, winPlace, winSummary } from "./records.ts";
import { BADGE_TEXT, type GoalKind, keepUnits, resultModel } from "./results.ts";
import { Profile } from "./Profile.tsx";
import { formatBest, formatGap, formatRecord, formatTie, plural, type Score } from "./format.ts";
import { Screen } from "./ui.tsx";

export { formatBest, formatGap, formatRecord, plural } from "./format.ts";

const orderOf = (gameId: string) => GAMES[gameId].record!;
/** Miejsce wiersza w posortowanej liście; remis = to samo miejsce. */
const placeAt = (gameId: string, rows: RecordRow[], i: number) => rows.findIndex((r) => compareRecords(orderOf(gameId))(r, rows[i]) === 0) + 1;
/** Ranking rekordów jednej gry: czołówka, a gdy mój wiersz jest niżej, dochodzi na końcu z prawdziwym miejscem. */
/** `onNick` (ekran „Rekordy”): nick jest przyciskiem, który otwiera profil. */
/** `only`: tylko te wiersze (krótki ranking po partii), z miejscami liczonymi w całym `rows`. */
/** `fromMatch`: wynik partii nad panelem; gdy to mój rekord, mój wiersz mówi „ten wynik” zamiast powtarzać liczbę. */
export function RecordList({ gameId, rows, me, color, limit = 5, only, fromMatch, onNick }: { gameId: string; rows: RecordRow[]; me: string | null; color?: string; limit?: number; only?: RecordRow[]; fromMatch?: Score; onNick?: (nick: string) => void }) {
  if (rows.length === 0) return <p className="text-sm text-fg-muted">Nikt jeszcze nie grał. Pierwszy wynik będzie rekordem.</p>;
  const mine = me ? rows.findIndex((r) => nickKey(r.nick) === nickKey(me)) : -1;
  const shown = only ? only.map((r) => rows.findIndex((x) => nickKey(x.nick) === nickKey(r.nick))).filter((i) => i >= 0) : rows.slice(0, limit).map((_, i) => i);
  if (!only && mine >= limit) shown.push(mine);
  return (
    <ol className="flex flex-col divide-y divide-line text-sm">
      {shown.map((i) => {
        // Lider (przy remisie kilku) ma koronę i większe pismo.
        const first = placeAt(gameId, rows, i) === 1;
        return (
          <li
            key={rows[i].nick}
            className={`flex items-center gap-3 py-2 ${first ? "text-base font-semibold" : ""}`}
            style={i === mine ? { color } : undefined}
          >
            {first ? (
              <Crown size={20} weight="fill" className="shrink-0 text-gold" aria-label="1. miejsce" />
            ) : (
              <span className={`w-6 font-mono font-semibold tabular-nums ${i === mine ? "" : "text-fg-muted"}`}>{placeAt(gameId, rows, i)}.</span>
            )}
            <NickName nick={rows[i].nick} mine={i === mine} onNick={onNick} spot={`${gameId}:${nickKey(rows[i].nick)}`} />
            {/* Martian Mono jest szeroki: drugie kryterium mniejszym pismem, żeby nick lidera nie znikał na 360 px. */}
            {i === mine && fromMatch && compareRecords(orderOf(gameId))(rows[i], fromMatch) === 0 ? (
              <span className="shrink-0 text-sm">ten wynik</span>
            ) : (
              // Tam, gdzie nick jest przyciskiem, drugie kryterium schodzi pod wynik: nick potrzebuje miejsca na palec.
              <span className={`shrink-0 font-mono tabular-nums ${onNick ? "flex flex-col items-end leading-tight" : ""}`}>
                {formatBest(gameId, rows[i].best)}
                {formatTie(gameId, rows[i].tie) && (
                  <span className="text-xs opacity-60">
                    <span className={onNick ? "sr-only" : ""}> · </span>
                    {formatTie(gameId, rows[i].tie)}
                  </span>
                )}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** Nick w rankingu; z `onNick` to przycisk z polem dotyku 48 px, który otwiera profil. */
/** `inset`: wiersz ma już własny odstęp w pionie, więc przycisk wchodzi w niego, zamiast go powiększać. */
function NickName({ nick, mine, onNick, spot, inset = true }: { nick: string; mine: boolean; spot: string; onNick?: (nick: string) => void; inset?: boolean }) {
  const text = (
    <>
      {nick}
      {mine && " (ty)"}
    </>
  );
  if (!onNick) return <span className="min-w-0 flex-1 truncate">{text}</span>;
  return (
    <button type="button" data-spot={spot} className={`${inset ? "-my-2" : ""} min-h-12 min-w-12 flex-1 truncate text-left`} aria-label={`Profil: ${nick}`} onClick={() => onNick(nick)}>
      {text}
    </button>
  );
}

interface PanelProps {
  gameId: string;
  /** Rekordy sprzed partii (null: nie zdążyły dojść albo strona była odświeżana) i po niej. */
  before: RecordRow[] | null;
  after: RecordRow[];
  nick: string;
  color?: string;
  /** Wynik z tej partii (z drugim kryterium); brak u obserwatora. */
  score?: Score;
  /** Oznaczenie rekordu stoi już przy moim wierszu w bohaterze, więc panel go nie powtarza. */
  badged?: boolean;
  /** Trwa odsłona wyników i panelu jeszcze nie widać: nagroda czeka na jej koniec. */
  hidden?: boolean;
}

/** Cele o własnym postępie stoją w kolorze gracza; brak do kogoś albo do rekordu zwykłym tekstem. */
const OWN_PROGRESS: GoalKind[] = ["new", "first", "promo", "equal"];

/** Po partii: jeden cel (rekord, awans, ile brakuje) i krótki ranking: ja, osoba wyżej i lider. Pełna lista jest na ekranie „Rekordy”. */
export function RecordPanel({ gameId, before, after, nick, color, score, badged = false, hidden = false }: PanelProps) {
  const { badge, goal, rows, celebrate } = resultModel({ before, after, nick, order: orderOf(gameId), score, format: (s) => formatRecord(gameId, s), gap: (g) => formatGap(gameId, g) });

  return (
    <section className="tile flex flex-col gap-3 p-4" aria-live="polite">
      <div className="flex items-center justify-between gap-3">
        <h2 className="label">Rekordy wszech czasów</h2>
        {badge && !badged && (
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap text-success ring-[1.5px] ring-success ring-inset ${badge === "game" ? "animate-[set-glow_0.9s_ease-in-out_4]" : ""}`}
            style={{ "--glow": "var(--color-success)" } as CSSProperties}
          >
            <Sparkle size={14} weight="fill" aria-hidden />
            {BADGE_TEXT[badge]}
          </span>
        )}
      </div>

      {goal && (
        <p
          className={`flex origin-left items-start gap-2 text-lg leading-snug font-semibold ${celebrate && !hidden ? "animate-[record-pop_0.6s_ease-out]" : ""}`}
          style={{ ...(OWN_PROGRESS.includes(goal.kind) && { color }), "--glow": color } as CSSProperties}
        >
          {goal.kind === "lead" && <Crown size={22} weight="fill" className="mt-0.5 shrink-0 text-gold" aria-hidden />}
          {goal.kind === "gap" && <ArrowUp size={20} weight="bold" className="mt-1 shrink-0 text-fg-muted" aria-hidden />}
          {/* Jednostka bywa skrótem z kropką („traf.”), więc bez kropki na końcu zdania. */}
          <span className="min-w-0">{keepUnits(goal.text)}</span>
        </p>
      )}

      <RecordList gameId={gameId} rows={after} me={nick} color={color} only={rows} fromMatch={score} />
    </section>
  );
}

/** Kolor lidera spoza pokoju: wartość `--color-fg` (gry wstawiają kolor gracza do atrybutów SVG, gdzie `var()` nie działa). */
const LEADER_COLOR = "var(--color-fg)";

/** Rekordowa partia gry: ekran końcowy mini-gry z zapisanego stanu lidera, jak po partii solo. */
function TopGame({ gameId, nick, color }: { gameId: string; nick: string; color?: string }) {
  const [top, setTop] = useState<unknown>(undefined);
  useEffect(() => {
    fetchTopRecord(gameId).then(setTop);
  }, [gameId]);
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm text-fg-muted">Rekordowa partia · {nick}</h3>
      {top === undefined || top === false ? (
        <p role="status" className="text-sm text-fg-muted">
          {top === undefined ? "Wczytywanie…" : "Nie udało się wczytać partii."}
        </p>
      ) : top === null ? (
        <p className="text-sm text-fg-muted">Rekord sprzed zapisu partii. Szczegóły pojawią się po następnym rekordzie.</p>
      ) : (
        <MiniGame
          id={gameId}
          view={top}
          me=""
          players={[{ id: SOLO, nick, color: color ?? LEADER_COLOR, connected: true, ready: false }]}
          ranking={[SOLO]}
          onMove={() => {}}
        />
      )}
    </section>
  );
}

/** Wspólny wiersz gęstej listy: ikona, pełna nazwa, pod nią lider i ja. Wspólne `name` robi z wierszy akordeon. */
function Row({ icon, title, side, line, open, onToggle, children }: { icon: ReactNode; title: string; side?: ReactNode; line: ReactNode; open: boolean; onToggle: (open: boolean) => void; children: ReactNode }) {
  return (
    <details name="rekordy" open={open} className="group" onToggle={(e) => onToggle(e.currentTarget.open)}>
      <summary className="flex min-h-15 cursor-pointer list-none items-center gap-3 px-3.5 py-2.5 [&::-webkit-details-marker]:hidden">
        <span className="shrink-0 text-fg-muted" aria-hidden>
          {icon}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5 leading-tight">
          <span className="flex items-baseline justify-between gap-2">
            <span className="min-w-0 font-bold">{title}</span>
            {side}
          </span>
          {/* Lider i ja obok siebie, a gdy się nie mieszczą, jedno pod drugim: ucina się najwyżej nick. */}
          <span className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 text-sm text-fg-muted">{line}</span>
        </span>
        <CaretDown size={14} className="shrink-0 text-fg-muted transition-transform duration-180 group-open:rotate-180" aria-hidden />
      </summary>
      <div className="flex flex-col gap-2 px-3.5 pt-1 pb-3.5">{children}</div>
    </details>
  );
}

/** Odstęp w Martian Mono jest szeroki jak cyfra, więc w gęstej liście jest ciaśniejszy. */
const MONO = "font-mono text-[13px] tabular-nums [word-spacing:-0.35em]";

/** Kto prowadzi i z jakim wynikiem. */
const Leader = ({ nick, value, extra, color }: { nick: string; value: string; extra?: string | null; color?: string }) => (
  <span className="flex max-w-full min-w-0 items-center gap-1.5 text-sm text-fg-muted">
    <Crown size={14} weight="fill" className="shrink-0 text-gold" aria-label="Prowadzi" />
    <span className="truncate" style={{ color }}>
      {nick}
    </span>
    <span className={`shrink-0 text-fg ${MONO}`} style={{ color }}>
      {value}
      {extra && <span className="sr-only"> · {extra}</span>}
    </span>
  </span>
);

/** Moja liczba zawsze z podpisem, żeby nie pomylić jej z wynikiem lidera (L-59). */
const Mine = ({ label, value }: { label: string; value: string }) => (
  <span className="shrink-0">
    {label} <span className={MONO}>{value}</span>
  </span>
);

/** Moje miejsce; bez `of` (ranking wygranych jest ucięty do dziesiątki) sam numer. */
const Place = ({ place, of }: { place: number; of?: number }) => (
  <span role="img" className="shrink-0 font-mono text-xs whitespace-nowrap text-fg-muted tabular-nums [word-spacing:-0.35em]" aria-label={`Twoje miejsce: ${place}.${of ? ` z ${of}` : ""}`}>
    {place}.{of ? ` z ${of}` : " miejsce"}
  </span>
);

/** Start gry z rekordów: skutek stoi w napisie, bo ze strony głównej rusza solo, a gospodarz wybiera grę całemu pokojowi (L-62). */
interface PlayAction {
  label: string;
  hint: string;
  busy: boolean;
  start: (gameId: string) => void;
}

function PlayButton({ id, play }: { id: string; play: PlayAction }) {
  return (
    <button type="button" className="btn btn-ghost min-w-0 flex-1 px-2" disabled={play.busy} onClick={() => play.start(id)}>
      <Play size={18} weight="fill" className="shrink-0" aria-hidden />
      {play.busy ? "Uruchamianie…" : play.label}
      <span className="sr-only">: {GAMES[id].name}</span>
    </button>
  );
}

interface RankingProps {
  game: Entry;
  nick: string | null;
  color?: string;
  /** Rekordowa partia na żądanie (L-61). */
  top: boolean;
  onTop: () => void;
  onNick: (nick: string) => void;
}

/** Treść rozwiniętej gry: ranking i rekordowa partia dopiero po dotknięciu. */
function Ranking({ game: { id, rows, mine }, nick, color, top, onTop, onNick }: RankingProps) {
  return (
    <>
      <RecordList gameId={id} rows={rows} me={nick} color={color} limit={10} onNick={onNick} />
      <button type="button" className="min-h-12 self-start text-sm text-fg-muted underline underline-offset-4" aria-expanded={top} onClick={onTop}>
        {top ? "Ukryj rekordową partię" : "Pokaż rekordową partię"}
      </button>
      {top && <TopGame gameId={id} nick={rows[0].nick} color={mine?.place === 1 ? color : undefined} />}
    </>
  );
}

interface CardProps extends RankingProps {
  open: boolean;
  onToggle: (open: boolean) => void;
  play?: PlayAction;
}

/** Wiersz gry w gęstej liście; rozwinięty zaczyna się od przycisku gry. */
function GameRow({ open, onToggle, play, ...ranking }: CardProps) {
  const { id, rows, mine } = ranking.game;
  const lead = mine?.place === 1;
  const RowIcon = ICONS[id] ?? Play;
  return (
    <Row
      icon={<RowIcon size={22} />}
      title={GAMES[id].name}
      side={mine && !lead && <Place place={mine.place} of={mine.of} />}
      line={
        <>
          <Leader nick={lead ? "Ty" : rows[0].nick} value={formatBest(id, rows[0].best)} extra={formatTie(id, rows[0].tie)} color={lead ? ranking.color : undefined} />
          {lead ? mine.behind ? <Mine label="przewaga" value={formatGap(id, mine.behind)} /> : <span>jedyny wynik</span> : mine && <Mine label="strata" value={formatGap(id, gapBetween(rows[0], mine))} />}
        </>
      }
      open={open}
      onToggle={onToggle}
    >
      {play && (
        <div className="flex">
          <PlayButton id={id} play={play} />
        </div>
      )}
      <Ranking {...ranking} />
    </Row>
  );
}

/** Rekord w zasięgu: większa karta z podglądem, grą na jedno dotknięcie i rankingiem pod drugim przyciskiem (L-60). */
function ReachCard({ open, onToggle, play, ...ranking }: CardProps) {
  const { id, rows, mine } = ranking.game;
  const CardIcon = ICONS[id] ?? Play;
  const panel = `ranking-${id}`;
  return (
    <section className="flex flex-col gap-3 rounded-tile bg-surface p-3.5" aria-label={GAMES[id].name}>
      <div className="flex items-center gap-3">
        {PREVIEWS[id] ? <GamePreview id={id} still on="surface" scale={0.45} className="w-20 shrink-0" /> : <CardIcon size={28} className="shrink-0 text-fg-muted" aria-hidden />}
        <div className="flex min-w-0 flex-1 flex-col gap-1 leading-tight">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="min-w-0 text-lg leading-tight font-bold">{GAMES[id].name}</h3>
            {mine && <Place place={mine.place} of={mine.of} />}
          </div>
          {rows.length > 0 && <Leader nick={rows[0].nick} value={formatBest(id, rows[0].best)} extra={formatTie(id, rows[0].tie)} />}
          <p className="text-sm text-fg-muted">
            {rows.length === 0 ? (
              "Pierwszy wynik będzie rekordem"
            ) : mine ? (
              <>
                Twoja strata <span className={`font-bold text-fg ${MONO}`}>{formatGap(id, gapBetween(rows[0], mine))}</span>
              </>
            ) : easyLoot(ranking.game) ? (
              "Wystarczy jeden poprawny wynik"
            ) : (
              `W rankingu ${plural(rows.length, "osoba", "osoby", "osób")}`
            )}
          </p>
        </div>
      </div>
      {(play || rows.length > 0) && (
        <div className="flex gap-2">
          {play && <PlayButton id={id} play={play} />}
          {rows.length > 0 && (
            <button type="button" className={`btn text-fg-muted ${play ? "shrink-0 px-3" : "btn-ghost flex-1"}`} aria-expanded={open} aria-controls={open ? panel : undefined} onClick={() => onToggle(!open)}>
              Ranking
              <span className="sr-only">: {GAMES[id].name}</span>
              <CaretDown size={14} className={`shrink-0 transition-transform duration-180 ${open ? "rotate-180" : ""}`} aria-hidden />
            </button>
          )}
        </div>
      )}
      {open && (
        <div id={panel} className="flex flex-col gap-2">
          <Ranking {...ranking} />
        </div>
      )}
    </section>
  );
}

/** Ile kafli gier bez wyników widać przed „Pokaż wszystkie”. */
const FRESH_SHOWN = 8;

const TABS = [
  { id: "records", name: "Najlepsze wyniki" },
  { id: "wins", name: "Wygrane partie" },
] as const;

/**
 * Ekran „Rekordy”: zakładka z rekordami mini-gier i zakładka z wygranymi w grach głównych.
 * `onPlay` ma strona główna (gra solo) i gospodarz w pokoju (`inRoom`: wybiera grę i wraca na listę mini-gier).
 */
export function Records({
  nick,
  color,
  dropped = false,
  inRoom = false,
  busy = false,
  onBack,
  onPlay,
}: {
  nick: string | null;
  color?: string;
  /** Otwarte z pokoju: pasek „Łączenie ponownie…” jak na innych ekranach pokoju. */
  dropped?: boolean;
  inRoom?: boolean;
  /** Gra solo właśnie się uruchamia: drugie dotknięcie nie tworzy drugiego pokoju. */
  busy?: boolean;
  onBack: () => void;
  onPlay?: (gameId: string) => void;
}) {
  /** undefined do odpowiedzi serwera, null, gdy nie odpowie. */
  const [records, setRecords] = useState<Record<string, RecordRow[]> | null>();
  const [ranking, setRanking] = useState<Record<string, RankingRow[]> | null>();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("records");
  /** Gry z pokazaną rekordową partią. */
  const [tops, setTops] = useState<string[]>([]);
  /** Otwarty wiersz: zostaje otwarty po powrocie z profilu. */
  const [openId, setOpenId] = useState<string | null>(null);
  const [allFresh, setAllFresh] = useState(false);
  /** Otwarty profil gracza z rankingu; zamknięcie wraca na to samo miejsce listy. */
  const [profile, setProfile] = useState<string | null>(null);
  useEffect(() => {
    fetchRecords().then(setRecords);
    fetchRanking().then(setRanking);
  }, []);

  if (profile) return <Profile nick={profile} me={nick} dropped={dropped} onBack={() => setProfile(null)} />;

  const play: PlayAction | undefined = onPlay && {
    label: inRoom ? "Wybierz dla pokoju" : "Zagraj solo",
    hint: inRoom ? "Dotknij, żeby wybrać grę dla pokoju." : "Dotknij, żeby zagrać solo.",
    busy,
    start: onPlay,
  };
  // Zamykany wiersz nie może zgasić tego, który właśnie otwarto.
  const toggle = (key: string) => (open: boolean) => setOpenId((id) => (open ? key : id === key ? null : id));
  const cardProps = (game: Entry): CardProps => ({
    game,
    nick,
    color,
    play,
    open: openId === game.id,
    onToggle: toggle(game.id),
    top: tops.includes(game.id),
    onTop: () => setTops((t) => (t.includes(game.id) ? t.filter((id) => id !== game.id) : [...t, game.id])),
    onNick: setProfile,
  });
  const section = (title: string, list: Entry[]) =>
    list.length > 0 && (
      <section className="flex flex-col gap-2">
        <SectionTitle title={title} count={list.length} />
        <ul className="flex flex-col divide-y divide-line rounded-tile bg-surface">
          {list.map((g) => (
            <li key={g.id}>
              <GameRow {...cardProps(g)} />
            </li>
          ))}
        </ul>
      </section>
    );

  const switchTab = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const next = tab === "records" ? "wins" : "records";
    setTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  const shelf = records && recordSections(records, nick);
  const freshShown = shelf && (allFresh ? shelf.fresh : shelf.fresh.slice(0, FRESH_SHOWN));

  return (
    <Screen name="records" dropped={dropped}>
      <button type="button" className="-ml-2 flex min-h-12 items-center gap-1.5 self-start px-2 text-sm text-fg-muted" onClick={onBack}>
        <ArrowLeft size={16} weight="bold" aria-hidden />
        Wróć
      </button>
      <h1 className="screen-title">Rekordy</h1>

      <div role="tablist" aria-label="Rekordy" className="grid grid-cols-2 gap-1 rounded-btn bg-surface p-1" onKeyDown={switchTab}>
        {TABS.map((t) => (
          <button
            key={t.id}
            id={`tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls={tab === t.id ? "tab-panel" : undefined}
            tabIndex={tab === t.id ? 0 : -1}
            className={`min-h-12 rounded-chip px-2 text-sm font-semibold ${tab === t.id ? "bg-raised text-fg" : "text-fg-muted"}`}
            onClick={() => setTab(t.id)}
          >
            {t.name}
          </button>
        ))}
      </div>

      <div id="tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="flex flex-col gap-4">
        {tab === "wins" ? (
          <Wins ranking={ranking} me={nick} color={color} openId={openId} toggle={toggle} onNick={setProfile} />
        ) : !shelf || !freshShown ? (
          <Waiting error={records === null && "Nie udało się wczytać rekordów. Spróbuj za chwilę."} />
        ) : (
          <>
            {shelf.played > 0 ? (
              <dl className="flex flex-wrap gap-x-6 gap-y-1">
                {[
                  { label: "Zagrane gry", value: shelf.played, of: SOLO_GAME_IDS.length },
                  { label: "Prowadzisz w", value: shelf.led.length },
                ].map((item) => (
                  <div key={item.label} className="flex items-baseline gap-2">
                    <dt className="label">{item.label}</dt>
                    <dd className="font-mono text-base font-bold tabular-nums">
                      {item.value}
                      {item.of && <span className="text-xs font-normal text-fg-muted"> z {item.of}</span>}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="text-sm text-fg-muted">{nick ? "Nie masz jeszcze żadnego wyniku. Zagraj w mini-grę, a trafisz do rankingu." : "Wpisz nick na stronie głównej, żeby zobaczyć swoje miejsca."}</p>
            )}

            {shelf.reach.length > 0 && (
              <section className="flex flex-col gap-2">
                <SectionTitle title={shelf.reach[0].mine ? "W zasięgu" : shelf.reach[0].rows.length > 0 ? "Dobre na początek" : "Pierwszy rekord"} />
                {shelf.reach.map((g) => (
                  <ReachCard key={g.id} {...cardProps(g)} />
                ))}
              </section>
            )}

            {section("Twoje rekordy", shelf.led)}
            {section("Dalej do pobicia", shelf.toBeat)}
            {section(nick ? "Bez twojego wyniku" : "Wszystkie rekordy", shelf.without)}

            {shelf.fresh.length > 0 && (
              <section className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-3">
                  <SectionTitle title="Nikt jeszcze nie grał" count={shelf.fresh.length} />
                  {shelf.fresh.length > FRESH_SHOWN && (
                    <ShowAll open={allFresh} controls="bez-wynikow" what="gry, w które nikt jeszcze nie grał" onClick={() => setAllFresh(!allFresh)} />
                  )}
                </div>
                {play && <p className="text-sm text-fg-muted">{play.busy ? "Uruchamianie…" : play.hint}</p>}
                <ul id="bez-wynikow" className="grid grid-cols-4 gap-2">
                  {freshShown.map(({ id }) => {
                    const GameIcon = ICONS[id] ?? Play;
                    const Tile = play ? "button" : "div";
                    return (
                      <li key={id}>
                        <Tile
                          {...(play && { type: "button", disabled: play.busy, onClick: () => play.start(id) })}
                          className={`flex h-full min-h-16 w-full flex-col items-center justify-center gap-1 rounded-btn bg-surface px-1 py-2 text-center text-xs leading-tight text-fg-muted ${play ? "press disabled:opacity-40" : ""}`}
                        >
                          <GameIcon size={20} aria-hidden />
                          {GAMES[id].name}
                        </Tile>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </Screen>
  );
}

/** „Pokaż wszystkie” przy nagłówku długiej listy (Rekordy, Profil); czytnik słyszy, której listy dotyczy. */
export const ShowAll = ({ open, controls, what, onClick }: { open: boolean; controls: string; what: string; onClick: () => void }) => (
  <button type="button" className="-mr-2 min-h-12 min-w-12 px-2 text-sm text-fg-muted underline underline-offset-4" aria-expanded={open} aria-controls={controls} onClick={onClick}>
    {open ? "Zwiń" : "Pokaż wszystkie"}
    <span className="sr-only">: {what}</span>
  </button>
);

const SectionTitle = ({ title, count }: { title: string; count?: number }) => (
  <h2 className="section-title">
    {title} {count !== undefined && <span className="font-mono text-sm font-normal text-fg-muted tabular-nums">{count}</span>}
  </h2>
);

const Waiting = ({ error }: { error: string | false }) => (
  <p role="status" className="text-fg-muted" aria-busy={!error}>
    {error || "Wczytywanie…"}
  </p>
);

interface WinsProps {
  ranking: Record<string, RankingRow[]> | null | undefined;
  me: string | null;
  color?: string;
  openId: string | null;
  toggle: (key: string) => (open: boolean) => void;
  onNick: (nick: string) => void;
}

/** Wygrane w grach głównych, Turnieju i Igrzyskach: gra zwinięta do lidera i mojego bilansu, rozwinięta pokazuje cały ranking (L-58). */
function Wins({ ranking, me, color, openId, toggle, onNick }: WinsProps) {
  // Turniej nie jest grą z rejestru, ale ma własny ranking.
  const title = (id: string) => (id === TOURNAMENT_ID ? "Turniej" : id === CUP_ID ? "Igrzyska" : GAMES[id]?.minPlayers > 1 ? GAMES[id].name : undefined);
  const key = me && nickKey(me);
  if (!ranking) return <Waiting error={ranking === null && "Nie udało się wczytać rankingu. Spróbuj za chwilę."} />;
  const games = Object.entries(ranking).filter(([id, rows]) => title(id) && rows.length > 0);
  if (games.length === 0) return <p className="text-sm text-fg-muted">Nikt jeszcze nie wygrał partii. Ranking ruszy po pierwszej skończonej grze w pokoju.</p>;
  return (
    <>
      <p className="text-sm text-fg-muted">Liczby to wygrane z rozegranych partii.</p>
      <ul className="flex flex-col divide-y divide-line rounded-tile bg-surface">
        {games.map(([id, rows]) => {
          const { leaders, best, mine, missing } = winSummary(rows, me);
          const RowIcon = id === TOURNAMENT_ID ? Trophy : id === CUP_ID ? Medal : (ICONS[id] ?? Play);
          const lead = mine?.place === 1;
          return (
            <li key={id}>
              <Row
                icon={<RowIcon size={22} />}
                title={title(id)!}
                side={mine && !lead && <Place place={mine.place} />}
                line={
                  <>
                    <Leader nick={leaders} value={`${best.wins} z ${best.played}`} color={lead ? color : undefined} />
                    {mine ? !lead && <Mine label="ty" value={`${mine.wins} z ${mine.played}`} /> : missing && <span>{missing}</span>}
                  </>
                }
                open={openId === `wygrane:${id}`}
                onToggle={toggle(`wygrane:${id}`)}
              >
                <ol className="flex flex-col divide-y divide-line text-sm">
                  {rows.map((r) => {
                    const place = winPlace(rows, r);
                    const own = nickKey(r.nick) === key;
                    return (
                      <li key={r.nick} className={`flex min-h-12 items-center gap-3 ${own ? "font-bold" : ""}`} style={own ? { color } : undefined}>
                        <span className={`flex w-6 font-mono tabular-nums ${own ? "" : "text-fg-muted"}`}>
                          {place === 1 ? <Crown size={14} weight="fill" className="text-gold" aria-label="1. miejsce" /> : `${place}.`}
                        </span>
                        <NickName nick={r.nick} mine={own} onNick={onNick} spot={`wygrane:${id}:${nickKey(r.nick)}`} inset={false} />
                        <span role="img" className="font-mono tabular-nums" aria-label={`${r.wins} wygranych z ${r.played} partii`}>
                          {r.wins} z {r.played}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </Row>
            </li>
          );
        })}
      </ul>
    </>
  );
}

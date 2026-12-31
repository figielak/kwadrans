import { lookOr, PARTY_PLAY_POINTS, PARTY_WIN_BONUS, type PartyRoom, type PartySummary, type PartyTvRow, type PartyTvView } from "@kwadrans/games";
import { useAwake } from "./awake.ts";
import { ArrowUp, GameController, Trophy, WifiSlash } from "@phosphor-icons/react";
import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { askTv, fetchTvSummary } from "../net.ts";
import { usePoll } from "../party.ts";
import { Confetti } from "./Confetti.tsx";
import { plural } from "./format.ts";
import { tableState } from "./hall.ts";
import { calm, ease } from "./motion.ts";
import { championLine, playedName, totals } from "./partySummary.ts";
import { Bust } from "./Bust.tsx";
import { Podium, Titles, useSummary } from "./Podium.tsx";
import { qrMatrix } from "./qr.ts";
import { GameScene } from "./scenes.tsx";
import { partyLink } from "./share.tsx";
import { ago, holdMs, nextShow, shortStatus, takeView, TV_START, type TvLayout, tvLayout, tvPages, type TvShow } from "./tv.ts";
import { Glow } from "./ui.tsx";

const SHOW_MS = 4500;
/** Tyle gaśnie ogłoszenie (`duration-200`), zanim ruszy tablica. */
const FADE_MS = 200;
/** Mistrz wpada, gdy jego słupek na podium już stoi (0,24 s czekania i 0,6 s wzrostu). */
const CHAMPION_MS = 850;
const PAGE_MS = 12_000;
/** Wolniej niż w telefonie: droga na telewizorze jest dłuższa, a patrzy się z daleka. */
const GLIDE_MS = 600;
const HEADING = "text-2xl leading-8 font-extrabold tracking-[-0.02em]";
/** Mała impreza ma wyższe wiersze zamiast pustego dołu ekranu. */
const ROOMY = 6;
const rowHeight = (rows: number) => `${rows <= ROOMY ? Math.min(7, 30 / rows) : 2.8}rem`;
const COLS = { 1: "", 2: "grid-cols-2", 3: "grid-cols-3" };

/**
 * Ekran imprezy na telewizor (`/impreza/KOD`): tylko do odczytu, poziomo, czytelny z 3 m. Cały układ skaluje się z ekranem
 * (rem liczony z szerokości i wysokości), więc 1280×720 i 1920×1080 wyglądają tak samo i nic się nie przewija.
 */
export function ImprezaTv({ code }: { code: string }) {
  const [ended, setEnded] = useState(false);
  const [missing, setMissing] = useState(false);
  const { view: latest, silent } = usePoll<PartyTvView>(code, () => askTv(code), (why) => (why === "ended" ? setEnded(true) : setMissing(true)));
  const view = useHeld(latest);
  const { show, leaving, board } = useShows(view);
  useAwake();
  useEffect(() => {
    const root = document.documentElement;
    root.style.fontSize = "min(1.25vw, 2.222vh)";
    document.title = "Impreza · Kwadrans";
    return () => void (root.style.fontSize = "");
  }, []);
  if (missing) return <Message>Nie ma imprezy o kodzie {code}.</Message>;
  if (ended) return <TvSummary code={code} />;
  if (!view) return <Message>Łączenie…</Message>;
  return <TvScreen view={view} board={board ?? view} silent={silent} show={show} leaving={leaving} />;
}

/** Ostatni widok, który wolno już pokazać (`holdMs`); do tego czasu stoi poprzedni. */
function useHeld(latest: PartyTvView | null) {
  const [shown, setShown] = useState<PartyTvView | null>(null);
  const wait = latest && latest !== shown ? holdMs(shown, latest) : 0;
  if (latest && latest !== shown && !wait) setShown(latest);
  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setShown(latest), wait);
    return () => clearTimeout(timer);
  }, [latest, wait]);
  return shown;
}

/** Ogłoszenia po kolei, każde przez `SHOW_MS`. Stan zmienia się jeszcze w renderze, żeby tablica nie mignęła nowym wynikiem przed ogłoszeniem. */
function useShows(view: PartyTvView | null) {
  const [state, setState] = useState(TV_START);
  if (view && view !== state.view) setState(takeView(state, view));
  const show = state.queue[0] ?? null;
  const { board, leaving } = state;
  useEffect(() => {
    if (!show) return;
    const timer = setTimeout(() => setState(nextShow), leaving ? FADE_MS : SHOW_MS);
    return () => clearTimeout(timer);
  }, [show, leaving]);
  return { show, leaving, board };
}

const Frame = ({ children }: { children: ReactNode }) => (
  <main className="flex h-[100dvh] flex-col gap-5 overflow-hidden p-8 text-xl">
    <Glow />
    {children}
  </main>
);
const Message = ({ children }: { children: ReactNode }) => (
  <main className="grid h-[100dvh] place-items-center p-8 text-center text-3xl font-bold" role="status">
    <Glow />
    <p>{children}</p>
  </main>
);

/** `board`: widok dla punktów, historii i par; w czasie ogłoszenia jeszcze sprzed wyniku. Stoły i osoby są zawsze bieżące. */
export function TvScreen({ view, board = view, silent, show, leaving = false }: { view: PartyTvView; board?: PartyTvView; silent: boolean; show: TvShow | null; leaving?: boolean }) {
  const layout = tvLayout(view.tables.length);
  const played = board.last.length > 0;
  const empty = view.tables.length === 0;
  const tables = useGlide<HTMLUListElement>(`${layout.cols} ${layout.tile}`);
  return (
    <Frame>
      <header className="flex items-center justify-between gap-8">
        <div className="min-w-0">
          <h1 className="truncate text-5xl leading-tight font-extrabold tracking-[-0.03em]">{view.name || "Impreza"}</h1>
          <p className="text-fg-muted">
            {plural(view.people, "osoba", "osoby", "osób")} · {plural(board.matches, "partia", "partie", "partii")}
          </p>
        </div>
        {silent && (
          <p role="status" className="flex items-center gap-3 rounded-chip bg-raised px-5 py-3">
            <WifiSlash size="1.5em" className="text-accent" aria-hidden />
            Łączenie ponownie…
          </p>
        )}
        <div className={`shrink-0 items-center gap-6 text-right ${played && !empty ? "flex" : "hidden"}`}>
          <p className="leading-tight text-fg-muted">
            Dołącz telefonem
            <span className="block font-bold text-fg">{location.host}</span>
          </p>
          <p className="font-mono text-7xl leading-none font-bold tracking-[0.06em] text-accent tabular-nums" aria-label={`Kod imprezy ${view.code}`}>{view.code}</p>
          <Qr code={view.code} className="-my-3 size-[7.25rem]" />
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[1.65fr_1fr] gap-10">
        <div className="flex min-h-0 min-w-0 flex-col gap-6">
          <section className="flex min-h-0 flex-1 flex-col gap-3" aria-labelledby="tv-tables">
            <h2 id="tv-tables" className={HEADING}>{empty ? "Jak zagrać" : "Stoły"}</h2>
            {empty ? (
              <Join code={view.code} rows={5} />
            ) : (
              <ul ref={tables} className={`relative grid min-h-0 flex-1 auto-rows-[minmax(0,15rem)] content-start gap-3 ${COLS[layout.cols]}`}>
                {view.tables.map((table) => <TvTable key={table.code} table={table} layout={layout} />)}
              </ul>
            )}
          </section>
          {!played && !empty && (
            <div className="flex shrink-0" style={{ height: `${2.75 + layout.rows * 3.6}rem` }}>
              <Join code={view.code} rows={layout.rows} />
            </div>
          )}
          {played && (
            <div className="grid shrink-0 grid-cols-2 gap-10">
              <History results={board.last.slice(0, layout.rows)} />
              <Duels duels={board.duels.slice(0, layout.rows)} />
            </div>
          )}
        </div>
        {board.matches ? <Standings rows={board.standings} /> : <Guests rows={view.standings} tables={view.tables} />}
      </div>

      {show && (
        <div className={`fixed inset-0 z-10 grid place-items-center bg-bg/80 p-16 transition-opacity duration-200 ease-settle starting:opacity-0 ${leaving ? "opacity-0" : ""}`} role="status">
          <div key={show.id} className={`flex max-w-full animate-[card-in_0.35s_ease-out] flex-col items-center gap-3 rounded-sheet bg-raised px-16 py-12 text-center transition-transform duration-200 ease-settle ${leaving ? "scale-97" : ""}`}>
            <Trophy size="4rem" weight="fill" className="text-accent" aria-hidden />
            <p className="text-6xl leading-tight font-extrabold tracking-[-0.03em] wrap-anywhere">{show.title}</p>
            <p className="text-3xl text-fg-muted">{show.sub}</p>
            {show.leader && <p className="text-3xl font-bold text-accent">Na prowadzeniu: {show.leader}</p>}
          </div>
        </div>
      )}
    </Frame>
  );
}

/** Jak wejść: zanim padnie pierwszy wynik albo gdy nikt nie siedzi przy stole. `rows` to miejsce, jakie zostawiły stoły. */
function Join({ code, rows }: { code: string; rows: number }) {
  const large = rows > 3;
  return (
    <div className={`flex min-h-0 flex-1 items-center justify-between gap-8 rounded-tile bg-surface px-8 ${large ? "py-6 text-2xl" : "py-3 text-xl"}`}>
      <div className="flex min-w-0 flex-1 flex-col gap-2 leading-snug">
        <p className="text-balance text-fg-muted">
          Zeskanuj kod albo wejdź na <b className="wrap-anywhere text-fg">{location.host}</b> i wpisz
        </p>
        <p className={`font-mono leading-none font-bold tracking-[0.06em] text-accent tabular-nums ${large ? "text-8xl" : rows === 3 ? "text-7xl" : "text-6xl"}`} aria-label={`Kod imprezy ${code}`}>{code}</p>
        {rows > 2 && (
          <p className="text-balance text-fg-muted">
            Partia to {PARTY_PLAY_POINTS} pkt, wygrana {PARTY_PLAY_POINTS + PARTY_WIN_BONUS} pkt
          </p>
        )}
      </div>
      <Qr code={code} className={large ? "size-[16.5rem]" : rows === 3 ? "size-[11.5rem]" : "size-[8.4rem]"} />
    </div>
  );
}

/** Link do imprezy dla aparatu telefonu. Ciemne pola na jasnym tle z marginesem czterech pól: odwrócony kod część aparatów pomija. */
function Qr({ code, className }: { code: string; className: string }) {
  const grid = useMemo(() => qrMatrix(partyLink(code).url), [code]);
  if (!grid) return null;
  const size = grid.length + 8;
  return (
    <svg viewBox={`-4 -4 ${size} ${size}`} className={`shrink-0 rounded-chip bg-fg text-bg ${className}`} shapeRendering="crispEdges" role="img" aria-label="Kod QR z linkiem do imprezy">
      <path fill="currentColor" d={grid.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : ""))).join("")} />
    </svg>
  );
}

/** Trwająca partia stoi na jaśniejszym kaflu z czasem w akcencie, stół w lobby na ciemniejszym. */
function TvTable({ table, layout: { tile } }: { table: PartyRoom; layout: TvLayout }) {
  const { title, note } = tableState(table);
  const playing = table.phase === "playing";
  // Przy wielu stołach nicki są ważniejsze niż czas i wolne miejsca, a na wszystko nie ma miejsca; trwającą partię wyróżnia kolor.
  const small = tile === "dense" || tile === "line";
  const name = <span className={`truncate font-bold ${tile === "big" ? "text-3xl leading-tight" : "text-xl leading-snug"} ${!table.gameId ? "text-fg-muted" : small && playing ? "text-accent" : ""}`}>{title}</span>;
  const status = (text: string) => <span className={`shrink-0 leading-snug ${tile === "big" ? "text-xl" : "text-lg"} ${playing ? "font-semibold text-accent" : "text-fg-muted"}`}>{text}</span>;
  const scene = (width: string) =>
    table.gameId ? (
      <GameScene id={table.gameId} className={`${width} shrink-0`} />
    ) : (
      <span className={`grid aspect-[8/5] shrink-0 place-items-center rounded-card bg-bg text-fg-muted ${width}`} aria-hidden>
        <GameController size="2.5rem" />
      </span>
    );
  const beside = tile === "big" || tile === "row";
  return (
    <li data-row={table.code} className={`flex min-w-0 overflow-hidden rounded-tile ${playing ? "bg-raised" : "bg-surface"} ${beside ? `items-center px-4 ${tile === "big" ? "gap-6 py-3" : "gap-4 py-2"}` : `flex-col justify-center px-4 ${small ? "py-1.5" : "gap-1 py-2.5"}`}`}>
      {beside && scene(tile === "big" ? "w-44" : "w-28")}
      {beside ? (
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          {name}
          <Players table={table} lines={tile === "big" ? 1 : 2} big={tile === "big"} />
          {status(note)}
        </div>
      ) : (
        name
      )}
      {tile === "stack" && (
        <>
          <div className="flex items-center gap-3">
            {scene("w-16")}
            {status(playing ? note : shortStatus(table))}
          </div>
          <Players table={table} lines={2} />
        </>
      )}
      {tile === "text" && (
        <>
          <Players table={table} lines={2} />
          {status(note)}
        </>
      )}
      {small && <Players table={table} lines={tile === "dense" ? 2 : 1} />}
    </li>
  );
}

/** Nicki z kolorem z pokoju; rozłączona osoba ma samą obwódkę, jak na sali. */
function Players({ table, lines, big = false }: { table: PartyRoom; lines: 1 | 2; big?: boolean }) {
  return (
    <span className={`min-w-0 leading-snug ${big ? "text-xl" : "text-lg"} ${lines === 1 ? "truncate" : "line-clamp-2"}`}>
      {table.players.map((p) => (
        <span key={p.nick} className={`mr-3 whitespace-nowrap ${p.connected ? "" : "text-fg-muted"}`}>
          <span className="mr-1.5 inline-block size-3 rounded-full border-2" style={{ borderColor: p.color, backgroundColor: p.connected ? p.color : undefined }} aria-hidden />
          {p.nick}
        </span>
      )).flatMap((player, i) => (i ? [" ", player] : [player]))}
    </span>
  );
}

function History({ results }: { results: PartyTvView["last"] }) {
  return (
    <section className="flex min-w-0 flex-col gap-3" aria-labelledby="tv-history">
      <h2 id="tv-history" className={HEADING}>Historia</h2>
      <ol className="flex flex-col gap-3 text-lg leading-snug">
        {results.map(({ id, gameId, agoMs, players }) => {
          const tie = players.every((row) => row.place === 1);
          return (
            <li key={id} className="min-w-0">
              <p className="flex items-baseline justify-between gap-3">
                <b className="truncate">{playedName(gameId)}</b>
                <span className="shrink-0 text-fg-muted">{ago(agoMs)}</span>
              </p>
              <p className="truncate text-fg-muted">
                {tie && "Remis: "}
                {players.map((row) => (
                  <span key={row.nick} className={`mr-3 ${row.place === 1 && !tie ? "font-semibold text-fg" : ""}`}>
                    {row.nick} <span className="tabular-nums">+{row.points}</span>{" "}
                  </span>
                ))}
              </p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Duels({ duels }: { duels: PartyTvView["duels"] }) {
  return (
    <section className="flex min-w-0 flex-col gap-3" aria-labelledby="tv-duels">
      <h2 id="tv-duels" className={HEADING}>Kto z kim</h2>
      <ol className="flex flex-col gap-3">
        {duels.map(({ nicks: [a, b], wins }) => (
          <li key={`${a} ${b}`} className="grid h-[3.1rem] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 text-xl">
            <span className={`truncate text-right ${wins[0] > wins[1] ? "font-bold" : ""}`}>{a}</span>
            <span className="rounded-chip bg-surface px-3 py-1.5 font-mono text-2xl leading-tight font-bold tabular-nums">
              {wins[0]}:{wins[1]}
            </span>
            <span className={`truncate ${wins[0] > wins[1] ? "text-fg-muted" : ""}`}>{b}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Przed pierwszą partią miejsca z zerem nic nie mówią: zamiast nich widać, kto gdzie siedzi. */
function Guests({ rows, tables }: { rows: PartyTvRow[]; tables: PartyRoom[] }) {
  const many = rows.length > 10;
  const list = useGlide<HTMLUListElement>(many ? "2" : "1");
  return (
    <section className="flex min-h-0 min-w-0 flex-col gap-3" aria-labelledby="tv-guests">
      <h2 id="tv-guests" className={HEADING}>Na imprezie</h2>
      <ul ref={list} className={`relative grid rounded-tile bg-surface px-6 py-2 ${many ? "grid-cols-2 gap-x-6 text-xl leading-snug" : rows.length <= ROOMY ? "text-4xl" : "text-2xl"}`}>
        {rows.map((row) => {
          const table = tables.find((t) => t.players.some((p) => p.nick === row.nick));
          const color = table?.players.find((p) => p.nick === row.nick)?.color;
          return (
            <li key={row.id} data-row={row.id} className="flex items-center gap-3" style={{ height: many ? "2rem" : rowHeight(rows.length) }}>
              <span className="size-3 shrink-0 rounded-full border-2 border-line-2" style={color ? { borderColor: color, backgroundColor: color } : undefined} aria-hidden />
              <span className={`min-w-0 flex-1 truncate ${table ? "" : "text-fg-muted"}`}>{row.nick}</span>
              {!many && <span className="shrink-0 text-lg text-fg-muted">{table ? (table.gameId ? tableState(table).title : "przy stole") : "bez stołu"}</span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Standings({ rows }: { rows: PartyTvRow[] }) {
  const { fixed, pages } = tvPages(rows);
  const [turn, setTurn] = useState(0);
  const several = pages.length > 1;
  useEffect(() => {
    if (!several) return;
    const timer = setInterval(() => setTurn((n) => n + 1), PAGE_MS);
    return () => clearInterval(timer);
  }, [several]);
  const page = pages.length ? turn % pages.length : 0;
  const list = useGlide<HTMLOListElement>();
  const from = fixed.length + page * fixed.length + 1;
  return (
    <section className="flex min-h-0 min-w-0 flex-col gap-3" aria-labelledby="tv-points">
      <h2 id="tv-points" className={HEADING}>Punkty</h2>
      <ol ref={list} className="relative flex min-h-0 flex-col rounded-tile bg-surface px-6 py-2">
        {fixed.map((row) => <Row key={row.id} row={row} of={rows.length} />)}
        {pages.length > 0 && (
          <li className="my-1 flex h-8 shrink-0 items-center gap-4 text-lg text-fg-muted">
            <span className="h-px flex-1 bg-line" aria-hidden />
            {from === rows.length ? from : `${from}-${from + pages[page].length - 1}`} z {rows.length}
            <span className="h-px flex-1 bg-line" aria-hidden />
          </li>
        )}
        {pages[page]?.map((row) => <Row key={row.id} row={row} of={rows.length} />)}
      </ol>
    </section>
  );
}

function Row({ row, of }: { row: PartyTvRow; of: number }) {
  const climb = row.was - row.place;
  return (
    <li data-row={row.id} style={{ height: rowHeight(of) }} className={`flex shrink-0 items-center gap-4 ${of <= ROOMY ? "text-4xl" : "text-2xl"} ${row.place === 1 && row.points ? "font-extrabold text-accent" : ""}`}>
      <span className="w-10 shrink-0 font-mono text-xl font-normal text-fg-muted tabular-nums">{row.place}.</span>
      {of <= ROOMY && <Bust look={lookOr(row.look, row.nick)} color={row.place === 1 && row.points ? "var(--color-accent)" : "var(--color-fg-muted)"} className="-mx-3 h-[90%] w-auto shrink-0 self-end" />}
      <span className={`min-w-0 flex-1 truncate ${of <= ROOMY ? "text-3xl" : ""}`}>{row.nick}</span>
      {climb > 0 && (
        <span className="flex shrink-0 items-center gap-1 text-xl font-bold text-success" role="img" aria-label={`awans o ${climb}`}>
          <ArrowUp size="1em" weight="bold" aria-hidden />
          {climb}
        </span>
      )}
      <span className="min-w-12 shrink-0 text-right font-mono font-bold tabular-nums">{row.points}</span>
    </li>
  );
}

/**
 * Element z `data-row` przejeżdża na nowe miejsce listy (`relative`), a nowy pojawia się z przezroczystości; pierwszy widok stoi od razu.
 * Zmiana `layout` (inny rodzaj kafla, inna liczba kolumn) przestawia wszystko bez przejazdu, bo to już inny układ.
 */
function useGlide<T extends HTMLElement>(layout = "") {
  const list = useRef<T>(null);
  const last = useRef<{ layout: string; places: Map<string, { x: number; y: number }> } | null>(null);
  useLayoutEffect(() => {
    const from = last.current;
    const nodes = [...(list.current?.querySelectorAll<HTMLElement>("[data-row]") ?? [])];
    // Bez listy na ekranie nie ma od czego jechać: następna znowu jest zastana.
    last.current = list.current && { layout, places: new Map(nodes.map((node) => [node.dataset.row!, { x: node.offsetLeft, y: node.offsetTop }])) };
    if (!from || calm()) return;
    const timing = { duration: GLIDE_MS, easing: ease("settle") };
    for (const node of nodes) {
      const before = from.places.get(node.dataset.row!);
      if (!before) node.animate([{ opacity: 0 }, { opacity: 1 }], timing);
      else if (from.layout === layout && (before.x !== node.offsetLeft || before.y !== node.offsetTop)) node.animate([{ transform: `translate(${before.x - node.offsetLeft}px, ${before.y - node.offsetTop}px)` }, { transform: "none" }], timing);
    }
  });
  return list;
}

function TvSummary({ code }: { code: string }) {
  const { summary } = useSummary(() => fetchTvSummary(code));
  return summary ? <TvSummaryScreen summary={summary} /> : <Message>Wczytywanie wyników…</Message>;
}

export function TvSummaryScreen({ summary }: { summary: PartySummary }) {
  if (!summary.matches) return <Message>Impreza się skończyła. Nie było żadnej ukończonej partii.</Message>;
  const { label, names } = championLine(summary.standings);
  return (
    <Frame>
      <header className="relative text-center">
        <Confetti color="var(--color-accent)" delay={CHAMPION_MS + 250} spread={2.5} />
        <p className="text-2xl text-fg-muted">{label}</p>
        <h1 className="truncate text-7xl leading-tight font-extrabold tracking-[-0.03em] text-accent motion-safe:animate-[winner-in_0.45s_ease-out_backwards]" style={{ animationDelay: `${CHAMPION_MS}ms` }}>{names}</h1>
        <p className="truncate text-fg-muted">
          {summary.name && `${summary.name} · `}
          {totals(summary)}
        </p>
      </header>
      <div className={`grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-8 ${summary.titles.length ? "grid-cols-[1.15fr_1fr]" : "mx-auto w-3/5"}`}>
        <Podium standings={summary.standings} className="h-full [&_span]:text-2xl" />
        <Titles titles={summary.titles} wide className="content-center text-2xl [&_.label]:text-xl [&_.text-sm]:text-xl" />
      </div>
    </Frame>
  );
}

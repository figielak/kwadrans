import { GAMES, type PartyRoom, type PartySummary, type PartyTvView } from "@kwadrans/games";
import { Trophy, WifiSlash } from "@phosphor-icons/react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { askTv, fetchTvSummary } from "../net.ts";
import { usePoll } from "../party.ts";
import { plural } from "./format.ts";
import { tableState } from "./hall.ts";
import { championLine, joinNicks, playedName, totals } from "./partySummary.ts";
import { Podium, Titles, useSummary } from "./Podium.tsx";
import { showsAfter, type TvShow } from "./tv.ts";
import { Glow } from "./ui.tsx";

const SHOW_MS = 4500;
const TABLES = 6;
const RESULTS = 3;

/**
 * Ekran imprezy na telewizor (`/impreza/KOD`): tylko do odczytu, poziomo, czytelny z 3 m. Cały układ skaluje się z ekranem
 * (rem liczony z szerokości i wysokości), więc 1280×720 i 1920×1080 wyglądają tak samo i nic się nie przewija.
 */
export function ImprezaTv({ code }: { code: string }) {
  const [ended, setEnded] = useState(false);
  const [missing, setMissing] = useState(false);
  const { view, silent } = usePoll<PartyTvView>(code, () => askTv(code), (why) => (why === "ended" ? setEnded(true) : setMissing(true)));
  const show = useShows(view);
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
  return <TvScreen view={view} silent={silent} show={show} />;
}

/** Ogłoszenia po kolei, każde przez `SHOW_MS`. */
function useShows(view: PartyTvView | null): TvShow | null {
  const before = useRef<PartyTvView | null>(null);
  const [queue, setQueue] = useState<TvShow[]>([]);
  useEffect(() => {
    if (!view) return;
    const shows = showsAfter(before.current, view);
    before.current = view;
    if (shows.length) setQueue((all) => [...all, ...shows]);
  }, [view]);
  const show = queue[0] ?? null;
  useEffect(() => {
    if (!show) return;
    const timer = setTimeout(() => setQueue((all) => all.slice(1)), SHOW_MS);
    return () => clearTimeout(timer);
  }, [show]);
  return show;
}

/** Ekran nie gaśnie, gdy przeglądarka to umie; blokada przepada po ukryciu strony, więc bierzemy ją od nowa. */
function useAwake() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    const take = async () => {
      if (document.visibilityState !== "visible") return;
      lock = await navigator.wakeLock?.request("screen").catch(() => undefined);
    };
    void take();
    document.addEventListener("visibilitychange", take);
    return () => {
      document.removeEventListener("visibilitychange", take);
      void lock?.release();
    };
  }, []);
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

export function TvScreen({ view, silent, show }: { view: PartyTvView; silent: boolean; show: TvShow | null }) {
  const more = view.tables.length - TABLES;
  return (
    <Frame>
      <header className="flex items-center justify-between gap-8">
        <div className="min-w-0">
          <h1 className="truncate text-5xl leading-tight font-extrabold tracking-[-0.03em]">{view.name || "Impreza"}</h1>
          <p className="text-fg-muted">
            {plural(view.people, "osoba", "osoby", "osób")} · {plural(view.matches, "partia", "partie", "partii")}
          </p>
        </div>
        {silent && (
          <p role="status" className="flex items-center gap-3 rounded-chip bg-raised px-5 py-3">
            <WifiSlash size="1.5em" className="text-accent" aria-hidden />
            Łączenie ponownie…
          </p>
        )}
        <div className="flex shrink-0 items-center gap-6 text-right">
          <p className="leading-tight text-fg-muted">
            Dołącz telefonem
            <span className="block font-bold text-fg">{location.host}</span>
          </p>
          <p className="font-mono text-7xl leading-none font-bold tracking-[0.06em] text-accent tabular-nums" aria-label={`Kod imprezy ${view.code}`}>{view.code}</p>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[1.15fr_1fr] gap-8">
        <div className="flex min-h-0 min-w-0 flex-col gap-3">
          <h2 className="text-2xl font-extrabold">Stoły</h2>
          {view.tables.length === 0 ? (
            <p className="rounded-tile bg-surface p-6 text-fg-muted">Nikt teraz nie gra. Otwórzcie stół w telefonie.</p>
          ) : (
            <ul className="grid grid-cols-2 gap-3">
              {view.tables.slice(0, TABLES).map((table) => <TvTable key={table.code} table={table} />)}
            </ul>
          )}
          {more > 0 && <p className="text-fg-muted">i jeszcze {plural(more, "stół", "stoły", "stołów")}</p>}
          {view.last.length > 0 && (
            <section className="mt-auto flex flex-col gap-1" aria-label="Ostatnie wyniki">
              <h2 className="text-2xl font-extrabold">Ostatnio</h2>
              {view.last.slice(0, RESULTS).map((result) => (
                <p key={result.id} className="truncate">
                  <span className="text-fg-muted">{playedName(result.gameId)}: </span>
                  <b>{result.winners.length === result.players.length ? "remis" : joinNicks(result.winners)}</b>
                </p>
              ))}
            </section>
          )}
        </div>
        {/* Przed pierwszą partią dziesięć pierwszych miejsc z zerem nic nie mówi: zostają same nicki. */}
        <section className="flex min-h-0 min-w-0 flex-col gap-3" aria-label={view.matches ? "Punkty" : "Na imprezie"}>
          <h2 className="text-2xl font-extrabold">{view.matches ? "Punkty" : "Na imprezie"}</h2>
          <ol className="flex min-h-0 flex-col divide-y divide-line rounded-tile bg-surface px-6 py-1">
            {view.top.map((row) => (
              <li key={row.id} className={`flex h-12 items-center gap-4 text-2xl ${row.place === 1 && row.points ? "font-extrabold text-accent" : ""}`}>
                {view.matches > 0 && <span className="w-12 shrink-0 font-mono text-xl text-fg-muted tabular-nums">{row.place}.</span>}
                <span className="min-w-0 flex-1 truncate">{row.nick}</span>
                {view.matches > 0 && <span className="font-mono font-bold tabular-nums">{row.points}</span>}
              </li>
            ))}
          </ol>
        </section>
      </div>

      {show && (
        <div className="fixed inset-0 z-10 grid place-items-center bg-bg/80 p-16" role="status">
          <div key={show.id} className="flex max-w-full animate-[card-in_0.35s_ease-out] flex-col items-center gap-3 rounded-sheet bg-raised px-16 py-12 text-center">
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

function TvTable({ table }: { table: PartyRoom }) {
  const { note } = tableState(table);
  return (
    <li className="flex min-w-0 flex-col rounded-tile bg-surface px-5 py-3 leading-snug">
      <span className="truncate text-2xl font-bold">{(table.gameId && GAMES[table.gameId]?.name) || "Wybierają grę"}</span>
      <span className="truncate">{table.players.map((p) => p.nick).join(", ")}</span>
      <span className="truncate text-fg-muted">{note}</span>
    </li>
  );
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
      <header className="text-center">
        <p className="text-2xl text-fg-muted">{label}</p>
        <h1 className="truncate text-7xl leading-tight font-extrabold tracking-[-0.03em] text-accent">{names}</h1>
        <p className="truncate text-fg-muted">
          {summary.name && `${summary.name} · `}
          {totals(summary)}
        </p>
      </header>
      <div className={`grid min-h-0 flex-1 gap-8 ${summary.titles.length ? "grid-cols-[1.15fr_1fr]" : "mx-auto w-3/5"}`}>
        <Podium standings={summary.standings} className="h-full [&_span]:text-2xl" />
        <Titles titles={summary.titles} className="content-center text-2xl [&_.label]:text-xl [&_.text-sm]:text-xl" />
      </div>
    </Frame>
  );
}

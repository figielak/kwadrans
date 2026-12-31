import { PARTY_PLAY_POINTS, PARTY_WIN_BONUS, type PartySummary, type PartyTvView } from "@kwadrans/games";
import { useAwake } from "./awake.ts";
import { WifiSlash } from "@phosphor-icons/react";
import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { KtoZNasTv, KtoZNasTvShow } from "../games/KtoZNasTv.tsx";
import { askTv, fetchTvSummary } from "../net.ts";
import { usePoll } from "../party.ts";
import { Confetti } from "./Confetti.tsx";
import { plural } from "./format.ts";
import { outfit, PartyLights } from "./HallScene.tsx";
import { calm, ease } from "./motion.ts";
import { championLine, totals } from "./partySummary.ts";
import { Podium, Titles, useSummary } from "./Podium.tsx";
import { qrMatrix } from "./qr.ts";
import { partyLink } from "./share.tsx";
import { holdMs, nextShow, takeView, TV_START, tvLayout, type TvShow } from "./tv.ts";
import { Guests, Loose, Recent, Stage, TvTable, WinShow } from "./TvScene.tsx";
import { Glow } from "./ui.tsx";

const SHOW_MS = 4500;
/** Tyle gaśnie ogłoszenie (`duration-400`), zanim ruszy tablica. */
const FADE_MS = 400;
/** Mistrz wpada, gdy jego słupek na podium już stoi (0,24 s czekania i 0,6 s wzrostu). */
const CHAMPION_MS = 850;
/** Wolniej niż w telefonie: droga na telewizorze jest dłuższa, a patrzy się z daleka. */
const GLIDE_MS = 600;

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
  return (
    <>
      <TvScreen view={view} board={board ?? view} silent={silent} show={show} leaving={leaving} />
      {view.tajnaMisja && !silent ? <KtoZNasTvShow mission show={{ kind: "final", ...view.tajnaMisja }} people={view.standings} /> : <KtoZNasTv code={code} people={view.standings} />}
    </>
  );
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

/** Pod girlandą zostaje miejsce, żeby żarówki nie wisiały na nazwie. */
const Frame = ({ cheer, children }: { cheer: string; children: ReactNode }) => (
  <main className="flex h-[100dvh] flex-col gap-4 overflow-hidden px-8 pt-12 pb-6 text-xl">
    <PartyLights cheer={cheer} wide />
    {children}
  </main>
);
const Message = ({ children }: { children: ReactNode }) => (
  <main className="grid h-[100dvh] place-items-center p-8 text-center text-3xl font-bold" role="status">
    <Glow />
    <p>{children}</p>
  </main>
);

/** `board`: widok dla punktów i ostatnich partii; w czasie ogłoszenia jeszcze sprzed wyniku. Stoły i osoby są zawsze bieżące. */
export function TvScreen({ view, board = view, silent, show, leaving = false }: { view: PartyTvView; board?: PartyTvView; silent: boolean; show: TvShow | null; leaving?: boolean }) {
  const count = view.tables.length;
  const layout = tvLayout(count);
  const played = board.matches > 0;
  const [first] = useState(board.matches);
  // Przy trzech stołach na duży kod nie ma już miejsca, więc stoi w nagłówku.
  const join = count === 0 || (!played && count <= 2);
  const tables = useGlide<HTMLUListElement>(`${layout.cols} ${layout.tile}`);
  const stage = useGlide<HTMLElement>(played ? "podium" : `goście ${view.people}`);
  const people = useMemo(() => new Map(view.standings.map((row) => [row.nick, row])), [view]);
  const looks = useMemo(() => new Map(view.standings.map((row) => [row.nick, row.look])), [view]);
  const seated = new Set(view.tables.flatMap((t) => t.players.map((p) => p.nick)));
  return (
    <Frame cheer={`${view.people}/${board.matches}`}>
      <header className="flex items-center justify-between gap-8">
        <div className="min-w-0">
          <h1 className="truncate text-5xl leading-tight font-extrabold tracking-[-0.03em]">{view.name || "Impreza"}</h1>
          <p>
            {plural(view.people, "osoba", "osoby", "osób")} · {plural(board.matches, "partia", "partie", "partii")}
          </p>
        </div>
        {silent && (
          <p role="status" className="flex items-center gap-3 rounded-chip bg-raised px-5 py-3">
            <WifiSlash size="1.5em" className="text-accent" aria-hidden />
            Łączenie ponownie…
          </p>
        )}
        {!join && (
          <div className="flex shrink-0 items-center gap-6 text-right">
            <p className="leading-tight">
              Dołącz telefonem
              <span className="block font-bold">{location.host}</span>
            </p>
            <p className="font-mono text-7xl leading-none font-bold tracking-[0.06em] text-accent tabular-nums" aria-label={`Kod imprezy ${view.code}`}>{view.code}</p>
            <Qr code={view.code} className="size-[6.5rem]" />
          </div>
        )}
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[1.1fr_1fr] gap-10">
        {played ? <Stage rows={board.standings} fresh={board.matches !== first} list={stage} /> : <Guests rows={view.standings} list={stage} />}
        <div className="flex min-h-0 min-w-0 flex-col justify-end gap-4">
          {count > 0 && (
            <section className={count <= 2 ? "shrink-0" : "min-h-0 flex-1"} aria-label="Stoły">
              <ul ref={tables} className={`relative grid gap-x-5 gap-y-2.5 ${count <= 2 ? "" : "h-full auto-rows-[minmax(0,1fr)]"} ${layout.cols === 2 ? "grid-cols-2" : ""}`} style={count <= 2 ? { gridAutoRows: "9.5rem" } : undefined}>
                {view.tables.map((table) => <TvTable key={table.code} table={table} looks={looks} layout={layout} />)}
              </ul>
            </section>
          )}
          {join ? <Join code={view.code} large={!count} /> : count <= 2 && <Loose rows={view.standings.filter((row) => !seated.has(row.nick))} />}
        </div>
      </div>
      {played && <Recent results={board.last} people={people} />}

      {show && <WinShow show={show} people={people} leaving={leaving} />}
    </Frame>
  );
}

/** Jak wejść: zanim padnie pierwszy wynik albo gdy nikt nie siedzi przy stole. `large`: nie ma żadnego stołu, więc zaproszenie ma całą kolumnę. */
function Join({ code, large }: { code: string; large: boolean }) {
  return (
    <div className={`flex min-h-0 flex-1 items-center gap-x-8 gap-y-4 rounded-tile bg-surface/85 px-8 py-3 text-xl ${large ? "flex-col-reverse justify-center text-center" : "justify-between"}`}>
      <div className="flex min-w-0 flex-col gap-2 leading-snug">
        <p className="text-balance text-fg-muted">
          Zeskanuj kod albo wejdź na <b className="wrap-anywhere text-fg">{location.host}</b> i wpisz
        </p>
        <p className={`font-mono leading-none font-bold tracking-[0.06em] text-accent tabular-nums ${large ? "text-8xl" : "text-6xl"}`} aria-label={`Kod imprezy ${code}`}>{code}</p>
        <p className="text-balance text-fg-muted">
          Partia to {PARTY_PLAY_POINTS} pkt, wygrana {PARTY_PLAY_POINTS + PARTY_WIN_BONUS} pkt
        </p>
      </div>
      <Qr code={code} className={large ? "size-[13rem]" : "size-[10rem]"} />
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
    <Frame cheer="koniec">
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
        <Podium standings={summary.standings} className="h-full [&_span]:text-2xl" color={outfit} />
        <Titles titles={summary.titles} wide className="content-center text-2xl [&_.label]:text-xl [&_.text-sm]:text-xl" />
      </div>
    </Frame>
  );
}

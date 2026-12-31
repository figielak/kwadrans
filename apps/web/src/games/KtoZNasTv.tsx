import type { ktoZNas, PartyTvRow } from "@kwadrans/games";
import { askKtoZNasTv } from "../ktoZNasNet.ts";
import { usePoll } from "../party.ts";
import { Confetti } from "../screens/Confetti.tsx";
import { outfit, PartyLights } from "../screens/HallScene.tsx";
import { Bands, Stage } from "../screens/TvScene.tsx";
import { finalTitle, revealText } from "./ktoZNasShow.ts";

type TvView = ktoZNas.TvView;
const ROWS = 10;
const LAYER = "fixed inset-0 z-20 flex flex-col overflow-hidden bg-bg text-center transition-opacity duration-400 ease-settle starting:opacity-0";
const TITLE = "max-w-full leading-tight font-extrabold tracking-[-0.03em] text-balance wrap-anywhere";

/** Warstwa na ekran TV imprezy: pojawia się tylko z wynikiem. Koniec imprezy i zły kod obsługuje sam ekran TV. */
export function KtoZNasTv({ code, people }: { code: string; people: PartyTvRow[] }) {
  const { view, silent } = usePoll<TvView | null>(code, () => askKtoZNasTv(code), () => {});
  // Przy ciszy serwera stary wynik zasłaniałby tablicę imprezy i jej „Łączenie ponownie”.
  return view && !silent && <KtoZNasTvShow show={view} people={people} />;
}

/** Wskazane osoby świecą na cały ekran jak zwycięzca partii, a koniec gry to podium. `people`: z tabeli imprezy, dla wyglądu postaci. Rozmiary w `rem`, bo ekran TV skaluje cały układ rozmiarem fontu strony. */
export function KtoZNasTvShow({ show, people, mission = false }: { show: TvView; people: PartyTvRow[]; mission?: boolean }) {
  const lookOf = (id: number) => people.find((p) => p.id === id)?.look;
  if (show.kind === "reveal") {
    const { reveal, round, rounds } = show;
    const { title, note } = revealText(reveal);
    const leaders = reveal.leaders.map(({ id, nick }) => ({ nick, look: lookOf(id), color: outfit(id) }));
    return (
      <section key={round} role="status" className={`${LAYER} isolate`}>
        {!leaders.length && <PartyLights cheer={`${round}`} wide />}
        <div className={`relative z-1 px-12 pb-5 ${leaders.length ? "bg-bg pt-6" : "pt-20"}`}>
          <p className="text-xl text-fg-muted">Kto z nas? · pytanie {round + 1} z {rounds}</p>
          <p className="mx-auto max-w-[68rem] text-4xl leading-snug font-bold text-balance">{reveal.question}</p>
        </div>
        {leaders.length > 0 && <div className="flex min-h-0 flex-1 overflow-hidden"><Bands people={leaders} /></div>}
        <div className={`relative z-1 flex flex-col items-center px-12 ${leaders.length ? "bg-bg pt-4 pb-6" : "flex-1 justify-center pb-24"}`}>
          <h1 className={`${TITLE} text-7xl`}>{title}</h1>
          <p className="text-3xl text-fg-muted">{note}</p>
        </div>
      </section>
    );
  }
  const rows = show.rows.slice(0, ROWS).map(({ id, nick, score, place }): PartyTvRow => ({ id, nick, look: lookOf(id), points: score, place, was: place, wins: 0, matches: 0 }));
  return (
    <section key="final" role="status" className={`${LAYER} isolate items-center px-8 pt-14 pb-8`}>
      <PartyLights cheer={show.id} wide />
      <div className="relative max-w-full">
        <Confetti color="var(--color-accent)" delay={500} spread={2.5} />
        <p className="text-2xl text-fg-muted">{mission ? "Tajna misja" : "Kto z nas?"} · punkty na koniec gry</p>
        <h1 className={`${TITLE} text-6xl`}>{finalTitle(show.rows, null)}</h1>
      </div>
      <div className="grid min-h-0 w-full max-w-[56rem] flex-1">
        <Stage rows={rows} spy={mission} />
      </div>
    </section>
  );
}

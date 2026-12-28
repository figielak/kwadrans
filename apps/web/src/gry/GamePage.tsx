import { GAMES } from "@kwadrans/games";
import { Play } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { RulesBody } from "../screens/HowToPlay.tsx";
import { HOW_TO_PLAY } from "../screens/howToPlay.ts";
import { GameScene } from "../screens/scenes.tsx";
import { LIST, PAGES } from "./pages.ts";

const START = [
  ["Załóż pokój", "Naciśnij przycisk i wpisz nick. Gra będzie już wybrana."],
  ["Wyślij kod", "Znajomi wpisują go na stronie głównej albo otwierają link."],
  ["Zacznij partię", "Startujesz, gdy goście potwierdzą gotowość."],
];

const people = (id: string) => {
  const { minPlayers, maxPlayers } = GAMES[id];
  return `${minPlayers === maxPlayers ? "" : `${minPlayers}-`}${maxPlayers} ${maxPlayers < 5 ? "osoby" : "osób"}`;
};

/** Układ stron `/gry`: bez JavaScriptu, żadnych stanów ani efektów. `action`: jedyny wypełniony przycisk, na telefonie w tacy. */
function Page({ list = false, action, children }: { list?: boolean; action: ReactNode; children: ReactNode }) {
  return (
    <main className="screen taps mx-auto flex min-h-[100dvh] max-w-md flex-col gap-8 px-4 pt-[var(--top)] md:max-w-5xl md:gap-14 md:px-8 md:pb-16">
      <div className="glow" aria-hidden />
      <header className="-mt-3 flex items-center justify-between">
        <a href="/" className="-ml-2 inline-flex min-h-12 items-center gap-2 px-2 text-[22px] font-extrabold tracking-[-0.03em] lowercase">
          <img src="/icon.svg" alt="" width={24} height={24} className="rounded-lg" />
          Kwadrans
        </a>
        {!list && (
          <a href="/gry" className="-mr-2 inline-flex min-h-12 items-center px-2 text-sm font-semibold text-fg-muted">
            Wszystkie gry
          </a>
        )}
      </header>
      {children}
      <div className="tray -mx-4 mt-auto md:hidden">{action}</div>
    </main>
  );
}

/** Strona gry dla kogoś, kto trafił tu z linku albo wyszukiwarki. */
export function GamePage({ id }: { id: string }) {
  const { heading, lead, play, shots, related } = PAGES[id];
  const { modes } = GAMES[id];
  const button = (className: string) => (
    <a href={`/?gra=${id}`} className={`btn btn-primary ${className}`}>
      <Play size={20} weight="fill" aria-hidden />
      {play}
    </a>
  );
  return (
    <Page action={button("w-full")}>
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between md:gap-12">
        <div className="flex flex-col gap-3 md:max-w-md md:gap-5">
          <h1 className="text-[40px] leading-none font-extrabold tracking-[-0.03em] text-balance md:text-6xl">{heading}</h1>
          <p className="leading-relaxed text-fg-muted md:text-lg">{lead}</p>
          <p className="text-sm font-semibold">{people(id)}, bez konta i instalacji</p>
          {button("hidden self-start px-8 md:inline-flex")}
        </div>
        <div className="flex justify-center gap-3 md:w-[30rem] md:shrink-0 md:gap-5">
          {shots.map(({ src, alt, caption, wide }) => (
            <figure key={src} className={`flex flex-col gap-2 ${wide ? "w-full" : shots.length === 1 ? "w-3/5" : "flex-1"}`}>
              <img src={src} alt={alt} width={wide ? 1520 : 720} height={wide ? 720 : 1280} className={`h-auto w-full border border-line ${wide ? "rounded-card" : "rounded-tile"}`} />
              {caption && <figcaption className="label text-center">{caption}</figcaption>}
            </figure>
          ))}
        </div>
      </div>

      <section aria-labelledby="start" className="flex flex-col gap-3">
        <h2 id="start" className="section-title">
          Jak zacząć
        </h2>
        <ol className="grid gap-2 md:grid-cols-3 md:gap-4">
          {START.map(([title, text], i) => (
            <li key={title} className="tile flex gap-3 p-4">
              <span className="font-mono text-lg font-bold text-accent tabular-nums" aria-hidden>
                {i + 1}
              </span>
              <span className="flex flex-col gap-0.5">
                <b>{title}</b>
                <span className="text-sm leading-relaxed text-fg-muted">{text}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <div className="flex flex-col gap-8 md:flex-row md:gap-12">
        <section aria-labelledby="zasady" className={`flex flex-col gap-3 ${modes ? "md:flex-1" : "md:max-w-2xl"}`}>
          <h2 id="zasady" className="section-title">
            Zasady
          </h2>
          <RulesBody card={HOW_TO_PLAY[id]} />
        </section>
        {modes && (
          <section aria-labelledby="tryby" className="flex flex-col gap-3 md:flex-1">
            <h2 id="tryby" className="section-title">
              Tryby
            </h2>
            <ul className="flex flex-col">
              {modes.map((mode) => (
                <li key={mode.id} className="flex flex-col gap-0.5 border-b border-line py-3 first:pt-0 last:border-0">
                  <b>{mode.name}</b>
                  <span className="text-sm leading-relaxed text-fg-muted">{mode.hint}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <section aria-labelledby="inne" className="flex flex-col gap-3">
        <h2 id="inne" className="section-title">
          Inne gry
        </h2>
        <ul className="grid grid-cols-3 gap-2 md:gap-4">
          {related.map((other) => (
            <li key={other} className="flex">
              <a href={`/gry/${other}`} className="flex w-full flex-col gap-2 rounded-btn bg-surface p-2 press md:p-3">
                <GameScene id={other} />
                <span className="text-sm leading-tight font-bold md:text-base">{GAMES[other].name}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </Page>
  );
}

/** Lista gier, które mają własną stronę. */
export function ListPage() {
  const button = (className: string) => (
    <a href="/" className={`btn btn-primary ${className}`}>
      Przejdź do Kwadransa
    </a>
  );
  return (
    <Page list action={button("w-full")}>
      <div className="flex flex-col gap-3 md:max-w-xl md:gap-5">
        <h1 className="text-[40px] leading-none font-extrabold tracking-[-0.03em] text-balance md:text-6xl">{LIST.heading}</h1>
        <p className="leading-relaxed text-fg-muted md:text-lg">{LIST.lead}</p>
        {button("hidden self-start px-8 md:inline-flex")}
      </div>
      <ul className="grid gap-2 md:grid-cols-2 md:gap-4">
        {Object.entries(PAGES).map(([id, page]) => (
          <li key={id} className="flex">
            <a href={`/gry/${id}`} className="tile flex w-full items-start gap-3 p-3 press md:gap-4 md:p-4">
              <GameScene id={id} className="w-24 shrink-0 md:w-32" />
              <span className="flex min-w-0 flex-col gap-1">
                <b className="leading-tight">{GAMES[id].name}</b>
                <span className="text-sm leading-snug text-fg-muted">{page.lead}</span>
                <span className="text-xs font-semibold">{people(id)}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </Page>
  );
}

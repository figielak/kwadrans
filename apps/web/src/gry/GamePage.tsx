import { GAMES } from "@kwadrans/games";
import { Play } from "@phosphor-icons/react";
import { RulesBody } from "../screens/HowToPlay.tsx";
import { HOW_TO_PLAY } from "../screens/howToPlay.ts";
import { PAGES } from "./pages.ts";

const START = [
  ["Załóż pokój", "Dotknij „Zagraj” i wpisz nick. Gra jest już wybrana."],
  ["Wyślij kod", "Znajomi wpisują cztery znaki albo otwierają link od ciebie."],
  ["Grajcie", "Każdy na swoim telefonie, przy jednym stole albo z dwóch miast."],
];

/** Strona gry dla kogoś, kto trafił tu z linku albo wyszukiwarki. Bez JavaScriptu: żadnych stanów ani efektów. */
export function GamePage({ id }: { id: string }) {
  const { heading, lead, play, shots } = PAGES[id];
  const { minPlayers, maxPlayers, modes } = GAMES[id];
  const people = minPlayers === maxPlayers ? `${minPlayers} osoby` : `${minPlayers}-${maxPlayers} osób`;
  const button = (className: string) => (
    <a href={`/?gra=${id}`} className={`btn btn-primary ${className}`}>
      <Play size={20} weight="fill" aria-hidden />
      {play}
    </a>
  );
  return (
    <main className="screen taps mx-auto flex min-h-[100dvh] max-w-md flex-col gap-8 px-4 pt-[var(--top)] md:max-w-5xl md:gap-14 md:px-8 md:pb-16">
      <div className="glow" aria-hidden />
      <header className="-mt-3">
        <a href="/" className="-ml-2 inline-flex min-h-12 items-center gap-2 px-2 text-[22px] font-extrabold tracking-[-0.03em] lowercase">
          <img src="/icon.svg" alt="" width={24} height={24} className="rounded-lg" />
          Kwadrans
        </a>
      </header>

      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between md:gap-12">
        <div className="flex flex-col gap-3 md:max-w-md md:gap-5">
          <h1 className="text-[40px] leading-none font-extrabold tracking-[-0.03em] text-balance md:text-6xl">{heading}</h1>
          <p className="leading-relaxed text-fg-muted md:text-lg">{lead}</p>
          <p className="text-sm font-semibold">{people}, bez konta i instalacji</p>
          {button("hidden self-start px-8 md:inline-flex")}
        </div>
        <div className="grid grid-cols-2 gap-3 md:w-[30rem] md:shrink-0 md:gap-5">
          {shots.map(({ src, alt, caption }) => (
            <figure key={src} className="flex flex-col gap-2">
              <img src={src} alt={alt} width={720} height={1280} className="h-auto w-full rounded-tile border border-line" />
              <figcaption className="label text-center">{caption}</figcaption>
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
        <section aria-labelledby="zasady" className="flex flex-col gap-3 md:flex-1">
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

      {/* Telefon: jedyna wypełniona akcja w tacy, jak na każdym ekranie; na szerokim oknie stoi pod nagłówkiem. */}
      <div className="tray -mx-4 mt-auto md:hidden">{button("w-full")}</div>
    </main>
  );
}

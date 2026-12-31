import { canPick, GAMES, MINI_GAME_IDS, PLAYER_COLORS } from "@kwadrans/games";
import { Confetti, HandTap, Play } from "@phosphor-icons/react";
import type { CSSProperties, ReactNode } from "react";
import { GamePreview } from "../games/previews.tsx";
import { BLURBS, TASKS } from "../screens/blurbs.ts";
import { RulesBody } from "../screens/HowToPlay.tsx";
import { HOW_TO_PLAY } from "../screens/howToPlay.ts";
import { hasDemo } from "./demo.ts";
import { type Card, HALL_GAMES, LIST, PAGES, RYBY, SECTIONS } from "./pages.ts";

const START = [
  ["Załóż pokój", "Naciśnij przycisk i wpisz nick. Gra będzie już wybrana."],
  ["Wyślij kod", "Znajomi wpisują go na stronie głównej albo otwierają link."],
  ["Zacznij partię", "Startujesz, gdy goście potwierdzą gotowość."],
];

/** Gry tylko na Imprezę: pokoju z nimi nie da się założyć. */
const PARTY_START = [
  ["Załóż imprezę", "Naciśnij przycisk, wpisz nick i nazwę imprezy."],
  ["Wyślij kod", "Znajomi wpisują go na stronie głównej i trafiają na wspólną salę."],
  ["Usiądźcie przy dużym stole", "Stoi na górze sali. Grę wybiera osoba, która siada pierwsza."],
];

const people = (id: string, upTo = 0) => {
  const { minPlayers, maxPlayers: room } = GAMES[id];
  const maxPlayers = Math.max(room, upTo);
  if (maxPlayers === 1) return "1 osoba";
  return `${minPlayers === maxPlayers ? "" : `${minPlayers}-`}${maxPlayers} ${maxPlayers < 5 ? "osoby" : "osób"}`;
};

const CARDS = SECTIONS.flatMap((section) => section.cards);

/** Fragment prawdziwego zrzutu, w którym widać samą grę. Ozdoba: nazwa stoi obok, a pełny zrzut z opisem jest na stronie gry. */
function Crop({ id, className }: { id: string; className: string }) {
  const { src, wide } = PAGES[id].shots[0];
  const at = CARDS.find((card) => card.id === id)?.at ?? 50;
  return <img src={src} alt="" loading="lazy" width={wide ? 1520 : 720} height={wide ? 720 : 1280} className={`w-full rounded-chip object-cover ${className}`} style={{ objectPosition: `50% ${at}%` }} />;
}

/** Układ stron `/gry`: bez JavaScriptu, żadnych stanów ani efektów. `action`: jedyny wypełniony przycisk, na telefonie w tacy. */
function Page({ list = false, action, children }: { list?: boolean; action: ReactNode; children: ReactNode }) {
  return (
    <main className={`screen taps mx-auto flex min-h-[100dvh] max-w-md flex-col gap-8 px-4 pt-[var(--top)] ${list ? "md:max-w-6xl" : "md:max-w-5xl"} md:gap-14 md:px-8 md:pb-16`}>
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

const TRY = "Spróbuj bez znajomych";

/**
 * Szeroki ekran: zrzut z przyciskiem, a po otwarciu na jego miejscu prawdziwa gra. Bez JavaScriptu: ramka z `loading="lazy"`
 * w zamkniętym `<details>` niczego nie pobiera. Na telefonie demo otwiera się na całym ekranie, zwykłym linkiem.
 */
function Phone({ id }: { id: string }) {
  const { shots } = PAGES[id];
  const [{ src, alt, wide }] = shots;
  return (
    <details className={`gry-demo hidden md:block ${wide ? "gry-demo-wide w-full" : shots.length === 1 ? "w-3/5" : "flex-1"}`}>
      <summary>
        <img src={src} alt={alt} width={wide ? 1520 : 720} height={wide ? 720 : 1280} className={`h-auto w-full border border-line ${wide ? "rounded-card" : "rounded-tile"}`} />
        <span className="gry-try btn">
          <HandTap size={20} aria-hidden />
          {wide || shots.length === 1 ? TRY : "Spróbuj"}
        </span>
      </summary>
      <iframe src={`/demo/${id}`} title={`Demo gry ${GAMES[id].name}`} loading="lazy" />
    </details>
  );
}

/** Strona gry dla kogoś, kto trafił tu z linku albo wyszukiwarki. */
export function GamePage({ id }: { id: string }) {
  const { heading, lead, play, shots, related } = PAGES[id];
  const { modes } = GAMES[id];
  const party = !canPick(id, null);
  const button = (className: string) => (
    <a href={party ? "/?nowa=impreza" : `/?gra=${id}`} className={`btn btn-primary ${className}`}>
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
          <p className="text-sm font-semibold">{people(id)}{party ? ", na Imprezie" : ""}, bez konta i instalacji</p>
          {button("hidden self-start px-8 md:inline-flex")}
        </div>
        {hasDemo(id) && (
          <a href={`/demo/${id}`} className="btn btn-ghost w-full md:hidden">
            <HandTap size={20} aria-hidden />
            {TRY}
          </a>
        )}
        <div className="gry-shots flex justify-center gap-3 md:w-[30rem] md:shrink-0 md:gap-5">
          {hasDemo(id) && <Phone id={id} />}
          {shots.map(({ src, alt, caption, wide }, i) => (
            <figure key={src} className={`${hasDemo(id) && i === 0 ? "md:hidden" : ""} flex flex-col gap-2 ${wide ? "w-full" : shots.length === 1 ? "w-3/5" : "flex-1"}`}>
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
          {(party ? PARTY_START : START).map(([title, text], i) => (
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
                <Crop id={other} className="aspect-square md:aspect-[4/3]" />
                <span className="text-sm leading-tight font-bold md:text-base">{GAMES[other].name}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </Page>
  );
}

/** Liczby osób, dla których gra jest dobra: „7” to siedem i więcej. Czyta je filtr `.katalog` w `index.css`. */
const SIZES = [1, 2, 3, 4, 5, 6, 7];
const sizes = (min: number, max: number) => SIZES.filter((n) => n >= min && n <= max).join(" ");
const cardSizes = ({ id, upTo = 0 }: Card) => sizes(GAMES[id].minPlayers, Math.max(GAMES[id].maxPlayers, upTo));
const RYBY_COUNT = 1;
export const GAME_COUNT = Object.keys(GAMES).length + RYBY_COUNT + HALL_GAMES.length;

function GameCard({ card }: { card: Card }) {
  const { id, wide, like, upTo } = card;
  return (
    <li data-ile={cardSizes(card)} className={`flex ${wide ? "col-span-2" : ""}`}>
      <a href={`/gry/${id}`} className={`katalog-card press ${wide ? "flex-col sm:flex-row" : "flex-col"}`} style={{ "--card": PLAYER_COLORS[card.color] } as CSSProperties}>
        {wide ? (
          <span className="relative block aspect-[16/10] sm:aspect-auto sm:w-1/2 sm:shrink-0">
            <Crop id={id} className="absolute inset-0 h-full" />
          </span>
        ) : (
          <Crop id={id} className="aspect-square" />
        )}
        <span className={`flex min-w-0 flex-1 flex-col gap-1 px-1 pb-1 ${wide ? "sm:justify-end sm:p-3" : ""}`}>
          <b className={wide ? "text-[26px] leading-none font-extrabold tracking-[-0.03em] md:text-[32px]" : "text-[17px] leading-tight md:text-xl"}>{GAMES[id].name}</b>
          <span className="text-[13px] font-semibold">{people(id, upTo)}</span>
          <span className={`text-sm leading-snug ${wide ? "" : "hidden md:block"}`}>{wide ? PAGES[id].lead : BLURBS[id]}</span>
          {like && <span className={`text-[13px] text-pretty ${wide ? "" : "md:mt-auto md:pt-1"}`}>Podobna gra: {like}</span>}
        </span>
      </a>
    </li>
  );
}

const Heading = ({ id, title, note }: { id: string; title: string; note: string }) => (
  <div className="flex flex-col gap-1">
    <h2 id={id} className="text-[28px] leading-none font-extrabold tracking-[-0.03em] text-balance md:text-[40px]">
      {title}
    </h2>
    <p className="max-w-xl leading-relaxed text-fg-muted">{note}</p>
  </div>
);

/** Katalog: wszystko, w co da się zagrać. Filtr osób działa na samym CSS, a bez `:has` widać po prostu całą listę. */
export function ListPage() {
  const room = (className: string) => (
    <a href="/" className={`btn btn-primary ${className}`}>
      <Play size={20} weight="fill" aria-hidden />
      Załóż pokój
    </a>
  );
  return (
    <Page list action={room("w-full")}>
      <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between md:gap-12">
        <div className="flex flex-col gap-4 md:max-w-md md:gap-6">
          <h1 className="text-[56px] leading-[0.9] font-extrabold tracking-[-0.04em] text-balance md:text-[88px]">{GAME_COUNT} gier na telefon</h1>
          <p className="leading-relaxed text-fg-muted md:text-lg">{LIST.lead}</p>
          <div className="hidden gap-3 md:flex">
            {room("px-8")}
            <a href="/?nowa=impreza" className="btn btn-ghost px-6">
              Zrób imprezę
            </a>
          </div>
        </div>
        <div className="katalog-fan" aria-hidden>
          {["/gry/mafia-2.webp", "/gry/wyscig-kurczakow-1.webp", "/gry/kalambury-1.webp"].map((src) => (
            <img key={src} src={src} alt="" width={720} height={1280} className="rounded-tile border border-line-2" />
          ))}
        </div>
      </div>

      <div className="katalog flex flex-col gap-10 md:gap-16">
        <fieldset className="katalog-filter">
          <legend className="sr-only">Ile was jest?</legend>
          <span className="font-bold" aria-hidden>
            Ile was jest?
          </span>
          <div className="flex gap-1">
            {[0, ...SIZES].map((n) => (
              <label key={n} className="katalog-size">
                <input type="radio" name="ile" id={`ile-${n}`} defaultChecked={n === 0} className="sr-only" />
                {n === 0 ? "Wszystkie" : n === 7 ? "7+" : n}
                {n > 0 && <span className="sr-only">{n === 1 ? " osoba" : n < 5 ? " osoby" : " osób"}</span>}
              </label>
            ))}
          </div>
        </fieldset>

        {SECTIONS.map(({ id, title, note, cards }) => (
          <section key={id} aria-labelledby={id} data-ile={[...new Set([...cards.map(cardSizes), id === "solo" ? "1" : ""].join(" ").split(" "))].join(" ").trim()} className="flex flex-col gap-4 md:gap-6">
            <Heading id={id} title={title} note={note} />
            <ul className="grid grid-flow-dense grid-cols-2 gap-2 md:grid-cols-4 md:gap-4">
              {cards.map((card) => (
                <GameCard key={card.id} card={card} />
              ))}
              {id === "solo" && (
                <li data-ile="1" className="col-span-2 flex">
                  <a href="/#ryby" className="katalog-card press flex-col sm:flex-row" style={{ "--card": PLAYER_COLORS[0] } as CSSProperties}>
                    <span className="relative block aspect-[16/10] sm:aspect-auto sm:w-1/2 sm:shrink-0">
                      <img src={RYBY.shot} alt="" loading="lazy" width={720} height={1280} className="absolute inset-0 h-full w-full rounded-chip object-cover" style={{ objectPosition: "50% 18%" }} />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1 px-1 pb-1 sm:justify-end sm:p-3">
                      <b className="text-[26px] leading-none font-extrabold tracking-[-0.03em] md:text-[32px]">{RYBY.name}</b>
                      <span className="text-[13px] font-semibold">1 osoba</span>
                      <span className="text-sm leading-snug">{RYBY.text}</span>
                    </span>
                  </a>
                </li>
              )}
            </ul>
          </section>
        ))}

        <section aria-labelledby="mini" data-ile={sizes(1, 6)} className="flex flex-col gap-4 md:gap-6">
          <Heading id="mini" title={`${MINI_GAME_IDS.length} mini-gier`} note="Po minucie albo dwie, dla 1-6 osób. Wszyscy dostają to samo zadanie, a na końcu jest ranking. Dotknij, żeby od razu spróbować." />
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5 md:gap-3">
            {MINI_GAME_IDS.map((id, i) => (
              <li key={id} className="katalog-mini flex">
                <a href={`/demo/${id}`} className="flex w-full flex-col gap-2 rounded-btn bg-surface p-2 pb-3 press">
                  <GamePreview id={id} color={PLAYER_COLORS[i % PLAYER_COLORS.length]} on="surface" scale={0.55} />
                  <span className="flex flex-col gap-0.5 px-1">
                    <b className="leading-tight">{GAMES[id].name}</b>
                    <span className="text-[13px] leading-snug text-pretty text-fg-muted">{TASKS[id]}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="wiecej" className="tile flex flex-col gap-6 p-5 md:flex-row md:gap-12 md:p-10">
          <div className="flex flex-col gap-4 md:flex-1">
            <Heading id="wiecej" title="Jest was więcej?" note="Impreza łączy do 30 osób jednym kodem. Gracie przy kilku stołach naraz, punkty idą do wspólnej tabeli, a tabelę można pokazać na telewizorze." />
            <a href="/?nowa=impreza" className="btn btn-ghost self-start px-6">
              <Confetti size={20} aria-hidden />
              Zrób imprezę
            </a>
          </div>
          <ul className="flex flex-col gap-4 md:flex-1">
            {HALL_GAMES.map(({ name, people, text }) => (
              <li key={name} className="flex flex-col gap-0.5">
                <b className="text-lg">{name}</b>
                <span className="text-[13px] font-semibold">{people}, bez siadania do stołu</span>
                <span className="text-sm leading-relaxed text-fg-muted">{text}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Page>
  );
}

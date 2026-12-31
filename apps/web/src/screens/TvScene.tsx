import { lookOr, type MemberId, type PartyLastResult, type PartyRoom, type PartyTvRow } from "@kwadrans/games";
import { ArrowUp, Crown } from "@phosphor-icons/react";
import { type CSSProperties, type RefObject, useEffect, useState } from "react";
import { PARTY_TABLE } from "../games/colors.ts";
import { Spy } from "../games/PodPrzykrywkaPostac.tsx";
import { Bust } from "./Bust.tsx";
import { Confetti } from "./Confetti.tsx";
import { plural } from "./format.ts";
import { tableState } from "./hall.ts";
import { outfit } from "./HallScene.tsx";
import { joinNicks, playedName, podium } from "./partySummary.ts";
import { GameScene } from "./scenes.tsx";
import { ago, type TvLayout, tvPages, type TvShow } from "./tv.ts";

const PAGE_MS = 12_000;
/** Tylu gości mieści się w jednym rzędzie pod podium; wtedy wszyscy są więksi. */
const ROW = 7;
/** Więcej osób przy jednym stole siedzi ramię w ramię, a nicki schodzą pod blat. */
const CARDS = 6;
const LOOSE = 7;
/** Tabliczka z nickiem trzyma kontrast na każdym świetle, jak na sali. */
const PLATE = "max-w-full truncate rounded-pip bg-bg px-2 text-lg leading-7 font-bold";

const figure = (row: PartyTvRow) => ({ look: lookOr(row.look, row.nick), color: outfit(row.id) });
/** Awans po ostatniej partii: postać podskakuje, gdy dojedzie już na nowe miejsce. */
const HOP = "animate-[tv-hop_0.6s_var(--ease-settle)_0.6s]";

function Climb({ row }: { row: PartyTvRow }) {
  const climb = row.was - row.place;
  if (climb <= 0) return null;
  return (
    <span className="flex shrink-0 items-center rounded-pip bg-bg px-1 text-lg leading-7 font-bold text-success" role="img" aria-label={`awans o ${climb}`}>
      <ArrowUp size="1em" weight="bold" aria-hidden />
      {climb}
    </span>
  );
}

/** Podium trzech najlepszych i reszta gości pod sceną. `fresh`: tablica zmieniła się już na oczach widzów, więc awans podskakuje. `spy`: zwycięzca Tajnej misji ma kapelusz i ciemne okulary. */
export function Stage({ rows, fresh = false, list, spy = false }: { rows: PartyTvRow[]; fresh?: boolean; list?: RefObject<HTMLElement | null>; spy?: boolean }) {
  const { fixed, pages } = tvPages(rows);
  const [turn, setTurn] = useState(0);
  const several = pages.length > 1;
  useEffect(() => {
    if (!several) return;
    const timer = setInterval(() => setTurn((n) => n + 1), PAGE_MS);
    return () => clearInterval(timer);
  }, [several]);
  const page = pages.length ? turn % pages.length : 0;
  const crowd = pages[page] ?? [];
  const roomy = (pages[0]?.length ?? 0) <= ROW;
  const hop = (row: PartyTvRow) => (fresh && row.was > row.place ? HOP : "");
  return (
    <section ref={list} className="relative flex min-h-0 min-w-0 flex-col justify-end gap-4" aria-label="Punkty">
      <ol className="mx-auto flex w-full max-w-[36rem] items-end justify-center gap-3" aria-label="Podium">
        {podium(fixed).map(({ row, height }) => {
          const first = row.place === 1;
          return (
            <li key={row.id} className="flex min-w-0 flex-1 flex-col items-center">
              <div data-row={row.id} className="z-1 flex w-full min-w-0 flex-col items-center">
                <span className="flex max-w-full items-center gap-1">
                  <span className={PLATE}>{row.nick}</span>
                  <Climb row={row} />
                </span>
                <span key={`${row.points}`} className={`relative -mb-1 ${hop(row)}`}>
                  {spy && first ? <Spy {...figure(row)} side="agent" className="size-36" /> : <Bust {...figure(row)} className={roomy ? "size-36" : "size-28"} />}
                  {first && <Crown size="2.25rem" weight="fill" className="absolute top-0 -right-5 rotate-12 text-gold" aria-hidden />}
                </span>
              </div>
              <div className={`flex w-full items-center justify-center gap-3 rounded-t-chip ${first ? "bg-accent text-accent-ink" : "bg-raised"}`} style={{ height: `${(height * (roomy ? 7.5 : 5.5)) / 100}rem` }}>
                <span className="text-xl">{row.place}.</span>
                <span className="font-mono text-4xl font-bold tabular-nums">{row.points}</span>
              </div>
            </li>
          );
        })}
      </ol>
      {crowd.length > 0 && (
        <ol key={page} className="flex flex-wrap justify-center gap-y-2" start={fixed.length + 1} aria-label="Dalsze miejsca">
          {crowd.map((row) => (
            <li key={row.id} data-row={row.id} className={`flex min-w-0 flex-col items-center px-1 ${pages[0].length === ROW ? "w-1/7" : "w-1/6"}`}>
              <span key={`${row.points}`} className={hop(row)}>
                <Bust {...figure(row)} className={roomy ? "size-20" : "size-14"} />
              </span>
              <span className={PLATE}>{row.nick}</span>
              <span className="flex items-center gap-1.5 text-lg leading-6">
                <span className="text-fg-muted">{row.place}.</span>
                <b className="font-mono tabular-nums">{row.points}</b>
                <Climb row={row} />
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** Przed pierwszą partią punktów nie ma, więc na scenie stoją wszyscy goście. */
export function Guests({ rows, list }: { rows: PartyTvRow[]; list: RefObject<HTMLElement | null> }) {
  const n = rows.length;
  const [cols, size] = n <= 6 ? ["w-1/3", "size-36"] : n <= 12 ? ["w-1/4", "size-28"] : n <= 20 ? ["w-1/5", "size-20"] : ["w-1/6", "size-14"];
  return (
    <section ref={list} className="relative flex min-h-0 min-w-0 flex-col justify-center" aria-label="Na imprezie">
      <ul className="flex flex-wrap justify-center gap-y-2">
        {rows.map((row) => (
          <li key={row.id} data-row={row.id} className={`flex min-w-0 flex-col items-center px-1 ${cols}`}>
            <Bust {...figure(row)} className={size} />
            <span className={n <= 12 ? `${PLATE} text-2xl leading-9` : PLATE}>{row.nick}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Stół widziany z przodu: osoby za blatem w kolorach z pokoju, przed nimi tabliczki z nickami. Trwająca partia ma jasne drewno, zbiórka ciemne. */
export function TvTable({ table, looks, layout: { tile, lines } }: { table: PartyRoom; looks: Map<string, string | undefined>; layout: TvLayout }) {
  const { title, note } = tableState(table);
  const playing = table.phase === "playing";
  const seats = tile !== "line";
  const cards = tile === "seats" && table.players.length <= CARDS;
  return (
    <li data-row={table.code} className="flex min-h-0 min-w-0 flex-col justify-end">
      {seats && (
        <div className="flex min-h-0 flex-1 justify-center px-3">
          {table.players.map((p) => (
            <span key={p.nick} className={`relative flex min-h-0 min-w-0 flex-1 justify-center ${cards ? "max-w-28" : "max-w-16"}`}>
              <Bust look={lookOr(looks.get(p.nick), p.nick)} color={p.color} className={`h-full w-full ${p.connected ? "" : "opacity-40"}`} />
              {cards && <span className={`${PLATE} absolute bottom-0 leading-6 ${p.connected ? "" : "text-fg-muted"}`}>{p.nick}</span>}
            </span>
          ))}
        </div>
      )}
      <div
        className={`flex shrink-0 items-center justify-between gap-3 rounded-card border-b-4 px-4 ${tile === "seats" ? "h-11" : "h-9"}`}
        style={{ backgroundColor: playing ? PARTY_TABLE.top : PARTY_TABLE.edge, borderColor: playing ? PARTY_TABLE.edge : "var(--color-bg)" }}
      >
        <span className="flex min-w-0 items-center gap-3">
          {tile === "seats" && table.gameId && <GameScene id={table.gameId} className="w-12 shrink-0" />}
          <b className={`truncate ${tile === "seats" ? "text-2xl" : "text-xl"}`}>{title}</b>
        </span>
        <span className="shrink-0 text-lg">{tile === "seats" ? note : playing ? `${Math.floor((table.elapsedMs ?? 0) / 60_000)} min` : table.free ? `wolne ${table.free}` : "komplet"}</span>
      </div>
      {!cards && (
        <p className={`shrink-0 px-2 pt-0.5 text-lg leading-6 ${lines === 1 ? "truncate" : "line-clamp-2"}`}>
          {table.players.flatMap((p) => [
            <span key={p.nick} className={`mr-3 whitespace-nowrap ${p.connected ? "" : "text-fg-muted"}`}>
              <span className="mr-1.5 inline-block size-3 rounded-full border-2" style={{ borderColor: p.color, backgroundColor: p.connected ? p.color : undefined }} aria-hidden />
              {p.nick}
            </span>,
            " ",
          ])}
        </p>
      )}
    </li>
  );
}

/** Kto stoi z boku; przy najwyżej dwóch stołach jest na to miejsce. */
export function Loose({ rows }: { rows: PartyTvRow[] }) {
  if (!rows.length) return null;
  const shown = rows.length > LOOSE ? rows.slice(0, LOOSE - 1) : rows;
  return (
    <section aria-labelledby="tv-loose">
      <h2 id="tv-loose" className="pb-1 text-xl text-fg-muted">Bez stołu</h2>
      <ul className="flex">
        {shown.map((row) => (
          <li key={row.id} className="flex w-1/7 min-w-0 flex-col items-center px-0.5">
            <Bust {...figure(row)} className="size-14" />
            <span className={PLATE}>{row.nick}</span>
          </li>
        ))}
        {rows.length > shown.length && <li className="grid w-1/7 place-items-center font-mono text-2xl font-bold tabular-nums">+{rows.length - shown.length}</li>}
      </ul>
    </section>
  );
}

const winnersOf = (players: PartyLastResult["players"]) => players.filter((p) => p.place === 1);

/** Pasek pod sceną: trzy ostatnie partie i kto je wygrał. */
export function Recent({ results, people }: { results: PartyLastResult[]; people: Map<string, PartyTvRow> }) {
  return (
    <section aria-label="Ostatnie partie">
      <ol className="grid grid-cols-3 gap-8">
        {results.slice(0, 3).map(({ id, gameId, agoMs, players }) => {
          const won = winnersOf(players);
          const tie = won.length === players.length;
          const first = !tie && won.length === 1 ? people.get(won[0].nick) : undefined;
          return (
            <li key={id} className="flex min-w-0 items-center gap-3">
              {first && <Bust {...figure(first)} className="size-14 shrink-0" />}
              <div className="min-w-0 leading-snug">
                <p className="truncate text-xl font-bold">
                  {tie ? "Remis" : won.length > 3 ? `Wygrywa ${plural(won.length, "osoba", "osoby", "osób")}` : joinNicks(won.map((p) => p.nick))} <span className="font-mono tabular-nums">+{won[0]?.points ?? 0}</span>
                </p>
                <p className="truncate text-lg text-fg-muted">{playedName(gameId)} · {ago(agoMs)}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Tylu zwycięzców dostaje po własnym pasie koloru; większa drużyna stoi razem na ciemnym tle. */
const BANDS = 3;
const spot = (color: string): CSSProperties => ({ background: `radial-gradient(closest-side, color-mix(in srgb, ${color} 12%, var(--color-fg)) 86%, transparent 88%)` });

/** Po pasie koloru na osobę, a w nim postać wskakuje w światło reflektora. */
export function Bands({ people }: { people: { nick: string; look?: string; color: string }[] }) {
  return people.map(({ nick, look, color }, i) => (
    <div key={nick} className="relative flex flex-1 items-end justify-center" style={{ backgroundColor: color }}>
      <span className="absolute bottom-[-3rem] left-1/2 aspect-square h-[34rem] -translate-x-1/2" style={spot(color)} aria-hidden />
      <span className="relative animate-[tv-jump_0.7s_ease-out_backwards]" style={{ animationDelay: `${250 + i * 90}ms` }}>
        <Bust look={lookOr(look, nick)} color={color} className={`${people.length === 1 ? "h-[25rem]" : "h-[20rem]"} w-auto`} />
      </span>
    </div>
  ));
}

/** Wygrana partia: cały ekran w kolorze zwycięzcy, a on wskakuje w światło reflektora. Zewnętrzna warstwa zostaje między kolejnymi wynikami, więc kolor przechodzi w kolor. */
export function WinShow({ show, people, leaving }: { show: TvShow; people: Map<string, PartyTvRow>; leaving: boolean }) {
  const colorOf = (nick: string): string => {
    const row = people.get(nick);
    return row ? outfit(row.id as MemberId) : "var(--color-accent)";
  };
  const { winners } = show;
  const bands = winners.length <= BANDS;
  const size = winners.length <= 8 ? "h-36" : "h-28";
  return (
    <div
      className={`fixed inset-0 z-10 overflow-hidden transition-[opacity,background-color] duration-400 ease-settle starting:opacity-0 ${leaving ? "opacity-0" : ""} ${bands ? "text-bg" : ""}`}
      style={{ backgroundColor: bands ? colorOf(winners[0]) : "var(--color-raised)" }}
      role="status"
    >
      <div key={show.id} className="absolute inset-0 flex flex-col transition-opacity duration-400 starting:opacity-0">
        <div className={`flex min-h-0 flex-1 ${bands ? "" : "flex-wrap content-center items-end justify-center gap-x-6 gap-y-4 px-16 pt-8"}`}>
          {bands ? <Bands people={winners.map((nick) => ({ nick, look: people.get(nick)?.look, color: colorOf(nick) }))} /> : winners.map((nick, i) => (
            <div key={nick} className="flex w-40 flex-col items-center">
              <span className="animate-[tv-jump_0.7s_ease-out_backwards]" style={{ animationDelay: `${250 + i * 90}ms` }}>
                <Bust look={lookOr(people.get(nick)?.look, nick)} color={colorOf(nick)} className={`${size} w-auto`} />
              </span>
              <span className={PLATE}>{nick}</span>
            </div>
          ))}
        </div>
        <div className="relative z-1 flex shrink-0 flex-col items-center bg-bg px-12 pt-5 pb-8 text-center text-fg">
          {show.party && <Confetti color={bands ? colorOf(winners[0]) : "var(--color-accent)"} delay={500} spread={4} />}
          <p className="max-w-full text-7xl leading-tight font-extrabold tracking-[-0.03em] text-balance wrap-anywhere">{show.title}</p>
          <p className="text-3xl text-fg-muted">{show.sub}</p>
          {show.leader && (
            <p className="flex items-center gap-3 pt-2 text-3xl font-bold">
              <Crown size="1.1em" weight="fill" className="text-gold" aria-hidden />
              Na prowadzeniu: {show.leader}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

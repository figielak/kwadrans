import type { LobbyPlayer, MafiaView as View } from "@kwadrans/games";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { plural } from "../screens/format.ts";
import { VIBRATE } from "../vibrate.ts";
import { MAFIA_SKY as SKY } from "./colors.ts";
import { ballots, budge, HEART_MS, lights, quake, type Show } from "./mafiaShow.ts";
import { play } from "./mafiaSound.ts";

export type Hour = keyof typeof SKY;
export const hourOf = (phase: View["phase"]): Hour => (phase === "deal" || phase === "night" ? "night" : phase === "day" ? "day" : "vote");

/** Ile koloru gracza zostaje na fasadzie o danej porze; resztę bierze niebo. */
const PAINT: Record<Hour, number> = { night: 52, dawn: 62, day: 88, vote: 64 };
const STARS = [[18, 30], [64, 78], [112, 22], [150, 96], [204, 44], [238, 120], [36, 150], [92, 180], [328, 168], [282, 210], [176, 224], [14, 236]];

/** Niebo na cały ekran: pora dnia zmienia całe światło w pokoju, więc widać ją też na telefonie leżącym obok. */
export function Sky({ hour, mute = false, high = false, className = "fixed -z-1" }: { hour: Hour; mute?: boolean; high?: boolean; className?: string }) {
  return (
    <div className={`pointer-events-none inset-0 overflow-hidden transition-colors duration-1000 ${mute ? "brightness-50 grayscale" : ""} ${className}`} style={{ backgroundColor: SKY[hour] }} aria-hidden>
      <svg viewBox="0 0 360 640" preserveAspectRatio="xMidYMin slice" className="absolute inset-0 size-full">
        <g className={`fill-paper transition-opacity duration-1000 ${hour === "night" ? "" : "opacity-0"}`}>
          {STARS.map(([x, y], i) => <circle key={x} cx={x} cy={y} r={i % 3 ? 0.9 : 1.5} opacity={i % 2 ? 0.45 : 0.8} />)}
          {/* Na zwykłym ekranie księżyc stoi obok tytułu, w odsłonie wyżej, bo tytuł jest tam szerszy. */}
          {/* Wschodzi o zmroku i zachodzi o świcie razem ze światłem. */}
          <path className={`transition-[translate] duration-1000 ease-settle ${hour === "night" ? "" : "translate-y-16"}`} d="M0 0 a22 22 0 1 0 19 32 a18 18 0 0 1 -19 -32 Z" transform={high ? "translate(292 44)" : "translate(268 126)"} opacity="0.9" />
        </g>
      </svg>
      {/* Uśpione miasto za domami graczy i mgła przy bruku. */}
      <svg viewBox="0 0 360 200" preserveAspectRatio="xMidYMax slice" className="absolute inset-x-0 bottom-0 h-3/5 w-full">
        <path className="fill-bg" opacity="0.35" d="M0 200 V92 L16 76 L32 92 V70 H58 V84 L74 62 L90 84 V100 H112 V56 L120 30 L128 56 V88 H150 L166 70 L182 88 V74 H210 V96 L226 78 L242 96 V64 H252 V54 H262 V64 H274 V90 L292 72 L310 90 V80 H336 V98 L348 84 L360 98 V200 Z" />
      </svg>
      <div className="absolute inset-x-0 bottom-0 h-2/3 bg-linear-to-t from-bg to-transparent" />
    </div>
  );
}

const GABLES = ["M4 64 V21 L22 4 L40 21 V64 Z", "M4 64 V25 H10 V17 H16 V9 H28 V17 H34 V25 H40 V64 Z", "M4 64 V20 L10 9 H27 V3 H32 V9 H34 L40 20 V64 Z"];

/** Kamienica gracza: w oknach pali się światło, dopóki ta osoba gra. Opuszczona ma ciemne okna i deski na drzwiach. */
function House({ shape, color, hour, lit, gone, signal, power, wave }: { shape: number; color: string; hour: Hour; lit: boolean; gone: boolean; signal: string; power: number; wave: number | null }) {
  const box = useRef<HTMLSpanElement>(null);
  const seen = useRef({ gone, signal, wave });
  // Zastany stan stoi; rusza się tylko dom, któremu coś się właśnie stało na oczach całego stołu.
  const [before] = useState(gone);
  useEffect(() => {
    const was = seen.current;
    seen.current = { gone, signal, wave };
    if (was.gone !== gone) budge(box.current, gone ? "slump" : "hop");
    else if (!gone && was.wave !== wave && wave !== null) budge(box.current, "hop", 1.3, wave);
    else if (!gone && was.signal !== signal) budge(box.current, "hop", power);
  }, [gone, signal, wave]);
  const wall = gone ? `color-mix(in srgb, ${color} 14%, var(--color-bg))` : `color-mix(in srgb, ${color} ${lit ? PAINT[hour] : 26}%, ${SKY[hour]})`;
  return (
    <span ref={box} className="relative block min-h-0 w-full origin-bottom flex-1">
      <svg viewBox="0 0 44 65" preserveAspectRatio="xMidYMax meet" className="absolute inset-0 size-full" aria-hidden>
        <path d={GABLES[shape % 3]} style={{ fill: wall }} className="transition-[fill] duration-500" stroke={gone ? color : "none"} strokeOpacity="0.45" strokeLinejoin="round" />
        <g className={`transition-[fill] duration-300 ${lit && !gone ? "fill-paper" : "fill-bg"}`}>
          <rect x="19" y="14" width="6" height="7" rx="1" />
          {[10, 26].flatMap((x) => [26, 40].map((y) => <rect key={`${x}${y}`} x={x} y={y} width="8" height="9" rx="1" />))}
        </g>
        <path d="M14 26 V35 M30 26 V35 M14 40 V49 M30 40 V49" style={{ stroke: wall }} strokeWidth="1.2" />
        <path d="M18 64 V56 a4 4 0 0 1 8 0 V64 Z" className="fill-bg" />
        {gone && (
          <path d="M14 53 L30 62 M30 53 L14 62" stroke={color} strokeOpacity="0.7" strokeWidth="2" strokeLinecap="round" className={`origin-center [transform-box:fill-box] ${before ? "" : "animate-[stone-pop_0.35s_ease-out]"}`} />
        )}
        {gone && !before && [15, 22, 28].map((x, i) => <circle key={x} cx={x} cy={12} r={2.4 + i * 0.5} className="animate-[mafia-smoke_1.2s_ease-out_both] fill-fg-muted" style={{ animationDelay: `${i * 130}ms` }} />)}
      </svg>
    </span>
  );
}

interface TownProps {
  v: Pick<View, "players" | "alive">;
  me: string;
  players: LobbyPlayer[];
  hour: Hour;
  /** W czyich oknach pali się światło; domyślnie u wszystkich, którzy grają. */
  lit?: (id: string) => boolean;
  tally?: Record<string, number> | null;
  dim?: (id: string) => boolean;
  marks?: (id: string) => ReactNode;
  /** Jawne zdarzenie przy domu (gotowość, karta): po zmianie dom podskakuje. Mój niejawny wybór nigdy tu nie trafia. */
  signal?: (id: string) => string;
  /** Fala radości po spokojnej nocy. */
  cheer?: boolean;
  /** Osoby do wskazania. Zaznaczenie widać tylko z bliska: kreska i kropka przy nicku, bez koloru i obwódki. */
  pick?: { open: (id: string) => boolean; chosen: string | null; onPick: (id: string) => void };
  className?: string;
}

/** Miasteczko: po jednej kamienicy na osobę, zawsze w tym samym miejscu. */
export function Town({ v, me, players, hour, lit, tally, dim, marks, signal, cheer = false, pick, className = "" }: TownProps) {
  const wide = v.players.length <= 8;
  return (
    <ul className={`grid min-h-0 flex-1 auto-rows-fr gap-x-1 gap-y-1.5 ${wide ? "max-h-88 grid-cols-4" : "max-h-108 grid-cols-5"} ${className}`} aria-label="Osoby w grze">
      {v.players.map((id, i) => {
        const p = players.find((pl) => pl.id === id);
        const nick = p?.nick ?? "Gracz";
        const living = v.alive.includes(id);
        const chosen = pick?.chosen === id;
        const votes = tally?.[id];
        const body = (
          <>
            <House shape={i} color={p?.color ?? "var(--color-line-2)"} hour={hour} lit={living && (lit?.(id) ?? true)} gone={!living}
              signal={`${lit?.(id) ?? true}|${votes ?? 0}|${signal?.(id) ?? ""}`} power={votes ? 0.8 + votes * 0.15 : 0.8} wave={cheer ? i * 45 : null} />
            <span className={`block w-full shrink-0 text-center leading-tight font-semibold wrap-anywhere ${wide ? "text-[13px]" : "text-[11px]"} ${living ? (chosen ? "underline decoration-2 underline-offset-3" : "") : "line-through opacity-75"}`}>
              {nick}{id === me && " (ty)"}
            </span>
            {!living && <span className="sr-only">poza grą</span>}
            <span className={`mt-0.5 size-1 shrink-0 rounded-full ${chosen ? "bg-fg" : ""}`} aria-hidden />
            {votes ? (
              <span key={votes} role="img" aria-label={plural(votes, "głos", "głosy", "głosów")} className="absolute top-0 right-0 grid h-6 min-w-6 animate-[stone-pop_0.35s_ease-out] place-items-center rounded-full bg-fg px-1.5 font-mono text-xs font-bold text-bg tabular-nums">{votes}</span>
            ) : null}
            {marks?.(id)}
          </>
        );
        const box = `relative flex size-full min-h-18 flex-col items-center ${dim?.(id) ? "opacity-45" : ""}`;
        return (
          <li key={id} className="min-h-0 min-w-0">
            {pick?.open(id) ? <button type="button" className={`${box} press`} aria-pressed={chosen} onClick={() => pick.onPick(id)}>{body}</button> : <div className={box}>{body}</div>}
          </li>
        );
      })}
    </ul>
  );
}

/** Długi nick dostaje mniejszy krój, żeby został w jednej linii. */
export const nameSize = (text: string) => (text.length <= 7 ? "text-[56px]" : text.length <= 11 ? "text-[42px]" : "text-[28px]");

/** Ile z podanych chwil już minęło od wejścia na ekran. */
function usePassed(times: number[]) {
  const [ms, setMs] = useState(-1);
  useEffect(() => {
    const timers = [...new Set(times)].map((t) => setTimeout(() => setMs(t), t));
    return () => timers.forEach(clearTimeout);
  }, []);
  return ms;
}

/**
 * Odsłona na cały ekran, ta sama na każdym telefonie: świt (okna zapalają się, aż jedno zostaje ciemne) i liczenie głosów.
 * Zakrywa też nagłówek i tacę, bo stan pod spodem zna już wynik. Dotknięcie jej nie kończy: cały stół dowiaduje się naraz.
 */
export function MafiaShow({ show: { view: v, entry, named }, me, players }: { show: Show; me: string; players: LobbyPlayer[] }) {
  const { out } = entry;
  const dawn = entry.type === "night";
  // Skutek nocy i głosowania to jedna osoba mniej, więc przed nim żyli obecni i ona.
  const before = v.players.filter((id) => v.alive.includes(id) || id === out);
  const [at] = useState(() => lights(before, out, `${v.nonce}:${v.log.length}`));
  const [votes] = useState(() => (entry.type === "vote" ? ballots(entry.tally, out, `${v.nonce}:${v.log.length}`) : []));
  const ms = usePassed(dawn ? Object.values(at) : votes.map((b) => b.at));
  useEffect(() => {
    if (dawn) play("dawn");
  }, []);
  // Każdy telefon na stole stuka w tej samej chwili: głosy, serce i imię czuć w blacie.
  useEffect(() => {
    if (dawn || ms < 0) return;
    play("vote");
    navigator.vibrate?.(VIBRATE.count);
  }, [ms]);
  useEffect(() => {
    const heart = setTimeout(() => {
      play("heart");
      navigator.vibrate?.(VIBRATE.heart);
    }, HEART_MS);
    return () => clearTimeout(heart);
  }, []);
  const scene = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!named) return;
    play(out ? "out" : "safe");
    if (out) quake(scene.current);
    // O świcie wibruje już nowa faza (`Game.tsx`), a u osoby, która odpadła, `harm`.
    if (out && !dawn && out !== me) navigator.vibrate?.(VIBRATE.fall);
  }, [named]);
  const tally: Record<string, number> = {};
  for (const b of votes) if (b.at <= ms) tally[b.id] = (tally[b.id] ?? 0) + 1;
  const nick = players.find((p) => p.id === out)?.nick ?? "Gracz";
  const mine = named && out === me;
  const [small, big] = !named
    ? ["", dawn ? "Miasto się budzi…" : "Liczymy głosy…"]
    : out ? [mine ? "Twoje światło zgasło" : dawn ? "Tej nocy odpada" : "Miasto usuwa", nick] : ["", dawn ? "Wszyscy przeżyli" : "Nikt nie odpada"];
  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-bg">
      <Sky high hour={dawn ? (named ? "dawn" : "night") : "vote"} className="absolute" />
      <div className={`absolute inset-0 bg-bg transition-opacity duration-700 ${mine ? "opacity-85" : "opacity-0"}`} aria-hidden />
      <div ref={scene} className="relative mx-auto flex h-full max-w-md flex-col gap-6 px-4 pt-[calc(var(--top)+2rem)] pb-10">
        <div className="flex h-28 shrink-0 flex-col justify-end" role="status">
          <div key={String(named)} className={named ? "origin-left animate-[mafia-name_0.5s_var(--ease-settle)]" : ""}>
            {small && <p className="text-lg font-semibold">{small}</p>}
            <p className={`leading-none font-extrabold tracking-[-0.03em] wrap-anywhere ${named && out ? nameSize(nick) : "text-[34px]"}`}>{big}</p>
          </div>
        </div>
        <Town v={{ players: v.players, alive: named ? v.alive : before }} me={me} players={players} hour={dawn ? "night" : "vote"} lit={(id) => !dawn || named || at[id] <= ms} tally={dawn ? null : tally} cheer={named && dawn && !out} />
      </div>
    </div>
  );
}

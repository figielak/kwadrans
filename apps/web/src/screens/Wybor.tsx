import { Bird, Cards, Crown, DiceFive, Play, Shuffle, SquaresFour, X } from "@phosphor-icons/react";
import { GAMES, PLAYER_COLORS } from "@kwadrans/games";
import { type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import { GamePreview } from "../games/previews.tsx";
import { VIBRATE } from "../vibrate.ts";
import { BLURBS, ICONS } from "./Lobby.tsx";
import { SECTIONS } from "./MiniGames.tsx";
import { Screen, StickyBar, TopBar } from "./ui.tsx";

/**
 * Prototyp 31-05: trzy sposoby wybierania mini-gry i kafle gier głównych, tylko w dev pod `/dev/wybor`.
 * Dane zmyślone, nic nie idzie do serwera. Znika w 31-08, gdy wybrany wariant trafi na prawdziwy ekran.
 */

const ME = PLAYER_COLORS[0];
const GUESTS = [
  { id: "ola", nick: "Ola", color: PLAYER_COLORS[1] },
  { id: "zuza", nick: "Zuza", color: PLAYER_COLORS[2] },
  { id: "kuba", nick: "Kuba", color: PLAYER_COLORS[3] },
];
type Guest = (typeof GUESTS)[number];
type Wishes = Record<string, Guest[]>;

const IDS = SECTIONS.flatMap(([, ids]) => ids);
/** Trójka ustalona przy wejściu: dotknięta karta zostaje na swoim miejscu (S-1). */
const FOR_YOU = [
  { id: "schulte", reason: "Ola · bez wyniku" },
  { id: "wieza", reason: "Kuba +1 piętro" },
  { id: "rytm", reason: "Dziś nie grane" },
];
const RECORDS: Record<string, string> = { schulte: "Rekord stołu: Zuza 18,4 s", wieza: "Rekord stołu: Kuba 24 piętra", rytm: "Rekord stołu: Ola 17 ms" };
const recordOf = (id: string) => RECORDS[id] ?? "Pobijcie rekord stołu";
/** Zmyślone miejsca: co czwarta gra bez wyniku. */
const placeOf = (id: string) => (IDS.indexOf(id) * 5) % 4;
const SHORT: Record<string, string> = { "Refleks i czas": "Refleks", "Pamięć i wiedza": "Pamięć", Liczby: "Liczby", Precyzja: "Precyzja", "Uwaga i ryzyko": "Uwaga" };

const OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const IN_OUT = "cubic-bezier(0.77, 0, 0.175, 1)";
const FLY_MS = 260;

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Prototyp używa istniejących wzorów; własne wpisy w tabeli dostanie dopiero wybrany wariant (31-06). */
const buzz = (kind: "place" | "cup") => navigator.vibrate?.(VIBRATE[kind]);
const other = (current: string | null) => {
  const rest = IDS.filter((id) => id !== current);
  return rest[Math.floor(Math.random() * rest.length)];
};

/** Ugięcie pod palcem w 100 ms i sprężysty powrót; wspólne dla wszystkich kafli prototypu. */
const PRESS = "transition-transform duration-180 ease-[cubic-bezier(0.34,1.56,0.64,1)] active:scale-[0.94] active:duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const ring = (on: boolean) => (on ? { boxShadow: `inset 0 0 0 2px ${ME}` } : undefined);

/** Lot miniatury z dotkniętego kafla do miejsca wyboru: leci kopia celu, więc na końcu jest ostra. Nowy lot przerywa poprzedni; stan pod spodem jest gotowy od razu. */
function useFlight() {
  const from = useRef<DOMRect | null>(null);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  return {
    take(source: Element | null | undefined) {
      stop.current?.();
      from.current = source && !calm() ? source.getBoundingClientRect() : null;
    },
    land(target: HTMLElement | null) {
      const start = from.current;
      from.current = null;
      if (!start || !target) return;
      const to = target.getBoundingClientRect();
      const ghost = target.cloneNode(true) as HTMLElement;
      Object.assign(ghost.style, { position: "fixed", margin: "0", left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px`, zIndex: "30", pointerEvents: "none", transformOrigin: "top left" });
      document.body.append(ghost);
      target.style.opacity = "0";
      const flight = ghost.animate([{ transform: `translate(${start.left - to.left}px, ${start.top - to.top}px) scale(${start.width / to.width})` }, { transform: "none" }], { duration: FLY_MS, easing: IN_OUT });
      const end = () => {
        stop.current = null;
        flight.cancel();
        ghost.remove();
        target.style.opacity = "";
      };
      stop.current = end;
      flight.onfinish = () => {
        end();
        target.animate([{ transform: "scale(1.06)" }, { transform: "none" }], { duration: 180, easing: OUT });
      };
    },
  };
}

/** Pokaz, który każde dotknięcie kończy od razu, bez wybierania tego, co było pod palcem. */
function useShow() {
  const finish = useRef<(() => void) | null>(null);
  useEffect(() => {
    const down = (e: Event) => {
      if (!finish.current) return;
      finish.current();
      const swallow = (click: Event) => {
        click.stopPropagation();
        click.preventDefault();
      };
      addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => removeEventListener("click", swallow, { capture: true }), 400);
      e.stopPropagation();
    };
    addEventListener("pointerdown", down, true);
    return () => {
      removeEventListener("pointerdown", down, true);
      finish.current = null;
    };
  }, []);
  return finish;
}

function Wants({ who, className = "absolute top-1 right-1" }: { who?: Guest[]; className?: string }) {
  if (!who?.length) return null;
  return (
    <span className={`flex gap-0.5 ${className}`} role="img" aria-label={`Chcą zagrać: ${who.map((g) => g.nick).join(", ")}`}>
      {who.map((g) => (
        <span key={g.id} className="grid size-5 animate-[stone-pop_0.35s_ease-out] place-items-center rounded-full text-[11px] font-extrabold text-bg ring-2 ring-raised" style={{ backgroundColor: g.color }}>
          {g.nick[0]}
        </span>
      ))}
    </span>
  );
}

function Place({ id }: { id: string }) {
  const place = placeOf(id);
  return (
    <span className="flex items-center gap-1 text-[11px] text-fg-muted">
      {place === 1 && <Crown size={12} weight="fill" className="text-gold" aria-hidden />}
      {place ? <span className="whitespace-nowrap"><span className="font-mono tabular-nums">{place}.</span> miejsce</span> : "Bez wyniku"}
    </span>
  );
}

interface VariantProps {
  picked: string | null;
  setPicked: (id: string) => void;
  wishes: Wishes;
  onPlay: (thumb: Element | null) => void;
}

const PlayButton = ({ id, busy, onClick }: { id: string; busy?: boolean; onClick: () => void }) => (
  <button type="button" className="btn btn-primary min-w-0 flex-1" disabled={busy} onClick={onClick}>
    {!busy && <Play size={20} weight="fill" aria-hidden />}
    <span className="truncate">{busy ? "Losuję…" : `Zagraj: ${GAMES[id].name}`}</span>
  </button>
);
const DrawButton = ({ onClick, wide }: { onClick: () => void; wide?: boolean }) => (
  <button type="button" className={`btn btn-ghost ${wide ? "w-full" : "size-13.5 shrink-0 p-0"}`} aria-label="Losuj grę" onClick={onClick}>
    <Shuffle size={20} weight="bold" aria-hidden />
    {wide && "Losuj grę"}
  </button>
);

/** A. Lista jak dziś, ale zwarta: trzy propozycje w rzędzie, skróty kategorii, lot do tacy, „Losuj” skacze po kaflach. */
function ListVariant({ picked, setPicked, wishes, onPlay }: VariantProps) {
  const thumb = useRef<HTMLDivElement>(null);
  const flight = useFlight();
  const show = useShow();
  const [hop, setHop] = useState<string | null>(null);
  const [section, setSection] = useState<string>(SECTIONS[0][0]);

  useLayoutEffect(() => {
    if (!picked) return;
    flight.land(thumb.current);
    // Taca urosła: dotknięty kafel, który by przykryła, wysuwa się nad nią.
    const tile = document.querySelector(`[data-game="${picked}"]`);
    const over = (tile?.getBoundingClientRect().bottom ?? 0) + 8 - (document.querySelector(".tray")?.getBoundingClientRect().top ?? innerHeight);
    if (over > 0 && over < 200) scrollBy({ top: over, behavior: calm() ? "auto" : "smooth" });
  }, [picked]);

  useEffect(() => {
    const onScroll = () => {
      const seen = SECTIONS.filter(([title]) => (document.getElementById(`s-${title}`)?.getBoundingClientRect().top ?? Infinity) < 180);
      setSection(seen.at(-1)?.[0] ?? SECTIONS[0][0]);
    };
    addEventListener("scroll", onScroll, { passive: true });
    return () => removeEventListener("scroll", onScroll);
  }, []);

  function pick(id: string, source: Element | null) {
    if (id === picked) return;
    buzz("place");
    flight.take(source?.querySelector("[data-thumb]"));
    setPicked(id);
  }

  function draw() {
    const winner = other(picked);
    const tile = document.querySelector(`[data-game="${winner}"]`)!;
    tile.scrollIntoView({ block: "center" });
    const end = () => {
      clearTimeout(timer);
      show.current = null;
      setHop(null);
      buzz("cup");
      flight.take(tile.querySelector("[data-thumb]"));
      setPicked(winner);
      if (!calm()) tile.animate([{ transform: "scale(0.94)" }, { transform: "scale(1.08)", offset: 0.5 }, { transform: "none" }], { duration: 320, easing: OUT });
    };
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (calm()) return end();
    // Skacze tylko po kaflach, które widać między skrótami a tacą, i staje na wylosowanym.
    const top = document.querySelector("[data-chips]")!.getBoundingClientRect().bottom;
    const bottom = document.querySelector(".tray")!.getBoundingClientRect().top;
    const visible = [...document.querySelectorAll<HTMLElement>("[data-game]")]
      .filter((t) => t.getBoundingClientRect().top >= top - 8 && t.getBoundingClientRect().bottom <= bottom + 8)
      .map((t) => t.dataset.game!)
      .filter((id) => id !== winner);
    let last = "";
    let step = 0;
    const next = () => {
      if (step === HOPS.length || visible.length < 2) return end();
      const pool = visible.filter((id) => id !== last);
      last = pool[Math.floor(Math.random() * pool.length)];
      setHop(last);
      buzz("place");
      timer = setTimeout(next, HOPS[step++]);
    };
    show.current = end;
    next();
  }

  return (
    <>
      <section className="flex flex-col gap-2">
        <h2 className="section-title">Dla was teraz</h2>
        <div className="grid grid-cols-3 gap-2">
          {FOR_YOU.map(({ id, reason }) => (
            <button key={id} type="button" aria-pressed={picked === id} className={`tile relative flex min-w-0 flex-col gap-1 bg-raised p-2 text-left ${PRESS}`} style={ring(picked === id)} onClick={(e) => pick(id, e.currentTarget)}>
              <div data-thumb>
                <GamePreview id={id} color={ME} still={picked !== id} />
              </div>
              <span className="text-sm leading-tight font-bold">{GAMES[id].name}</span>
              <span className="mt-auto text-[11px] leading-tight text-fg-muted">{reason}</span>
              <Wants who={wishes[id]} />
            </button>
          ))}
        </div>
      </section>
      <nav data-chips aria-label="Kategorie" className="sticky top-0 z-10 -mx-4 grid grid-cols-5 gap-1 bg-bg px-4 py-1">
        {SECTIONS.map(([title]) => (
          <button
            key={title}
            type="button"
            aria-current={section === title}
            className={`min-h-12 rounded-chip text-xs font-semibold transition-colors duration-100 ${section === title ? "bg-raised text-fg" : "text-fg-muted"}`}
            onClick={() => document.getElementById(`s-${title}`)?.scrollIntoView({ behavior: calm() ? "auto" : "smooth" })}
          >
            {SHORT[title] ?? title}
          </button>
        ))}
      </nav>
      {SECTIONS.map(([title, ids]) => (
        <section key={title} id={`s-${title}`} className="scroll-mt-16">
          <h2 className="label mb-2">{title}</h2>
          <div className="grid grid-cols-3 gap-2">
            {ids.map((id) => (
              <button
                key={id}
                type="button"
                data-game={id}
                aria-pressed={picked === id}
                className={`relative flex min-h-20 flex-col gap-1 rounded-btn bg-raised p-2 text-left ${PRESS} ${hop && hop !== id ? "opacity-50" : ""}`}
                style={hop === id ? { boxShadow: "inset 0 0 0 3px var(--color-fg)" } : ring(picked === id && !hop)}
                onClick={(e) => pick(id, e.currentTarget)}
              >
                <div data-thumb className="w-full">
                  <GamePreview id={id} color={ME} still={picked !== id} />
                </div>
                <span className="text-sm leading-tight font-bold">{GAMES[id].name}</span>
                <span className="mt-auto">
                  <Place id={id} />
                </span>
                <Wants who={wishes[id]} />
              </button>
            ))}
          </div>
        </section>
      ))}
      <StickyBar className="mt-auto">
        <div className="flex w-full min-w-0 flex-col gap-2.5">
          {picked && (
            <div className="flex items-center gap-3">
              <div ref={thumb} className="w-24 shrink-0">
                <GamePreview key={picked} id={picked} color={ME} on="surface" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-lg leading-tight font-bold">{GAMES[picked].name}</p>
                <p className="truncate text-sm text-fg-muted">{recordOf(picked)}</p>
              </div>
            </div>
          )}
          <div className="flex gap-2">
            {picked && <PlayButton id={picked} busy={!!hop} onClick={() => onPlay(thumb.current)} />}
            <DrawButton wide={!picked} onClick={draw} />
          </div>
        </div>
      </StickyBar>
    </>
  );
}
/** Odstępy skoków „Losuj” w ms: coraz wolniej, razem około 1,1 s. */
const HOPS = [50, 55, 65, 75, 90, 110, 140, 200, 300];

/** B. Scena: wybrana gra gra na górze cały czas, pod nią gęsta siatka; „Losuj” kręci bębnem na scenie. */
function StageVariant({ picked, setPicked, wishes, onPlay }: VariantProps) {
  const stage = useRef<HTMLDivElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const reel = useRef<HTMLDivElement>(null);
  const flight = useFlight();
  const show = useShow();
  const [strip, setStrip] = useState<string[] | null>(null);
  const id = picked ?? FOR_YOU[0].id;
  const why = FOR_YOU.find((f) => f.id === id)?.reason;

  useLayoutEffect(() => {
    if (picked) flight.land(preview.current);
  }, [picked]);

  function pick(next: string, source: Element) {
    if (next === id) return;
    buzz("place");
    flight.take(source.querySelector("[data-thumb]"));
    setPicked(next);
  }

  function draw() {
    const winner = other(id);
    if (calm()) return setPicked(winner);
    const between = IDS.filter((x) => x !== winner && x !== id).sort(() => Math.random() - 0.5).slice(0, 9);
    setStrip([id, ...between, winner]);
  }

  useLayoutEffect(() => {
    if (!strip || !reel.current) return;
    const height = stage.current!.clientHeight;
    const spin = reel.current.animate([{ transform: "none" }, { transform: `translateY(${-(strip.length - 1) * height}px)` }], { duration: 1200, easing: "cubic-bezier(0.15, 0.85, 0.25, 1)", fill: "forwards" });
    const ticks = [60, 130, 210, 310, 440, 640].map((ms) => setTimeout(() => buzz("place"), ms));
    const end = () => {
      ticks.forEach(clearTimeout);
      show.current = null;
      buzz("cup");
      setPicked(strip.at(-1)!);
      setStrip(null);
      stage.current?.animate([{ transform: "scale(1.04)" }, { transform: "none" }], { duration: 220, easing: OUT });
    };
    show.current = end;
    spin.onfinish = end;
    return () => {
      ticks.forEach(clearTimeout);
      spin.onfinish = null;
      spin.cancel();
    };
  }, [strip]);

  return (
    <>
      <section className="sticky top-0 z-10 -mx-4 bg-bg px-4 pt-1 pb-2" aria-label="Wybrana gra">
        <div className="tile flex flex-col gap-2 p-2.5">
          <div ref={stage} className="relative h-36 overflow-hidden rounded-card bg-bg">
            {strip ? (
              <div ref={reel}>
                {strip.map((x, i) => (
                  <div key={i} className="flex h-36 items-center justify-center">
                    <GamePreview id={x} color={ME} still scale={0.9} on="surface" className="h-36" />
                  </div>
                ))}
              </div>
            ) : (
              <div ref={preview} className="mx-auto aspect-[8/5] h-36">
                <GamePreview key={id} id={id} color={ME} scale={0.9} on="surface" />
              </div>
            )}
          </div>
          <div className="flex min-h-11 items-center gap-2 px-1">
            <div className="min-w-0 flex-1">
              <p className="truncate text-lg leading-tight font-bold" aria-live="polite">{strip ? "Losuję…" : GAMES[id].name}</p>
              <p className="truncate text-sm text-fg-muted">{strip ? "Dotknij, żeby zatrzymać" : (why ?? recordOf(id))}</p>
            </div>
            {!strip && <Wants who={wishes[id]} className="shrink-0" />}
          </div>
        </div>
      </section>
      {SECTIONS.map(([title, ids]) => (
        <section key={title}>
          <h2 className="label mb-2">{title}</h2>
          <div className="grid grid-cols-3 gap-1.5">
            {ids.map((x) => (
              <button key={x} type="button" aria-pressed={id === x} className={`relative flex min-h-12 items-center gap-1.5 rounded-chip bg-surface p-1.5 text-left ${PRESS}`} style={ring(id === x)} onClick={(e) => pick(x, e.currentTarget)}>
                <div data-thumb className="w-9 shrink-0">
                  <GamePreview id={x} color={ME} still scale={0.22} on="surface" />
                </div>
                <span className="min-w-0 text-xs leading-tight font-semibold break-words">{GAMES[x].name}</span>
                <Wants who={wishes[x]} className="absolute -top-1.5 -right-1" />
              </button>
            ))}
          </div>
        </section>
      ))}
      <StickyBar className="mt-auto">
        <PlayButton id={id} busy={!!strip} onClick={() => onPlay(preview.current)} />
        <DrawButton onClick={draw} />
      </StickyBar>
    </>
  );
}

/** C. Rozdanie: trzy karty na stole zamiast listy. Wybierasz jedną, rozdajesz inne albo losujesz; pełna lista na życzenie. */
function DealVariant({ picked, setPicked, wishes, onPlay }: VariantProps) {
  const [hand, setHand] = useState(() => FOR_YOU.map((f) => f.id));
  const [hidden, setHidden] = useState(false);
  const [all, setAll] = useState(false);
  const cards = useRef<(HTMLButtonElement | null)[]>([]);
  const show = useShow();
  const deck = useRef<string[]>([]);
  const [chosen, setChosen] = useState<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  /** Następne trzy gry; talia wraca dopiero po przejściu przez wszystkie, więc nic się nie powtarza. */
  function nextThree(first?: string) {
    if (deck.current.length < 4) deck.current = IDS.filter((x) => !hand.includes(x)).sort(() => Math.random() - 0.5);
    const rest = deck.current.filter((x) => x !== first);
    deck.current = rest.slice(first ? 2 : 3);
    return first ? [rest[0], first, rest[1]] : rest.slice(0, 3);
  }

  function pick(id: string) {
    buzz("place");
    setChosen(id);
    setPicked(id);
  }

  /** Karty zjeżdżają na środek, tasują się i wychodzą nowe; `winner` zostaje od razu wybrany. */
  function deal(winner?: string) {
    const next = nextThree(winner);
    const end = () => {
      timers.current.forEach(clearTimeout);
      show.current = null;
      setHand(next);
      setHidden(false);
      setChosen(winner ?? null);
      if (winner) {
        setPicked(winner);
        buzz("cup");
      }
    };
    if (calm()) return end();
    setChosen(null);
    setHidden(true);
    show.current = end;
    timers.current = [setTimeout(end, winner ? 1000 : 320)];
    if (!winner) return;
    [260, 440, 640].forEach((ms, k) =>
      timers.current.push(
        setTimeout(() => {
          buzz("place");
          const side = k % 2 ? -1 : 1;
          cards.current[k % 3]?.animate([{ translate: "0 0" }, { translate: `${side * 90}px -14px`, offset: 0.5 }, { translate: "0 0" }], { duration: 170 + k * 40, easing: IN_OUT });
        }, ms),
      ),
    );
  }

  const live = chosen && hand.includes(chosen) ? chosen : null;
  if (all)
    return (
      <>
        <div className="flex items-center justify-between">
          <h2 className="section-title">Wszystkie gry</h2>
          <button type="button" className="btn-icon" aria-label="Wróć do kart" onClick={() => setAll(false)}>
            <X size={22} weight="bold" aria-hidden />
          </button>
        </div>
        {SECTIONS.map(([title, ids]) => (
          <section key={title}>
            <h3 className="label mb-2">{title}</h3>
            <div className="grid grid-cols-3 gap-2">
              {ids.map((id) => (
                <button
                  key={id}
                  type="button"
                  className={`relative flex min-h-20 flex-col gap-1 rounded-btn bg-raised p-2 text-left ${PRESS}`}
                  onClick={() => {
                    setHand((h) => (h.includes(id) ? h : [h[0], id, h[2]]));
                    pick(id);
                    setAll(false);
                    scrollTo(0, 0);
                  }}
                >
                  <GamePreview id={id} color={ME} still />
                  <span className="text-sm leading-tight font-bold">{GAMES[id].name}</span>
                  <Wants who={wishes[id]} />
                </button>
              ))}
            </div>
          </section>
        ))}
      </>
    );

  return (
    <>
      <h2 className="section-title">W co gramy?</h2>
      <div className="grid grid-cols-3 gap-2 px-1 pt-4 pb-2">
        {hand.map((id, i) => {
          const on = live === id;
          const away = live !== null && !on;
          const fan = [-5, 0, 5][i];
          // Zebrane karty leżą na środku; wybrana unosi się prosto, pozostałe robią jej miejsce.
          const transform = hidden ? `translateX(${(1 - i) * 107}%) rotate(${fan / 2}deg)` : on ? "translateY(-10px) scale(1.08)" : `translateY(${i === 1 ? 0 : 8}px) rotate(${fan}deg) ${away ? "scale(0.93)" : ""}`;
          return (
            <div key={i} className={`transition-[transform,opacity] duration-260 ease-[cubic-bezier(0.34,1.3,0.64,1)] ${on ? "z-1" : ""} ${away ? "opacity-60" : ""}`} style={{ transform }}>
              <button
                ref={(el) => {
                  cards.current[i] = el;
                }}
                type="button"
                aria-pressed={on}
                disabled={hidden}
                className={`relative flex h-40 w-full flex-col gap-1.5 rounded-tile bg-raised p-2 text-left ring-1 ring-line ${PRESS}`}
                style={on ? { boxShadow: `inset 0 0 0 2.5px ${ME}` } : undefined}
                onClick={() => (on ? undefined : pick(id))}
              >
                {hidden ? (
                  <span className="m-auto text-fg-subtle">
                    <Cards size={36} aria-hidden />
                  </span>
                ) : (
                  <>
                    <GamePreview id={id} color={ME} still={!on} />
                    <span className="text-sm leading-tight font-bold">{GAMES[id].name}</span>
                    <span className="mt-auto text-[11px] leading-tight text-fg-muted">{FOR_YOU.find((f) => f.id === id)?.reason ?? (placeOf(id) ? `Jesteś ${placeOf(id)}.` : "Bez twojego wyniku")}</span>
                    <Wants who={wishes[id]} className="absolute -top-2 -right-1" />
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
      <div className="flex min-h-24 flex-col items-center justify-center gap-1 px-2 text-center" aria-live="polite">
        {live ? (
          <>
            <p className="text-sm leading-snug">{BLURBS[live]}</p>
            <p className="text-sm text-fg-muted">{recordOf(live)}</p>
          </>
        ) : (
          <p className="text-sm text-fg-muted">{hidden ? "Tasowanie…" : "Dotknij karty, żeby ją wybrać"}</p>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn btn-ghost" onClick={() => deal()}>
          <Cards size={20} aria-hidden />
          Rozdaj inne
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => setAll(true)}>
          <SquaresFour size={20} aria-hidden />
          Wszystkie
        </button>
      </div>
      <StickyBar className="mt-auto">
        {live && <PlayButton id={live} onClick={() => onPlay(cards.current[hand.indexOf(live)]?.firstElementChild ?? null)} />}
        <DrawButton wide={!live} onClick={() => deal(other(picked))} />
      </StickyBar>
    </>
  );
}

const scenes: Record<string, { hint: string; art: ReactNode }> = {
  kapsle: {
    hint: "8 rund · strzelacie razem",
    art: (
      <>
        {[22, 15, 8].map((r, i) => <circle key={r} cx="52" cy="25" r={r} className={i % 2 ? "fill-raised" : "fill-line"} />)}
        <circle cx="47" cy="22" r="5" fill={PLAYER_COLORS[0]} />
        <circle cx="62" cy="33" r="5" fill={PLAYER_COLORS[1]} />
        <circle cx="16" cy="38" r="5" fill={PLAYER_COLORS[2]} />
        <path d="M21 36 L33 31" className="stroke-fg" strokeWidth="1.5" strokeDasharray="2 2" />
      </>
    ),
  },
  minigolf: {
    hint: "9 dołków · własne tempo",
    art: (
      <>
        <rect x="6" y="7" width="68" height="36" rx="8" className="fill-grass" />
        <ellipse cx="40" cy="34" rx="11" ry="5" className="fill-water" />
        <circle cx="62" cy="18" r="3" className="fill-bg" />
        <path d="M62 18 V7 L69 10 L62 13" className="fill-accent stroke-fg" strokeWidth="1" />
        <circle cx="16" cy="34" r="3.5" fill={PLAYER_COLORS[0]} />
        <path d="M20 31 Q38 12 57 17" fill="none" className="stroke-fg" strokeWidth="1.5" strokeDasharray="2 3" />
      </>
    ),
  },
  "wyscig-kurczakow": {
    hint: "5 gonitw · skaczesz palcem",
    art: (
      <>
        {[14, 27, 40].map((y) => <path key={y} d={`M4 ${y} H76`} className="stroke-line-2" strokeWidth="1.5" />)}
        <path d="M46 14 V8 M54 27 V20 M38 40 V33" className="stroke-accent" strokeWidth="3" strokeLinecap="round" />
        <Bird x="28" y="1" size={13} weight="fill" color={PLAYER_COLORS[1]} />
        <Bird x="58" y="14" size={13} weight="fill" color={PLAYER_COLORS[0]} />
        <Bird x="14" y="27" size={13} weight="fill" color={PLAYER_COLORS[3]} />
      </>
    ),
  },
};
const Scene = ({ id }: { id: string }) => (
  <svg viewBox="0 0 80 50" className="w-full rounded-card bg-bg" aria-hidden>
    {scenes[id].art}
  </svg>
);

/** Kafle gier głównych w lobby (L-27): dziś, sama scenka, scenka ze wskazówką. */
function LobbyTiles() {
  const [on, setOn] = useState<string | null>(null);
  const ids = Object.keys(scenes);
  const pick = (key: string) => {
    buzz("place");
    setOn(key);
  };
  return (
    <>
      <p className="text-sm text-fg-muted">Jak mają wyglądać gry główne w lobby? Dotknij kafla, żeby sprawdzić reakcję.</p>
      <section>
        <h2 className="label mb-2">Dziś</h2>
        <div className="grid grid-cols-3 gap-2">
          {ids.map((id) => {
            const GameIcon = ICONS[id] ?? DiceFive;
            return (
              <button key={id} type="button" className="tile flex min-h-23 flex-col items-start justify-between gap-2 p-3 text-left transition-transform duration-180 active:scale-[0.98]">
                <GameIcon size={22} aria-hidden />
                <span className="text-sm leading-tight font-bold">{GAMES[id].name}</span>
              </button>
            );
          })}
        </div>
      </section>
      <section>
        <h2 className="label mb-2">1. Scenka, trzy w rzędzie</h2>
        <div className="grid grid-cols-3 gap-2">
          {ids.map((id) => (
            <button key={id} type="button" aria-pressed={on === `1${id}`} className={`flex flex-col gap-1.5 rounded-btn bg-raised p-2 text-left ${PRESS}`} style={ring(on === `1${id}`)} onClick={() => pick(`1${id}`)}>
              <Scene id={id} />
              <span className="text-sm leading-tight font-bold">{GAMES[id].name}</span>
              <span className="mt-auto font-mono text-[11px] text-fg-muted tabular-nums">2-6 os.</span>
            </button>
          ))}
        </div>
      </section>
      <section>
        <h2 className="label mb-2">2. Scenka i wskazówka, dwa w rzędzie</h2>
        <div className="grid grid-cols-2 gap-2">
          {ids.map((id) => (
            <button key={id} type="button" aria-pressed={on === `2${id}`} className={`flex flex-col gap-1.5 rounded-btn bg-raised p-2.5 text-left ${PRESS}`} style={ring(on === `2${id}`)} onClick={() => pick(`2${id}`)}>
              <Scene id={id} />
              <span className="leading-tight font-bold">{GAMES[id].name}</span>
              <span className="text-xs leading-tight text-fg-muted">{scenes[id].hint}</span>
            </button>
          ))}
        </div>
      </section>
    </>
  );
}

/** Dalszy krok po „Zagraj”: miniatura z wyboru rośnie w podgląd instrukcji. */
function Next({ id, flight, onBack }: { id: string; flight: ReturnType<typeof useFlight>; onBack: () => void }) {
  const preview: RefObject<HTMLDivElement | null> = useRef(null);
  useLayoutEffect(() => {
    scrollTo(0, 0);
    flight.land(preview.current);
  }, []);
  return (
    <Screen dropped={false}>
      <h1 className="screen-title pt-4">{GAMES[id].name}</h1>
      <div ref={preview} className="mx-auto w-52">
        <GamePreview id={id} color={ME} scale={1} on="surface" />
      </div>
      <p>{BLURBS[id]}</p>
      <p className="text-sm text-fg-muted">Tu zaczyna się instrukcja gry. Prototyp kończy się w tym miejscu.</p>
      <StickyBar className="mt-auto">
        <button type="button" className="btn btn-primary w-full" onClick={onBack}>
          Wróć do wybierania
        </button>
      </StickyBar>
    </Screen>
  );
}

const TABS = [
  ["a", "A · Lista"],
  ["b", "B · Scena"],
  ["c", "C · Karty"],
  ["k", "Lobby"],
] as const;

export function Wybor() {
  const [tab, setTab] = useState<string>(() => location.hash.slice(1) || "a");
  const [picked, setPicked] = useState<string | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const [wishes, setWishes] = useState<Wishes>({ wieza: [GUESTS[2]] });
  const flight = useFlight();

  // Życzenie gościa przychodzi w trakcie wybierania, żeby było widać, jak wskakuje.
  useEffect(() => {
    setWishes({ wieza: [GUESTS[2]] });
    const timer = setTimeout(() => setWishes({ wieza: [GUESTS[2], GUESTS[0]], stoper: [GUESTS[1]] }), 3000);
    return () => clearTimeout(timer);
  }, [tab]);

  function open(next: string) {
    history.replaceState(null, "", `#${next}`);
    setPicked(null);
    setTab(next);
    scrollTo(0, 0);
  }
  const play = (id: string) => (thumb: Element | null) => {
    flight.take(thumb);
    buzz("place");
    setPlaying(id);
  };
  if (playing) return <Next id={playing} flight={flight} onBack={() => setPlaying(null)} />;

  const props: VariantProps = { picked, setPicked, wishes, onPlay: play(picked ?? FOR_YOU[0].id) };
  return (
    <Screen dropped={false}>
      <div className="-mx-2 grid grid-cols-4 gap-1 rounded-chip border border-dashed border-line-2 p-1" role="group" aria-label="Wariant prototypu">
        {TABS.map(([id, name]) => (
          <button key={id} type="button" aria-pressed={tab === id} className={`min-h-12 rounded-card text-xs font-bold transition-colors duration-100 ${tab === id ? "bg-accent text-accent-ink" : "text-fg-muted"}`} onClick={() => open(id)}>
            {name}
          </button>
        ))}
      </div>
      {tab !== "k" && (
        <TopBar code="KW4D" onBack={() => {}} onLeave={() => {}}>
          <span className="flex gap-1" aria-hidden>
            {[ME, ...GUESTS.map((g) => g.color)].map((c) => <span key={c} className="size-4 rounded-full" style={{ backgroundColor: c }} />)}
          </span>
        </TopBar>
      )}
      {tab === "a" && <ListVariant {...props} />}
      {tab === "b" && <StageVariant {...props} />}
      {tab === "c" && <DealVariant {...props} />}
      {tab === "k" && <LobbyTiles />}
    </Screen>
  );
}

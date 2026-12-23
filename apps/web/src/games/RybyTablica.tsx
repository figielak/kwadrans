import { RYBY_CONTEST, type RybyContestPlace, type RybyContestView, type RybyWater } from "@kwadrans/games";
import { ArrowLeft, Crown } from "@phosphor-icons/react";
import { type CSSProperties, type ReactNode, useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { ease } from "../screens/motion.ts";
import { StickyBar } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { RYBY_CARD, RYBY_KIT, RYBY_SHOP } from "./colors.ts";
import { Film, type Frame as FilmFrame } from "./RybyFilm.tsx";
import { reducedMotion } from "./rybyFx.ts";
import { BACKDROP, PANEL_IN, sceneTime } from "./rybyKamera.ts";
import { drawPlace } from "./rybyKrajobraz.ts";
import { LEVELS } from "./rybySklep.ts";
import { WATER_NAME } from "./rybyShow.ts";
import { WOOD } from "./RybyPasek.tsx";
import { GearIcon } from "./RybyTowar.tsx";
import { bestOf, climbed, points, startLabel, timeLeft } from "./rybyZawodyShow.ts";

/** Kartka wbija się w tablicę (`ryby-stamp`), a zaraz potem moja deska rusza w górę. */
const PINNED_MS = 180;
const CLIMB_AFTER_MS = 420;
const CLIMB_MS = 550;
/** Tyle miejsc stoi na tablicy także wtedy, gdy nikt jeszcze nie łowił. */
const MIN_ROWS = 3;

const { wall, wallDark, seam, counterDark, shade, slat, slatEdge, string } = RYBY_SHOP;
const { paper, edge, ink, soft, stamp } = RYBY_CARD;
const PAPER: CSSProperties = { background: paper, color: ink, borderColor: edge };
const NOTE = "relative rounded-pip border-b-3";
const BOARD: CSSProperties = { background: `repeating-linear-gradient(${seam} 0 2px, ${wall} 2px 74px, ${seam} 74px 76px, ${wallDark} 76px 148px)`, borderColor: counterDark, color: string };
const POST: CSSProperties = { background: `linear-gradient(90deg, ${RYBY_KIT.wood} 35%, ${RYBY_KIT.woodDark} 35%)` };
const ROOF: CSSProperties = { background: `repeating-linear-gradient(90deg, ${shade} 0 42px, ${seam} 42px 44px)`, clipPath: "polygon(4% 0, 96% 0, 100% 100%, 0 100%)", borderColor: seam };
const DECK: CSSProperties = { background: `repeating-linear-gradient(${RYBY_KIT.wood} 0 13px, ${RYBY_KIT.woodDark} 13px 15px)` };
const NUMBER = "font-mono font-bold whitespace-nowrap tabular-nums [word-spacing:-0.35em]";

const Pin = () => <span className="absolute -top-1.5 left-1/2 size-3 -translate-x-1/2 rounded-full border-b-2" style={{ background: RYBY_KIT.red, borderColor: seam }} aria-hidden />;

/** Łowisko tygodnia za tablicą. */
function Lowisko({ water }: { water: RybyWater }) {
  const draw = useCallback<FilmFrame>(
    (c, { width, height }) => drawPlace(c, water, { width, height, horizon: height * 0.44, top: 0, above: 0, below: 0, shift: 0, zoom: 1, play: 0 }, sceneTime()),
    [water],
  );
  return <Film draw={draw} still={reducedMotion} className={`${BACKDROP} -z-1`} />;
}

export const Frame = ({ water, onBack, children }: { water?: RybyWater; onBack: () => void; children: ReactNode }) => (
  <>
    {water && <Lowisko water={water} />}
    <header className="flex min-h-12 items-center gap-2">
      <button type="button" className="-ml-2 flex min-h-12 items-center gap-1.5 px-2 text-sm" onClick={onBack}>
        <ArrowLeft size={16} weight="bold" aria-hidden />
        Wróć
      </button>
      <h1 className="screen-title">Połów tygodnia</h1>
    </header>
    {children}
  </>
);

type Props = { view: RybyContestView; busy: boolean; note: string | null; fresh?: number; onGo: () => void; onBack: () => void };

/** Tablica na przystani: ogłoszenie, pożyczony sprzęt, kartki z moich podejść i ranking na deskach. */
export function Tablica({ view, busy, note, fresh, onGo, onBack }: Props) {
  const { water, table, podium } = view;
  const { rod, float } = RYBY_CONTEST.loan[water];
  const label = startLabel(view);
  useEffect(() => {
    if (!fresh) return;
    const timer = setTimeout(() => navigator.vibrate?.(VIBRATE.stamp), reducedMotion ? 0 : PINNED_MS);
    return () => clearTimeout(timer);
  }, [fresh]);
  return (
    <Frame water={water} onBack={onBack}>
      <div className={`flex grow flex-col ${PANEL_IN}`}>
        <div className="relative z-1 -mx-2 h-7 border-b-4" style={ROOF} aria-hidden />
        <div className="relative -mt-1 grid grid-cols-1 gap-3 rounded-card border-8 px-2.5 pt-4 pb-3" style={BOARD}>
          <section className="grid grid-cols-[1fr_auto] items-center gap-2.5" aria-label="Zasady tego tygodnia">
            <div className={`${NOTE} -rotate-1 px-3 py-2`} style={PAPER}>
              <Pin />
              <h2 className="text-2xl leading-tight font-extrabold tracking-tight">{WATER_NAME[water]}</h2>
              <p className="text-sm font-bold" style={{ color: stamp }}>
                {timeLeft(view.end)}
              </p>
              <p className="mt-1 text-xs leading-snug font-semibold text-pretty" style={{ color: soft }}>
                Każdy ma te same ryby. Wracają do wody: są punkty, bez monet i albumu. Duża liczy się za połowę.
              </p>
            </div>
            <div className="grid justify-items-center gap-1 text-center">
              <div className="flex gap-1">
                {([["rod", rod], ["float", float]] as const).map(([item, level]) => (
                  <span key={item} role="img" aria-label={LEVELS[item][level - 1].name}>
                    <GearIcon item={item} level={level} size={42} />
                  </span>
                ))}
              </div>
              <p className="text-xs leading-tight font-semibold">
                Pożyczony
                <br />
                sprzęt
              </p>
            </div>
          </section>
          <Podejscia view={view} fresh={fresh} />
          <Ranking table={table} climb={fresh ? climbed(view, fresh) : 0} />
          {podium.length > 0 && (
            <section className={`${NOTE} mt-1 rotate-[0.6deg] px-3 py-2 text-sm`} style={PAPER} aria-labelledby="ryby-podium">
              <Pin />
              <h2 id="ryby-podium" className="font-extrabold">
                Podium zeszłego tygodnia
              </h2>
              <ol>
                {podium.map((row, i) => (
                  <li key={i} className={`flex items-baseline gap-2 ${row.me ? "font-bold" : ""}`}>
                    <span className={`${NUMBER} text-xs`}>{row.place}.</span>
                    <Nick row={row} />
                    <span className={`${NUMBER} text-xs`}>{points(row.points)}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
        {/* Słupy schodzą na pomost także na wysokim ekranie. */}
        <div className="relative -mx-4 -mb-6 min-h-10 grow" aria-hidden>
          <span className="absolute inset-y-0 left-9 w-3.5" style={POST} />
          <span className="absolute inset-y-0 right-9 w-3.5" style={POST} />
          <span className="absolute inset-x-0 bottom-0 h-11 max-h-3/4" style={DECK} />
        </div>
      </div>
      <StickyBar className="mt-auto flex-col">
        {(note || !label) && (
          <p className="text-center text-sm font-semibold text-balance" role="status">
            {note ?? "To już wszystkie podejścia. Nowy połów w poniedziałek."}
          </p>
        )}
        <button type="button" className="btn btn-primary w-full" disabled={busy && !!label} onClick={label ? onGo : onBack}>
          {label ?? "Do portu"}
        </button>
      </StickyBar>
    </Frame>
  );
}

const TILT = [-2, 1.5, -1];

/** Trzy miejsca na kartki; puste mają przerywany obrys. */
function Podejscia({ view: { attempts }, fresh }: { view: RybyContestView; fresh?: number }) {
  const best = bestOf(attempts);
  return (
    <ol className="grid grid-cols-3 gap-2" aria-label="Moje podejścia">
      {Array.from({ length: RYBY_CONTEST.attempts }, (_, i) => {
        const run = attempts[i];
        if (!run)
          return (
            <li key={i} className="grid min-h-15 content-center rounded-pip border-2 border-dashed text-center" style={{ borderColor: slatEdge }}>
              <span className={NUMBER}>{i + 1}.</span>
              <span className="text-xs font-semibold">podejście</span>
            </li>
          );
        const top = best > 0 && run.points === best;
        return (
          <li key={i} className={`${NOTE} grid min-h-15 content-center text-center ${run.no === fresh ? "animate-[ryby-stamp_0.3s_ease-in]" : ""}`} style={{ ...PAPER, rotate: `${TILT[i]}deg` }}>
            <Pin />
            <span className={NUMBER}>{points(run.points)}</span>
            <span className={`text-xs ${top && run.ended ? "font-extrabold" : "font-semibold"}`} style={{ color: top && run.ended ? stamp : soft }}>
              {run.ended ? (top ? "najlepsze" : "skończone") : `rzut ${run.casts + 1} z ${RYBY_CONTEST.casts}`}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

const Nick = ({ row }: { row: RybyContestPlace }) => (
  <span className="min-w-0 grow truncate">
    {row.nick}
    {row.me && <span className="font-normal"> · ty</span>}
  </span>
);

/** Ranking na deskach. `climb`: tylu rywali właśnie minęła moja deska, więc zjeżdża z dawnego miejsca na nowe, a oni ustępują. */
function Ranking({ table, climb }: { table: readonly RybyContestPlace[]; climb: number }) {
  const list = useRef<HTMLOListElement | null>(null);
  useLayoutEffect(() => {
    const rows = [...(list.current?.children ?? [])] as HTMLElement[];
    const me = table.findIndex((row) => row.me);
    if (reducedMotion || !climb || me < 0 || !rows[me + climb]) return;
    const move = (row: HTMLElement, from: number) =>
      row.animate([{ transform: `translateY(${from}px)` }, { transform: "none" }], { duration: CLIMB_MS, delay: CLIMB_AFTER_MS, easing: ease("travel"), fill: "backwards" });
    const moves = [move(rows[me], rows[me + climb].offsetTop - rows[me].offsetTop)];
    for (let i = me + 1; i <= me + climb; i++) moves.push(move(rows[i], rows[i - 1].offsetTop - rows[i].offsetTop));
    return () => moves.forEach((m) => m.cancel());
    // Tylko na wejściu: późniejsza zmiana rankingu nie powtarza ruchu.
  }, []);
  return (
    <section aria-labelledby="ryby-ranking">
      <h2 id="ryby-ranking" className="sr-only">
        Ranking
      </h2>
      <ol ref={list} className="relative grid grid-cols-1 gap-1.5">
        {table.map((row, i) => (
          // Serwer nie podaje numerów kart, a nicki mogą się powtarzać.
          <li key={i} className={`flex min-h-10 items-center gap-2.5 rounded-card px-3 font-bold ${row.me ? "relative z-1 border-b-3" : ""}`} style={row.me ? PAPER : WOOD}>
            <span className={`${NUMBER} w-6 shrink-0 text-sm`}>{row.place}.</span>
            <Nick row={row} />
            {row.place === 1 && row.points > 0 && (
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-bg text-gold" role="img" aria-label="Prowadzi">
                <Crown size={15} weight="fill" aria-hidden />
              </span>
            )}
            <span className={`${NUMBER} text-sm`}>{points(row.points)}</span>
          </li>
        ))}
        {Array.from({ length: Math.max(0, MIN_ROWS - table.length) }, (_, i) => {
          const first = !table.length && !i;
          return (
            <li key={`free${i}`} className="flex min-h-10 items-center gap-2.5 rounded-card border-2 border-dashed px-2.5" style={{ borderColor: slat }} aria-hidden={!first}>
              <span className={`${NUMBER} w-6 shrink-0 text-sm`}>{table.length + i + 1}.</span>
              {first && <span className="text-sm">Czeka na pierwszy wynik</span>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

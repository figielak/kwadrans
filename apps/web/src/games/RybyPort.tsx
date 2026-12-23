import { isRybyWaterOpen, RYBY_GEAR, RYBY_SPECIES, RYBY_WATERS, type RybyAlbumEntry, type RybyContestView, type RybyGear, rybySpecies, type RybyWater } from "@kwadrans/games";
import { CaretRight, DeviceMobile, Lock, Trophy } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { StickyBar } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { CountUp } from "./RybyLicznik.tsx";
import { reducedMotion } from "./rybyFx.ts";
import { PANEL, PANEL_IN } from "./rybyKamera.ts";
import { bestOffer, GEAR_ITEMS, LEVELS, money } from "./rybySklep.ts";
import { WATER_NAME } from "./rybyShow.ts";
import { Ryba } from "./RybyRyba.tsx";
import { GearIcon, Price } from "./RybyTowar.tsx";
import { SAIL_MS, Widok } from "./RybyWidok.tsx";
import { tileLine } from "./rybyZawodyShow.ts";

const BOAT_FOR: Record<RybyWater, number> = { staw: 1, jezioro: 2, glebina: 3 };

type PortProps = {
  coins: number;
  /** Tyle monet było przy poprzedniej wizycie: nowe dobiegają na oczach gracza. */
  before: number;
  gear: RybyGear;
  album: readonly RybyAlbumEntry[];
  /** Połów tygodnia; null, dopóki się nie wczyta. */
  contest: RybyContestView | null;
  water: RybyWater;
  busy: boolean;
  note: string | null;
  onWater: (water: RybyWater) => void;
  onAlbum: () => void;
  onShop: () => void;
  onMove: () => void;
  onContest: () => void;
  onStart: () => void;
};

/** Port: łowisko na żywo z moim sprzętem i rybami, wybór miejsca, album, sklep i „Wypłyń”. */
export function Port({ coins, before, gear, album, contest, water, busy, note, onWater, onAlbum, onShop, onMove, onContest, onStart }: PortProps) {
  // Zamknięte łowisko też można obejrzeć, dlatego oglądane jest osobno od wybranego.
  const [look, setLook] = useState<RybyWater>(water);
  const [sailing, setSailing] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const open = isRybyWaterOpen(look, gear);
  const caught = album.map((e) => e.species).filter((id) => rybySpecies(id).water === look);
  /** Do dalekiego łowiska trzeba czasem dwóch łodzi. */
  const boatMissing = Math.max(0, RYBY_GEAR.boat.slice(gear.boat, BOAT_FOR[look]).reduce<number>((sum, price) => sum + price, 0) - coins);
  // Bez pieniędzy sklep pokazuje najbliższy cel.
  const goal = bestOffer(gear, coins);
  const ready = goal?.missing === 0;
  const last = [...album].sort((a, b) => b.firstAt - a.firstAt)[0];
  const sail = () => {
    if (sailing) return;
    if (reducedMotion) return onStart();
    navigator.vibrate?.(VIBRATE.cup);
    setSailing(true);
    timer.current = setTimeout(onStart, SAIL_MS);
  };
  const panel = `${PANEL_IN} ${sailing ? "translate-y-10 opacity-0" : ""}`;
  return (
    <>
      <section className="relative -mx-4 flex min-h-52 grow flex-col" aria-label={`Łowisko: ${WATER_NAME[look]}`}>
        <Widok water={look} gear={gear} caught={caught} sailing={sailing} label={`${WATER_NAME[look]}. Twój sprzęt: ${GEAR_ITEMS.map((item) => LEVELS[item][gear[item] - 1].name).join(", ")}`} />
        <div className={`pointer-events-none absolute inset-x-4 top-1 flex items-start justify-between gap-2 ${PANEL} ${sailing ? "opacity-0" : ""}`}>
          <div key={look} className="animate-[stone-pop_0.35s_ease-out] rounded-btn bg-bg px-3.5 py-2">
            <h2 className="text-xl leading-tight font-extrabold">{WATER_NAME[look]}</h2>
            <p className="text-sm text-fg-muted">
              {open ? (
                <>
                  Gatunki <span className="font-mono font-bold text-fg tabular-nums">{caught.length}/8</span>
                </>
              ) : (
                <span className="flex items-center gap-1 whitespace-nowrap">
                  <Lock size={14} weight="bold" aria-label="Potrzebna:" />
                  {LEVELS.boat[BOAT_FOR[look] - 1].name}
                </span>
              )}
            </p>
          </div>
          <div className="rounded-btn bg-bg px-3.5 py-2">
            <Coins coins={coins} from={before} />
          </div>
        </div>
      </section>
      <div className={`grid grid-cols-3 gap-1 rounded-btn bg-surface p-1 ${panel}`} role="group" aria-label="Wybierz łowisko">
        {RYBY_WATERS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === look}
            disabled={busy || sailing}
            className={`press flex min-h-12 items-center justify-center gap-1.5 rounded-chip font-bold ${id === look ? "bg-fg text-bg" : ""}`}
            onClick={() => {
              setLook(id);
              if (isRybyWaterOpen(id, gear)) onWater(id);
            }}
          >
            {!isRybyWaterOpen(id, gear) && <Lock size={16} weight="bold" aria-label="Zamknięte:" />}
            {WATER_NAME[id]}
          </button>
        ))}
      </div>
      <div className={`grid grid-cols-[1fr_1fr_auto] gap-2 ${panel}`}>
        <button type="button" data-spot="album" className="tile press relative grid min-h-18 content-center overflow-hidden py-2 pr-2 pl-3.5 text-left" onClick={onAlbum}>
          <span className="absolute -right-7 -bottom-4 -scale-x-100">
            <Ryba id={last?.species ?? "karp"} length={74} silhouette={last ? undefined : "var(--color-line-2)"} />
          </span>
          <span className="relative font-bold">Album</span>
          <span className="relative font-mono text-sm font-bold tabular-nums">
            {album.length}/{RYBY_SPECIES.length}
          </span>
        </button>
        <button type="button" data-spot="sklep" className="tile press flex min-h-18 items-center justify-between gap-1 py-2 pr-2.5 pl-3.5 text-left" onClick={onShop}>
          <span>
            <span className="block font-bold">Sklep</span>
            {ready ? <span className="block text-sm font-bold text-success">Stać cię!</span> : goal ? <span className="block text-sm text-fg-muted">Brakuje <Price n={goal.missing} /></span> : <span className="block text-sm text-fg-muted">Masz wszystko</span>}
          </span>
          {goal && (
            <span className={ready ? "animate-[stone-pop_0.35s_ease-out]" : "opacity-60"}>
              <GearIcon item={goal.item} level={goal.level} size={46} />
            </span>
          )}
        </button>
        <button type="button" data-spot="przenies" className="tile press grid min-h-18 place-items-center content-center gap-0.5 px-3 text-sm font-bold" onClick={onMove}>
          <DeviceMobile size={24} aria-hidden />
          Postęp
        </button>
      </div>
      <button type="button" data-spot="polow" className={`tile press flex min-h-14 items-center gap-3 px-3.5 py-2 text-left ${panel}`} disabled={!contest || contest.locked} onClick={onContest}>
        <Trophy size={26} weight="bold" className="shrink-0 text-accent" aria-hidden />
        <span className="min-w-0 grow">
          <span className="block leading-tight font-bold">Połów tygodnia</span>
          <span className="block truncate text-sm text-fg-muted">{contest ? tileLine(contest) : album.length ? "Wczytuję…" : "Otworzy się po pierwszej wyprawie"}</span>
        </span>
        {contest && !contest.locked && <CaretRight size={18} weight="bold" className="shrink-0 text-fg-muted" aria-hidden />}
      </button>
      <StickyBar className={`mt-auto flex-col ${note ? "" : panel}`}>
        {note && (
          <p className="text-center text-sm font-semibold" role="status">
            {note}
          </p>
        )}
        {open ? (
          <button type="button" className="btn btn-primary w-full" disabled={busy} onClick={sail}>
            Wypłyń
          </button>
        ) : (
          <button type="button" className="btn btn-primary w-full" onClick={onShop}>
            {boatMissing ? (
              <span>
                Do łodzi brakuje <Price n={boatMissing} />
              </span>
            ) : (
              "Kup łódź w sklepie"
            )}
          </button>
        )}
      </StickyBar>
    </>
  );
}

/** Stan monet; `from` niższe niż `coins` dobiega do nowej liczby. */
export const Coins = ({ coins, from = coins }: { coins: number; from?: number }) => (
  <p className="flex items-baseline gap-1.5 whitespace-nowrap">
    <span className="label">Monety</span>
    <span key={coins} className={`font-mono text-xl font-bold tabular-nums [word-spacing:-0.35em] ${coins > from ? "animate-[stone-pop_0.35s_ease-out] text-success" : ""}`} aria-label={money(coins)} role="img">
      <CountUp from={from} to={coins} show={money} />
    </span>
  </p>
);

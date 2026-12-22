import { isRybyWaterOpen, RYBY_GEAR, RYBY_SPECIES, RYBY_WATERS, type RybyAlbumEntry, type RybyGear, type RybyGearItem, rybySpecies, type RybyWater } from "@kwadrans/games";
import { ArrowLeft, DeviceMobile, Lock } from "@phosphor-icons/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { hintOnce } from "../net.ts";
import { Sheet, StickyBar, Toast, useToast } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { CountUp } from "./RybyLicznik.tsx";
import { drawRyby } from "./rybyDraw.ts";
import { Film, type Frame } from "./RybyFilm.tsx";
import { reducedMotion } from "./rybyFx.ts";
import { PANEL, PANEL_IN } from "./rybyKamera.ts";
import { GEAR_ITEMS, ITEM_NAME, LEVELS, money, offer } from "./rybySklep.ts";
import { WATER_NAME } from "./rybyShow.ts";
import { Ryba } from "./RybyRyba.tsx";
import { drawGearIcon } from "./rybySprzet.ts";
import { SAIL_MS, Widok } from "./RybyWidok.tsx";

/** Mój sprzęt nad wodą: to samo ustawienie co w holu, tylko w spoczynku. */
export function Kit({ gear, className }: { gear: RybyGear; className: string }) {
  const { rod, float, boat, sonar } = gear;
  const draw = useCallback<Frame>(
    (c, { width, height, time, ink }) => {
      const tip = { x: width * 0.66, y: height * 0.3 };
      const bobber = { x: width * 0.42, y: height * 0.5 + Math.sin(time * 2) * 2, sunk: 0 };
      drawRyby(c, { width, height, time, shake: { x: 0, y: 0, roll: 0 }, tip, bend: 0, reel: 2.4, line: { ...bobber, tension: 0.5, color: "text", tremble: 0 }, whip: null, bobber, fish: null, gear: { rod, float, boat, sonar }, drops: [], ripples: [], labels: [] }, ink);
    },
    [rod, float, boat, sonar],
  );
  const mine = GEAR_ITEMS.map((item) => LEVELS[item][gear[item] - 1].name).join(", ");
  return (
    <div className={`relative overflow-hidden rounded-tile bg-water ${className}`}>
      <Film draw={draw} still={reducedMotion} className="absolute inset-0 size-full" label={`Twój sprzęt: ${mine}`} />
    </div>
  );
}

export function GearIcon({ item, level, size }: { item: RybyGearItem; level: number; size: number }) {
  const draw = useCallback<Frame>((c, { width, ink }) => drawGearIcon(c, item, level, width, 0.6, ink), [item, level]);
  return (
    <span className="block shrink-0 overflow-hidden rounded-icon bg-water" style={{ width: size, height: size }}>
      <Film draw={draw} still className="size-full" />
    </span>
  );
}

/** Tyle po zakupie wchodzi przypomnienie o kodzie. */
const REMIND_MS = 1200;
const BOAT_FOR: Record<RybyWater, number> = { staw: 1, jezioro: 2, glebina: 3 };

type PortProps = {
  coins: number;
  /** Tyle monet było przy poprzedniej wizycie: nowe dobiegają na oczach gracza. */
  before: number;
  gear: RybyGear;
  album: readonly RybyAlbumEntry[];
  water: RybyWater;
  busy: boolean;
  note: string | null;
  onWater: (water: RybyWater) => void;
  onAlbum: () => void;
  onShop: () => void;
  onMove: () => void;
  onStart: () => void;
};

/** Port: łowisko na żywo z moim sprzętem i rybami, wybór miejsca, album, sklep i „Wypłyń”. */
export function Port({ coins, before, gear, album, water, busy, note, onWater, onAlbum, onShop, onMove, onStart }: PortProps) {
  // Zamknięte łowisko też można obejrzeć, dlatego oglądane jest osobno od wybranego.
  const [look, setLook] = useState<RybyWater>(water);
  const [sailing, setSailing] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const open = isRybyWaterOpen(look, gear);
  const caught = album.map((e) => e.species).filter((id) => rybySpecies(id).water === look);
  /** Do dalekiego łowiska trzeba czasem dwóch łodzi. */
  const boatMissing = Math.max(0, RYBY_GEAR.boat.slice(gear.boat, BOAT_FOR[look]).reduce<number>((sum, price) => sum + price, 0) - coins);
  const goods = GEAR_ITEMS.map((item) => ({ item, next: offer(item, gear, coins) })).filter((g) => g.next);
  const ready = goods.find((g) => g.next?.missing === 0);
  // Bez pieniędzy sklep pokazuje najbliższy cel.
  const goal = ready ?? goods.sort((a, b) => a.next!.missing - b.next!.missing)[0];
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
      <section className="relative -mx-4 flex min-h-64 grow flex-col" aria-label={`Łowisko: ${WATER_NAME[look]}`}>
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
                `Potrzebna ${LEVELS.boat[BOAT_FOR[look] - 1].name.toLowerCase()}`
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
            {ready ? <span className="block text-sm font-bold text-success">Stać cię!</span> : goal?.next ? <span className="block text-sm text-fg-muted">Brakuje <Price n={goal.next.missing} /></span> : <span className="block text-sm text-fg-muted">Masz wszystko</span>}
          </span>
          {goal?.next && (
            <span className={ready ? "animate-[stone-pop_0.35s_ease-out]" : "opacity-60"}>
              <GearIcon item={goal.item} level={goal.next.level} size={46} />
            </span>
          )}
        </button>
        <button type="button" data-spot="przenies" className="tile press grid min-h-18 place-items-center content-center gap-0.5 px-3 text-sm font-bold" onClick={onMove}>
          <DeviceMobile size={24} aria-hidden />
          Postęp
        </button>
      </div>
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

type ShopProps = { coins: number; gear: RybyGear; busy: boolean; note: string | null; onBack: () => void; onBuy: (item: RybyGearItem, level: number) => Promise<boolean>; onMove: () => void };

/** Sklep: cztery drabinki, w każdej tylko następny poziom. Dotknięcie i jedno potwierdzenie. */
export function Shop({ coins, gear, busy, note, onBack, onBuy, onMove }: ShopProps) {
  const sheet = useRef<HTMLDialogElement | null>(null);
  const [item, setItem] = useState<RybyGearItem>("rod");
  const [fresh, setFresh] = useState<RybyGearItem | null>(null);
  const [toast, say] = useToast();
  const chosen = offer(item, gear, coins);
  const reminder = useRef<HTMLDialogElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const buy = async () => {
    if (!chosen) return;
    const bought = await onBuy(item, chosen.level);
    sheet.current?.close();
    if (!bought) return;
    navigator.vibrate?.(VIBRATE.bought);
    setFresh(item);
    say(`Kupione: ${chosen.name}`);
    // Od pierwszego zakupu jest co stracić, więc raz mówimy o kodzie; najpierw jednak chwila na nowy sprzęt.
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (!sheet.current?.open && hintOnce("ryby-kod")) reminder.current?.showModal();
    }, REMIND_MS);
  };
  return (
    <>
      <Toast text={toast} />
      <button type="button" className="-ml-2 flex min-h-12 items-center gap-1.5 self-start px-2 text-sm text-fg-muted" onClick={onBack}>
        <ArrowLeft size={16} weight="bold" aria-hidden />
        Wróć
      </button>
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="screen-title">Sklep</h1>
        <Coins coins={coins} />
      </div>
      <Kit gear={gear} className="h-32 shrink-0" />
      <ul className="grid gap-2.5">
        {GEAR_ITEMS.map((id) => {
          const next = offer(id, gear, coins);
          const level = gear[id];
          return (
            <li key={id} className="tile flex items-center gap-3 p-3">
              <span key={level} className={fresh === id ? "animate-[stone-pop_0.35s_ease-out]" : ""}>
                <GearIcon item={id} level={next?.level ?? level} size={72} />
              </span>
              <div className="grid min-w-0 grow gap-1">
                <p className="label flex items-center justify-between gap-2">
                  {ITEM_NAME[id]}
                  <span className="flex gap-1" role="img" aria-label={`Poziom ${level} z ${RYBY_GEAR[id].length}`}>
                    {RYBY_GEAR[id].map((price, i) => (
                      <span key={price} className={`size-2 rounded-full ${i < level ? "bg-fg" : "bg-line-2"}`} />
                    ))}
                  </span>
                </p>
                <h2 className="leading-tight font-bold">{next?.name ?? LEVELS[id][level - 1].name}</h2>
                <p className="text-sm leading-snug text-fg-muted">{next ? next.effect : "Masz najlepszy poziom"}</p>
                {next && next.missing > 0 && (
                  <p className="text-sm font-bold">
                    <Price n={next.price} />, brakuje <Price n={next.missing} />
                  </p>
                )}
                {next?.missing === 0 && (
                  <button
                    type="button"
                    className="btn btn-ghost mt-1 min-h-12 w-full"
                    disabled={busy}
                    onClick={() => {
                      setItem(id);
                      sheet.current?.showModal();
                    }}
                  >
                    <span>
                      Kup za <Price n={next.price} />
                    </span>
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {note && (
        <p className="text-center font-semibold" role="status">
          {note}
        </p>
      )}
      <Sheet dialogRef={reminder} label="Zapisz swój kod">
        <div className="grid gap-3 text-center">
          <h2 className="text-xl font-extrabold">Zapisz swój kod</h2>
          <p>Kod przenosi postęp na inne urządzenie i ratuje go, gdy przeglądarka wyczyści dane.</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => reminder.current?.close()}>
              Później
            </button>
            <button type="button" className="btn btn-primary" onClick={onMove}>
              Pokaż kod
            </button>
          </div>
        </div>
      </Sheet>
      <Sheet dialogRef={sheet} label="Potwierdź zakup">
        {chosen && (
          <div className="grid justify-items-center gap-3 text-center">
            <GearIcon item={item} level={chosen.level} size={120} />
            <h2 className="text-xl font-extrabold">{chosen.name}</h2>
            <p>{chosen.effect}</p>
            <p className="text-sm text-fg-muted">
              Zostanie ci <Price n={coins - chosen.price} /> z <Price n={coins} /> monet
            </p>
            <div className="grid w-full grid-cols-2 gap-2">
              <button type="button" className="btn btn-ghost" onClick={() => sheet.current?.close()}>
                Jeszcze nie
              </button>
              <button type="button" className="btn btn-primary" disabled={busy || chosen.missing > 0} onClick={() => void buy()}>
                Kup za <Price n={chosen.price} />
              </button>
            </div>
          </div>
        )}
      </Sheet>
    </>
  );
}

const Price = ({ n }: { n: number }) => <span className="font-mono whitespace-nowrap tabular-nums [word-spacing:-0.35em]">{money(n)}</span>;

/** Stan monet; `from` niższe niż `coins` dobiega do nowej liczby. */
export const Coins = ({ coins, from = coins }: { coins: number; from?: number }) => (
  <p className="flex items-baseline gap-1.5 whitespace-nowrap">
    <span className="label">Monety</span>
    <span key={coins} className={`font-mono text-xl font-bold tabular-nums [word-spacing:-0.35em] ${coins > from ? "animate-[stone-pop_0.35s_ease-out] text-success" : ""}`} aria-label={money(coins)} role="img">
      <CountUp from={from} to={coins} show={money} />
    </span>
  </p>
);

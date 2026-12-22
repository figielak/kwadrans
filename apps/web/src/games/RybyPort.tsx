import { isRybyWaterOpen, RYBY_GEAR, RYBY_SPECIES, RYBY_WATERS, type RybyAlbumEntry, type RybyGear, type RybyGearItem, type RybyWater } from "@kwadrans/games";
import { ArrowLeft, Check, Lock } from "@phosphor-icons/react";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { hintOnce } from "../net.ts";
import { Sheet, StickyBar, Toast, useToast } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { drawRyby } from "./rybyDraw.ts";
import { Film, type Frame } from "./RybyFilm.tsx";
import { reducedMotion } from "./rybyFx.ts";
import { GEAR_ITEMS, ITEM_NAME, LEVELS, money, offer } from "./rybySklep.ts";
import { WATER_NAME } from "./rybyShow.ts";
import { drawGearIcon } from "./rybySprzet.ts";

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

/** Port: mój sprzęt, wybór łowiska, album, sklep i „Wypłyń”. */
export function Port({ coins, gear, album, water, busy, note, onWater, onAlbum, onShop, onMove, onStart }: PortProps) {
  const affordable = GEAR_ITEMS.some((item) => offer(item, gear, coins)?.missing === 0);
  return (
    <>
      <Kit gear={gear} className="h-30 shrink-0" />
      <section className="grid gap-2" aria-label="Łowisko">
        {RYBY_WATERS.map((id) => {
          const open = isRybyWaterOpen(id, gear);
          const mine = open && id === water;
          const caught = RYBY_SPECIES.filter((s) => s.water === id && album.some((e) => e.species === s.id)).length;
          return (
            <button key={id} type="button" aria-pressed={mine} disabled={busy || !open} className={`tile press flex min-h-14 items-center justify-between gap-3 border-2 px-4 text-left ${mine ? "border-fg" : "border-transparent"}`} onClick={() => onWater(id)}>
              <span className={`font-bold ${open ? "" : "text-fg-muted"}`}>{WATER_NAME[id]}</span>
              <span className="flex items-center gap-3">
                {!open && <span className="text-sm text-fg-muted">Potrzebna {LEVELS.boat[BOAT_FOR[id] - 1].name.toLowerCase()}</span>}
                {open && (
                  <span className="font-mono text-sm text-fg-muted tabular-nums" role="img" aria-label={`Gatunki: ${caught} z 8`}>
                    {caught}/8
                  </span>
                )}
                {open ? <Check size={22} weight="bold" className={mine ? "" : "invisible"} aria-hidden /> : <Lock size={22} className="text-fg-muted" aria-hidden />}
              </span>
            </button>
          );
        })}
      </section>
      <div className="grid grid-cols-3 gap-2">
        <Door spot="album" name="Album" onClick={onAlbum}>
          <span className="font-mono tabular-nums">
            {album.length}/{RYBY_SPECIES.length}
          </span>
        </Door>
        <Door spot="sklep" name="Sklep" onClick={onShop}>
          {affordable ? <span className="text-success">Stać cię</span> : <span className="text-fg-muted">Sprzęt</span>}
        </Door>
        <Door spot="przenies" name="Postęp" onClick={onMove}>
          <span className="text-fg-muted">Przenieś</span>
        </Door>
      </div>
      <StickyBar className="mt-auto flex-col">
        {note && (
          <p className="text-center text-sm font-semibold" role="status">
            {note}
          </p>
        )}
        <button type="button" className="btn btn-primary w-full" disabled={busy} onClick={onStart}>
          Wypłyń
        </button>
      </StickyBar>
    </>
  );
}

const Door = ({ spot, name, onClick, children }: { spot: string; name: string; onClick: () => void; children: ReactNode }) => (
  <button type="button" data-spot={spot} className="tile press grid min-h-16 content-center px-3 text-left font-bold" onClick={onClick}>
    {name}
    <span className="text-sm">{children}</span>
  </button>
);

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

export const Coins = ({ coins }: { coins: number }) => (
  <p className="flex items-baseline gap-1.5 whitespace-nowrap">
    <span className="label">Monety</span>
    <span className="font-mono text-xl font-bold tabular-nums [word-spacing:-0.35em]">{money(coins)}</span>
  </p>
);

import { isRybyWaterOpen, RYBY_GEAR, RYBY_WATERS, type RybyGear, type RybyGearItem, type RybyWater } from "@kwadrans/games";
import { ArrowLeft, Check } from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { hintOnce } from "../net.ts";
import { Sheet, StickyBar } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { COUNTER, coinsDown, drawBuda, drawCoins, drawHiddenGoods, lampAt } from "./rybyBuda.ts";
import { Film, type Frame } from "./RybyFilm.tsx";
import { easeOut, reducedMotion } from "./rybyFx.ts";
import { bestOffer, boatNeeded, buyTier, GEAR_ITEMS, ITEM_NAME, LEVELS, money, offer, showWater } from "./rybySklep.ts";
import { drawGoods } from "./rybySprzet.ts";
import { GearIcon, Price } from "./RybyTowar.tsx";
import { Changes, Zakup } from "./RybyZakup.tsx";

/** Tyle trzyma się „Kup”; puszczenie wcześniej oddaje monety. */
const HOLD_MS = { 1: 650, 2: 850, 3: 1100 } as const;
const BACK_MS = 220;
/** Przypomnienie o kodzie, gdy gracz ma już co stracić. */
const REMIND_MS = 1200;

type Look = { item: RybyGearItem; level: number };
type Bought = Look & { before: RybyGear; paid: boolean };
type Props = {
  coins: number;
  gear: RybyGear;
  busy: boolean;
  note: string | null;
  onBack: () => void;
  onBuy: (item: RybyGearItem, level: number) => Promise<boolean>;
  onMove: () => void;
  onSail: (water: RybyWater) => void;
};

/** Buda wędkarska: jeden przedmiot w świetle lampy, półka z całą drabinką i zakup przez przytrzymanie. */
export function Shop({ coins, gear, busy, note, onBack, onBuy, onMove, onSail }: Props) {
  const top = (item: RybyGearItem) => Math.min(gear[item] + 1, RYBY_GEAR[item].length);
  const [look, setLook] = useState<Look>(() => {
    const best = bestOffer(gear, coins);
    return best ? { item: best.item, level: best.level } : { item: "rod", level: gear.rod };
  });
  const [bought, setBought] = useState<Bought | null>(null);
  const [charge, setCharge] = useState(0);
  const [hint, setHint] = useState(false);
  const { item, level } = look;
  const owned = level <= gear[item];
  const next = offer(item, gear, coins);
  const now = !!next && next.level === level;
  const known = owned || now;
  const { name, effect } = LEVELS[item][level - 1];
  const price = RYBY_GEAR[item][level - 1];
  const missing = Math.max(0, price - coins);
  const needs = now ? boatNeeded(item, level, gear) : null;
  const reminder = useRef<HTMLDialogElement | null>(null);

  // Od pierwszego zakupu jest co stracić, więc raz mówimy o kodzie, ale nigdy na odsłonie nowego sprzętu.
  const rich = GEAR_ITEMS.some((id) => gear[id] > 1) && !bought;
  useEffect(() => {
    if (!rich) return;
    const timer = setTimeout(() => hintOnce("ryby-kod") && reminder.current?.showModal(), REMIND_MS);
    return () => clearTimeout(timer);
  }, [rich]);

  const scene = useRef({ item, level, known, charge });
  useEffect(() => {
    scene.current = { item, level, known, charge };
  });
  const draw = useMemo<Frame>(() => {
    let shown = "";
    let since = 0;
    return (c, { width, height, time, ink }) => {
      const s = scene.current;
      if (shown !== `${s.item}${s.level}`) {
        // Pierwszy przedmiot czeka, aż zapali się lampa.
        since = shown ? time : 0.5;
        shown = `${s.item}${s.level}`;
      }
      const light = reducedMotion ? 1 : lampAt(time);
      drawBuda(c, width, height, reducedMotion ? 0 : time, light, s.charge);
      const floor = height - COUNTER;
      const size = Math.min(170, (floor - Math.max(66, height * 0.24)) * 0.98, width * 0.5);
      const drop = reducedMotion ? 1 : Math.min(1, Math.max(0, (time - since) / 0.32));
      const bump = Math.sin(drop * Math.PI) * 0.1;
      const tremble = s.charge * 3.2;
      c.save();
      c.globalAlpha = 0.45;
      c.fillStyle = ink.bg;
      c.beginPath();
      c.ellipse(width / 2, floor + 8, size * 0.42 * drop, 6, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
      c.save();
      c.translate(width / 2 + Math.sin(time * 57) * tremble, floor - size * 0.46 - 6 - (1 - easeOut(drop)) * 60 - (reducedMotion ? 0 : Math.sin(time * 1.6) * 3) - s.charge * 12);
      c.rotate(reducedMotion ? 0 : Math.sin(time * 0.9) * 0.04);
      c.scale(1 + bump + s.charge * 0.12, 1 - bump + s.charge * 0.12);
      c.globalAlpha = drop;
      if (s.known) drawGoods(c, s.item, s.level, size, time, ink);
      else drawHiddenGoods(c, s.item, s.level, size, ink);
      c.restore();
      drawCoins(c, width, height, s.charge);
    };
    // Scena żyje tyle co ekran; wybór i przytrzymanie czyta z refa.
  }, []);

  const buy = async () => {
    if (!now || missing || busy || bought) return;
    setBought({ item, level, before: gear, paid: false });
    const paid = await onBuy(item, level);
    setCharge(0);
    setBought(paid ? { item, level, before: gear, paid } : null);
  };
  const done = () => {
    setBought(null);
    // Lada od razu pokazuje następny poziom, żeby było na co zbierać.
    setLook({ item, level: top(item) });
  };

  /** Trzymanie przycisku: napełnia się, a puszczone wraca do zera. */
  const hold = useRef({ on: false, value: 0, raf: 0, coins: 0 });
  useEffect(() => () => cancelAnimationFrame(hold.current.raf), []);
  const run = (on: boolean) => {
    const h = hold.current;
    if (h.on === on) return;
    h.on = on;
    if (!on && h.value > 0 && h.value < 0.35) setHint(true);
    cancelAnimationFrame(h.raf);
    let last = performance.now();
    const ms = HOLD_MS[buyTier(item, level)];
    const step = (at: number) => {
      const dt = Math.max(0, at - last);
      last = at;
      h.value = Math.min(1, Math.max(0, h.value + (h.on ? dt / ms : -dt / BACK_MS)));
      const down = coinsDown(h.value);
      if (h.on && down > h.coins && down % 2) navigator.vibrate?.(VIBRATE.coin);
      h.coins = down;
      setCharge(h.value);
      if (h.value === 1) {
        // Napełniony zostaje pełny do odpowiedzi serwera; potem zeruje go `buy`.
        h.on = false;
        h.value = 0;
        h.coins = 0;
        return void buy();
      }
      if (h.on || h.value > 0) h.raf = requestAnimationFrame(step);
    };
    h.raf = requestAnimationFrame(step);
  };

  const pick = (to: Look) => {
    if (charge) return;
    setHint(false);
    navigator.vibrate?.(VIBRATE.pick);
    setLook(to);
  };
  const farthest = RYBY_WATERS[gear.boat - 1];
  const wallet = Math.max(0, Math.round(coins - (now && !bought?.paid ? price * charge : 0)));

  return (
    <>
      <section className="relative -mx-4 -mt-[var(--top)] flex min-h-62 grow flex-col px-4 pt-[var(--top)]" aria-label="Lada">
        <Film draw={draw} still={false} className="absolute inset-0 size-full" />
        <div className="relative flex items-center justify-between gap-2">
          <button type="button" className="press flex min-h-12 items-center gap-1.5 rounded-btn bg-bg/85 px-3.5 text-sm" disabled={!!bought} onClick={onBack}>
            <ArrowLeft size={16} weight="bold" aria-hidden />
            Wróć
          </button>
          <h1 className="sr-only">Sklep</h1>
          <p className="flex min-h-12 items-center gap-1.5 rounded-btn bg-bg/85 px-3.5">
            <span className="label">Monety</span>
            <span className="font-mono text-lg font-bold whitespace-nowrap tabular-nums [word-spacing:-0.35em]">{money(wallet)}</span>
          </p>
        </div>
      </section>

      <div className="flex justify-center gap-1.5" role="group" aria-label={`${ITEM_NAME[item]}: poziomy`}>
        {RYBY_GEAR[item].map((_, i) => {
          const at = i + 1;
          const has = at <= gear[item];
          const known = at <= gear[item] + 1;
          return (
            <button
              key={`${item}${at}`}
              type="button"
              aria-pressed={at === level}
              aria-label={`${known ? LEVELS[item][i].name : `Poziom ${at}, jeszcze nieznany`}${has ? ", masz" : ""}`}
              className={`press relative rounded-icon p-0.5 ${at === level ? "bg-fg" : ""}`}
              onClick={() => pick({ item, level: at })}
            >
              <GearIcon item={item} level={at} size={46} hidden={!known} />
              {has && (
                <span className="absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-full bg-success text-bg">
                  <Check size={12} weight="bold" aria-hidden />
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div key={`${item}${level}`} className="grid min-h-33 animate-[row-in_0.22s_ease-out] content-start gap-2">
        <div>
          <h2 className="text-xl leading-tight font-extrabold">{known ? name : "Jeszcze nie na ladzie"}</h2>
          <p className="text-sm text-fg-muted">
            {known ? effect : `Najpierw ${LEVELS[item][gear[item]].name.toLowerCase()}, potem pokażemy, co to`}
            {needs && `. ${needs}`}
          </p>
        </div>
        {now && <Changes item={item} level={level} />}
        {!known && (
          <p className="text-sm">
            Cena: <Price n={price} />
          </p>
        )}
        {owned && <p className="text-sm font-bold">{level === gear[item] ? "Tego teraz używasz" : "Masz już lepszy sprzęt"}</p>}
      </div>

      <div className="flex gap-1 rounded-btn bg-surface p-1" role="group" aria-label="Rodzaj sprzętu">
        {GEAR_ITEMS.map((id) => {
          const ready = offer(id, gear, coins)?.missing === 0;
          return (
            <button key={id} type="button" aria-pressed={id === item} className={`press relative min-h-12 grow rounded-chip px-2.5 text-sm font-bold ${id === item ? "bg-fg text-bg" : ""}`} onClick={() => pick({ item: id, level: top(id) })}>
              {ITEM_NAME[id]}
              {ready && (
                <span className="absolute top-1 right-1 size-2.5 rounded-full bg-success ring-2 ring-surface">
                  <span className="sr-only">stać cię</span>
                </span>
              )}
            </button>
          );
        })}
      </div>

      <StickyBar className="mt-auto flex-col">
        {note && (
          <p className="text-center text-sm font-semibold" role="status">
            {note}
          </p>
        )}
        {now && !missing ? (
          <button
            type="button"
            className="btn btn-primary relative w-full touch-none overflow-hidden select-none [-webkit-touch-callout:none]"
            disabled={(busy && !charge) || !!bought}
            aria-label={`Kup: ${name} za ${money(price)}`}
            onPointerDown={(e) => {
              if (e.button) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              run(true);
            }}
            onPointerUp={() => run(false)}
            onPointerCancel={() => run(false)}
            onContextMenu={(e) => e.preventDefault()}
            // Klawiatura i czytnik ekranu nie trzymają palca: ich naciśnięcie kupuje od razu.
            onClick={(e) => e.detail === 0 && void buy()}
          >
            <span className="absolute inset-0 origin-left bg-success" style={{ transform: `scaleX(${charge})` }} aria-hidden />
            <span className="relative">
              {hint && !charge ? "Trzymaj dłużej: kup" : "Przytrzymaj: kup"} za <Price n={price} />
            </span>
          </button>
        ) : now ? (
          <button type="button" className="btn btn-primary relative w-full overflow-hidden" disabled={busy} onClick={() => onSail(farthest)}>
            <span>
              Na ryby, brakuje <Price n={missing} />
            </span>
            <span className="absolute inset-x-0 bottom-0 h-1.5 origin-left bg-accent-ink/60" style={{ transform: `scaleX(${coins / price})` }} aria-hidden />
          </button>
        ) : (
          <button type="button" className="btn btn-primary w-full" disabled={busy} onClick={() => (known ? (next ? pick({ item, level: next.level }) : onSail(farthest)) : pick({ item, level: gear[item] + 1 }))}>
            {next ? `Pokaż: ${next.name}` : "Na ryby"}
          </button>
        )}
      </StickyBar>

      {bought && (
        <Zakup
          {...bought}
          coins={coins}
          onStay={done}
          onTry={() => {
            const water = showWater(bought.item, bought.level, gear);
            // Okno leży nad roletą, więc znika przed nią.
            done();
            onSail(isRybyWaterOpen(water, gear) ? water : farthest);
          }}
        />
      )}
      <Sheet dialogRef={reminder} label="Zapisz swój kod">
        <div className="grid gap-3 text-center">
          <h2 className="text-xl font-extrabold">Zapisz swój kod</h2>
          <p>Nie ma tu kont: postęp jest tylko na tym urządzeniu. Kod przenosi go na inne i ratuje, gdy przeglądarka wyczyści dane.</p>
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
    </>
  );
}

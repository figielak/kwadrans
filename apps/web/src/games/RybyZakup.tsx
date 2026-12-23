import { RYBY_SPECIES, type RybyGear, type RybyGearItem, rybySpecies } from "@kwadrans/games";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { VIBRATE } from "../vibrate.ts";
import { RYBY_KIT, RYBY_LOOKS, RYBY_SCENES, RYBY_SHOP } from "./colors.ts";
import { drawParcel } from "./rybyBuda.ts";
import { drawFx, placeFish } from "./rybyDraw.ts";
import { Film, type Frame } from "./RybyFilm.tsx";
import { createFx, easeOut, reducedMotion } from "./rybyFx.ts";
import { restingTackle, type SceneView } from "./rybyKamera.ts";
import { drawFloor, drawPlace } from "./rybyKrajobraz.ts";
import { buyTier, changes, LEVELS, offer, ROD_FISH, showWater } from "./rybySklep.ts";
import { drawGoods, drawResting } from "./rybySprzet.ts";
import { GearIcon, Price } from "./RybyTowar.tsx";

/** Paczka trzęsie się co najmniej tyle, zanim pęknie: droższy sprzęt dłużej trzyma w napięciu. */
const SHAKE_S = { 1: 0.45, 2: 0.8, 3: 1.25 } as const;
/** Od pęknięcia: obrót w promieniach, potem lot na swoje miejsce w moim zestawie. */
const SPIN_S = 0.9;
const FLY_AT_S = 1.7;
const FLY_S = 0.55;
const RAYS = { 1: 8, 2: 12, 3: 16 } as const;
const BUZZ = { 1: "bought", 2: "boughtBig", 3: "reveal" } as const;
const NEW: Record<RybyGearItem, string> = { rod: "Twoja nowa wędka", float: "Twój nowy spławik", boat: "Twoja nowa łódź", sonar: "Twoja nowa echosonda" };

type Props = {
  item: RybyGearItem;
  level: number;
  /** Sprzęt sprzed zakupu: nowy wskakuje na jego miejsce na oczach gracza. */
  before: RybyGear;
  coins: number;
  /** Serwer potwierdził zakup; do tej chwili paczka się trzęsie. */
  paid: boolean;
  onTry: () => void;
  onStay: () => void;
};

/** Odsłona zakupu: paczka, sprzęt w promieniach, a potem scena, w której już go używam. */
export function Zakup({ item, level, before, coins, paid, onTry, onStay }: Props) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const [open, setOpen] = useState(reducedMotion && paid);
  const tier = buyTier(item, level);
  const after = useMemo<RybyGear>(() => ({ ...before, [item]: level }), [before, item, level]);
  const water = showWater(item, level, after);
  const next = offer(item, after, coins);
  const live = useRef({ paid, skip: false });
  useEffect(() => {
    live.current.paid = paid;
    if (paid && reducedMotion) setOpen(true);
  }, [paid]);
  useEffect(() => dialog.current?.showModal(), []);

  const draw = useMemo<Frame>(() => {
    const fx = createFx();
    let burst: number | null = null;
    let landed = false;
    let jump = 0;
    return (c, { width, height, time, dt, ink }) => {
      const s = live.current;
      fx.advance(dt);
      if (burst === null && s.paid && (reducedMotion || time >= SHAKE_S[tier])) {
        burst = reducedMotion ? -10 : time;
        setOpen(true);
        if (!reducedMotion) fx.burst("large", width / 2, height * 0.5);
        navigator.vibrate?.(VIBRATE[BUZZ[tier]]);
      }
      if (s.skip && burst !== null && time - burst < FLY_AT_S) burst = time - FLY_AT_S;
      const since = burst === null ? -1 : time - burst;
      const fly = Math.min(1, Math.max(0, (since - FLY_AT_S) / FLY_S));
      const mine = fly === 1;
      const shake = fx.shake(time * 1000);
      const horizon = height * 0.36;
      const view: SceneView = { width, height, top: 0, above: 0, below: 0, shift: 0, horizon, zoom: 1, play: 0.35 };
      const center = { x: width / 2, y: height * 0.46 };

      c.save();
      c.translate(shake.x, shake.y);
      if (since < 0) {
        const pull = reducedMotion ? 0 : Math.min(1, time / SHAKE_S[tier]);
        c.fillStyle = RYBY_SHOP.wallDark;
        c.fillRect(-20, -20, width + 40, height + 40);
        const light = c.createRadialGradient(center.x, center.y, 0, center.x, center.y, width * 0.8);
        light.addColorStop(0, RYBY_SHOP.lamp);
        light.addColorStop(1, `${RYBY_SHOP.lamp}00`);
        c.globalAlpha = 0.25 + 0.4 * pull;
        c.fillStyle = light;
        c.fillRect(-20, -20, width + 40, height + 40);
        c.globalAlpha = 1;
        c.translate(center.x + Math.sin(time * 52) * 4 * pull, center.y);
        c.rotate(Math.sin(time * 43) * 0.05 * pull);
        c.scale(1 + 0.12 * pull, 1 + 0.12 * pull);
        drawParcel(c, Math.min(170, width * 0.46));
        c.restore();
        drawFloor(c, view, ink.bg);
        return;
      }

      drawPlace(c, water, view, time);
      // Cienie i ryby pokazują, co ten sprzęt zmienia.
      const { float } = restingTackle(view);
      const shadows = RYBY_SPECIES.filter((f) => f.water === water);
      if (mine) jump += dt / 1000;
      if (item !== "rod")
        shadows.slice(0, item === "boat" ? 8 : 5).forEach(({ id, size }, i) => {
          const dir = i % 2 ? -1 : 1;
          const u = (time * (0.05 + i * 0.008) + i * 0.29) % 1.4;
          const x = (dir > 0 ? u - 0.2 : 1.2 - u) * width;
          const y = horizon + (height - horizon) * (0.2 + (i % 5) * 0.12);
          c.globalAlpha = 0.5;
          placeFish(c, id, x, y, size === "big" ? 84 : size === "medium" ? 62 : 44, 0, dir, { phase: time * 5 + i, amp: 0.9 }, RYBY_SCENES.veil);
          c.globalAlpha = 1;
          if (!mine || item === "boat" || i % 2) return;
          // Echosonda zaznacza cień, a spławik przyciąga rzadsze.
          c.save();
          c.strokeStyle = item === "sonar" ? RYBY_KIT.lime : RYBY_KIT.gold;
          c.lineWidth = 2.5;
          const wave = (time * 0.8 + i * 0.3) % 1;
          c.globalAlpha = 1 - wave;
          c.beginPath();
          c.ellipse(x, y, 26 + wave * 22, 14 + wave * 12, 0, 0, Math.PI * 2);
          c.stroke();
          c.restore();
        });
      drawResting(c, mine ? after : before, view, reducedMotion ? 0 : Math.sin(time * 2) * 2, ink);
      if (mine && item === "rod") {
        const id = ROD_FISH[level - 1];
        const p = reducedMotion ? 0.5 : (jump % 2.6) / 1.15;
        if (p < 1) {
          if (jump % 2.6 < dt / 1000) fx.burst("medium", float.x - 60, horizon + (height - horizon) * 0.5);
          const lift = 4 * p * (1 - p);
          placeFish(c, id, width * (0.2 + 0.32 * p), horizon + (height - horizon) * 0.5 - lift * height * 0.3, rybySpecies(id).size === "big" ? 132 : 100, (p - 0.5) * 1.5, 1, { phase: time * 22, amp: 1, flap: Math.sin(time * 20), gape: 0.6 });
        }
      }
      if (!mine) {
        const target = item === "rod" ? { x: width * 0.84, y: height * 0.8 } : item === "float" ? float : item === "boat" ? { x: width / 2, y: height * 0.95 } : { x: Math.max(36, width * 0.13), y: height - 60 };
        const k = fly * fly;
        const [x, y] = [center.x + (target.x - center.x) * k, center.y + (target.y - center.y) * k - Math.sin(fly * Math.PI) * 40];
        c.save();
        c.globalAlpha = 0.6 * (1 - fly);
        c.fillStyle = ink.bg;
        c.fillRect(-20, -20, width + 40, height + 40);
        const rays = c.createRadialGradient(x, y, 0, x, y, height * 0.7);
        rays.addColorStop(0, RYBY_SHOP.lamp);
        rays.addColorStop(1, `${RYBY_SHOP.lamp}00`);
        c.globalAlpha = 0.55 * (1 - fly);
        c.fillStyle = rays;
        c.beginPath();
        for (let i = 0; i < RAYS[tier]; i++) {
          const a = (i / RAYS[tier]) * Math.PI * 2 + time * 0.35;
          c.moveTo(x, y);
          c.arc(x, y, height, a, a + Math.PI / RAYS[tier]);
        }
        c.fill();
        c.restore();
        const spin = Math.cos(easeOut(Math.min(1, since / SPIN_S)) * Math.PI * 2 * (tier === 1 ? 1 : 2));
        const pop = 1 + 0.35 * Math.max(0, 1 - since / 0.35);
        c.save();
        c.translate(x, y);
        c.scale((Math.abs(spin) < 0.1 ? 0.1 : spin) * pop * (1 - 0.6 * k), pop * (1 - 0.6 * k));
        drawGoods(c, item, level, Math.min(210, width * 0.56), time, ink);
        c.restore();
        // Strzępy papieru z paczki.
        for (let i = 0; i < 18 && since < 1.1; i++) {
          const a = i * 2.4;
          const far = easeOut(since / 1.1) * width * (0.3 + (i % 5) * 0.07);
          c.save();
          c.globalAlpha = 1 - since / 1.1;
          c.translate(center.x + Math.cos(a) * far, center.y + Math.sin(a) * far * 0.8 + since * since * 90);
          c.rotate(a + since * 6);
          c.fillStyle = i % 3 ? RYBY_SHOP.parcel : RYBY_SHOP.string;
          c.fillRect(-7, -5, 14, 10);
          c.restore();
        }
      } else if (!landed) {
        landed = true;
        if (!reducedMotion) {
          fx.burst("large", item === "rod" ? width * 0.84 : item === "sonar" ? width * 0.13 : float.x, item === "float" ? float.y : height * 0.86);
          navigator.vibrate?.(VIBRATE.bought);
        }
      }
      for (const r of fx.ripples) {
        c.globalAlpha = r.life * 0.6;
        c.strokeStyle = ink.text;
        c.lineWidth = 2;
        c.beginPath();
        c.ellipse(r.x, r.y, r.r * (1.4 - r.life), r.r * (1.4 - r.life) * 0.34, 0, 0, Math.PI * 2);
        c.stroke();
      }
      c.globalAlpha = 1;
      drawFx(c, fx, ink);
      if (since < 0.28 && !reducedMotion) {
        c.globalAlpha = 0.7 * (1 - since / 0.28);
        c.fillStyle = RYBY_LOOKS.light;
        c.fillRect(-20, -20, width + 40, height + 40);
        c.globalAlpha = 1;
      }
      c.restore();
      drawFloor(c, view, ink.bg);
    };
    // Scena żyje tyle co okno; stan zapłaty czyta z refa.
  }, []);

  const { name } = LEVELS[item][level - 1];
  const close = useCallback(() => paid && onStay(), [paid, onStay]);
  return (
    <dialog
      ref={dialog}
      aria-label={open ? name : "Otwierasz paczkę"}
      className="mx-auto my-0 h-dvh max-h-none w-full max-w-md bg-bg p-0 text-fg outline-none open:flex open:flex-col"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="relative min-h-0 grow overflow-hidden" onPointerDown={() => void (live.current.skip = true)}>
        <Film draw={draw} still={reducedMotion && open} at={4} className="absolute inset-0 size-full" />
      </div>
      <div className="flex min-h-72 shrink-0 flex-col gap-3 p-4 pt-1 pb-[max(16px,env(safe-area-inset-bottom))]" role="status">
        {open && (
          <>
            <div className="animate-[stone-pop_0.35s_ease-out] text-center">
              <p className="text-sm font-semibold text-fg-muted">{NEW[item]}</p>
              <h2 className="text-3xl leading-tight font-extrabold">{name}</h2>
            </div>
            <Changes item={item} level={level} />
            <div className="flex min-h-12 items-center justify-center gap-3 text-sm">
              {next ? (
                <>
                  <GearIcon item={item} level={next.level} size={44} hidden />
                  <p>
                    <span className="text-fg-muted">Co dalej? </span>
                    {next.missing ? (
                      <>
                        Jeszcze <Price n={next.missing} /> monet
                      </>
                    ) : (
                      "Już cię na to stać"
                    )}
                  </p>
                </>
              ) : (
                <p className="font-bold">Lepszego sprzętu w tej budzie nie ma</p>
              )}
            </div>
            <div className="mt-auto grid grid-cols-2 gap-2">
              <button type="button" className="btn btn-ghost" onClick={onStay}>
                Do sklepu
              </button>
              <button type="button" className="btn btn-primary" onClick={onTry}>
                Wypróbuj
              </button>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}

/** Przed i po: co ten poziom zmienia w liczbach. */
export function Changes({ item, level }: { item: RybyGearItem; level: number }) {
  return (
    <dl className="grid gap-1.5">
      {changes(item, level).map(({ label, from, to }) => (
        <div key={label} className="flex items-baseline justify-between gap-3 rounded-chip bg-raised px-3 py-2 text-sm">
          <dt>{label}</dt>
          <dd className="font-bold whitespace-nowrap">
            <span className="text-fg-muted">{from}</span>
            <span className="mx-1.5" aria-hidden>
              →
            </span>
            <span className="text-base text-success">{to}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

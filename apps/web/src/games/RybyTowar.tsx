import type { RybyGear, RybyGearItem } from "@kwadrans/games";
import { useCallback } from "react";
import { drawHiddenGoods } from "./rybyBuda.ts";
import { drawRyby } from "./rybyDraw.ts";
import { Film, type Frame } from "./RybyFilm.tsx";
import { reducedMotion } from "./rybyFx.ts";
import { GEAR_ITEMS, LEVELS, money } from "./rybySklep.ts";
import { drawGoods } from "./rybySprzet.ts";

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

/** Miniatura jednego poziomu; `hidden` pokazuje sam kształt. */
export function GearIcon({ item, level, size, hidden = false }: { item: RybyGearItem; level: number; size: number; hidden?: boolean }) {
  const draw = useCallback<Frame>(
    (c, { width, height, ink }) => {
      c.translate(width / 2, height / 2);
      if (hidden) drawHiddenGoods(c, item, level, width * 0.86, ink);
      else drawGoods(c, item, level, width * 0.86, 0.6, ink);
    },
    [item, level, hidden],
  );
  return (
    <span className={`block shrink-0 overflow-hidden rounded-icon ${hidden ? "bg-line-2" : "bg-water"}`} style={{ width: size, height: size }}>
      <Film draw={draw} still className="size-full" />
    </span>
  );
}

export const Price = ({ n }: { n: number }) => <span className="font-mono font-bold whitespace-nowrap tabular-nums [word-spacing:-0.35em]">{money(n)}</span>;

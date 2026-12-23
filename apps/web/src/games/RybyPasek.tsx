import { RYBY_CONTEST } from "@kwadrans/games";
import { type CSSProperties, type ReactNode, useEffect, useRef } from "react";
import { ease } from "../screens/motion.ts";
import { VIBRATE } from "../vibrate.ts";
import { RYBY_KIT, RYBY_SHOP } from "./colors.ts";
import { FISH_BODY, FISH_TAIL } from "./rybyDraw.ts";
import { reducedMotion } from "./rybyFx.ts";
import { CountUp } from "./RybyLicznik.tsx";
import { money } from "./rybySklep.ts";

const { slat, slatDark, slatEdge, seam, string } = RYBY_SHOP;
/** Deska z budy: ten sam materiał co roleta sklepu. */
export const WOOD: CSSProperties = { background: `linear-gradient(${slatEdge} 0 2px, ${slat} 2px 82%, ${slatDark} 82%)`, color: string, borderColor: seam };
const PLATE = "flex min-h-12 items-center gap-2 rounded-chip border-2 px-2.5 whitespace-nowrap";

const COINS = 9;
const FLY_MS = 520;
const FLY_STEP_MS = 45;
/** Monety lecą od ryby na środku ekranu do licznika. */
function FlyingCoins() {
  const ref = useRef<HTMLSpanElement | null>(null);
  useEffect(() => {
    const layer = ref.current;
    if (!layer || reducedMotion) return;
    const { left, top } = layer.getBoundingClientRect();
    const flights = [...layer.children].map((coin, i) => {
      const from = `translate(${innerWidth / 2 - left + ((i * 37) % 90) - 45}px, ${innerHeight * 0.55 - top + ((i * 23) % 50) - 25}px)`;
      return coin.animate(
        [
          { transform: `${from} scale(0.4)`, opacity: 0 },
          { transform: `${from} scale(1.25)`, opacity: 1, offset: 0.25 },
          { transform: "translate(0, 0) scale(0.8)", opacity: 1 },
        ],
        { duration: FLY_MS, delay: i * FLY_STEP_MS, easing: ease("travel") },
      );
    });
    const ring = setTimeout(() => navigator.vibrate?.(VIBRATE.coin), FLY_MS);
    return () => {
      clearTimeout(ring);
      for (const flight of flights) flight.cancel();
    };
  }, []);
  return (
    <span ref={ref} className="pointer-events-none absolute inset-0 z-20" aria-hidden>
      {Array.from({ length: COINS }, (_, i) => (
        <span key={i} className="absolute inset-0 rounded-full border-2 opacity-0" style={{ background: RYBY_KIT.gold, borderColor: RYBY_KIT.goldDark }} />
      ))}
    </span>
  );
}

/** Pasek wyprawy: jeden niski rząd desek, żeby woda miała jak najwięcej miejsca. `earned`: tyle monet właśnie wpada. `cast`: numer rzutu, tylko na ekranie „Połów tygodnia”, gdzie `coins` to punkty. */
export function Pasek({ landed, coins, earned = 0, cast, children }: { landed: number; coins: number; earned?: number; cast?: number; children?: ReactNode }) {
  if (cast)
    return (
      <div className="flex items-center gap-2">
        <h1 className="sr-only">Połów tygodnia</h1>
        <p className={`${PLATE} font-bold`} style={WOOD}>
          <span>
            Rzut <span className="font-mono tabular-nums">{cast}</span> z <span className="font-mono tabular-nums">{RYBY_CONTEST.casts}</span>
          </span>
        </p>
        <p className={`${PLATE} font-bold`} style={WOOD}>
          <span className="sr-only">Punkty: {money(coins)}</span>
          <span aria-hidden>
            <span className="font-mono text-lg tabular-nums [word-spacing:-0.35em]">
              <CountUp key={earned ? "earned" : "still"} from={coins - earned} to={coins} show={money} />
            </span>{" "}
            pkt
          </span>
        </p>
        {children}
      </div>
    );
  return (
    <div className="flex items-center gap-2">
      <h1 className="sr-only">Na ryby</h1>
      <p className={PLATE} style={WOOD}>
        <svg viewBox="0 0 100 40" width={30} fill="currentColor" aria-hidden>
          <path d={FISH_BODY + FISH_TAIL} />
        </svg>
        <span className="sr-only">Złowione:</span>
        <span key={landed} className="animate-[stone-pop_0.35s_ease-out] font-mono text-lg font-bold tabular-nums">
          {landed}
        </span>
      </p>
      <p className={PLATE} style={WOOD}>
        <span className="relative size-5 shrink-0 rounded-full border-2" style={{ background: RYBY_KIT.gold, borderColor: RYBY_KIT.goldDark }}>
          {earned > 0 && <FlyingCoins />}
        </span>
        <span className="sr-only">Monety: {money(coins)}</span>
        <span className="font-mono text-lg font-bold whitespace-nowrap tabular-nums [word-spacing:-0.35em]" aria-hidden>
          <CountUp key={earned ? "earned" : "still"} from={coins - earned} to={coins} show={money} />
        </span>
      </p>
      {children}
    </div>
  );
}

export const DoPortu = ({ disabled, onClick, children = "Do portu" }: { disabled: boolean; onClick: () => void; children?: string }) => (
  <button type="button" className={`press ml-auto ${PLATE} font-bold`} style={WOOD} disabled={disabled} onClick={onClick}>
    {children}
  </button>
);

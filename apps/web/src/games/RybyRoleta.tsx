import { useCallback, useEffect, useRef, useState } from "react";
import { VIBRATE } from "../vibrate.ts";
import { RYBY_SHOP } from "./colors.ts";
import { reducedMotion } from "./rybyFx.ts";

/** Te same czasy co klasy `duration-*` niżej. */
const DOWN_MS = 300;
/** Chwila zamkniętej rolety: pod nią zmienia się ekran. */
const HOLD_MS = 110;
const UP_MS = 420;
const { slat, slatDark, slatEdge, seam, string } = RYBY_SHOP;

/** Roleta budy: zjeżdża na bieżący ekran, pod nią wchodzi następny. Przy ograniczonym ruchu ekran zmienia się od razu. */
export function useRoleta() {
  const [step, setStep] = useState<"off" | "ready" | "down" | "up">("off");
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const roll = useCallback((change: () => void) => {
    if (reducedMotion) return change();
    if (timers.current.length) return;
    const later = (ms: number, run: () => void) => void timers.current.push(setTimeout(run, ms));
    setStep("ready");
    later(20, () => setStep("down"));
    later(20 + DOWN_MS, () => navigator.vibrate?.(VIBRATE.shutter));
    later(20 + DOWN_MS + HOLD_MS / 2, change);
    later(20 + DOWN_MS + HOLD_MS, () => setStep("up"));
    later(20 + DOWN_MS + HOLD_MS + UP_MS, () => {
      timers.current = [];
      setStep("off");
    });
  }, []);
  const element = step !== "off" && (
    <div className="fixed inset-0 z-40 mx-auto max-w-md overflow-hidden" aria-hidden>
      <div
        className={`grid h-full place-items-center transition-transform ${step === "down" ? "translate-y-0 duration-300 ease-in" : "-translate-y-[104%] duration-[420ms] ease-travel"}`}
        style={{
          background: `repeating-linear-gradient(${slatEdge} 0 2px, ${slat} 2px 20px, ${slatDark} 20px 25px, ${seam} 25px 27px)`,
          borderBottom: `14px solid ${seam}`,
        }}
      >
        <p className="-rotate-2 border-4 px-7 py-3 text-4xl font-extrabold tracking-tight" style={{ background: seam, borderColor: slatEdge, color: string }}>
          Buda wędkarska
        </p>
      </div>
    </div>
  );
  return { element, roll };
}

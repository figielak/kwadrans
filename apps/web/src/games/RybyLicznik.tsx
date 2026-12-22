import { useEffect, useState } from "react";
import { easeOut, reducedMotion } from "./rybyFx.ts";

/** Tyle dobiegają monety. */
const COUNT_MS = 500;

/** Monety dobiegają do wyniku; przy ograniczonym ruchu stoją od razu. */
export function CountUp({ from = 0, to, show = String }: { from?: number; to: number; show?: (n: number) => string }) {
  const still = reducedMotion || from >= to;
  const [shown, setShown] = useState(still ? to : from);
  useEffect(() => {
    if (still) return setShown(to);
    const start = performance.now();
    let raf = requestAnimationFrame(function frame(now) {
      const p = Math.min(1, Math.max(0, now - start) / COUNT_MS);
      setShown(Math.round(from + (to - from) * easeOut(p)));
      if (p < 1) raf = requestAnimationFrame(frame);
    });
    return () => cancelAnimationFrame(raf);
  }, [from, to, still]);
  return <>{show(shown)}</>;
}

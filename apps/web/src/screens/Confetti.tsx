import { type CSSProperties, useState } from "react";
import { calm } from "./motion.ts";

const PIECES = Array.from({ length: 32 }, (_, i) => {
  const angle = i * 2.4;
  const far = 70 + ((i * 47) % 110);
  return { x: Math.cos(angle) * far, y: Math.sin(angle) * far * 1.2 + 30, delay: (i % 5) * 25 };
});

/** Jeden wybuch konfetti ze środka rodzica (`relative`): mistrz wieczoru i mistrz serii. Nie łapie dotyku; przy ograniczonym ruchu go nie ma. */
export function Confetti({ color, delay = 0 }: { color: string; delay?: number }) {
  const [still] = useState(() => typeof matchMedia === "undefined" || calm());
  if (still) return null;
  return (
    <span className="pointer-events-none absolute inset-0 z-10" data-confetti aria-hidden>
      {PIECES.map((p, i) => (
        <span
          key={i}
          className="absolute top-1/2 left-1/2 h-3 w-2 animate-[poprawka-confetti_1.2s_ease-out_both]"
          style={{ backgroundColor: i % 3 === 2 ? "var(--color-fg)" : color, "--dx": `${p.x}px`, "--dy": `${p.y}px`, animationDelay: `${delay + p.delay}ms` } as CSSProperties}
        />
      ))}
    </span>
  );
}

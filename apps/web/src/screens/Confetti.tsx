import { type CSSProperties, useState } from "react";
import { calm } from "./motion.ts";

const PIECES = Array.from({ length: 32 }, (_, i) => {
  const angle = i * 2.4;
  const far = 70 + ((i * 47) % 110);
  // W em, bo wielkość całości ustawia `spread`; na telefonie 1 em to 16 px.
  return { x: (Math.cos(angle) * far) / 16, y: (Math.sin(angle) * far * 1.2 + 30) / 16, delay: (i % 5) * 25 };
});

/** Jeden wybuch konfetti ze środka rodzica (`relative`): mistrz wieczoru, imprezy i serii. `spread` powiększa rozrzut i kawałki na telewizorze. Nie łapie dotyku; przy ograniczonym ruchu go nie ma. */
export function Confetti({ color, delay = 0, spread = 1 }: { color: string; delay?: number; spread?: number }) {
  const [still] = useState(() => typeof matchMedia === "undefined" || calm());
  if (still) return null;
  return (
    <span className="pointer-events-none absolute inset-0 z-10" style={{ fontSize: `${spread}rem` }} data-confetti aria-hidden>
      {PIECES.map((p, i) => (
        <span
          key={i}
          className="absolute top-1/2 left-1/2 h-[0.75em] w-[0.5em] animate-[poprawka-confetti_1.2s_ease-out_both]"
          style={{ backgroundColor: i % 3 === 2 ? "var(--color-fg)" : color, "--dx": `${p.x}em`, "--dy": `${p.y}em`, animationDelay: `${delay + p.delay}ms` } as CSSProperties}
        />
      ))}
    </span>
  );
}

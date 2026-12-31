import type { PodPrzykrywkaRole as Role } from "@kwadrans/games";
import { Bust } from "../screens/Bust.tsx";

/** Agent jako znak Tajnej misji, nie konkretna osoba. */
export const EMBLEM = "0".repeat(9);

/** Usta agenta, znak rozpoznawczy po odsłonie. */
const SMIRK = "M51 74 q10 4 17 -3";

/**
 * Postać gracza w przebraniu. W trakcie partii każdy ma te same ciemne okulary, więc rysunek nie zdradza strony;
 * własne nakrycie i okulary są schowane, bo kapelusz i okulary znaczą tu agenta.
 * `side` zdejmuje okulary: większość ma swoją twarz, agent zostaje w okularach i dostaje kapelusz, Pusty nie ma twarzy.
 * `show`: zdjęcie okularów na oczach stołu, po pauzie.
 */
export function Spy({ look, color, side, talk = false, show = false, className = "" }: { look: string; color: string; side?: Role; talk?: boolean; show?: boolean; className?: string }) {
  const shade = (percent: number) => ({ fill: `color-mix(in srgb, ${color} ${percent}%, var(--color-bg))` });
  const face = show ? "animate-[row-in_0.22s_var(--ease-settle)_0.9s_both]" : "";
  const glasses = (
    <>
      <path d="M31 51 H89" className="stroke-bg" strokeWidth="4" />
      <path d="M35 49 H57 V56 a10 10 0 0 1 -22 0 Z M63 49 H85 V56 a10 10 0 0 1 -22 0 Z" className="fill-bg" />
      <path d="M40 53 l6 0 l-4 7 Z M68 53 l6 0 l-4 7 Z" className="fill-fg" opacity="0.75" />
    </>
  );
  const bare = side === "majority";
  return (
    <Bust
      look={look} color={color} talk={talk && side !== "blank"} bare className={className}
      gaze={bare ? "own" : "none"} faceClass={bare ? face : ""} mouth={side === "blank" ? null : side === "agent" ? SMIRK : undefined}
      // W trakcie pokazu kapelusz dopiero spadnie, więc włosy są jeszcze całe.
      hatLine={side === "agent" && !show ? 34 : 0}
    >
      {side === "blank" && (
        <g className={face}>
          {/* Gładka twarz zakrywa własny zarost i znaki dopiero z odsłoną, nie wcześniej. */}
          <rect x="34" y="48" width="52" height="38" rx="19" style={{ fill: color }} />
          <text x="60" y="74" textAnchor="middle" fontSize="38" className="fill-bg font-extrabold">?</text>
        </g>
      )}
      {(!side || side === "agent") && glasses}
      {(bare || side === "blank") && show && <g className="animate-[pp-unmask_0.4s_ease-in_0.8s_both]">{glasses}</g>}
      {side === "agent" && (
        <g className={show ? "animate-[mafia-name_0.5s_var(--ease-settle)_0.9s_both]" : ""}>
          <path d="M34 34 L38 12 q22 -9 44 0 L86 34 Z" style={shade(44)} />
          <path d="M36 25 q24 7 48 0 l2 9 H34 Z" className="fill-bg" />
          <ellipse cx="60" cy="35" rx="44" ry="6.5" style={shade(44)} />
        </g>
      )}
    </Bust>
  );
}

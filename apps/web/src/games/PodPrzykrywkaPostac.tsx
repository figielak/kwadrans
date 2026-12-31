type Role = "majority" | "agent" | "blank";

const HAIR = [
  "M31 50 V40 a29 29 0 0 1 58 0 V50 q-6 -16 -20 -18 q-20 6 -38 18 Z",
  "M27 74 V41 a33 32 0 0 1 66 0 V74 h-11 V46 q-20 -4 -30 -14 q-6 12 -14 15 V74 Z",
  "M31 46 q-4 -30 22 -32 q8 -8 18 -1 q22 2 18 33 q-6 -14 -16 -15 q-24 4 -42 15 Z",
  "M31 48 V41 a29 29 0 0 1 58 0 V48 q-29 -14 -58 0 Z M47 11 a13 11 0 0 1 26 0 a13 11 0 0 1 -26 0 Z",
];

/**
 * Popiersie gracza w jego kolorze. W trakcie partii każdy ma te same ciemne okulary, więc rysunek nie zdradza strony.
 * `side` je zdejmuje: większość ma zwykłe oczy, agent zostaje w okularach i dostaje kapelusz, Pusty nie ma twarzy.
 * `show`: zdjęcie okularów na oczach stołu, po pauzie.
 * `panic`: wytrzeszczone oczy, krzyk i krople potu, tylko przy odsłoniętej twarzy (`majority`).
 */
export function Spy({ color, shape, side, talk = false, show = false, panic = false, className = "" }: { color: string; shape: number; side?: Role; talk?: boolean; show?: boolean; panic?: boolean; className?: string }) {
  const shade = (percent: number) => ({ fill: `color-mix(in srgb, ${color} ${percent}%, var(--color-bg))` });
  const face = show ? "animate-[row-in_0.22s_var(--ease-settle)_0.9s_both]" : "";
  const glasses = (
    <>
      <path d="M31 51 H89" className="stroke-bg" strokeWidth="4" />
      <path d="M35 49 H57 V56 a10 10 0 0 1 -22 0 Z M63 49 H85 V56 a10 10 0 0 1 -22 0 Z" className="fill-bg" />
      <path d="M40 53 l6 0 l-4 7 Z M68 53 l6 0 l-4 7 Z" className="fill-fg" opacity="0.75" />
    </>
  );
  return (
    <svg viewBox="0 0 120 120" preserveAspectRatio="xMidYMax meet" className={className} aria-hidden>
      {/* Płaszcz z postawionym kołnierzem. */}
      <path d="M8 120 q2 -27 30 -33 h44 q28 6 30 33 Z" style={shade(62)} />
      <path d="M50 76 h20 v16 l-10 10 l-10 -10 Z" style={shade(78)} />
      <path d="M46 80 L60 106 L40 114 L31 88 Z M74 80 L60 106 L80 114 L89 88 Z" style={shade(44)} />
      <rect x="33" y="22" width="54" height="64" rx="26" style={{ fill: color }} />
      {side !== "agent" && <path d={HAIR[shape % HAIR.length]} style={shade(44)} />}
      {side === "majority" && (
        <g className={face}>
          {panic && (
            <>
              <circle cx="47" cy="54" r="9.5" className="fill-fg" />
              <circle cx="73" cy="54" r="9.5" className="fill-fg" />
              <path d="M37 41 L50 36 M83 41 L70 36" className="stroke-bg" strokeWidth="3.5" strokeLinecap="round" />
              <path d="M21 34 q-6 9 0 12 q6 -3 0 -12 Z M99 34 q-6 9 0 12 q6 -3 0 -12 Z M107 54 q-5 7 0 10 q5 -3 0 -10 Z" className="fill-fg" />
            </>
          )}
          <circle cx="47" cy="54" r={panic ? 3 : 4} className="fill-bg" />
          <circle cx="73" cy="54" r={panic ? 3 : 4} className="fill-bg" />
        </g>
      )}
      {side === "blank" && <text x="60" y="72" textAnchor="middle" fontSize="38" className={`fill-bg font-extrabold ${face}`}>?</text>}
      {side !== "blank" && (talk ? <ellipse cx="60" cy={panic ? 75 : 74} rx={panic ? 9 : 6} ry={panic ? 8 : 5} className="fill-bg" /> : <path d={side === "agent" ? "M51 74 q10 4 17 -3" : "M53 74 h14"} fill="none" className="stroke-bg" strokeWidth="3.5" strokeLinecap="round" />)}
      {(!side || side === "agent") && glasses}
      {(side === "majority" || side === "blank") && show && <g className="animate-[pp-unmask_0.4s_ease-in_0.8s_both]">{glasses}</g>}
      {side === "agent" && (
        <g className={show ? "animate-[mafia-name_0.5s_var(--ease-settle)_0.9s_both]" : ""}>
          <path d="M34 34 L38 12 q22 -9 44 0 L86 34 Z" style={shade(44)} />
          <path d="M36 25 q24 7 48 0 l2 9 H34 Z" className="fill-bg" />
          <ellipse cx="60" cy="35" rx="44" ry="6.5" style={shade(44)} />
        </g>
      )}
    </svg>
  );
}

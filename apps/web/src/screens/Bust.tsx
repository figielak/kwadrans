import { lookOr, readLook } from "@kwadrans/games";
import type { ReactNode } from "react";

/** Fryzury na wierzchu głowy; cztery pierwsze noszą też osoby bez wyboru od początku gier imprezowych. */
const HAIR = [
  "M31 50 V40 a29 29 0 0 1 58 0 V50 q-6 -16 -20 -18 q-20 6 -38 18 Z",
  "M27 74 V41 a33 32 0 0 1 66 0 V74 h-11 V46 q-20 -4 -30 -14 q-6 12 -14 15 V74 Z",
  "M31 46 q-4 -30 22 -32 q8 -8 18 -1 q22 2 18 33 q-6 -14 -16 -15 q-24 4 -42 15 Z",
  "M31 48 V41 a29 29 0 0 1 58 0 V48 q-29 -14 -58 0 Z M47 11 a13 11 0 0 1 26 0 a13 11 0 0 1 -26 0 Z",
  "",
  "M49 36 L46 10 Q60 -3 74 10 L71 36 Q60 28 49 36 Z",
  "M26 72 V42 a34 32 0 0 1 68 0 V72 q-6 5 -12 0 V46 H38 V72 q-6 5 -12 0 Z",
  "M31 46 V41 a29 29 0 0 1 58 0 V46 q-13 -14 -29 -14 q-16 0 -29 14 Z M30 32 q-22 -4 -22 20 q0 16 9 21 q2 -17 15 -25 Z M90 32 q22 -4 22 20 q0 16 -9 21 q-2 -17 -15 -25 Z",
  "M32 50 V38 a28 24 0 0 1 56 0 V50 q-5 -17 -28 -17 q-23 0 -28 17 Z",
  "M31 52 V38 a29 27 0 0 1 58 0 V48 q-3 -8 -7 -9 q-24 0 -37 -10 q-3 15 -14 23 Z",
];
/** Numer afro w `HAIR`: ma jeszcze koło za głową. */
const AFRO = 8;

const EYES = [
  <path key="0" d="M43 54 a4 4 0 0 1 8 0 a4 4 0 0 1 -8 0 Z M69 54 a4 4 0 0 1 8 0 a4 4 0 0 1 -8 0 Z" className="fill-bg" />,
  <g key="1">
    <circle cx="47" cy="54" r="8" className="fill-fg" />
    <circle cx="73" cy="54" r="8" className="fill-fg" />
    <circle cx="48" cy="55" r="4" className="fill-bg" />
    <circle cx="72" cy="55" r="4" className="fill-bg" />
  </g>,
  <path key="2" d="M41 53 l12 2 M79 53 l-12 2" className="stroke-bg" strokeWidth="4" strokeLinecap="round" />,
  <path key="3" d="M41 57 q6 -9 12 0 M67 57 q6 -9 12 0" fill="none" className="stroke-bg" strokeWidth="4" strokeLinecap="round" />,
  <path key="4" d="M40 53 h14 M66 53 h14 M43 54 a4.5 5 0 0 0 9 0 Z M69 54 a4.5 5 0 0 0 9 0 Z" className="fill-bg stroke-bg" strokeWidth="3" strokeLinecap="round" />,
];
const BROWS = ["", "M41 42 h12 M67 42 h12", "M40 42 q7 -7 13 -1 M80 42 q-7 -7 -13 -1", "M40 39 l13 5 M80 39 l-13 5"];
const MOUTHS = ["M53 74 h14", "M50 72 q10 9 20 0", "", "M52 75 q10 2 16 -5", "M51 77 q9 -8 18 0"];
const GRIN = 2;
const MUSTACHE = "M60 63 q-5 -4 -11 0 q-5 4 -9 1 q1 8 10 7 q7 0 10 -4 q3 4 10 4 q9 1 10 -7 q-4 3 -9 -1 q-6 -4 -11 0 Z";
const GOATEE = "M51 80 q9 -3 18 0 q1 11 -9 13 q-10 -2 -9 -13 Z";

/** Do jakiej wysokości nakrycie chowa włosy; dzięki temu każda fryzura pasuje do każdej czapki. Opaska i uszy nic nie chowają. */
const HAT_LINE = [0, 35, 35, 34, 0, 0, 34];

export type Gaze = "own" | "up" | "happy" | "none";
export interface BustProps {
  look: string;
  /** Kolor gracza z pokoju; postać jest cała w jego odcieniach. */
  color: string;
  talk?: boolean;
  /** Wytrzeszczone oczy, krzyk i krople potu. */
  panic?: boolean;
  /** Bez własnego nakrycia i okularów: tam, gdzie rekwizyt gry coś znaczy. */
  bare?: boolean;
  /** `up`: oczy patrzą w górę, na kartę. `none`: oczy chowa rekwizyt gry. */
  gaze?: Gaze;
  /** Inne usta niż własne; null: bez ust. */
  mouth?: string | null;
  /** Klasa animacji oczu, brwi i znaków. */
  faceClass?: string;
  /** Wysokość, do której włosy chowa kapelusz z gry. */
  hatLine?: number;
  /** Rekwizyty gry, na wierzchu. */
  children?: ReactNode;
}

/** Sama postać w układzie 120×120, do wstawienia w większy rysunek. */
export function BustParts({ look, color, talk, panic, bare, gaze = "own", mouth, faceClass = "", hatLine, children }: BustProps) {
  const own = readLook(look);
  const hat = bare ? 0 : own.hat;
  const glasses = bare ? 0 : own.glasses;
  const line = hatLine ?? HAT_LINE[hat];
  const mix = (percent: number, other = "bg") => `color-mix(in srgb, ${color} ${percent}%, var(--color-${other}))`;
  const shade = (percent: number) => ({ fill: mix(percent) });
  const tint = { fill: mix(45, "fg") };
  const dark = shade(44);
  // Zagnieżdżone svg przycina włosy nad linią czapki; `clipPath` wymagałby identyfikatora w każdej kopii.
  const under = (part: ReactNode) =>
    line ? <svg x="0" y={line} width="120" height={120 - line} viewBox={`0 ${line} 120 ${120 - line}`}>{part}</svg> : part;
  const line3 = { fill: "none", className: "stroke-bg", strokeWidth: 3.5, strokeLinecap: "round" as const };

  let eyes: ReactNode = null;
  if (panic) {
    eyes = (
      <>
        <circle cx="47" cy="54" r="9.5" className="fill-fg" />
        <circle cx="73" cy="54" r="9.5" className="fill-fg" />
        <path d="M37 41 L50 36 M83 41 L70 36" {...line3} />
        <path d="M21 34 q-6 9 0 12 q6 -3 0 -12 Z M99 34 q-6 9 0 12 q6 -3 0 -12 Z M107 54 q-5 7 0 10 q5 -3 0 -10 Z" className="fill-fg" />
        <circle cx="47" cy="54" r="3" className="fill-bg" />
        <circle cx="73" cy="54" r="3" className="fill-bg" />
      </>
    );
  } else if (gaze === "up") {
    eyes = (
      <>
        <ellipse cx="48" cy="58" rx="5.5" ry="6" className="fill-fg" />
        <ellipse cx="72" cy="58" rx="5.5" ry="6" className="fill-fg" />
        <circle cx="49" cy="55.5" r="2.8" className="fill-bg" />
        <circle cx="71" cy="55.5" r="2.8" className="fill-bg" />
      </>
    );
  } else if (gaze !== "none") eyes = EYES[gaze === "happy" ? 3 : own.eyes];

  let lips: ReactNode = null;
  if (panic) lips = <ellipse cx="60" cy="75" rx="9" ry="8" className="fill-bg" />;
  else if (talk) lips = <ellipse cx="60" cy="74" rx="6" ry="5" className="fill-bg" />;
  else if (mouth !== null) lips = !mouth && own.mouth === GRIN ? <path d="M48 70 h24 a12 11 0 0 1 -24 0 Z" className="fill-bg" /> : <path d={mouth ?? MOUTHS[own.mouth]} {...line3} />;

  return (
    <>
      {own.hair === AFRO && under(<circle cx="60" cy="42" r="40" style={dark} />)}
      {own.outfit === 1 && <path d="M28 98 q0 -26 32 -26 q32 0 32 26 Z" style={dark} />}
      <path d="M8 120 q2 -27 30 -33 h44 q28 6 30 33 Z" style={shade(62)} />
      <path d="M50 76 h20 v16 l-10 10 l-10 -10 Z" style={shade(78)} />
      {own.outfit === 0 && <path d="M46 80 L60 106 L40 114 L31 88 Z M74 80 L60 106 L80 114 L89 88 Z" style={dark} />}
      {own.outfit === 1 && (
        <>
          <path d="M36 86 q4 20 24 20 q20 0 24 -20 l8 4 q-4 26 -32 26 q-28 0 -32 -26 Z" style={dark} />
          <path d="M51 104 v12 M69 104 v12" fill="none" strokeWidth="3.5" strokeLinecap="round" style={{ stroke: tint.fill }} />
        </>
      )}
      {own.outfit === 2 && <path d="M43 80 h34 v14 q-17 9 -34 0 Z" style={dark} />}
      {own.outfit === 3 && (
        <>
          <path d="M55 96 h10 l-2 6 l5 18 h-16 l5 -18 Z" className="fill-bg" />
          <path d="M46 82 L60 97 L47 109 L36 88 Z M74 82 L60 97 L73 109 L84 88 Z" style={tint} />
        </>
      )}
      {own.outfit === 4 && (
        <path d="M43 86 q3 17 17 17 q14 0 17 -17 M27 108 l3 12 M93 108 l-3 12" fill="none" strokeWidth="4.5" strokeLinecap="round" style={{ stroke: dark.fill }} />
      )}

      <rect x="33" y="22" width="54" height="64" rx="26" style={{ fill: color }} />
      <g className={faceClass}>
        {own.marks === 1 && <path d="M39 64 h.01 M45 67 h.01 M47 61.5 h.01 M81 64 h.01 M75 67 h.01 M73 61.5 h.01" strokeWidth="3.6" strokeLinecap="round" style={{ stroke: dark.fill }} />}
        {own.marks === 2 && <path d="M36 65 a5.5 4 0 0 1 11 0 a5.5 4 0 0 1 -11 0 Z M73 65 a5.5 4 0 0 1 11 0 a5.5 4 0 0 1 -11 0 Z" style={shade(72)} />}
      </g>
      {own.beard === 3 && (
        <>
          <path d="M33 56 q2 8 9 8 q8 -3 18 -3 q10 0 18 3 q7 0 9 -8 V64 a27 29 0 0 1 -54 0 Z" style={dark} />
          <ellipse cx="60" cy="74" rx="14" ry="8.5" style={{ fill: color }} />
        </>
      )}
      {(own.beard === 2 || own.beard === 4) && <path d={GOATEE} style={dark} />}
      {(own.beard === 1 || own.beard === 4) && <path d={MUSTACHE} style={dark} />}
      {lips}
      {own.marks === 3 && (
        <g className={faceClass}>
          <rect x="68" y="62" width="17" height="8" rx="3.5" transform="rotate(-24 76 66)" style={tint} />
          <path d="M74.5 66.7 h.01 M78 65.2 h.01" strokeWidth="2.4" strokeLinecap="round" style={{ stroke: dark.fill }} />
        </g>
      )}
      {HAIR[own.hair] && under(<path d={HAIR[own.hair]} style={dark} />)}
      <g className={faceClass}>
        {eyes}
        {!panic && gaze !== "none" && BROWS[own.brows] && <path d={BROWS[own.brows]} {...line3} />}
        {glasses === 1 && <path d="M37 54 a10 10 0 0 1 20 0 a10 10 0 0 1 -20 0 Z M63 54 a10 10 0 0 1 20 0 a10 10 0 0 1 -20 0 Z M57 53 q3 -3 6 0 M37 52 l-5 -2 M83 52 l5 -2" {...line3} />}
        {glasses === 2 && <path d="M36 46 h21 v15 h-21 Z M63 46 h21 v15 h-21 Z M57 51 h6 M36 50 h-4 M84 50 h4" {...line3} strokeLinejoin="round" />}
        {glasses === 3 && (
          <>
            <path d="M32 50 H88" className="stroke-bg" strokeWidth="4" />
            <path d="M35 48 h22 v7 a9 9 0 0 1 -9 9 h-4 a9 9 0 0 1 -9 -9 Z M63 48 h22 v7 a9 9 0 0 1 -9 9 h-4 a9 9 0 0 1 -9 -9 Z" className="fill-bg" />
            <path d="M41 52 h8 M69 52 h8" className="stroke-fg" strokeWidth="3" strokeLinecap="round" opacity="0.6" />
          </>
        )}
        {glasses === 4 && <path d="M62 54 a11 11 0 0 1 22 0 a11 11 0 0 1 -22 0 Z M84 56 q5 14 -1 30" {...line3} />}
      </g>

      {hat === 1 && (
        <>
          <path d="M30 38 q-2 -30 30 -30 q32 0 30 30 Z" style={shade(66)} />
          <path d="M56 31 h38 q14 1 13 8 q-26 3 -51 1 Z" style={shade(28)} />
          <circle cx="60" cy="9" r="3.5" style={shade(28)} />
        </>
      )}
      {hat === 2 && (
        <>
          <circle cx="60" cy="8" r="7.5" style={tint} />
          <path d="M31 34 q0 -23 29 -23 q29 0 29 23 Z" style={shade(66)} />
          <rect x="27" y="28" width="66" height="13" rx="6.5" style={tint} />
        </>
      )}
      {hat === 3 && (
        <>
          <path d="M37 37 V24 a23 21 0 0 1 46 0 V37 Z" style={shade(28)} />
          <path d="M37 25 h46 v7 h-46 Z" style={shade(66)} />
          <path d="M18 33 q42 10 84 0 q-2 9 -16 9 h-52 q-14 0 -16 -9 Z" style={shade(28)} />
        </>
      )}
      {hat === 4 && <path d="M30 31 q30 -8 60 0 v9 q-30 -8 -60 0 Z M89 32 l12 -4 l-2 9 l5 8 l-14 -5 Z" style={tint} />}
      {hat === 5 && (
        <>
          <path d="M34 38 q3 -18 26 -18 q23 0 26 18" fill="none" strokeWidth="5" style={{ stroke: mix(28) }} />
          <path d="M32 34 L30 3 L54 17 Z M88 34 L90 3 L66 17 Z" style={shade(28)} />
          <path d="M37 25 L36 12 L46 18 Z M83 25 L84 12 L74 18 Z" style={tint} />
        </>
      )}
      {hat === 6 && (
        <>
          <path d="M40 30 q-14 -2 -12 -14 q3 -10 15 -8 q4 -8 17 -8 q13 0 17 8 q12 -2 15 8 q2 12 -12 14 Z" style={tint} />
          <path d="M34 23 h52 l2 16 q-28 -6 -56 0 Z" style={shade(66)} />
        </>
      )}
      {children}
    </>
  );
}

/** Postać gracza: wspólna dla lobby, sali, TV i gier imprezowych. Kształty wybiera gracz, kolor daje pokój. */
export function Bust({ className = "", ...parts }: BustProps & { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" preserveAspectRatio="xMidYMax meet" className={className} aria-hidden>
      <BustParts {...parts} />
    </svg>
  );
}

/** Postacie osób przy planszy po id; bez wyboru i dla kogoś nieznanego domyślna z nicku. */
export const looksOf = (people: { id: string; nick: string; look?: string }[]) => (id: string) => {
  const person = people.find((p) => p.id === id);
  return lookOr(person?.look, person?.nick ?? "Gracz");
};

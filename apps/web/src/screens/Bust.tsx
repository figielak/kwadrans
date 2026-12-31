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
  "M34 44 Q36 30 48 27 Q60 22 72 27 Q84 30 86 44 L90 62 L104 66 L98 54 L114 50 L102 42 L116 30 L99 29 L106 12 L90 17 L86 3 L74 12 L62 1 L52 12 L38 2 L35 16 L16 10 L22 27 L4 30 L17 41 L6 51 L22 54 L16 66 L30 62 Z",
  "M43 38 L24 18 L39 20 L36 3 L51 13 L60 0 L69 13 L84 3 L81 20 L96 18 L77 38 Q60 27 43 38 Z",
  "M31 48 V38 Q29 26 36 22 Q26 14 36 7 Q42 0 60 0 Q78 0 84 7 Q94 14 84 22 Q91 26 89 38 V48 q-29 -16 -58 0 Z",
  "M32 45 a28 25 0 0 1 56 0 q-13 -13 -28 -13 q-15 0 -28 13 Z",
  "M30 44 V40 a30 28 0 0 1 60 0 V44 q6 10 6 24 q9 14 3 31 q-9 2 -15 -6 V50 q-8 -16 -24 -16 q-16 0 -24 16 V93 q-6 8 -15 6 q-6 -17 3 -31 q0 -14 6 -24 Z",
  "",
];
/** Numery fryzur rysowanych inaczej: naukowiec jest siwy, wieża ma skręty, palma liście, a zaczeska to trzy włosy. */
const EINSTEIN = 10;
const TOWER = 12;
const PALM = 13;
const COMBOVER = 15;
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
  <g key="5">
    <circle cx="47" cy="54" r="9" className="fill-fg" />
    <circle cx="73" cy="54" r="9" className="fill-fg" />
    <circle cx="52.5" cy="56" r="3.5" className="fill-bg" />
    <circle cx="67.5" cy="56" r="3.5" className="fill-bg" />
  </g>,
  <g key="6">
    <circle cx="44" cy="52" r="13" className="fill-fg" />
    <circle cx="75" cy="55" r="9" className="fill-fg" />
    <circle cx="40" cy="48" r="3.5" className="fill-bg" />
    <circle cx="78" cy="58" r="3" className="fill-bg" />
  </g>,
  <path key="7" d="M47 64 L37 54 a5.6 5.6 0 0 1 10 -5 a5.6 5.6 0 0 1 10 5 Z M73 64 L63 54 a5.6 5.6 0 0 1 10 -5 a5.6 5.6 0 0 1 10 5 Z" className="fill-bg" />,
  <g key="8">
    <circle cx="47" cy="54" r="10" className="fill-fg" />
    <circle cx="73" cy="54" r="10" className="fill-fg" />
    <path d="M47 54 a2 2 0 0 1 4 0 a4.5 4.5 0 0 1 -9 0 a6.5 6.5 0 0 1 13 0 M73 54 a2 2 0 0 1 4 0 a4.5 4.5 0 0 1 -9 0 a6.5 6.5 0 0 1 13 0" fill="none" className="stroke-bg" strokeWidth="2.6" strokeLinecap="round" />
  </g>,
];
/** Grubość brwi, gdy inna niż zwykła kreska. */
const BROW_WIDTH: Record<number, number> = { 4: 9, 5: 7, 6: 5 };
const BROWS = ["", "M41 42 h12 M67 42 h12", "M40 42 q7 -7 13 -1 M80 42 q-7 -7 -13 -1", "M40 39 l13 5 M80 39 l-13 5", "M39 43 q8 -5 14 1 M81 43 q-8 -5 -14 1", "M39 43 q11 -5 21 1 q10 -6 21 -1", "M40 44 h13 M67 31 q8 -9 15 0"];
const MOUTHS = ["M53 74 h14", "M50 72 q10 9 20 0", "", "M52 75 q10 2 16 -5", "M51 77 q9 -8 18 0", "M48 70 q12 9 24 0", "", "M57 69 q9 1 2 5 q8 3 -2 6", "M47 71 q13 6 26 0"];
const GRIN = 2;
const GAP = 6;
const TONGUE = 5;
const FANGS = 8;
const MUSTACHE = "M60 63 q-5 -4 -11 0 q-5 4 -9 1 q1 8 10 7 q7 0 10 -4 q3 4 10 4 q9 1 10 -7 q-4 3 -9 -1 q-6 -4 -11 0 Z";
const GOATEE = "M51 80 q9 -3 18 0 q1 11 -9 13 q-10 -2 -9 -13 Z";

/** Do jakiej wysokości nakrycie chowa włosy; dzięki temu każda fryzura pasuje do każdej czapki. Opaska i uszy nic nie chowają. */
const HAT_LINE = [0, 35, 35, 34, 0, 0, 34, 35, 35, 36, 0, 36];
const STAR = "l3.6 8 l8.8 .9 l-6.6 5.8 l1.9 8.6 l-7.7 -4.4 l-7.7 4.4 l1.9 -8.6 l-6.6 -5.8 l8.8 -.9 Z";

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
  else if (mouth) lips = <path d={mouth} {...line3} />;
  else if (mouth !== null) {
    lips = (
      <>
        {own.mouth === TONGUE && <path d="M55 73 h13 v8 a6.5 6.5 0 0 1 -13 0 Z" style={tint} />}
        {(own.mouth === GRIN || own.mouth === GAP) && <path d="M48 70 h24 a12 11 0 0 1 -24 0 Z" className="fill-bg" />}
        {own.mouth === GAP && <path d="M50 70 h6 v5 h-6 Z M64 70 h6 v5 h-6 Z M56 80.5 v-4.5 h6 v4.5 Z" className="fill-fg" />}
        {MOUTHS[own.mouth] && <path d={MOUTHS[own.mouth]} {...line3} />}
        {own.mouth === FANGS && <path d="M50 73 h6 l-3 9 Z M64 73 h6 l-3 9 Z" className="fill-fg" />}
      </>
    );
  }

  return (
    <>
      {own.hair === AFRO && under(<circle cx="60" cy="42" r="40" style={dark} />)}
      {own.outfit === 1 && <path d="M28 98 q0 -26 32 -26 q32 0 32 26 Z" style={dark} />}
      {own.outfit === 6 && <path d="M30 80 L4 120 H116 L90 80 Z M34 96 L15 58 L46 78 Z M86 96 L105 58 L74 78 Z" style={shade(28)} />}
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
      {(own.outfit === 4 || own.outfit === 8) && (
        <path d="M43 86 q3 17 17 17 q14 0 17 -17 M27 108 l3 12 M93 108 l-3 12" fill="none" strokeWidth="4.5" strokeLinecap="round" style={{ stroke: dark.fill }} />
      )}
      {own.outfit === 5 && (
        <>
          <ellipse cx="60" cy="91" rx="44" ry="14" style={tint} />
          <path d="M60 91 L18 88 M60 91 L25 99 M60 91 L41 103 M60 91 L60 105 M60 91 L79 103 M60 91 L95 99 M60 91 L102 88" strokeWidth="3" style={{ stroke: dark.fill }} />
        </>
      )}
      {own.outfit === 6 && <path d={`M60 94 ${STAR}`} style={tint} />}
      {own.outfit === 7 && (
        <>
          <rect x="2" y="100" width="116" height="24" rx="12" style={tint} />
          <path d="M24 100 h14 v20 h-14 Z M54 100 h14 v20 h-14 Z" style={dark} />
          <path d="M88 104 V92 a11 11 0 0 1 22 0 V104 Z" style={tint} />
          <path d="M109 88 l11 4 l-11 5 Z" style={dark} />
          <circle cx="102" cy="90" r="2.2" className="fill-bg" />
        </>
      )}
      {own.outfit === 8 && (
        <>
          <path d="M41 88 q4 20 19 20 q15 0 19 -20" fill="none" strokeWidth="6" strokeLinecap="round" strokeDasharray="0.1 7" style={{ stroke: tint.fill }} />
          <circle cx="60" cy="110" r="10" style={tint} />
          <path d="M60 104 v12 M64 106.5 q-8 -2 -8 1.5 q8 1 8 4 q-2 3 -8 0" fill="none" strokeWidth="2.4" strokeLinecap="round" style={{ stroke: dark.fill }} />
        </>
      )}
      {own.outfit === 9 && (
        <>
          <path d="M60 99 L24 84 V115 Z M60 99 L96 84 V115 Z" style={tint} />
          <path d="M34 93 h.01 M34 105 h.01 M45 99 h.01 M86 93 h.01 M86 105 h.01 M75 99 h.01" strokeWidth="6" strokeLinecap="round" style={{ stroke: dark.fill }} />
          <rect x="53" y="91" width="14" height="16" rx="5" style={dark} />
        </>
      )}

      <rect x="33" y="22" width="54" height="64" rx="26" style={{ fill: color }} />
      <g className={faceClass}>
        {own.marks === 1 && <path d="M39 64 h.01 M45 67 h.01 M47 61.5 h.01 M81 64 h.01 M75 67 h.01 M73 61.5 h.01" strokeWidth="3.6" strokeLinecap="round" style={{ stroke: dark.fill }} />}
        {own.marks === 5 && <ellipse cx="74" cy="56" rx="13" ry="12" style={dark} />}
        {own.marks === 2 && <path d="M36 65 a5.5 4 0 0 1 11 0 a5.5 4 0 0 1 -11 0 Z M73 65 a5.5 4 0 0 1 11 0 a5.5 4 0 0 1 -11 0 Z" style={shade(72)} />}
      </g>
      {own.beard === 7 && <path d="M33 44 h7 q1 16 11 23 q0 13 -14 10 q-12 -10 -4 -33 Z M87 44 h-7 q-1 16 -11 23 q0 13 14 10 q12 -10 4 -33 Z" style={dark} />}
      {(own.beard === 3 || own.beard === 6 || own.beard === 8) && (
        <>
          {own.beard === 8 && <path d="M43 80 h15 l-3 28 l-5 10 l-5 -10 Z M62 80 h15 l-2 28 l-5 10 l-5 -10 Z" style={shade(28)} />}
          {own.beard === 8 && <path d="M46 97 h9 M65 97 h9" strokeWidth="5" style={{ stroke: tint.fill }} />}
          <path d={own.beard === 6 ? "M33 56 q2 8 9 8 q8 -3 18 -3 q10 0 18 3 q7 0 9 -8 V74 Q90 100 62 120 Q30 100 33 74 Z" : "M33 56 q2 8 9 8 q8 -3 18 -3 q10 0 18 3 q7 0 9 -8 V64 a27 29 0 0 1 -54 0 Z"} style={own.beard === 6 ? tint : dark} />
          {own.beard === 6 && <path d="M49 89 q2 10 7 17 M71 89 q-1 9 -6 16" fill="none" strokeWidth="3" strokeLinecap="round" style={{ stroke: dark.fill }} />}
          <ellipse cx="60" cy="74" rx="14" ry="8.5" style={{ fill: color }} />
        </>
      )}
      {(own.beard === 2 || own.beard === 4) && <path d={GOATEE} style={dark} />}
      {(own.beard === 1 || own.beard === 4) && <path d={MUSTACHE} style={dark} />}
      {own.beard === 5 && <path d="M60 66 q-13 7 -25 -1 q-11 -8 -5 -16 q5 -3 6 2 M60 66 q13 7 25 -1 q11 -8 5 -16 q-5 -3 -6 2" fill="none" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: dark.fill }} />}
      {lips}
      {own.marks === 3 && (
        <g className={faceClass}>
          <rect x="68" y="62" width="17" height="8" rx="3.5" transform="rotate(-24 76 66)" style={tint} />
          <path d="M74.5 66.7 h.01 M78 65.2 h.01" strokeWidth="2.4" strokeLinecap="round" style={{ stroke: dark.fill }} />
        </g>
      )}
      {own.marks === 6 && (
        <path d="M68 66 q3 -6 7 -3 q4 -4 8 1 q-1 8 -8 8 q-6 0 -7 -6 Z M70 66.5 q6 2 11 -1" transform="rotate(-14 75 67)" strokeWidth="1.6" style={{ ...tint, stroke: dark.fill }} />
      )}
      {HAIR[own.hair] && under(<path d={HAIR[own.hair]} style={own.hair === EINSTEIN ? tint : dark} />)}
      {own.hair === TOWER && under(<path d="M37 21 q23 9 46 0 M35 34 q25 -10 50 0 M40 8 q20 7 40 0" fill="none" strokeWidth="3" strokeLinecap="round" style={{ stroke: mix(66) }} />)}
      {own.hair === PALM && under(<path d="M60 26 V10 M60 9 Q42 -2 24 13 M60 9 Q43 8 37 26 M60 9 Q78 -2 96 13 M60 9 Q77 8 83 26" fill="none" strokeWidth="6.5" strokeLinecap="round" style={{ stroke: dark.fill }} />)}
      {own.hair === COMBOVER && under(<path d="M34 42 Q44 14 83 27 M33 49 Q42 21 86 34 M38 34 Q50 8 78 21" fill="none" strokeWidth="3" strokeLinecap="round" style={{ stroke: dark.fill }} />)}
      <g className={faceClass}>
        {eyes}
        {!panic && gaze !== "none" && BROWS[own.brows] && <path d={BROWS[own.brows]} {...line3} strokeWidth={BROW_WIDTH[own.brows] ?? 3.5} />}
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
        {glasses === 5 && (
          <>
            <path d="M55 52 q-5 12 -4 15 q9 7 18 0 q1 -3 -4 -15 Z" style={shade(72)} />
            <path d="M60 68 q-7 -4 -15 0 q-5 4 -7 3 q2 9 12 7 q8 0 10 -4 q2 4 10 4 q10 2 12 -7 q-2 1 -7 -3 q-8 -4 -15 0 Z" className="fill-bg" />
            <path d="M36 54 a10.5 10.5 0 0 1 21 0 a10.5 10.5 0 0 1 -21 0 Z M63 54 a10.5 10.5 0 0 1 21 0 a10.5 10.5 0 0 1 -21 0 Z M57 52 h6 M36 51 l-4 -2 M84 51 l4 -2" {...line3} strokeWidth="5" />
          </>
        )}
        {glasses === 6 && (
          <>
            <path d="M57 53 h6 M36 51 h-4 M84 51 h4" {...line3} />
            <path d={`M46 41 ${STAR} M74 41 ${STAR}`} transform="translate(60 53) scale(1.25) translate(-60 -53)" className="fill-bg" />
            <path d="M42 52 l6 -1 M74 52 l6 -1" className="stroke-fg" strokeWidth="3" strokeLinecap="round" opacity="0.6" />
          </>
        )}
        {glasses === 7 && (
          <>
            <path d="M98 74 V20 q0 -9 10 -9 M98 74 q-1 8 -26 3" fill="none" strokeWidth="7" strokeLinecap="round" style={{ stroke: tint.fill }} />
            <path d="M30 53 h5 M85 53 h5" className="stroke-bg" strokeWidth="6" />
            <rect x="34" y="41" width="52" height="25" rx="11" className="fill-fg" opacity="0.35" />
            <rect x="34" y="41" width="52" height="25" rx="11" {...line3} strokeWidth="5" />
          </>
        )}
        {glasses === 8 && (
          <>
            <path d="M34 36 L64 47 M84 48 L87 46" {...line3} />
            <path d="M61 45 h24 q1 20 -12 20 q-13 0 -12 -20 Z" className="fill-bg" />
          </>
        )}
      </g>
      {/* Na okularach: czerwony nos nie może zniknąć pod oprawką. */}
      {own.marks === 4 && glasses !== 5 && (
        <g className={faceClass}>
          <circle cx="60" cy="64" r="8" style={tint} />
          <circle cx="57" cy="61" r="2" className="fill-fg" />
        </g>
      )}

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
      {hat === 7 && (
        <>
          <path d="M31 38 a29 25 0 0 1 58 0 Z" style={shade(66)} />
          <path d="M50 14.5 q-7 10 -7 23.5 h34 q0 -13.5 -7 -23.5 Z" style={shade(28)} />
          <path d="M60 14 V6" strokeWidth="3.5" style={{ stroke: tint.fill }} />
          <path d="M60 6 q-16 -9 -30 0 q14 8 30 0 q16 -9 30 0 q-14 8 -30 0 Z" style={tint} />
        </>
      )}
      {hat === 8 && (
        <>
          <path d="M36 32 Q8 32 8 3 Q19 18 40 17 Z M84 32 Q112 32 112 3 Q101 18 80 17 Z" style={tint} />
          <path d="M31 38 a29 26 0 0 1 58 0 Z" style={shade(66)} />
          <path d="M30 32 h60 v8 h-60 Z M56 13 h8 v24 h-8 Z" style={shade(28)} />
        </>
      )}
      {hat === 9 && (
        <>
          <path d="M54 1 h12 L79 36 H41 Z" style={shade(72)} />
          <path d="M50.5 11 h19 l3 8 h-25 Z M45 25 h30 l3 7 h-36 Z" style={tint} />
          <path d="M28 34 h64 v7 h-64 Z" style={shade(28)} />
        </>
      )}
      {hat === 10 && (
        <>
          <path d="M31 13 Q38 19 56 17 Q51 1 65 1 Q77 1 76 13 Q80 31 60 31 H50 Q33 30 31 13 Z" strokeWidth="2.5" style={{ ...tint, stroke: mix(28) }} />
          <path d="M75 7 l13 4 l-13 5 Z" style={shade(66)} />
          <circle cx="68" cy="9" r="2.4" className="fill-bg" />
          <path d="M42 22 q8 5 15 0" fill="none" strokeWidth="3" strokeLinecap="round" style={{ stroke: dark.fill }} />
        </>
      )}
      {hat === 11 && (
        <>
          <path d="M52 12 Q32 14 30 3 Q42 -3 57 7 h6 Q78 -3 90 3 Q88 14 68 12 Q74 18 70 26 H50 Q46 18 52 12 Z" style={tint} />
          <path d="M55 14 h.01 M65 14 h.01" className="stroke-bg" strokeWidth="4" strokeLinecap="round" />
          <path d="M57 18.5 h6 l-3 3 Z" style={dark} />
          <path d="M37 38 V23 h46 V38 Z M20 34 h80 v7 h-80 Z" style={shade(28)} />
          <path d="M37 28 h46 v6 h-46 Z" style={shade(66)} />
        </>
      )}
      {children}
    </>
  );
}

/** Postać gracza: wspólna dla lobby, sali, TV i gier imprezowych. Kształty wybiera gracz, kolor daje pokój. `crop`: zbliżenie na wycinek, w edytorze. */
export function Bust({ className = "", crop, ...parts }: BustProps & { className?: string; crop?: string }) {
  return (
    <svg viewBox={crop ?? "0 0 120 120"} preserveAspectRatio={crop ? "xMidYMid slice" : "xMidYMax meet"} className={className} aria-hidden>
      <BustParts {...parts} />
    </svg>
  );
}

/** Postacie osób przy planszy po id; bez wyboru i dla kogoś nieznanego domyślna z nicku. */
export const looksOf = (people: { id: string; nick: string; look?: string }[]) => (id: string) => {
  const person = people.find((p) => p.id === id);
  return lookOr(person?.look, person?.nick ?? "Gracz");
};

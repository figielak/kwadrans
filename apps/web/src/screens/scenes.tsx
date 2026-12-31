import { Bird, Boat, PersonSimple } from "@phosphor-icons/react";
import { PLAYER_COLORS } from "@kwadrans/games";
import type { ReactNode } from "react";
import { KAMPUS_GROUPS, MAFIA_SKY, TAJNIACY_COVERS } from "../games/colors.ts";
import { GamePreview } from "../games/previews.tsx";

/** Scenka gry głównej (80×50): jeden kadr z partii w kolorach graczy, ten sam na ekranie gry i na kaflu w lobby. Nieruchoma. */
const [BLUE, YELLOW, GREEN, VIOLET] = PLAYER_COLORS;

/** Karta z papieru; `back` to zakryta karta w kolorze gracza. */
const Card = ({ x, y, turn = 0, back, children }: { x: number; y: number; turn?: number; back?: string; children?: ReactNode }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn})`}>
    <rect x="-7" y="-10" width="14" height="20" rx="2.5" className={back ? undefined : "fill-paper"} fill={back} />
    {back && <rect x="-4.5" y="-7.5" width="9" height="15" rx="1.5" fill="none" className="stroke-bg" strokeWidth="1" />}
    {children}
  </g>
);
const digit = (text: string) => (
  <text y="4" textAnchor="middle" fontSize="11" className="fill-paper-ink font-mono font-bold tabular-nums">
    {text}
  </text>
);

export const SCENES: Record<string, ReactNode> = {
  "anonimowe-wyznania": (
    <>
      {[BLUE, YELLOW, GREEN].map((ink, i) => <g key={ink} transform={`translate(${17+23*i} ${i===1?10:17})`}>
        <circle r="10" cy="5" fill={ink} />
        <path d="M-10 30 Q-10 11 0 17 Q10 11 10 30Z" fill={ink}/>
        <text y="10" textAnchor="middle" className="fill-bg font-bold" fontSize="14">?</text>
      </g>)}
    </>
  ),
  "ranking-znajomych": (
    <>
      {[BLUE, YELLOW, GREEN].map((ink,i) => <g key={ink} transform={`translate(${18+22*i} ${[28,17,33][i]})`}>
        <circle cy="-9" r="6" fill={ink}/>
        <rect width="20" x="-10" height={[21,32,16][i]} rx="3" fill={ink}/>
        <text y="13" textAnchor="middle" fontSize="12" className="fill-bg font-mono tabular-nums font-bold">{[2,1,3][i]}</text>
      </g>)}
    </>
  ),
  "piec-sekund": (
    <>
      <g transform="rotate(14 40 25)">
        {[8, 17, 26].map((y) => <path key={y} d={`M33 ${y} Q40 ${y + 6} 47 ${y + 5}`} fill="none" stroke={YELLOW} strokeWidth="3.5" strokeLinecap="round" />)}
        <rect x="31" y="4" width="18" height="42" rx="3" fill="none" className="stroke-fg-muted" strokeWidth="1.5" />
        {[[43, 9], [37, 19], [36, 40], [44, 40], [40, 34]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="3" className="fill-fg" />)}
        {[1, 44].map((y) => <rect key={y} x="27" y={y} width="26" height="5" rx="2.5" fill={BLUE} />)}
      </g>
    </>
  ),
  kapsle: (
    <>
      {[22, 15, 8].map((r, i) => <circle key={r} cx="52" cy="25" r={r} className={i % 2 ? "fill-raised" : "fill-line"} />)}
      <circle cx="47" cy="22" r="5" fill={BLUE} />
      <circle cx="62" cy="33" r="5" fill={YELLOW} />
      <circle cx="16" cy="38" r="5" fill={GREEN} />
      <path d="M21 36 L33 31" className="stroke-fg" strokeWidth="1.5" strokeDasharray="2 2" />
    </>
  ),
  minigolf: (
    <>
      <rect x="6" y="7" width="68" height="36" rx="8" className="fill-grass" />
      <ellipse cx="40" cy="34" rx="11" ry="5" className="fill-water" />
      <circle cx="62" cy="18" r="3" className="fill-bg" />
      <path d="M62 18 V7 L69 10 L62 13" className="fill-accent stroke-fg" strokeWidth="1" />
      <circle cx="16" cy="34" r="3.5" fill={BLUE} />
      <path d="M20 31 Q38 12 57 17" fill="none" className="stroke-fg" strokeWidth="1.5" strokeDasharray="2 3" />
    </>
  ),
  "wyscig-kurczakow": (
    <>
      {[14, 27, 40].map((y) => <path key={y} d={`M4 ${y} H76`} className="stroke-line-2" strokeWidth="1.5" />)}
      <path d="M46 14 V8 M54 27 V20 M38 40 V33" className="stroke-accent" strokeWidth="3" strokeLinecap="round" />
      <Bird x="28" y="1" size={13} weight="fill" color={YELLOW} />
      <Bird x="58" y="14" size={13} weight="fill" color={BLUE} />
      <Bird x="14" y="27" size={13} weight="fill" color={VIOLET} />
    </>
  ),
  "kampus-tour": (
    <>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <g key={i} transform={`translate(${6 + i * 11.6} 7)`}>
          <rect width="10" height="14" rx="1.5" className="fill-raised" />
          <rect width="10" height="3.5" rx="1" fill={KAMPUS_GROUPS[i]} />
        </g>
      ))}
      <path d="M22 16 v-3 l3 -2.5 l3 2.5 v3 z" className="fill-fg" transform="translate(-2.6 2)" />
      <PersonSimple x="51" y="12" size={14} weight="bold" color={BLUE} />
      <rect x="26" y="28" width="12" height="12" rx="3" className="fill-fg" transform="rotate(-10 32 34)" />
      <rect x="43" y="28" width="12" height="12" rx="3" className="fill-fg" transform="rotate(12 49 34)" />
      {[[29.5, 32], [34, 36.5], [47, 31], [51, 37], [49, 34]].map(([x, y]) => <circle key={`${x}`} cx={x} cy={y} r="1.3" className="fill-bg" />)}
    </>
  ),
  chinczyk: (
    <>
      {[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} cx={9 + i * 10} cy="38" r="3.8" className={i === 5 ? undefined : "fill-line-2"} fill={i === 5 ? GREEN : undefined} />)}
      <circle cx="59" cy="28" r="3.8" fill={GREEN} />
      <circle cx="59" cy="18" r="3.8" fill={GREEN} />
      {([[19, 38, BLUE], [39, 38, YELLOW]] as const).map(([x, y, color]) => <path key={x} d={`M${x - 5} ${y + 1} L${x} ${y - 15} L${x + 5} ${y + 1} Z M${x - 4} ${y - 14} a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0`} fill={color} />)}
      <rect x="22" y="6" width="12" height="12" rx="3" className="fill-fg" transform="rotate(-12 28 12)" />
      {[[25, 9.5], [31, 8], [25.8, 12.5], [31.8, 11], [26.5, 15.5], [32.5, 14]].map(([x, y]) => <circle key={`${x}`} cx={x - 0.6} cy={y} r="1.1" className="fill-bg" />)}
    </>
  ),
  labirynt: (
    <>
      {[0, 1, 2, 3].flatMap((r) => [0, 1, 2, 3, 4, 5].map((c) => <rect key={`${r}${c}`} x={8 + c * 11} y={4 + r * 11} width="9" height="9" rx="2" className="fill-raised" />))}
      <path d="M8 25 H28 M41 14 H61 M40 26 V46" className="stroke-accent" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="23.5" cy="41.5" r="3.6" fill={BLUE} />
      <circle cx="56.5" cy="8.5" r="3.6" fill={YELLOW} />
      <path d="M23.5 35 V31" className="stroke-fg" strokeWidth="1.5" strokeDasharray="1.5 1.5" />
    </>
  ),
  "kropki-i-kreski": (
    <>
      <rect x="25" y="10" width="15" height="15" fill={BLUE} opacity="0.55" />
      <rect x="40" y="25" width="15" height="15" fill={YELLOW} opacity="0.55" />
      <path d="M25 10 H40 V25 H25 Z M10 10 H25 M55 10 V25" fill="none" stroke={BLUE} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M40 25 H55 V40 H40 Z M55 25 H70 M25 40 H40" fill="none" stroke={YELLOW} strokeWidth="2.2" strokeLinecap="round" />
      {[10, 25, 40].flatMap((y) => [10, 25, 40, 55, 70].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="2" className="fill-fg" />))}
    </>
  ),
  memory: (
    <>
      <Card x={14} y={25} back={VIOLET} />
      <Card x={31} y={25}><path d="M0 -5 L1.5 -1.6 L5 -1.4 L2.3 1 L3.2 4.6 L0 2.6 L-3.2 4.6 L-2.3 1 L-5 -1.4 L-1.5 -1.6 Z" className="fill-paper-matma" /></Card>
      <Card x={48} y={25} back={VIOLET} />
      <Card x={65} y={25}><path d="M0 -5 L1.5 -1.6 L5 -1.4 L2.3 1 L3.2 4.6 L0 2.6 L-3.2 4.6 L-2.3 1 L-5 -1.4 L-1.5 -1.6 Z" className="fill-paper-matma" /></Card>
    </>
  ),
  "piec-w-rzedzie": (
    <>
      <path d="M8 5 H72 M8 15 H72 M8 25 H72 M8 35 H72 M8 45 H72 M10 3 V47 M20 3 V47 M30 3 V47 M40 3 V47 M50 3 V47 M60 3 V47 M70 3 V47" className="stroke-line-2" strokeWidth="1" />
      {[0, 1, 2, 3, 4].map((i) => <circle key={i} cx={20 + i * 10} cy={45 - i * 10} r="4.2" fill={BLUE} />)}
      {[[30, 25], [40, 35], [50, 25], [60, 15]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="4.2" fill={YELLOW} />)}
    </>
  ),
  statki: (
    <>
      <rect x="4" y="4" width="72" height="42" rx="6" className="fill-water" />
      <path d="M10 36 q4 -4 8 0 t8 0 t8 0 t8 0 t8 0 t8 0 t8 0" fill="none" className="stroke-fg-muted" strokeWidth="1.5" />
      <Boat x="13" y="9" size={26} weight="fill" className="text-fg" />
      <circle cx="58" cy="20" r="9" fill="none" className="stroke-warning-text" strokeWidth="1.8" />
      <path d="M58 7 V15 M58 25 V33 M45 20 H53 M63 20 H71" className="stroke-warning-text" strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
  licytacja: (
    <>
      <Card x={40} y={14} turn={-3}>{digit("7")}</Card>
      <Card x={18} y={36} turn={-8} back={BLUE} />
      <Card x={40} y={38} back={YELLOW} />
      <Card x={62} y={36} turn={8} back={GREEN} />
    </>
  ),
  poprawka: (
    <>
      <rect x="4" y="4" width="72" height="42" rx="8" className="fill-felt" />
      <Card x={24} y={27} turn={-18}><circle r="3.6" className="fill-paper-matma" /></Card>
      <Card x={35} y={24} turn={-6}><rect x="-3.4" y="-3.4" width="6.8" height="6.8" className="fill-paper-fizyka" /></Card>
      <Card x={46} y={24} turn={6}><path d="M0 -4.4 L4.4 3.4 H-4.4 Z" className="fill-paper-chemia" /></Card>
      <Card x={57} y={27} turn={18}><path d="M0 -4.6 L4 0 L0 4.6 L-4 0 Z" className="fill-paper-polski" /></Card>
    </>
  ),
  kalambury: (
    <>
      <rect x="8" y="5" width="50" height="40" rx="5" className="fill-fg" />
      <path d="M17 39 V24 L30 13 L43 24 V39 Z M26 39 V30 H34 V39" fill="none" className="stroke-bg" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M46 34 L62 14 L68 19 L52 38 L45 40 Z" fill={BLUE} />
      <path d="M62 14 L65.5 10 L71.5 15 L68 19 Z" className="fill-accent" />
    </>
  ),
  "panstwa-miasta": (
    <>
      <rect x="6" y="8" width="28" height="34" rx="6" className="fill-accent" />
      <text x="20" y="33" textAnchor="middle" fontSize="24" className="fill-accent-ink font-extrabold">
        M
      </text>
      {[12, 22, 32].map((y, i) => (
        <g key={y}>
          <rect x="40" y={y - 3} width="34" height="7" rx="2.5" className="fill-raised" />
          <rect x="42" y={y - 1} width={[22, 14, 27][i]} height="3" rx="1.5" fill={[BLUE, YELLOW, GREEN][i]} />
        </g>
      ))}
      <rect x="40" y="39" width="18" height="4" rx="2" className="fill-raised" />
    </>
  ),
  tajniacy: (
    <>
      {Array.from({ length: 25 }, (_, i) => (
        <g key={i} transform={`translate(${6 + i % 5 * 14} ${1 + Math.floor(i / 5) * 10})`}>
          <rect width="12" height="8" rx="1.5" className="fill-paper" />
          {i % 7 === 0 || i % 4 === 1 ? (
            <>
              <rect width="12" height="8" rx="1.5" fill={i % 7 === 0 ? TAJNIACY_COVERS.red : TAJNIACY_COVERS.blue} />
              <path d="M2.5 8 C2.5 5.8 9.5 5.8 9.5 8 Z M4.3 3 H7.7 V4.3 C7.7 6.3 4.3 6.3 4.3 4.3 Z M2.3 2.8 H9.7 V3.5 H2.3 Z M4 1 H8 V3 H4 Z" className="fill-paper" />
            </>
          ) : (
            <rect x="2" y="3.2" width="8" height="1.8" rx="0.9" className="fill-paper-ink" />
          )}
        </g>
      ))}
    </>
  ),
  mafia: (
    <>
      <rect width="80" height="50" rx="8" fill={MAFIA_SKY.night} />
      <path d="M62 6 a8 8 0 1 0 8 11 a7 7 0 0 1 -8 -11 Z" className="fill-paper" />
      {[BLUE, YELLOW, GREEN, VIOLET].map((color, i) => (
        <g key={color} transform={`translate(${5 + i * 18} ${i % 2 ? 22 : 26})`}>
          <path d="M8 0 L16 7 V28 H0 V7 Z" fill={i === 2 ? "none" : color} stroke={color} strokeWidth="1.2" />
          <rect x="5" y="9" width="6" height="6" rx="1" className={i === 2 ? "fill-bg" : "fill-paper"} />
        </g>
      ))}
      <rect y="48" width="80" height="2" className="fill-bg" />
    </>
  ),
  "pod-przykrywka": (
    <>
      <path d="M12 4 h56 a3 3 0 0 1 3 3 v9 a3 3 0 0 1 -3 3 h-12 l-3 4 l-3 -4 h-38 a3 3 0 0 1 -3 -3 v-9 a3 3 0 0 1 3 -3 Z" className="fill-fg" />
      <path d="M16 11.5 h14 M34 11.5 h12 M50 11.5 h14" className="stroke-bg" strokeWidth="3" strokeLinecap="round" />
      {[BLUE, YELLOW, GREEN, VIOLET].map((color, i) => (
        <g key={color} transform={`translate(${13 + i * 18} 0)`}>
          <path d="M-8 50 a8 9 0 0 1 16 0 Z" fill={color} />
          <circle cy="33" r="6.5" fill={color} />
          {i === 2 && <path d="M-6.5 30.5 h13 v2 a3 3 0 0 1 -6 0.6 h-1 a3 3 0 0 1 -6 -0.6 Z" className="fill-bg" />}
        </g>
      ))}
    </>
  ),
  czolko: (
    <>
      <path d="M26 50 a14 13 0 0 1 28 0 Z" fill={BLUE} />
      <circle cx="40" cy="28" r="10" fill={BLUE} />
      <rect x="24" y="8" width="32" height="16" rx="3" className="fill-fg" />
      <rect x="26" y="10" width="28" height="12" rx="1.5" className="fill-bg" />
      <path d="M31 16 h18" className="stroke-accent" strokeWidth="3" strokeLinecap="round" />
      <path d="M36 32 a4 3 0 0 0 8 0" fill="none" className="stroke-bg" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M6 30 h9 a2 2 0 0 1 2 2 v5 a2 2 0 0 1 -2 2 h-5 l-3 4 v-4 h-1 a2 2 0 0 1 -2 -2 v-5 a2 2 0 0 1 2 -2 Z" fill={YELLOW} />
      <path d="M65 30 h9 a2 2 0 0 1 2 2 v5 a2 2 0 0 1 -2 2 h-1 v4 l-3 -4 h-5 a2 2 0 0 1 -2 -2 v-5 a2 2 0 0 1 2 -2 Z" fill={GREEN} />
    </>
  ),
  "bez-filtra": (
    <>
      <Card x={40} y={14} turn={90} back="var(--color-line)" />
      <text x="40" y="18" textAnchor="middle" fontSize="11" className="fill-fg font-bold">?</text>
      {[1, 2, 3].map((slot) => (
        <Card key={slot} x={20 * slot} y={35} turn={(slot - 2) * 9}>
          {digit(String(slot))}
        </Card>
      ))}
    </>
  ),
  podrobka: (
    <>
      {([[20, BLUE], [40, YELLOW], [60, GREEN]] as const).map(([x, color], i) => (
        <g key={x}>
          <path d={`M${x - 8} 46 a8 9 0 0 1 16 0 Z`} fill={color} />
          <circle cx={x} cy="31" r="5" fill={color} />
          <path d={`M${x - 8} 7 h16 a2 2 0 0 1 2 2 v8 a2 2 0 0 1 -2 2 h-6 l-2 4 l-2 -4 h-6 a2 2 0 0 1 -2 -2 v-8 a2 2 0 0 1 2 -2 Z`} className={i === 1 ? "fill-accent" : "fill-raised"} />
          {i === 1 ? (
            <text x={x} y="17" textAnchor="middle" fontSize="11" className="fill-accent-ink font-extrabold">
              ?
            </text>
          ) : (
            <path d={`M${x - 5} 11 h10 M${x - 5} 15 h6`} className="stroke-fg-muted" strokeWidth="1.5" strokeLinecap="round" />
          )}
        </g>
      ))}
    </>
  ),
};

/** Dłuższe gry solo mają już podgląd z instrukcji, więc ich scenką jest jego nieruchoma klatka. */
export function GameScene({ id, className = "w-full" }: { id: string; className?: string }) {
  if (!SCENES[id]) return <GamePreview id={id} still on="surface" scale={0.45} className={className} />;
  return (
    <svg viewBox="0 0 80 50" className={`block rounded-card bg-bg ${className}`} aria-hidden>
      {SCENES[id]}
    </svg>
  );
}

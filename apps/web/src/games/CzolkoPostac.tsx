import { ChatCircle, Check, Flame, HandWaving, type Icon } from "@phosphor-icons/react";
import type { CSSProperties, ReactNode } from "react";

/** Znak talii w rogach i na rewersie karty. */
export const DECK_ICONS: Record<string, Icon> = { ogolne: ChatCircle, pokaz: HandWaving, dorosli: Flame };

/** Podział hasła na linie, przy którym litery są największe na ekranie 16:9; rozmiar jako mniejsza z dwóch granic. */
export function fitWord(word: string): { lines: string[]; size: string } {
  const parts = word.split(" ");
  const splits =
    parts.length === 2 ? [[word], parts] : parts.length === 3 ? [[word], [parts[0], `${parts[1]} ${parts[2]}`], [`${parts[0]} ${parts[1]}`, parts[2]], parts] : [[word]];
  const bounds = (lines: string[]) => ({ w: 92 / (0.62 * Math.max(...lines.map((l) => l.length))), h: 78 / (1.1 * lines.length) });
  const of = (lines: string[]) => Math.min(bounds(lines).w, (bounds(lines).h * 9) / 16);
  const lines = splits.reduce((best, next) => (of(next) > of(best) ? next : best));
  const { w, h } = bounds(lines);
  return { lines, size: `min(${w.toFixed(1)}cqw, ${h.toFixed(1)}cqh)` };
}

/** Napis na całą szerokość pojemnika; rodzic ma `relative` i własną wysokość. */
export function BigWord({ word }: { word: string }) {
  const { lines, size } = fitWord(word);
  return (
    <span className="absolute inset-0 grid place-items-center" style={{ containerType: "size" }}>
      <span className="text-center leading-[1.1] font-extrabold tracking-[-0.02em] whitespace-nowrap" style={{ fontSize: size }}>
        {lines.map((line) => (
          <span key={line} className="block">
            {line}
          </span>
        ))}
      </span>
    </span>
  );
}

/** Karta z talii: papier i znak talii w dwóch rogach. Treść leży między rogami. */
export function DeckCard({ deck, big = false, className = "", children }: { deck: string; big?: boolean; className?: string; children: ReactNode }) {
  const Mark = DECK_ICONS[deck] ?? ChatCircle;
  const size = big ? 24 : 15;
  return (
    // Na całym ekranie bez szumu: karta ma być jak najjaśniejsza, bo czyta się ją z kilku metrów.
    <div className={`paper-card ${big ? "rounded-tile bg-none" : ""} ${className}`}>
      <Mark size={size} weight="fill" className={`absolute opacity-55 ${big ? "top-3 left-3" : "top-2 left-2"}`} aria-hidden />
      <Mark size={size} weight="fill" className={`absolute rotate-180 opacity-55 ${big ? "right-3 bottom-3" : "right-2 bottom-2"}`} aria-hidden />
      {children}
    </div>
  );
}

/** Rewers karty: sam znak talii, bez słowa. */
export function DeckBack({ deck, className = "" }: { deck: string; className?: string }) {
  const Mark = DECK_ICONS[deck] ?? ChatCircle;
  return (
    <div className={`grid grid-cols-8 place-items-center rounded-tile border-8 border-raised bg-surface p-4 text-line-2 ${className}`} role="img" aria-label="Pominięte">
      {Array.from({ length: 24 }, (_, i) => (
        <Mark key={i} size={36} weight="fill" aria-hidden />
      ))}
    </div>
  );
}

export type Mood = "think" | "talk" | "happy";

/** Popiersie w kolorze gracza, z opaską i oczami patrzącymi w górę, na kartę. Kartę kładzie na nim `Stage`. */
function Person({ color, mood, style }: { color: string; mood: Mood; style: CSSProperties }) {
  const shade = (percent: number) => ({ fill: `color-mix(in srgb, ${color} ${percent}%, var(--color-bg))` });
  return (
    <svg viewBox="0 0 240 200" className="absolute bottom-0 left-1/2 -translate-x-1/2" style={style} aria-hidden>
      <path d="M8 200c2-36 34-46 76-50h72c42 4 74 14 76 50Z" style={shade(74)} />
      <path d="M98 132h44v24a22 16 0 0 1-44 0Z" style={shade(60)} />
      <circle cx="60" cy="96" r="12" style={shade(74)} />
      <circle cx="180" cy="96" r="12" style={shade(74)} />
      <rect x="60" y="14" width="120" height="136" rx="56" style={{ fill: color }} />
      <path d="M60 58h120v22q-60 14-120 0Z" style={shade(74)} />
      <rect x="58" y="42" width="124" height="20" rx="4" className="fill-bg" />
      {mood === "happy" ? (
        <path d="M86 102q9-11 18 0M136 102q9-11 18 0" fill="none" className="stroke-bg" strokeWidth="5" strokeLinecap="round" />
      ) : (
        <>
          <ellipse cx="95" cy="98" rx="11" ry="12" className="fill-fg" />
          <ellipse cx="145" cy="98" rx="11" ry="12" className="fill-fg" />
          <circle cx="97" cy="92" r="5.5" className="fill-bg" />
          <circle cx="143" cy="92" r="5.5" className="fill-bg" />
        </>
      )}
      {mood === "think" && <path d="M110 126q9-5 19 1" fill="none" className="stroke-bg" strokeWidth="5" strokeLinecap="round" />}
      {mood === "talk" && <ellipse cx="120" cy="127" rx="9" ry="8" className="fill-bg" />}
      {mood === "happy" && <path d="M100 118h40a20 18 0 0 1-40 0Z" className="fill-bg" />}
    </svg>
  );
}

/**
 * Osoba z kartą na czole. Rozmiar bierze z wysokości nadanej w `className`, więc ta sama scena mieści się nad tacą na każdym telefonie:
 * karta zawsze kończy się na opasce, tuż nad oczami. `wide`: karta na całą szerokość, gdy trzeba z niej czytać hasło.
 */
export function Stage({ color, mood, deck, wide = false, className, children, aside }: { color: string; mood: Mood; deck: string; wide?: boolean; className: string; children: ReactNode; aside?: ReactNode }) {
  // Kontener leży w rozciąganym elemencie, a nie jest nim: inaczej Chrome liczy `cqh` od wysokości sprzed rozciągnięcia, czyli od zera.
  const stage = "min(100cqh, 125cqw)";
  const person = `min(${stage} * ${wide ? 0.62 : 0.83}, 80cqw)`;
  return (
    <div className={`relative ${className}`}>
      <div className="absolute inset-0" style={{ containerType: "size" }}>
        <div className="absolute inset-x-0 bottom-0" style={{ height: stage }}>
          <Person color={color} mood={mood} style={{ height: person, width: `calc(${person} * 1.2)` }} />
          <DeckCard
            deck={deck}
            className={`absolute top-0 ${wide ? "inset-x-0" : "left-1/2 -translate-x-1/2 -rotate-2"}`}
          >
            <div className="relative" style={{ height: `calc(${stage} - ${person} * 0.65)`, width: wide ? "100%" : `min(${stage} * 1.05, 92cqw)` }}>
              <div className="absolute inset-x-3 inset-y-2">{children}</div>
            </div>
          </DeckCard>
          {aside}
        </div>
      </div>
    </div>
  );
}

const TURNS = ["-rotate-3", "rotate-3", "-rotate-2", "rotate-2", "-rotate-1"];

/** Stos odłożonych kart z liczbą na wierzchu; bez kart zostaje puste miejsce. */
export function Pile({ count, hit, label, className = "" }: { count: number; hit: boolean; label?: string; className?: string }) {
  const shown = Math.min(count, TURNS.length);
  const look = hit ? "bg-paper text-paper-ink border-paper-edge" : "bg-line-2 text-fg border-line";
  return (
    <div className={`flex w-16 flex-col items-center gap-0.5 ${className}`}>
      <span className="relative block h-13 w-11" aria-hidden>
        {shown === 0 && <span className="absolute inset-x-0 bottom-0 grid h-8 place-items-center rounded-pip border-2 border-dashed border-line-2 bg-bg font-mono text-sm font-bold tabular-nums">0</span>}
        {TURNS.slice(0, shown).map((turn, i) => (
          <span key={turn} className={`absolute inset-x-0 grid h-8 place-items-center rounded-pip border-b-2 font-mono text-sm font-bold tabular-nums ${look} ${turn}`} style={{ bottom: i * 4 }}>
            {i === shown - 1 && count}
          </span>
        ))}
      </span>
      {label && <span className="rounded-pip bg-bg px-1 text-xs font-semibold" aria-hidden>{label}</span>}
      <span className="sr-only">{`${label ?? "zgadnięte"}: ${count}`}</span>
    </div>
  );
}

const TAIL = { clipPath: "polygon(0 0, 100% 0, 0 100%)" };

/** Dymek z nickiem w kolorze osoby, która podpowiadała; bez koloru neutralny. */
export function Bubble({ color, on = false, className = "", children }: { color?: string; on?: boolean; className?: string; children: ReactNode }) {
  return (
    <span className={`relative flex min-w-0 items-center justify-center gap-1.5 rounded-chip px-3 text-sm font-bold ${color ? "text-bg" : "bg-raised"} ${className}`} style={{ backgroundColor: color }}>
      <span className="absolute top-[calc(100%-1px)] left-5 h-2 w-3 bg-raised" style={{ ...TAIL, backgroundColor: color }} aria-hidden />
      {on && <Check size={16} weight="bold" className="shrink-0" aria-hidden />}
      <span className="min-w-0 truncate">{children}</span>
    </span>
  );
}

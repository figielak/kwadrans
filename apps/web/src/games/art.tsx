import { PLAYER_COLORS } from "@kwadrans/games";
import { type ReactNode, useContext } from "react";
import { IntroContext } from "../screens/ui.tsx";

// Wspólna ramka rysunków mini-gier: ten sam rysunek stoi na kaflu listy (88 px szerokości) i rusza się na ekranie instrukcji.
// Pierwsza klatka musi sama mówić, o co chodzi w grze; ruch tylko podmienia jeden element.

/** Element widoczny w pierwszej połowie cyklu (także na nieruchomym kaflu) i jego zmiennik z drugiej połowy. */
export const FIRST = "animate-[preview-half_3s_linear_infinite]";
export const THEN = `${FIRST} opacity-0 [animation-delay:-1.5s]`;

/** Kolor gracza: podany (kafel w pokoju), z ekranu instrukcji, a poza pokojem ten z gry solo. */
export const useArtColor = (color?: string) => {
  const mine = useContext(IntroContext)?.myColor;
  return color ?? mine ?? PLAYER_COLORS[0];
};

/** Płótno 160 × 100, `currentColor` to kolor gracza. Tło poza płótnem widać na szerokiej ramce instrukcji. */
export function Art({ color, children }: { color?: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 160 100" className="size-full overflow-visible" style={{ color: useArtColor(color) }} aria-hidden>
      {children}
    </svg>
  );
}

/** Napis wyśrodkowany w punkcie; liczby są w foncie mono, słowa (`word`) w foncie nagłówków. */
export function ArtText({ x, y, size, word, className = "fill-fg", children }: { x: number; y: number; size: number; word?: boolean; className?: string; children: ReactNode }) {
  return (
    <text x={x} y={y} fontSize={size} textAnchor="middle" dominantBaseline="central" className={`font-bold ${word ? "" : "font-mono tabular-nums"} ${className}`}>
      {children}
    </text>
  );
}

/** Ślad dotknięcia: punkt i dwie fale. */
export function Tap({ x, y, className = "stroke-current fill-current" }: { x: number; y: number; className?: string }) {
  return (
    <g className={className}>
      <circle cx={x} cy={y} r={6} stroke="none" />
      <circle cx={x} cy={y} r={13} fill="none" strokeWidth={3} opacity={0.8} />
      <circle cx={x} cy={y} r={21} fill="none" strokeWidth={2.5} opacity={0.4} />
    </g>
  );
}

/** Pole planszy z liczbą albo znakiem; `on` wypełnia je kolorem gracza, `ring` tylko obwodzi. */
export function Cell({ x, y, w, h = w, on, ring, size, children }: { x: number; y: number; w: number; h?: number; on?: boolean; ring?: boolean; size: number; children?: ReactNode }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={6} className={on ? "fill-current" : "fill-raised"} />
      {children != null && <ArtText x={x + w / 2} y={y + h / 2 + 0.5} size={size} className={on ? "fill-bg" : "fill-fg"}>{children}</ArtText>}
      {ring && <rect x={x + 1.5} y={y + 1.5} width={w - 3} height={h - 3} rx={5} fill="none" className="stroke-current" strokeWidth={3} />}
    </g>
  );
}

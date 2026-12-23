import { useState } from "react";

const TILE = "animate-[schulte-wave_0.4s_var(--ease-settle)_both] rounded-chip border border-transparent font-mono font-semibold tabular-nums";

/**
 * Nieruchoma kopia ekranu gry z chwili ostatniego dotknięcia, z falą na polach planszy (`button` w `board`).
 * `tiles`: napis i opóźnienie każdego pola; `texts`: końcowe wartości elementów z `data-final`.
 */
export function freeze(board: HTMLElement, { tiles, tileClass, texts, color }: { tiles: { text: string; delay: number }[]; tileClass: string; texts: Record<string, string>; color?: string }): HTMLElement | null {
  const screen = board.closest<HTMLElement>(".screen");
  if (!screen) return null;
  const rect = screen.getBoundingClientRect();
  board.dataset.board = "";
  const copy = screen.cloneNode(true) as HTMLElement;
  // Kopia nie powtarza trwających animacji.
  for (const el of copy.querySelectorAll<HTMLElement>('[class*="animate-["]')) el.style.animation = "none";
  for (const el of copy.querySelectorAll<HTMLElement>("[data-final]")) el.textContent = texts[el.dataset.final ?? ""] ?? el.textContent;
  copy.querySelectorAll("[data-board] button").forEach((tile, i) => {
    tile.className = `${TILE} ${tileClass}`;
    tile.textContent = tiles[i].text;
    tile.setAttribute("style", `animation-delay: ${tiles[i].delay}ms`);
  });
  Object.assign(copy.style, { position: "absolute", margin: "0", left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
  // Stary ekran gaśnie przed tłem, żeby jego napisy nie nakładały się na wynik.
  copy.classList.add("animate-[schulte-veil_0.65s_linear_both]");
  copy.style.setProperty("--wave", color ?? "var(--color-fg)");
  return copy;
}

/**
 * Pokaz po ostatnim ruchu mini-gry: wynik jest już wysłany, a ekran wyniku gotowy pod spodem, więc układ nie skacze.
 * Kopia łapie dotyk, żeby rozpędzony palec nie trafił w niewidoczne przyciski; dotknięcie od razu ją wygasza.
 * `holdMs`: tyle na początku dotknięcia nie skracają pokazu (gra na czas, w której gracz jeszcze stuka).
 */
export function Finale({ copy, onEnd, holdMs = 0 }: { copy: HTMLElement; onEnd: () => void; holdMs?: number }) {
  const [skip, setSkip] = useState(false);
  const [from] = useState(() => performance.now());
  return (
    <div
      ref={(el) => void el?.append(copy)}
      className={`fixed inset-0 z-20 touch-none overflow-hidden bg-bg ${skip ? "animate-[schulte-veil_0.2s_linear_both]" : "animate-[schulte-veil_0.95s_linear_both]"}`}
      onPointerDown={() => performance.now() - from >= holdMs && setSkip(true)}
      onAnimationEnd={(e) => e.target === e.currentTarget && onEnd()}
      aria-hidden
    />
  );
}

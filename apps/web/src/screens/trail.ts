import { useLayoutEffect } from "react";

/** Miejsce na ścieżce ekranów: nazwa, przewinięcie i `id` elementu z fokusem w chwili wyjścia. */
export type Spot = { name: string; y: number; focus: string };

/**
 * Wejście na ekran: nowy zaczyna się od góry i trafia na koniec ścieżki; ekran, który już na niej stoi, to powrót,
 * więc dostaje zapamiętane miejsce, a wszystko za nim znika.
 */
export function enter(trail: readonly Spot[], name: string): { trail: Spot[]; back: Spot | null } {
  const at = trail.findIndex((s) => s.name === name);
  return at < 0 ? { trail: [...trail, { name, y: 0, focus: "" }], back: null } : { trail: trail.slice(0, at + 1), back: trail[at] };
}

let trail: Spot[] = [];
/** Lista wczytuje się po wejściu, więc na powrót w głąb długiego ekranu czekamy najwyżej tyle ms. */
const RESTORE_MS = 1500;

/** Każdy ekran zaczyna się od góry z fokusem na tytule, a „Wróć” oddaje poprzednie miejsce (L-01). Bez nazwy nic się nie dzieje. */
export function useTrail(name: string | undefined) {
  useLayoutEffect(() => {
    if (!name) return;
    const first = trail.length === 0;
    const next = enter(trail, name);
    trail = next.trail;
    const spot = trail.at(-1)!;
    const y = next.back?.y ?? 0;
    let waiting = y > 0;
    const go = () => {
      scrollTo(0, y);
      if (Math.abs(scrollY - y) < 2) waiting = false;
    };
    if (!first) go();
    // Pierwsze wejście i pole, które samo wzięło fokus (kod z linku), zostają w spokoju.
    if (!first && (document.activeElement === null || document.activeElement === document.body)) {
      const target = (next.back?.focus && document.getElementById(next.back.focus)) || document.querySelector<HTMLElement>("main h1");
      if (target?.tagName === "H1") target.tabIndex = -1;
      target?.focus({ preventScroll: true });
    }
    const grow = new ResizeObserver(() => waiting && go());
    grow.observe(document.body);
    const stop = () => (waiting = false);
    const timer = setTimeout(stop, RESTORE_MS);
    const onScroll = () => {
      if (!waiting) spot.y = scrollY;
    };
    const onFocus = (e: FocusEvent) => (spot.focus = (e.target as HTMLElement).id ?? "");
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("pointerdown", stop, { passive: true });
    addEventListener("wheel", stop, { passive: true });
    addEventListener("focusin", onFocus);
    return () => {
      grow.disconnect();
      clearTimeout(timer);
      removeEventListener("scroll", onScroll);
      removeEventListener("pointerdown", stop);
      removeEventListener("wheel", stop);
      removeEventListener("focusin", onFocus);
    };
  }, [name]);
}

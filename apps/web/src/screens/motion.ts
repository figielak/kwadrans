import { useEffect, useRef } from "react";

/** Wspólny ruch ekranów platformy: lot miniatury i pokaz, który dotknięcie kończy. Krzywe jak tokeny `--ease-*` w index.css (WAAPI nie czyta `var()`). */
export const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
export const EASE_IN_OUT = "cubic-bezier(0.77, 0, 0.175, 1)";
export const FLY_MS = 260;
const LAND_MS = 180;

/** Gracz prosi o mniej ruchu: animacje z JS stają od razu na końcu. */
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Lot miniatury z dotkniętego kafla do miejsca wyboru: `take` przed zmianą stanu, `land` po niej (useLayoutEffect).
 * Leci kopia celu, więc na końcu jest ostra. Nowy lot przerywa poprzedni; stan pod spodem jest gotowy od razu.
 */
export function useFlight() {
  const from = useRef<DOMRect | null>(null);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  return {
    take(source: Element | null | undefined) {
      stop.current?.();
      from.current = source && !calm() ? source.getBoundingClientRect() : null;
    },
    land(target: HTMLElement | null) {
      const start = from.current;
      from.current = null;
      if (!start || !target) return;
      const to = target.getBoundingClientRect();
      const ghost = target.cloneNode(true) as HTMLElement;
      Object.assign(ghost.style, { position: "fixed", margin: "0", left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px`, zIndex: "30", pointerEvents: "none", transformOrigin: "top left" });
      document.body.append(ghost);
      target.style.opacity = "0";
      const flight = ghost.animate([{ transform: `translate(${start.left - to.left}px, ${start.top - to.top}px) scale(${start.width / to.width})` }, { transform: "none" }], { duration: FLY_MS, easing: EASE_IN_OUT });
      const end = () => {
        stop.current = null;
        flight.cancel();
        ghost.remove();
        target.style.opacity = "";
      };
      stop.current = end;
      flight.onfinish = () => {
        end();
        target.animate([{ transform: "scale(1.06)" }, { transform: "none" }], { duration: LAND_MS, easing: EASE_OUT });
      };
    },
  };
}

/**
 * Pokaz (np. „Losuj”): dopóki trwa, w `current` leży funkcja, która stawia od razu wynik.
 * Każde dotknięcie ją woła i nie wybiera tego, co było pod palcem.
 */
export function useShow() {
  const finish = useRef<(() => void) | null>(null);
  useEffect(() => {
    const down = (e: Event) => {
      if (!finish.current) return;
      finish.current();
      e.stopPropagation();
      const swallow = (click: Event) => {
        click.stopPropagation();
        click.preventDefault();
      };
      addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => removeEventListener("click", swallow, { capture: true }), 400);
    };
    addEventListener("pointerdown", down, true);
    return () => {
      removeEventListener("pointerdown", down, true);
      finish.current = null;
    };
  }, []);
  return finish;
}

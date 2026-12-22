import { useEffect, useRef } from "react";

/** Wspólny ruch ekranów platformy: lot miniatury i pokaz, który dotknięcie kończy. */
const FLY_MS = 260;
const LAND_MS = 180;

/** Krzywa z tokenu `--ease-*` (index.css): WAAPI nie rozumie `var()`, więc dostaje rozwiniętą wartość. */
export const ease = (name: "settle" | "travel" | "spring") => getComputedStyle(document.documentElement).getPropertyValue(`--ease-${name}`).trim() || "ease-out";

const CALM = "(prefers-reduced-motion: reduce)";
/** Gracz prosi o mniej ruchu: animacje z JS stają od razu na końcu. */
export const calm = () => matchMedia(CALM).matches;

/** Woła `stop`, gdy gracz włączy ograniczenie ruchu w trakcie; zwraca zdjęcie nasłuchu. */
function onCalm(stop: () => void) {
  const query = matchMedia(CALM);
  const change = () => query.matches && stop();
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
}

/**
 * Lot miniatury z dotkniętego kafla do miejsca wyboru: `take` przed zmianą stanu, `land` po niej (useLayoutEffect).
 * Leci kopia celu, więc na końcu jest ostra. Nowy lot przerywa poprzedni; stan pod spodem jest gotowy od razu.
 * `land` zwraca sprzątanie dla efektu właściciela celu: gdy cel zniknie ze strony, kopia znika razem z nim.
 */
export function useFlight() {
  const from = useRef<DOMRect | null>(null);
  const stop = useRef<(() => void) | null>(null);
  const goal = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const off = onCalm(() => stop.current?.());
    return () => {
      off();
      stop.current?.();
    };
  }, []);
  return {
    take(source: Element | null | undefined) {
      stop.current?.();
      from.current = source && !calm() ? source.getBoundingClientRect() : null;
    },
    land(target: HTMLElement | null): () => void {
      const start = from.current;
      from.current = null;
      // Próbne odmontowanie w StrictMode zostawia cel na stronie, więc sprawdzamy go dopiero po zmianie drzewa.
      const leave = () => queueMicrotask(() => goal.current === target && !target?.isConnected && stop.current?.());
      if (!start || !target || calm()) return leave;
      goal.current = target;
      const to = target.getBoundingClientRect();
      const ghost = target.cloneNode(true) as HTMLElement;
      Object.assign(ghost.style, { position: "fixed", margin: "0", left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px`, zIndex: "30", pointerEvents: "none", transformOrigin: "top left" });
      document.body.append(ghost);
      const opacity = target.style.opacity;
      target.style.opacity = "0";
      // Oba etapy, lot i osiadanie, mają jedno przerwanie; drugie wywołanie nic nie robi.
      let running: Animation | null = ghost.animate([{ transform: `translate(${start.left - to.left}px, ${start.top - to.top}px) scale(${start.width / to.width})` }, { transform: "none" }], { duration: FLY_MS, easing: ease("travel") });
      const end = () => {
        if (!running) return;
        const last = running;
        running = null;
        last.onfinish = last.oncancel = null;
        last.cancel();
        ghost.remove();
        target.style.opacity = opacity;
        if (stop.current === end) stop.current = null;
      };
      stop.current = end;
      running.oncancel = end;
      running.onfinish = () => {
        end();
        if (!target.isConnected || calm()) return;
        running = target.animate([{ transform: "scale(1.06)" }, { transform: "none" }], { duration: LAND_MS, easing: ease("settle") });
        running.onfinish = running.oncancel = end;
        stop.current = end;
      };
      return leave;
    },
  };
}

/**
 * Pokaz (np. „Losuj”), który każde dotknięcie kończy od razu wynikiem i nie wybiera tego, co było pod palcem.
 * `start(end, clear)`: `end` stawia wynik, `clear` kasuje zegary pokazu. Nowy pokaz i odmontowanie wołają samo `clear`,
 * więc przerwany pokaz nie zmienia już niczego na następnym ekranie.
 */
export function useShow() {
  const show = useRef<{ end: () => void; clear: () => void } | null>(null);
  const drop = () => {
    const last = show.current;
    show.current = null;
    last?.clear();
    return last;
  };
  const finish = () => drop()?.end();
  useEffect(() => {
    // Gest, który pominął pokaz: jego kliknięcie przepada, choćby palec leżał długo. Przewinięcie i nowy gest kończą blokadę.
    let skipping = false;
    const down = (e: Event) => {
      skipping = !!show.current;
      if (!skipping) return;
      finish();
      e.stopPropagation();
    };
    const release = () => (skipping = false);
    const click = (e: MouseEvent) => {
      // `detail` 0 to klawiatura: Enter nie należy do gestu.
      if (!skipping || e.detail === 0) return;
      skipping = false;
      e.stopPropagation();
      e.preventDefault();
    };
    addEventListener("pointerdown", down, true);
    addEventListener("pointercancel", release, true);
    addEventListener("click", click, true);
    const off = onCalm(finish);
    return () => {
      removeEventListener("pointerdown", down, true);
      removeEventListener("pointercancel", release, true);
      removeEventListener("click", click, true);
      off();
      drop();
    };
  }, []);
  return {
    start(end: () => void, clear: () => void) {
      drop();
      show.current = { end, clear };
    },
    finish,
  };
}

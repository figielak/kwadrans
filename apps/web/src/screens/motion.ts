import { useEffect, useRef } from "react";

/** Wspólny ruch ekranów platformy: lot miniatury i pokaz, który dotknięcie kończy. */
export const FLY_MS = 260;
const LAND_MS = 180;
const WINNER_MS = 900;

/** Krzywa z tokenu `--ease-*` (index.css): WAAPI nie rozumie `var()`, więc dostaje rozwiniętą wartość. */
export const ease = (name: "settle" | "travel" | "spring") => getComputedStyle(document.documentElement).getPropertyValue(`--ease-${name}`).trim() || "ease-out";

const CALM = "(prefers-reduced-motion: reduce)";
/** Gracz prosi o mniej ruchu: animacje z JS stają od razu na końcu. */
export const calm = () => typeof matchMedia !== "undefined" && matchMedia(CALM).matches;

/** Woła `stop`, gdy gracz włączy ograniczenie ruchu w trakcie; zwraca zdjęcie nasłuchu. */
function onCalm(stop: () => void) {
  const query = matchMedia(CALM);
  const change = () => query.matches && stop();
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
}

/** Tyle ms odpowiedź serwera może iść, zanim lot na następny ekran straci sens. */
const CARRY_MS = 1500;
let carried: { rect: DOMRect; at: number } | null = null;
/** Start lotu, który kończy się na następnym ekranie (kafel w lobby, potem scenka na ekranie gry). */
export const carry = (source: Element | null | undefined) => {
  carried = source && !calm() ? { rect: source.getBoundingClientRect(), at: performance.now() } : null;
};

const tapped = () => (carried && performance.now() - carried.at < CARRY_MS ? carried.rect : null);

let scenes: Map<string, DOMRect> | null = null;
/**
 * Scenki gier widoczne w chwili zniknięcia lobby: grę wybrał ktoś inny, więc skąd ma lecieć, wie dopiero ekran gry.
 * Żyją tylko do końca tej zmiany ekranu, więc późniejszy ekran gry nie zaczyna lotu ze starego miejsca.
 */
export function keepScenes(list: HTMLElement | null) {
  const found = new Map<string, DOMRect>();
  for (const scene of list?.querySelectorAll<HTMLElement>("[data-scene]") ?? []) {
    const tile = scene.closest<HTMLElement>("[data-spot]");
    const rect = scene.getBoundingClientRect();
    // Kafel pod tacą albo za krawędzią nie jest widoczny.
    if (tile?.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2))) found.set(tile.dataset.spot!, rect);
  }
  scenes = found;
  queueMicrotask(() => (scenes = null));
}
/** Ekran gry otworzył się prosto z lobby, ale kafla tej gry nie było widać, więc nie ma skąd lecieć. */
export const cameUnseen = (id: string) => !!scenes && !scenes.has(id) && !tapped();

let voteCards: Record<string, { node: HTMLElement; rect: DOMRect }> = {};
/** Karty głosowania w chwili zniknięcia; wynik zna dopiero następny ekran. */
export function keepVoteCards(list: HTMLElement | null) {
  voteCards = Object.fromEntries([...(list?.querySelectorAll<HTMLElement>("[data-vote]") ?? [])].map((card) => [card.dataset.vote!, { node: card.cloneNode(true) as HTMLElement, rect: card.getBoundingClientRect() }]));
}
/** Zwycięska karta nad ekranem następnej gry: podjeżdża na górę i gaśnie. Nie łapie dotyku i na nic nie czeka. */
export function showWinner(id: string): (() => void) | undefined {
  const card = voteCards[id];
  voteCards = {};
  if (!card || card.rect.width === 0 || calm()) return;
  const { node, rect } = card;
  node.inert = true;
  node.setAttribute("aria-hidden", "true");
  Object.assign(node.style, { position: "fixed", margin: "0", left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px`, zIndex: "30", pointerEvents: "none" });
  document.body.append(node);
  const top = `translateY(${16 - rect.top}px) scale(1.04)`;
  const show = node.animate([{ transform: "none" }, { transform: top, opacity: 1, offset: 0.45 }, { transform: top, opacity: 1, offset: 0.75 }, { transform: top, opacity: 0 }], { duration: WINNER_MS, easing: ease("settle") });
  const off = onCalm(() => show.cancel());
  const end = () => {
    off();
    node.remove();
  };
  show.onfinish = show.oncancel = end;
  return () => show.cancel();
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
    /** Lądowanie na nowym ekranie po `carry` albo `keepScenes` z poprzedniego; bez świeżego startu nic nie leci. */
    arrive(target: HTMLElement | null, id: string) {
      from.current = tapped() ?? scenes?.get(id) ?? null;
      carried = null;
      return this.land(target);
    },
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

import { useLayoutEffect } from "react";

/** Miejsce na ścieżce ekranów: nazwa, przewinięcie i `data-spot` ostatnio użytego elementu (wiersz, kafel). Pola tekstowe go nie mają, więc powrót nie otwiera klawiatury. */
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
/** Dane wczytują się po wejściu i dokładają treść, więc na powrót w głąb długiego ekranu czekamy najwyżej tyle ms. */
const RESTORE_MS = 1500;

/** Cały element w widocznej części ekranu, nad tacą. */
function inView(el: Element) {
  const { top, bottom, width } = el.getBoundingClientRect();
  return width > 0 && top >= -1 && bottom <= (document.querySelector(".tray")?.getBoundingClientRect().top ?? innerHeight) + 1;
}

/** Skąd zacząć, gdy zapamiętanego elementu nie ma: tytuł ekranu, a przewinięty wysoko pierwszy widoczny nagłówek albo przycisk. */
function visibleStart() {
  const title = document.querySelector<HTMLElement>("main h1");
  if (title && inView(title)) return title;
  return [...document.querySelectorAll<HTMLElement>("main :is(h2, h3, button:enabled, summary)")].find(inView) ?? title;
}

/** Każdy ekran zaczyna się od góry z fokusem na tytule, a „Wróć” oddaje miejsce i element z `data-spot` (L-01). Bez nazwy nic się nie dzieje. */
export function useTrail(name: string | undefined) {
  useLayoutEffect(() => {
    if (!name) return;
    const first = trail.length === 0;
    const { trail: next, back } = enter(trail, name);
    trail = next;
    const spot = trail.at(-1)!;
    const y = back?.y ?? 0;
    const key = back?.focus ?? "";
    let own: HTMLElement | null = null;
    let placed = false;
    let waiting = !!back && (y > 0 || !!key);

    // Fokus tylko wtedy, gdy nikt go nie wziął (kod z linku, autofocus) albo gdy stoi tam, gdzie sami go daliśmy.
    const take = (el: HTMLElement | null) => {
      const at = document.activeElement;
      if (!el || (at && at !== document.body && at !== own)) return;
      if (/^H\d$/.test(el.tagName)) el.tabIndex = -1;
      own = el;
      el.focus({ preventScroll: true });
    };
    const place = () => {
      scrollTo(0, y);
      if (placed || !key) return;
      const target = document.querySelector<HTMLElement>(`[data-spot="${CSS.escape(key)}"]`);
      if (!target || !inView(target)) return;
      take(target);
      placed = true;
    };
    if (back) {
      place();
      if (!placed) take(visibleStart());
    } else if (!first) {
      scrollTo(0, 0);
      take(document.querySelector<HTMLElement>("main h1"));
    }

    const grow = new ResizeObserver(() => waiting && place());
    grow.observe(document.body);
    // Gracz sam ruszył dalej (dotyk, kółko, klawisz, fokus gdzie indziej): od tej chwili ekran już nie skacze.
    const stop = () => {
      // Przewinięcie w trakcie czekania nie było zapisywane, więc miejsce bierzemy z ekranu.
      if (waiting) spot.y = scrollY;
      waiting = false;
    };
    const timer = setTimeout(() => {
      if (!waiting) return;
      place();
      stop();
      if (!placed && !(own && inView(own))) take(visibleStart());
    }, RESTORE_MS);
    const onScroll = () => {
      if (!waiting) spot.y = scrollY;
    };
    // Safari nie daje fokusu dotkniętemu przyciskowi, więc miejsce zapamiętuje też kliknięcie.
    const note = (e: Event) => {
      if (e.target === own && e.type === "focusin") return;
      if (e.type === "focusin") stop();
      const used = (e.target as Element).closest?.<HTMLElement>("[data-spot]")?.dataset.spot;
      if (used) spot.focus = used;
    };
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("pointerdown", stop, { passive: true });
    addEventListener("wheel", stop, { passive: true });
    addEventListener("keydown", stop, true);
    addEventListener("focusin", note);
    addEventListener("click", note, true);
    return () => {
      grow.disconnect();
      clearTimeout(timer);
      removeEventListener("scroll", onScroll);
      removeEventListener("pointerdown", stop);
      removeEventListener("wheel", stop);
      removeEventListener("keydown", stop, true);
      removeEventListener("focusin", note);
      removeEventListener("click", note, true);
    };
  }, [name]);
}

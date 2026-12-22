import type { KeyboardEvent } from "react";

const STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/** Następna dostępna opcja w kółko; `at` −1 zaczyna od brzegu. Bez dostępnej opcji −1. */
export function nextOption(disabled: readonly boolean[], at: number, step: number): number {
  const n = disabled.length;
  for (let k = 1; k <= n; k++) {
    const i = (((at < 0 && step < 0 ? 0 : at) + step * k) % n + n) % n;
    if (!disabled[i]) return i;
  }
  return -1;
}

/**
 * Strzałki w grupie `role="radio"`: przenoszą fokus po dostępnych opcjach (L-07). Wybiera Enter albo spacja,
 * bo zmiana trybu kasuje gotowość gości, a wybór koloru zamyka paletę.
 */
export function onRadioKeys(e: KeyboardEvent<HTMLElement>) {
  const step = STEP[e.key];
  if (!step) return;
  const options = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
  const next = nextOption(options.map((o) => o.disabled), options.indexOf(document.activeElement as HTMLButtonElement), step);
  if (next < 0) return;
  e.preventDefault();
  options[next].focus();
}

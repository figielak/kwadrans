import { STOPER_VISIBLE_MS, stoperGiveUp, type StoperView } from "@kwadrans/games";

// Stoper: werdykt próby i odsłona czasu. Czyste funkcje, bez Reacta.

export interface Try {
  target: number;
  stopped: number;
}

/** Próby gracza z celami; dawna partia miała jedną, a po limicie czasu nie ma żadnej. */
export function triesOf(view: StoperView, id: string): Try[] {
  if (view.targets) return (view.tries[id] ?? []).map((stopped, i) => ({ target: view.targets[i], stopped }));
  const stopped = view.stops?.[id];
  return stopped === undefined ? [] : [{ target: view.target, stopped }];
}

/** Progi odchyłki w ms: zielone „W punkt!” i ostrzegawcze powyżej 500 (jak w Za zasłoną). */
export const PERFECT = 100;
export const CLOSE = 500;
export const NEAR = 250;
export const tone = (off: number) => (off <= PERFECT ? "text-success" : off <= CLOSE ? "text-fg" : "text-warning-text");

export function verdict(stopped: number, target: number): { title: string; tone: string } {
  const off = Math.abs(stopped - target);
  const title = stopped >= stoperGiveUp(target) ? "Nie zatrzymano" : off <= PERFECT ? "W punkt!" : off <= NEAR ? "O włos!" : stopped < target ? "Za wcześnie" : "Za późno";
  return { title, tone: tone(off) };
}

/** Druga linia werdyktu: odchyłka i, gdy nie mówi go tytuł, kierunek. */
export function note(stopped: number, target: number): string {
  const off = Math.abs(stopped - target);
  if (stopped >= stoperGiveUp(target)) return `Liczy się ${off} ms`;
  if (off > NEAR) return `${off} ms`;
  return off === 0 ? "Co do milisekundy" : `${off} ms ${stopped < target ? "za wcześnie" : "za późno"}`;
}
/** Odchyłka w tabeli prób: „−100”, „+300”, „0”. */
export const signed = (diff: number) => (diff === 0 ? "0" : `${diff < 0 ? "−" : "+"}${Math.abs(diff)}`);

/** Miejsce na osi w procentach: cel w środku, pierwiastek powiększa małe odchyłki, bo 200 ms z 10 s byłoby niewidoczne. */
export function axisAt(ms: number, target: number): number {
  const d = Math.max(-1, Math.min(1, (ms - target) / target));
  return 50 + Math.sign(d) * Math.sqrt(Math.abs(d)) * 48;
}

/** Licznik w odsłonie (`p` 0-1): rusza tam, gdzie zniknął, i zwalnia przed zatrzymanym czasem. */
export function counterAt(p: number, stopped: number): number {
  const from = stopped > STOPER_VISIBLE_MS ? STOPER_VISIBLE_MS : 0;
  return from + (stopped - from) * (1 - (1 - p) ** 3);
}

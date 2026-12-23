import { przytrzymajDeviation as deviation } from "@kwadrans/games";
import { NEAR, PERFECT, tone } from "./stoperShow.ts";

// Przytrzymaj: werdykt rundy, paski odsłony i wskazówka po partii. Czyste funkcje, bez Reacta. Progi jak w Stoperze.

/** Krótsze przytrzymanie to muśnięcie: nie liczy się i można spróbować od nowa (najkrótszy cel to 1 s). */
export const MIN_HOLD_MS = 300;

export function verdict(hold: number, target: number): { title: string; tone: string } {
  const off = deviation(target, hold);
  return { title: off <= PERFECT ? "W punkt!" : off <= NEAR ? "O włos!" : hold < target ? "Za krótko" : "Za długo", tone: tone(off) };
}

/** Druga linia werdyktu: odchyłka i, gdy nie mówi go tytuł, kierunek. */
export function note(hold: number, target: number): string {
  const off = deviation(target, hold);
  if (off > NEAR) return `${off} ms`;
  return off === 0 ? "Co do milisekundy" : `${off} ms ${hold < target ? "za krótko" : "za długo"}`;
}

/** Długość paska w procentach toru: cel zawsze zajmuje 70%, więc widać i brak, i nadmiar. */
export const barAt = (ms: number, target: number) => Math.min(100, (ms / target) * 70);

/** Mój pasek w odsłonie (`p` 0-1): rośnie szybko i zwalnia przed końcem. */
export const grownAt = (p: number, hold: number) => hold * (1 - (1 - p) ** 3);

/** Jedna wskazówka na następną partię; null bez rund (limit czasu). */
export function habit(holds: number[], targets: number[]): string | null {
  if (!holds.length) return null;
  const off = holds.map((h, i) => deviation(targets[i], h));
  if (off.every((d) => d <= PERFECT)) return "Każda runda w punkt!";
  const most = holds.length - 1;
  if (holds.filter((h, i) => h < targets[i]).length >= most) return "Zwykle trzymasz za krótko";
  if (holds.filter((h, i) => h > targets[i]).length >= most) return "Zwykle trzymasz za długo";
  const worst = off.indexOf(Math.max(...off));
  return worst === most ? "Najwięcej uciekło w finale" : `Najwięcej uciekło w rundzie ${worst + 1}`;
}

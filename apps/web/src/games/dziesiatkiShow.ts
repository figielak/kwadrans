import { DZIESIATKI_SIDE } from "@kwadrans/games";
import { decimal } from "../screens/ui.tsx";

/** Rachunek po pomyłce: „7 + 4 = 11, o 1 za dużo”. */
export const miscount = (a: number, b: number, target: number) => `${a} + ${b} = ${a + b}, o ${Math.abs(a + b - target)} ${a + b > target ? "za dużo" : "za mało"}`;

/** Różnica średnich połówek, od której mówimy o zmianie tempa. */
const CHANGE = 0.15;

/** Jedno zdanie o tempie; null przy zbyt krótkiej partii. */
export function pace(times: number[]): string | null {
  if (times.length < 4) return null;
  const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
  const half = Math.floor(times.length / 2);
  const [early, late] = [mean(times.slice(0, half)), mean(times.slice(-half))];
  const by = decimal(Math.abs(late - early) / 1000, 1);
  if (by !== "0,0" && Math.abs(late - early) >= early * CHANGE) return `Druga połowa ${late < early ? "szybsza" : "wolniejsza"} o ${by} s na parę`;
  return `Równe tempo, najdłużej ${decimal(Math.max(...times) / 1000, 1)} s`;
}

/** Po tylu parach z rzędu ramka jest najgorętsza. */
const HOT = 15;
/** Co tyle par z rzędu fala przez planszę i napis. */
const MILESTONE = 5;
/** Para znaleziona szybciej to „Błyskawica!”. */
export const FAST_MS = 900;

/** Odłamki startują tyle px od środka pola, żeby nie zasłonić nowej liczby. */
export const CLEAR = 32;

/** Ramka planszy: grubość i poświata w px, udział koloru gracza w %. Rośnie z każdą parą z rzędu. */
export function heat(streak: number) {
  const t = Math.min(streak, HOT) / HOT;
  return streak ? { width: 1 + 3 * t, share: 25 + 75 * t, glow: 24 * t } : { width: 0, share: 0, glow: 0 };
}

const place = (n: number) => ((n + 0.5) / DZIESIATKI_SIDE) * 100;
/** Środek pola w procentach planszy. */
export const center = (cell: number) => ({ left: place(cell % DZIESIATKI_SIDE), top: place(Math.floor(cell / DZIESIATKI_SIDE)) });

/** Skutek trafionej pary do pokazania; położenia w procentach planszy, lot odłamków w px. Plansza jest już wolna. */
export function celebrate(a: number, b: number, streak: number, took: number) {
  const [from, to] = [center(a), center(b)];
  const big = streak % MILESTONE === 0;
  const each = 5 + Math.floor(Math.min(streak, HOT) / 3);
  const splinters = [from, to].flatMap((at, i) =>
    Array.from({ length: each }, (_, k) => {
      // Równo dookoła; druga strona przesunięta o pół kroku, bez losowania.
      const angle = ((k + i / 2) / each) * Math.PI * 2;
      const far = 22 + ((k * 7 + i * 3) % 4) * 8 + Math.min(streak, HOT);
      return { ...at, x: Math.round(Math.cos(angle) * CLEAR), y: Math.round(Math.sin(angle) * CLEAR), dx: Math.round(Math.cos(angle) * far), dy: Math.round(Math.sin(angle) * far), turn: Math.round(angle * 57) };
    }),
  );
  return {
    splinters,
    mid: { left: (from.left + to.left) / 2, top: (from.top + to.top) / 2 },
    big,
    word: big ? `Seria ${streak}!` : took < FAST_MS ? "Błyskawica!" : null,
  };
}

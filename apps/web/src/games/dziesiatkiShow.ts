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

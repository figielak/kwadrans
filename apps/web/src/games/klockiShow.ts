import { KLOCKI_SHAPES, KLOCKI_SIZE, klockiCellsLeft, klockiClosing, type KlockiShapeId, klockiStars, type KlockiTrial } from "@kwadrans/games";

/** Odstęp fali między sąsiednimi polami linii, w ms; najdalsze pole rusza po 200 ms. */
const WAVE_MS = 34;
const MAX_WAVE_MS = 200;
export const MAX_SPLINTERS = 60;
/** Drgnięcie planszy w px według liczby linii naraz (od 0). */
const JOLT = [0, 2, 5, 8];
const WORDS = ["", "", "Podwójna!", "Potrójna!", "Poczwórna!"];

/** Skutek położenia klocka do pokazania. Plansza jest wolna od razu, efekt leci w osobnej warstwie. */
export interface Effect {
  key: number;
  /** Położone pola, które zostały na planszy. */
  placed: string[];
  cleared: { x: number; y: number; delay: number }[];
  /** Odłamki: pole startu, lot w px, obrót w stopniach. */
  splinters: { x: number; y: number; dx: number; dy: number; turn: number; delay: number }[];
  points: number;
  lines: number;
  /** Klocki z rzędu, z których każdy zamknął linię. */
  streak: number;
  /** Numer gwiazdki zdobytej tym ruchem, 0 bez nowej. */
  star: number;
  word: string | null;
  jolt: number;
  vibrate: "place" | "line" | "lines" | "star";
  /** Środek klocka w procentach planszy: tam unosi się liczba. */
  at: { left: string; top: string };
}

export function celebrate(before: KlockiTrial, after: KlockiTrial, id: KlockiShapeId, x: number, y: number, streak: number): Effect {
  const { rows, columns } = klockiClosing(before.board, id, x, y);
  const { cells, width, height } = KLOCKI_SHAPES[id];
  const inLine = (cx: number, cy: number) => rows.includes(cy) || columns.includes(cx);
  const own = cells.map(([cx, cy]) => [x + cx, y + cy]);
  const lines = rows.length + columns.length;
  const cleared = Array.from({ length: KLOCKI_SIZE ** 2 }, (_, i) => ({ x: i % KLOCKI_SIZE, y: Math.floor(i / KLOCKI_SIZE) }))
    .filter((c) => inLine(c.x, c.y))
    .map((c) => ({ ...c, delay: Math.min(MAX_WAVE_MS, WAVE_MS * Math.min(...own.map(([ox, oy]) => Math.abs(ox - c.x) + Math.abs(oy - c.y)))) }));
  const each = Math.min(lines + 1, 4);
  const splinters = cleared
    .flatMap((c, i) =>
      Array.from({ length: each }, (_, k) => {
        // Złoty kąt rozrzuca odłamki równo we wszystkie strony, bez losowania.
        const angle = (i * each + k) * 2.4;
        const far = 24 + ((i * 7 + k * 13) % 5) * 9 + lines * 6;
        return { ...c, dx: Math.round(Math.cos(angle) * far), dy: Math.round(Math.sin(angle) * far + 14), turn: Math.round(angle * 57) % 360 };
      }),
    )
    .slice(0, MAX_SPLINTERS);
  const next = lines ? streak + 1 : 0;
  const reached = klockiStars(after.score);
  const star = reached > klockiStars(before.score) ? reached : 0;
  const percent = (n: number) => `${Math.min(75, Math.max(25, (n / KLOCKI_SIZE) * 100))}%`;
  return {
    key: after.used,
    placed: own.filter(([cx, cy]) => !inLine(cx, cy)).map(String),
    cleared,
    splinters,
    points: after.score - before.score,
    lines,
    streak: next,
    star,
    word: lines && klockiCellsLeft(after.board) === 0 ? "Czysta plansza!" : lines > 1 ? WORDS[Math.min(lines, 4)] : next > 2 ? `Seria ${next}!` : null,
    jolt: JOLT[Math.min(lines, 3)],
    vibrate: star ? "star" : lines > 1 ? "lines" : lines ? "line" : "place",
    at: { left: percent(x + width / 2), top: percent(y + height / 2) },
  };
}

import { KOLOR_COUNT } from "@kwadrans/games";

/** Zapis wyników rekordów: jedno źródło jednostek dla rankingu, panelu po partii i ekranów końcowych gier. */

const num = (n: number) => n.toFixed(1).replace(".", ",");
export const plural = (n: number, one: string, few: string, many: string) => `${n} ${n === 1 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many}`;
const hits = (n: number) => `${n} traf.`;
const points = (n: number) => `${n} pkt`;
const ms = (n: number) => `${n} ms`;
const tenthsPercent = (n: number) => `${num(n / 10)}%`;

/** Owocowy słoik: nazwy od najmniejszego; największy owoc z połączenia rozstrzyga remis, a 0 to brak połączeń. */
const SLOIK_NAMES = ["wiśnia", "truskawka", "winogrono", "pomarańcza", "jabłko", "gruszka", "brzoskwinia", "ananas", "melon", "arbuz"];

/**
 * Wynik zapisany tak, jak pokazuje go gra. `gap` osobno tam, gdzie różnica dwóch wyników nie jest wynikiem (Odcień: zgodność w %).
 * `tie` to drugie kryterium gry (średnia reakcji, trafione cele, szerokość klocka), pokazywane obok wyniku; `tieGap`, gdy jest nazwą, a nie liczbą.
 */
const FORMAT: Record<string, { value: (n: number) => string; gap?: (n: number) => string; tie?: (n: number) => string; tieGap?: (n: number) => string }> = {
  refleks: { value: ms },
  stroop: { value: hits, tie: ms },
  liczenie: { value: hits, tie: ms },
  inny: { value: hits, tie: ms },
  dziesiatki: { value: (n) => plural(n, "para", "pary", "par"), tie: ms },
  obrot: { value: points, tie: ms },
  literowka: { value: points, tie: ms },
  stoj: { value: points, tie: ms },
  simon: { value: (n) => `seria ${n}`, gap: (n) => plural(n, "krok", "kroki", "kroków") },
  kubki: { value: (n) => plural(n, "runda", "rundy", "rund") },
  sledzenie: { value: (n) => plural(n, "runda", "rundy", "rund"), tie: (n) => plural(n, "cel", "cele", "celów") },
  "w-pamieci": { value: (n) => plural(n, "runda", "rundy", "rund"), tie: (n) => `o\u00a0${n}` },
  wieza: { value: (n) => plural(n, "piętro", "piętra", "pięter"), tie: (n) => `${Math.round(n * 100)}%` },
  sloik: { value: points, tie: (n) => (n ? SLOIK_NAMES[n] : "bez połączeń"), tieGap: (n) => plural(n, "rozmiar", "rozmiary", "rozmiarów") },
  klocki: { value: points, tie: (n) => `zostało ${plural(n, "pole", "pola", "pól")}`, tieGap: (n) => plural(n, "pole", "pola", "pól") },
  kolo: { value: tenthsPercent },
  stoper: { value: ms },
  rytm: { value: ms },
  przytrzymaj: { value: ms },
  zaslona: { value: ms },
  balon: { value: points, tie: (n) => plural(n, "pęknięty", "pęknięte", "pękniętych") },
  schulte: { value: (n) => `${num(n / 1000)} s` },
  sudoku: { value: (n) => `${num(n / 1000)} s` },
  kolor: { value: (n) => `${num(100 - n / (10 * KOLOR_COUNT))}%`, gap: (n) => `${num(n / (10 * KOLOR_COUNT))}%` },
  kropki: { value: (n) => plural(n, "kropka", "kropki", "kropek") },
  kat: { value: (n) => `${n}°` },
  rok: { value: (n) => plural(n, "rok", "lata", "lat") },
  srodek: { value: tenthsPercent },
  tort: { value: tenthsPercent },
  zakupy: { value: points, tie: (n) => `${num(n / 1000)} s` },
  nozyczki: { value: tenthsPercent },
  mapa: { value: (n) => `${n} km` },
  // Gry główne: wynik w wierszu bohatera po partii (22-04), bez rekordów.
  memory: { value: (n) => plural(n, "para", "pary", "par") },
  chinczyk: { value: (n) => `${n} w domu`, gap: (n) => plural(n, "pionek", "pionki", "pionków") },
  "kropki-i-kreski": { value: (n) => plural(n, "kwadrat", "kwadraty", "kwadratów") },
  "kampus-tour": { value: (n) => `${n} zł` },
  kalambury: { value: points },
  podrobka: { value: points },
  czolko: { value: points },
  licytacja: { value: points },
  "anonimowe-wyznania": { value: points },
  "ranking-znajomych": { value: points },
  "piec-sekund": { value: points },
  "bez-filtra": { value: points },
  // Bez różnicy: zwycięzca ma zwykle zero kart, więc powtarzałaby tę samą liczbę.
  poprawka: { value: (n) => (n ? plural(n, "karta", "karty", "kart") : "bez kart"), gap: () => "" },
  kapsle: { value: points },
  "wyscig-kurczakow": { value: points },
  minigolf: { value: (n) => plural(n, "uderzenie", "uderzenia", "uderzeń") },
  "panstwa-miasta": { value: points },
};

export type Score = { best: number; tie: number | null };

export const formatBest = (gameId: string, n: number) => (FORMAT[gameId]?.value ?? String)(n);
export const formatTie = (gameId: string, n: number | null) => (n === null ? null : (FORMAT[gameId]?.tie?.(n) ?? null));
/** „12 traf. · 256 ms”: wynik z drugim kryterium, jeśli gra je ma. */
export const formatRecord = (gameId: string, { best, tie }: Score) => [formatBest(gameId, best), formatTie(gameId, tie)].filter(Boolean).join(" · ");
/** Różnica dwóch rekordów: w głównym wyniku albo, przy równym, w drugim kryterium. */
export const formatGap = (gameId: string, { gap, onTie }: { gap: number; onTie: boolean }) =>
  ((onTie ? (FORMAT[gameId]?.tieGap ?? FORMAT[gameId]?.tie) : (FORMAT[gameId]?.gap ?? FORMAT[gameId]?.value)) ?? String)(gap);

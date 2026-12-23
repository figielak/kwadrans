const NAMES: Record<string, string> = { "+": "dodawanie", "−": "odejmowanie", "×": "mnożenie", ":": "dzielenie" };

/** Różnica średnich, od której mówimy, że jedno działanie idzie wolniej od drugiego. */
const CHANGE = 0.15;

/** Pomyłka w liczbach: „Wybrane 85, o 20 za dużo”. */
export const slip = (picked: number, correct: number) => `Wybrane ${picked}, o ${Math.abs(picked - correct)} ${picked > correct ? "za dużo" : "za mało"}`;

/** Średni czas trafienia dla każdego rodzaju działania; `hits` to numery trafionych działań w kolejności `times`. */
export function byKind(problems: { text: string }[], hits: number[], times: number[]) {
  return Object.keys(NAMES).map((op) => {
    const own = times.filter((_, i) => problems[hits[i] % problems.length].text.split(" ")[1] === op);
    return { op, name: NAMES[op], avg: own.length ? own.reduce((a, b) => a + b, 0) / own.length : null };
  });
}

/** Jedno zdanie o działaniach; null, gdy nie ma czego porównać. */
export function kindSentence(kinds: { name: string; avg: number | null }[]): string | null {
  const known = kinds.filter((k): k is { name: string; avg: number } => k.avg !== null).sort((a, b) => a.avg - b.avg);
  if (known.length < 2) return null;
  const [fast, slow] = [known[0], known[known.length - 1]];
  if (slow.avg < fast.avg * (1 + CHANGE)) return "Wszystkie działania w równym tempie";
  return `Najszybciej ${fast.name}, najwolniej ${slow.name}`;
}

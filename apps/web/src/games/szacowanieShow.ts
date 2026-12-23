/** Różnica ze znakiem: „−4”, „+3”. */
export const signed = (n: number) => (n < 0 ? `−${-n}` : n > 0 ? `+${n}` : "0");

/** Jedno zdanie o moich pomyłkach (odpowiedź minus prawda), bez zwracania się do gracza, bo stoi też przy cudzej rekordowej partii. */
export function habit(diffs: number[], unit: string): string | null {
  if (!diffs.length) return null;
  const missed = diffs.filter((d) => d !== 0);
  if (!missed.length) return "Same idealne trafienia!";
  const mean = diffs.reduce((a, b) => a + b, 0) / diffs.length;
  const by = Math.round(Math.abs(mean));
  // Nawyk dopiero, gdy trzy czwarte pomyłek idzie w tę samą stronę.
  if (by >= 1 && missed.filter((d) => Math.sign(d) === Math.sign(mean)).length >= missed.length * 0.75) return `Zwykle o ${by}${unit} ${mean < 0 ? "za mało" : "za dużo"}`;
  const worst = diffs.reduce((w, d, i) => (Math.abs(d) > Math.abs(diffs[w]) ? i : w), 0);
  const perfect = diffs.length - missed.length;
  return `${perfect ? `Idealnie: ${perfect}, najdalej` : "Najdalej"} w rundzie ${worst + 1} (${signed(diffs[worst])}${unit})`;
}

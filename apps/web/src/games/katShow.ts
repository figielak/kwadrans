/** Tyle stopni średniej pomyłki to już nawyk, a nie drżenie oka. */
const HABIT = 3;

/** Kierunek pomyłek w grupie kątów: 1 zawyżone, −1 zaniżone, 0 bez wyraźnego nawyku. */
function lean(diffs: number[]): number {
  const mean = diffs.reduce((a, b) => a + b, 0) / (diffs.length || 1);
  const missed = diffs.filter((d) => d !== 0);
  const same = missed.filter((d) => Math.sign(d) === Math.sign(mean)).length;
  return diffs.length > 1 && Math.abs(mean) >= HABIT && same >= missed.length * 0.75 ? Math.sign(mean) : 0;
}

/** Zdanie o oku do kątów; null, gdy ostre i rozwarte nie różnią się od siebie (wtedy wystarcza wspólne zdanie). */
export function katHabit(diffs: number[], truths: number[]): string | null {
  const [acute, obtuse] = [lean(diffs.filter((_, i) => truths[i] < 90)), lean(diffs.filter((_, i) => truths[i] > 90))];
  if (acute === obtuse) return null;
  const word = (way: number) => (way > 0 ? "zawyżone" : "zaniżone");
  if (acute && obtuse) return `Ostre kąty ${word(acute)}, rozwarte ${word(obtuse)}`;
  return acute ? `Ostre kąty zwykle ${word(acute)}` : `Rozwarte kąty zwykle ${word(obtuse)}`;
}

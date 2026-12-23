import type { KoloPoint } from "@kwadrans/games";

type Circle = { cx: number; cy: number; r: number };

/** Poniżej takiej straty (w częściach oceny) nie ma czego poprawiać. */
const CLEAN = 0.03;
/** Tyle przerwy między początkiem a końcem jest za darmo, jak w ocenie (`judge`). */
const GAP_FREE = 0.03;
/** Ocena spada mniej więcej 8 razy szybciej niż średni błąd promienia: (1 − 4e)² ≈ 1 − 8e. */
const PER_ERROR = 8;
/** Błąd skupiony w jednym miejscu: szczyt tyle razy wyższy od średniej (sinusoida ma 1,6). */
const PEAK = 3;

const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;

/**
 * Jedno zdanie o tym błędzie, który kosztował najwięcej, i miejsce do zaznaczenia na rysunku.
 * Odchyłkę promienia rozkłada na: różnicę między końcem a początkiem, owal (druga harmoniczna) i resztę (falowanie albo jedno wgniecenie).
 */
export function diagnose(points: KoloPoint[], { cx, cy, r }: Circle): { text: string; at: KoloPoint | null } {
  const n = points.length;
  const angles = points.map(([x, y]) => Math.atan2(y - cy, x - cx));
  const off = points.map(([x, y]) => Math.hypot(x - cx, y - cy) / r - 1);
  const [first, last] = [points[0], points[n - 1]];

  const drift = mean(off.slice(-3)) - mean(off.slice(0, 3));
  let rest = off.map((e, i) => e - drift * (i / (n - 1) - 0.5));
  rest = rest.map((e) => e - mean(rest));
  /** Harmoniczna `k`: wielkość i kąt, przy którym koło jest najszersze; odejmuje ją od reszty. */
  const take = (k: number) => {
    const c = 2 * mean(rest.map((e, i) => e * Math.cos(k * angles[i])));
    const s = 2 * mean(rest.map((e, i) => e * Math.sin(k * angles[i])));
    rest = rest.map((e, i) => e - c * Math.cos(k * angles[i]) - s * Math.sin(k * angles[i]));
    return { size: Math.hypot(c, s), angle: Math.atan2(s, c) / k };
  };
  take(1);
  const oval = take(2);
  const rough = mean(rest.map(Math.abs));
  /** Najdalsze miejsce, wygładzone po pięciu punktach. */
  const farthest = (values: number[]) => {
    const near = values.map((_, i) => Math.abs(mean(values.slice(Math.max(0, i - 2), i + 3))));
    return near.indexOf(Math.max(...near));
  };

  const loss = {
    gap: Math.max(0, Math.hypot(first[0] - last[0], first[1] - last[1]) / (2 * Math.PI * r) - GAP_FREE),
    drift: 0.15 * Math.abs(drift) * PER_ERROR,
    oval: (2 / Math.PI) * oval.size * PER_ERROR,
    rough: rough * PER_ERROR,
  };
  const worst = (Object.keys(loss) as (keyof typeof loss)[]).reduce((a, b) => (loss[b] > loss[a] ? b : a));
  if (loss[worst] < CLEAN) return { text: "Prawie jak od cyrkla", at: null };
  if (worst === "gap") return { text: "Zabrakło domknięcia", at: [(first[0] + last[0]) / 2, (first[1] + last[1]) / 2] };
  if (worst === "drift") return { text: drift > 0 ? "Koniec uciekł na zewnątrz" : "Koniec uciekł do środka", at: last };
  if (worst === "oval") {
    // Kąt najszerszego miejsca, −90° do 90°: 0 to poziomo, ±90° pionowo.
    const wide = Math.abs((oval.angle * 180) / Math.PI);
    return { text: wide < 22.5 ? "Spłaszczone z góry i z dołu" : wide > 67.5 ? "Ściśnięte z boków" : "Rozciągnięte po skosie", at: points[farthest(off)] };
  }
  const peak = farthest(rest);
  return { text: Math.abs(rest[peak]) > PEAK * rough ? "Najdalej od koła w zaznaczonym miejscu" : "Linia faluje, spróbuj szybciej", at: points[peak] };
}

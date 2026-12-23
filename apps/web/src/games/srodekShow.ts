import { type SrodekLine, srodekNearest, srodekPointAt, type SrodekPoint } from "@kwadrans/games";

const lengths = (line: SrodekLine) => line.slice(1).map((p, i) => Math.hypot(p.x - line[i].x, p.y - line[i].y));

/** Kawałek linii od części `from` do `to` jej długości; przy `from > to` biegnie w drugą stronę. */
export function slice(line: SrodekLine, from: number, to: number): SrodekLine {
  if (from > to) return slice(line, to, from).reverse();
  const parts = lengths(line);
  const whole = parts.reduce((s, x) => s + x, 0);
  let before = 0;
  const inner = line.slice(1, -1).filter((_, i) => {
    before += parts[i] / whole;
    return before > from && before < to;
  });
  return [srodekPointAt(line, from), ...inner, srodekPointAt(line, to)];
}

/** Odstępy liczby od linii (bliższy pierwszy), tyle wolnego miejsca wystarcza, i zapas od krawędzi pola na jej szerokość i wysokość, w ułamkach pola. */
const GAPS = [0.11, 0.15, 0.2];
const FREE = 0.1;
const EDGE = { x: 0.1, y: 0.05 };
const SIDES = Array.from({ length: 16 }, (_, i) => (i / 8) * Math.PI);
const inside = (v: number, edge: number) => Math.min(1 - edge, Math.max(edge, v));
/** Miejsce na liczbę obok punktu `t` linii: blisko, ale w polu i jak najdalej od reszty linii. */
export function beside(line: SrodekLine, t: number): SrodekPoint {
  const p = srodekPointAt(line, t);
  const roomiest = (spots: { spot: SrodekPoint; free: number }[]) => spots.reduce((one, two) => (two.free > one.free ? two : one));
  const best = GAPS.map((gap) =>
    roomiest(
      SIDES.map((angle) => {
        const spot = { x: inside(p.x + Math.cos(angle) * gap, EDGE.x), y: inside(p.y + Math.sin(angle) * gap, EDGE.y) };
        return { spot, free: srodekNearest(line, spot).distance };
      }),
    ),
  );
  return (best.find((s) => s.free >= FREE) ?? roomiest(best)).spot;
}

/** Seria trafień do progu `perfect`, licząc od ostatniej rundy wstecz. */
export function streak(errors: number[], perfect: number): number {
  const miss = errors.findLastIndex((e) => e > perfect);
  return errors.length - 1 - miss;
}

type Shot = {
  /** Pomyłka w % długości ze znakiem: minus w lewo albo w górę, plus w prawo albo w dół. */
  off: number;
  /** Linia bardziej pionowa niż pozioma. */
  steep: boolean;
};

/** Strona pomyłki: linię czytamy od lewej do prawej, a stromą od góry do dołu. */
export function shot(line: SrodekLine, t: number): Shot {
  const [a, b] = [line[0], line[line.length - 1]];
  const steep = Math.abs(b.y - a.y) > Math.abs(b.x - a.x);
  const forward = steep ? b.y > a.y : b.x > a.x;
  return { off: (t - 0.5) * 100 * (forward ? 1 : -1), steep };
}

const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
/** Mniejsza średnia pomyłka to już dobre oko, a nie nawyk do poprawy. */
const GOOD = 2;
/** Nawyk: tyle linii, tyle średniego odchylenia w jedną stronę i taka jego część całej pomyłki. */
const HABIT = { lines: 3, off: 1.5, share: 0.7 };
/** Rodzaj linii jest słabym punktem, gdy myli tyle razy bardziej niż reszta. */
const WEAK = 1.7;

const ON = { prosta: "prostych", luk: "łukach", lamana: "łamanych" };

/** Jedno zdanie o całej partii: stałe odchylenie w jedną stronę albo rodzaj linii, na którym najwięcej tracisz. */
export function habit(shots: Shot[], kinds: (keyof typeof ON)[]): string {
  const size = (list: Shot[]) => mean(list.map((s) => Math.abs(s.off)));
  if (size(shots) <= GOOD) return "Oko jak linijka";
  const sides = [false, true]
    .map((steep) => ({ steep, list: shots.filter((s) => s.steep === steep) }))
    .filter(({ list }) => list.length >= HABIT.lines)
    .map(({ steep, list }) => ({ steep, bias: mean(list.map((s) => s.off)), share: Math.abs(mean(list.map((s) => s.off))) / size(list) }))
    .filter(({ bias, share }) => Math.abs(bias) >= HABIT.off && share >= HABIT.share)
    .sort((a, b) => Math.abs(b.bias) - Math.abs(a.bias));
  if (sides.length) {
    const { steep, bias } = sides[0];
    return `Zwykle celujesz ${steep ? (bias < 0 ? "za wysoko" : "za nisko") : bias < 0 ? "za bardzo w lewo" : "za bardzo w prawo"}`;
  }
  const weak = (Object.keys(ON) as (keyof typeof ON)[]).find((kind) => {
    const own = shots.filter((_, i) => kinds[i] === kind);
    const rest = shots.filter((_, i) => kinds[i] !== kind);
    return own.length > 0 && rest.length > 0 && size(own) >= WEAK * size(rest);
  });
  return weak ? `Najwięcej tracisz na ${ON[weak]}` : "Mylisz się raz w jedną, raz w drugą stronę";
}

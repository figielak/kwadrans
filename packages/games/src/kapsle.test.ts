import { describe, expect, test } from "vitest";
import { CUP_ID } from "./turniej.ts";
import { createRng, type Rng } from "./core.ts";
import {
  AIM_SECONDS,
  arrange,
  BOUNCE,
  capBounce,
  CAP_RADIUS,
  DECELERATION,
  FULL_DRAG,
  GAP_DEGREES,
  gapAngles,
  GOALS,
  HIT_SPEED,
  islands,
  kapsle as game,
  type Layout,
  LAYOUT_ORDERS,
  MAX_FRAMES,
  MAX_SECONDS,
  MIN_DRAG,
  type Move,
  type Point,
  pointsAt,
  pointsIn,
  RING,
  RANGE_PER_POWER,
  REVEAL_SECONDS,
  RIM,
  RINGS,
  ROUNDS,
  SAMPLE_SECONDS,
  type Shot,
  shotFromDrag,
  simulate,
  START_RADII,
  startPositions,
  type State,
  START_CLEARANCE,
  STEP,
  TABLE_RADIUS,
  TARGET,
  type View,
} from "./kapsle.ts";

// Testy napisane przed implementacją. Ustalają zasady (ZASADY-GIER.md §14). Oczekiwane położenia są policzone
// ze wzorów ruchu (zasięg, prędkość² = 2 × opóźnienie × droga, odbicie × 0,85), nie odczytane z symulacji.
// Fizyka:
// - swobodny strzał przejeżdża dokładnie siła × 2,4 j., dalej przy większej sile, i trwa √(2 × droga / 80) s,
// - kapsle i krawędź odbijają z 85% prędkości zbliżania (w duecie kapsel od kapsla z 50%), składowa styczna zostaje, energia nie rośnie,
// - stojący kapsel można potrącić, także łańcuchem; równoczesne styki rozwiązuje się razem i symetrycznie,
// - luka z końcami wyrzuca kapsel, który dojeżdża do niej na zewnątrz; wyrzucony nikogo już nie potrąca, stojący nie wypada,
// - kręgi 13/25/45/60 dają 5/3/2/1, 5 wymaga 3/4 kapsla na polu, pozostałych kręgów wystarczy dotknąć, wypadnięcie to 0,
// - obrót stołu i zmiana kolejności graczy nie zmieniają wyniku; kapsle się nie przenikają, nie nakładają i zawsze stają,
// - powtórka ma klatki co 0,05 s, chwile zderzeń, najwyżej 240 klatek i kończy się na położeniach końcowych.
// Partia:
// - 2-6 graczy, 8 rund, odległości startu 72 i 82 po cztery razy, kolejność z rng, następne są tajne,
// - celowanie: jeden nieodwołalny strzał (kąt 0-359, siła 1-100), tajny do rozstrzygnięcia; pass tylko z zegara,
// - kapsle zostają tam, gdzie stanęły; na start wracają tylko te, które wypadły, a zostań nie rusza kapsla,
// - co rundę inny układ pól (tarcza, pierścień, wyspy), pierwszy i ostatni to tarcza; widać bieżący i następny, dalsze są tajne,
// - każda runda, także ósma, ma odsłonę; koniec dopiero po komplecie next,
// - stary nonce lub runda, zła faza, drugi ruch, obcy i obserwator odpadają,
// - wygrywa suma punktów, równe punkty to wspólne miejsca, remis na górze bez zwycięzcy,
// - klucz czasu zmienia tylko nonce, runda albo faza; same limity kończą partię.

const A = "ania";
const B = "bartek";
const C = "celina";
const D = "darek";
const E = "ewa";
const F = "filip";
const TWO = [A, B];
const THREE = [A, B, C];
const FOUR = [A, B, C, D];
const SIX = [A, B, C, D, E, F];
const OBSERVER = "";
const STRANGER = "ktos-obcy";

// ---------- Pomocnicy fizyki ----------

const UP = 270;
const DOWN = 90;
const RIGHT = 0;
const LEFT = 180;
/** Dopuszczalna różnica od rachunku ciągłego na jedno odbicie (ZASADY-GIER §14). */
const PER_BOUNCE = 1;

const rad = (degrees: number) => (degrees * Math.PI) / 180;
const polar = (degrees: number, distance: number): Point => [distance * Math.cos(rad(degrees)), distance * Math.sin(rad(degrees))];
const shot = (angle: number, power: number): Shot => ({ angle: ((angle % 360) + 360) % 360, power });
const length = ([x, y]: Point) => Math.hypot(x, y);
const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const angleOf = ([x, y]: Point) => ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;

/** Położenie końcowe kapsla, który miał zostać na stole. */
function rest(motion: ReturnType<typeof simulate>, seat = 0): Point {
  const at = motion.rest[seat];
  expect(at, `kapsel ${seat} został na stole`).not.toBeNull();
  return at as Point;
}

function near(actual: Point, expected: Point, tolerance: number) {
  expect(distance(actual, expected), `jest ${actual.map((v) => v.toFixed(2))}, ma być ${expected.map((v) => v.toFixed(2))}`).toBeLessThanOrEqual(tolerance);
}

/** Runda ze zwykłego układu: `n` graczy na startach w odległości `radius`. */
const table = (n: number, radius: number, shots: (Shot | null)[]) => simulate(startPositions(n, radius), shots, gapAngles(n), capBounce(n));

/** Losowa runda: różne kierunki i siły, część mocna w środek, żeby zderzeń było dużo. */
function randomShots(n: number, rng: Rng): (Shot | null)[] {
  return Array.from({ length: n }, (_, i) => {
    const kind = rng();
    if (kind < 0.1) return null;
    const angle = kind < 0.6 ? UP + (i * 360) / n + Math.floor(rng() * 21) - 10 : Math.floor(rng() * 360);
    const weakest = kind < 0.6 ? 20 : 1;
    return shot(Math.round(angle), weakest + Math.floor(rng() * (101 - weakest)));
  });
}

describe("stół", () => {
  test("stałe zgodne z zasadami", () => {
    expect([TABLE_RADIUS, CAP_RADIUS, RIM]).toEqual([100, 6, 94]);
    expect([...START_RADII]).toEqual([72, 82]);
    expect(GAP_DEGREES).toBe(36);
    expect(START_CLEARANCE).toBe(12.5);
    expect([RANGE_PER_POWER, DECELERATION, BOUNCE]).toEqual([2.4, 80, 0.85]);
    expect([2, 3, 4, 5, 6].map(capBounce)).toEqual([0.5, 0.85, 0.85, 0.85, 0.85]);
    expect(STEP).toBeCloseTo(1 / 960, 12);
    expect([FULL_DRAG, MIN_DRAG]).toEqual([0.5, 0.04]);
    expect([SAMPLE_SECONDS, MAX_FRAMES, MAX_SECONDS, HIT_SPEED]).toEqual([0.05, 240, 8, 5]);
    expect(RINGS).toEqual([
      { radius: 13, points: 5 },
      { radius: 25, points: 3 },
      { radius: 45, points: 2 },
      { radius: 60, points: 1 },
    ]);
  });

  test.each([2, 3, 4, 5, 6])("%i graczy: starty równo na okręgu od dołu, luki w połowie między nimi", (n) => {
    const starts = startPositions(n, 72);
    const gaps = gapAngles(n);
    expect(starts).toHaveLength(n);
    expect(gaps).toHaveLength(n);
    for (let i = 0; i < n; i++) {
      near(starts[i], polar(90 + (i * 360) / n, 72), 1e-9);
      near(polar(gaps[i], 1), polar(90 + ((i + 0.5) * 360) / n, 1), 1e-9);
    }
  });
});

describe("punkty za położenie", () => {
  test.each([
    [0, 5], [9.999, 5], [10, 5], [10.001, 3], [19, 3],
    [31, 3], [31.001, 2],
    [51, 2], [51.001, 1],
    [66, 1], [66.001, 0],
    [72, 0], [94, 0],
  ])("%f j. od środka daje %i", (d, points) => {
    expect(pointsAt(d)).toBe(points);
  });

  test("błąd zaokrąglenia na linii nie zabiera punktów", () => {
    // Pole 5: za linią najwyżej ćwierć średnicy kapsla. Pozostałe kręgi: wystarczy dotknąć.
    expect(pointsAt(RINGS[0].radius - CAP_RADIUS / 2 + 1e-9)).toBe(5);
    for (const { radius, points } of RINGS.slice(1)) expect(pointsAt(radius + CAP_RADIUS + 1e-9)).toBe(points);
  });
});

describe("układy pól", () => {
  const FIVE: Layout = islands(5, 0);
  test.each([
    [0, 1], [11.999, 1], [12, 3], [26.999, 3], [27, 5], [29, 5], [31, 5], [31.001, 3],
    [46, 3], [46.001, 2], [58, 2], [58.001, 1], [66, 1], [66.001, 0], [72, 0],
  ])("pierścień: %f j. od środka daje %i, w każdym kierunku", (d, points) => {
    for (const angle of [0, 90, 211]) expect(pointsIn(RING, polar(angle, d)), String(angle)).toBe(points);
  });

  test("tarcza punktuje tak samo jak odległość od środka", () => {
    for (let d = 0; d <= 94; d += 0.5) expect(pointsIn(TARGET, polar(123, d))).toBe(pointsAt(d));
  });

  test.each([[0, 5], [10, 5], [10.001, 3], [28, 3], [28.01, 0]])("wyspy: %f j. od środka wyspy daje %i", (d, points) => {
    for (const [x, y] of FIVE.centers) {
      const out = Math.hypot(x, y);
      expect(pointsIn(FIVE, [x * (1 + d / out), y * (1 + d / out)])).toBe(points);
    }
  });

  test("wysp jest mniej niż graczy (w duecie jedna), leżą 38 j. od środka na wprost luk i nie nachodzą na siebie", () => {
    for (const [n, count] of [[2, 1], [3, 2], [4, 2], [5, 3], [6, 3]]) {
      for (let first = 0; first < n; first++) {
        const { id, centers } = islands(n, first);
        expect([id, centers.length]).toEqual(["wyspy", count]);
        for (const [i, c] of centers.entries()) {
          expect(length(c)).toBeCloseTo(38, 1);
          expect(gapAngles(n).some((g) => Math.abs(((angleOf(c) - g + 540) % 360) - 180) < 0.1)).toBe(true);
          for (const other of centers.slice(i + 1)) expect(distance(c, other)).toBeGreaterThan(44);
        }
      }
    }
  });

  test("przy parzystej liczbie graczy każdy start ma tak samo daleko do najbliższej wyspy", () => {
    for (const n of [2, 4, 6]) {
      const away = startPositions(n, 72).map((p) => Math.min(...islands(n, 1).centers.map((c) => distance(p, c))));
      for (const d of away) expect(d).toBeCloseTo(away[0], 1);
    }
  });

  test("na starcie nie ma punktów w żadnym układzie", () => {
    for (let n = 2; n <= 6; n++) for (const radius of START_RADII) for (const p of startPositions(n, radius)) {
      for (const layout of [TARGET, RING, ...Array.from({ length: n }, (_, i) => islands(n, i))]) expect(pointsIn(layout, p)).toBe(0);
    }
  });

  test("kolejności: tarcza na początku i końcu, bez powtórki pod rząd, każdy układ co najmniej dwa razy", () => {
    expect(LAYOUT_ORDERS.length).toBeGreaterThan(20);
    for (const order of LAYOUT_ORDERS) {
      expect(order).toHaveLength(ROUNDS);
      expect([order[0], order.at(-1)]).toEqual(["tarcza", "tarcza"]);
      order.forEach((id, i) => expect(id).not.toBe(order[i - 1]));
      for (const id of ["tarcza", "pierscien", "wyspy"]) expect(order.filter((o) => o === id).length).toBeGreaterThanOrEqual(2);
    }
  });

  test("pole 5 w każdym układzie jest jedno na środek i to najlepsze pole", () => {
    for (const bands of Object.values(GOALS)) expect(bands.map((b) => b.points)).toEqual([...bands.map((b) => b.points)].sort((a, b) => b - a));
  });
});

describe("gest", () => {
  test("kierunek przeciągnięcia to kierunek strzału, pół boku planszy to pełna siła", () => {
    expect(shotFromDrag(0, -180, 360)).toEqual({ angle: UP, power: 100 });
    expect(shotFromDrag(0, 90, 360)).toEqual({ angle: DOWN, power: 50 });
    expect(shotFromDrag(90, 0, 360)).toEqual({ angle: RIGHT, power: 50 });
    expect(shotFromDrag(-90, 0, 360)).toEqual({ angle: LEFT, power: 50 });
    expect(shotFromDrag(36, 36, 360)?.angle).toBe(45);
  });

  test("dłuższe przeciągnięcie nie przekracza siły 100", () => {
    expect(shotFromDrag(0, -500, 360)).toEqual({ angle: UP, power: 100 });
  });

  test("za krótkie przeciągnięcie i dotknięcie nie dają strzału", () => {
    expect(shotFromDrag(0, 0, 360)).toBeNull();
    expect(shotFromDrag(15.9, 0, 400)).toBeNull();
    expect(shotFromDrag(16, 0, 400)).toEqual({ angle: RIGHT, power: 8 });
  });

  test("kąt zaokrąglony do 360 to 0", () => {
    const [x, y] = polar(359.7, 100);
    expect(shotFromDrag(x, y, 360)?.angle).toBe(0);
  });

  test("te same proporcje dają ten sam strzał na małej i dużej planszy", () => {
    for (let angle = 0; angle < 360; angle += 7) {
      const [x, y] = polar(angle, 0.3);
      expect(shotFromDrag(x * 280, y * 280, 280)).toEqual(shotFromDrag(x * 700, y * 700, 700));
      expect(shotFromDrag(x * 280, y * 280, 280)).toEqual({ angle, power: 60 });
    }
  });
});

describe("swobodny strzał", () => {
  test("przejeżdża dokładnie siła × 2,4 j. i każda większa siła niesie dalej", () => {
    let previous = 0;
    for (let power = 1; power <= 75; power++) {
      const motion = simulate([[0, 90]], [shot(UP, power)], []);
      const travelled = distance(rest(motion), [0, 90]);
      expect(travelled).toBeCloseTo(power * 2.4, 5);
      expect(travelled).toBeGreaterThan(previous);
      previous = travelled;
    }
  });

  test.each([0, 37, 90, 145, 180, 233, 270, 359])("kąt %i wyznacza kierunek", (angle) => {
    near(rest(simulate([[0, 0]], [shot(angle, 25)], [])), polar(angle, 60), 1e-5);
  });

  test("trwa √(2 × droga / opóźnienie)", () => {
    for (const power of [1, 30, 75]) {
      const { seconds } = simulate([[0, 90]], [shot(UP, power)], []);
      expect(Math.abs(seconds - Math.sqrt((2 * power * 2.4) / 80))).toBeLessThanOrEqual(2 / 960);
    }
  });

  test("bez strzału nic się nie rusza", () => {
    const starts = startPositions(4, 72);
    const motion = simulate(starts, [null, null, null, null], gapAngles(4));
    expect(motion.rest).toEqual(starts);
    expect(motion.seconds).toBe(0);
    expect(motion.hits).toEqual([]);
    expect(motion.exits).toEqual([null, null, null, null]);
  });
});

describe("zderzenia", () => {
  test("czołowe w stojący kapsel: cel przejmuje 92,5% prędkości, strzelający 7,5%", () => {
    // Do styku 40 − 12 = 28 j., z 60 j. zostaje 32.
    const motion = simulate([[0, 40], [0, 0]], [shot(UP, 25), null], []);
    near(rest(motion, 1), [0, -32 * 0.925 ** 2], PER_BOUNCE);
    near(rest(motion, 0), [0, 12 - 32 * 0.075 ** 2], PER_BOUNCE);
    expect(motion.hits[0]).toMatchObject({ a: 0, b: 1 });
  });

  test("bokiem: cel jedzie wzdłuż linii środków, strzelający zachowuje składową styczną", () => {
    // Przesunięcie 6 j. przy średnicy 12: linia środków odchylona o 30 stopni.
    const toContact = 60 - 12 * Math.cos(rad(30));
    const left = 50 * 2.4 - toContact;
    const motion = simulate([[0, 60], [6, 0]], [shot(UP, 50), null], []);
    const push = Math.cos(rad(30)) * 0.925;
    near(rest(motion, 1), [6 + left * push ** 2 * Math.sin(rad(30)), -left * push ** 2 * Math.cos(rad(30))], PER_BOUNCE);
    // Prędkość strzelającego po styku, w ułamkach prędkości przed nim: v − push · n.
    const after: Point = [-push * Math.sin(rad(30)), -1 + push * Math.cos(rad(30))];
    const speed = length(after);
    const contact: Point = [0, 60 - toContact];
    near(rest(motion, 0), [contact[0] + left * speed * after[0], contact[1] + left * speed * after[1]], PER_BOUNCE);
  });

  test("łańcuch: potrącony kapsel potrąca następny", () => {
    // 28 j. do pierwszego styku, potem środkowy ma 28 j. do trzeciego.
    const motion = simulate([[0, 60], [0, 20], [0, -20]], [shot(UP, 50), null, null], []);
    const middle = (120 - 28) * 0.925 ** 2 - 28;
    near(rest(motion, 2), [0, -20 - middle * 0.925 ** 2], 2 * PER_BOUNCE);
    near(rest(motion, 1), [0, -8 - middle * 0.075 ** 2], 2 * PER_BOUNCE);
    expect(motion.hits.map(({ a, b }) => [a, b])).toEqual([[0, 1], [1, 2]]);
    expect(motion.hits[0].t).toBeLessThan(motion.hits[1].t);
  });

  test("jeden kapsel w dwa naraz: oba odskakują tak samo, a strzelający lekko się cofa", () => {
    // Wspólny układ dla dwóch styków: impuls = 1,85 · cos / (1 + 2 cos²) prędkości strzelającego.
    const cos = Math.sqrt(144 - 6.5 ** 2) / 12;
    const sin = 6.5 / 12;
    const push = (1.85 * cos) / (1 + 2 * cos ** 2);
    const left = 30 * 2.4 - (50 - 12 * cos);
    const motion = simulate([[0, 50], [-6.5, 0], [6.5, 0]], [shot(UP, 30), null, null], []);
    near(rest(motion, 1), [-6.5 - left * push ** 2 * sin, -left * push ** 2 * cos], PER_BOUNCE);
    near(rest(motion, 2), [6.5 + left * push ** 2 * sin, -left * push ** 2 * cos], PER_BOUNCE);
    near(rest(motion, 0), [0, 12 * cos + left * (2 * push * cos - 1) ** 2], PER_BOUNCE);
    expect(rest(motion, 1)[1]).toBeCloseTo(rest(motion, 2)[1], 3);
  });

  test("dwa kapsle naraz w stojący między nimi: środkowy zostaje, boczne się odbijają", () => {
    const motion = simulate([[-50, 0], [0, 0], [50, 0]], [shot(RIGHT, 30), null, shot(LEFT, 30)], []);
    const back = 12 + (72 - 38) * 0.85 ** 2;
    near(rest(motion, 1), [0, 0], 0.01);
    near(rest(motion, 0), [-back, 0], PER_BOUNCE);
    near(rest(motion, 2), [back, 0], PER_BOUNCE);
  });

  test("dwa lustrzane strzały zostawiają lustrzany układ", () => {
    const motion = simulate([[-40, 60], [40, 60]], [shot(300, 45), shot(240, 45)], []);
    const [a, b] = [rest(motion, 0), rest(motion, 1)];
    expect(motion.hits.length).toBeGreaterThan(0);
    near(a, [-b[0], b[1]], 0.001);
  });

  test("sześć strzałów w środek naraz: wszyscy odbijają się równo", () => {
    // Styk sąsiadów wypada 12 j. od środka; z 72 j. zostaje 12 i każdy wraca z 85% prędkości.
    const motion = table(6, 72, Array.from({ length: 6 }, (_, i) => shot(UP + i * 60, 30)));
    for (let seat = 0; seat < 6; seat++) near(rest(motion, seat), polar(90 + seat * 60, 12 + 12 * 0.85 ** 2), PER_BOUNCE);
    const radii = motion.rest.map((at) => length(at as Point));
    expect(Math.max(...radii) - Math.min(...radii)).toBeLessThan(0.001);
  });

  test.each([25, 60, 100])("siła %i: przejazd tuż obok nie dotyka, minimalnie bliżej dotyka", (power) => {
    const from = 40;
    const miss = simulate([[12.05, from], [0, 0]], [shot(UP, power), null], []);
    expect(miss.hits).toEqual([]);
    expect(rest(miss, 1)).toEqual([0, 0]);
    expect(rest(simulate([[11.95, from], [0, 0]], [shot(UP, power), null], []), 1)).not.toEqual([0, 0]);
  });

  test("najszybszy strzał nie przeskakuje kapsla", () => {
    for (let offset = -11; offset <= 11; offset++) {
      const motion = simulate([[offset, 20], [0, 0]], [shot(UP, 100), null], []);
      expect(distance(rest(motion, 1), [0, 0]), `przesunięcie ${offset}`).toBeGreaterThan(1);
    }
  });
});

describe("krawędź i luki", () => {
  test("prosto w krawędź: wraca z 85% prędkości", () => {
    const motion = simulate([[0, 72]], [shot(DOWN, 63)], []);
    near(rest(motion), [0, 94 - (63 * 2.4 - 22) * 0.85 ** 2], PER_BOUNCE);
    expect(motion.exits).toEqual([null]);
  });

  test("skośnie w krawędź: odbija się tylko składowa w stronę krawędzi", () => {
    const x = Math.sqrt(94 ** 2 - 50 ** 2);
    const normal: Point = [x / 94, 50 / 94];
    const after: Point = [1 - 1.85 * normal[0] * normal[0], -1.85 * normal[0] * normal[1]];
    const left = 50 * 2.4 - x;
    const speed = length(after);
    near(rest(simulate([[0, 50]], [shot(RIGHT, 50)], [])), [x + left * speed * after[0], 50 + left * speed * after[1]], PER_BOUNCE);
  });

  test("koniec luki to jeszcze luka, stopień dalej już krawędź", () => {
    for (const angle of [0, 17, 18, 342, 343]) {
      const motion = simulate([[0, 0]], [shot(angle, 60)], [0]);
      expect(motion.rest, `kąt ${angle}`).toEqual([null]);
      expect(motion.exits[0]).not.toBeNull();
      near(motion.exits[0]!.at, polar(angle, 94), 0.05);
    }
    for (const angle of [19, 341, 180]) {
      const motion = simulate([[0, 0]], [shot(angle, 60)], [0]);
      expect(motion.exits, `kąt ${angle}`).toEqual([null]);
      near(rest(motion), polar(angle, 94 - (60 * 2.4 - 94) * 0.85 ** 2), PER_BOUNCE);
    }
  });

  test("chwila wypadnięcia to dojazd do 94 j.", () => {
    // Droga 94 = v·t − 40·t², v = √(160 × 240).
    const v = Math.sqrt(160 * 240);
    const t = (v - Math.sqrt(v ** 2 - 160 * 94)) / 80;
    const motion = simulate([[0, 0]], [shot(RIGHT, 100)], [0]);
    expect(Math.abs(motion.exits[0]!.t - t)).toBeLessThanOrEqual(2 / 960);
  });

  test("zatrzymanie przed luką nie wyrzuca", () => {
    const motion = simulate([[0, 0]], [shot(RIGHT, 39)], [0]);
    near(rest(motion), [93.6, 0], 1e-5);
  });

  test("kapsel stojący w luce nie wypada, ruszony na zewnątrz wypada od razu", () => {
    expect(simulate([[94, 0]], [null], [0]).rest).toEqual([[94, 0]]);
    expect(simulate([[94, 0]], [shot(RIGHT, 10)], [0]).rest).toEqual([null]);
    expect(simulate([[94, 0]], [shot(LEFT, 10)], [0]).exits).toEqual([null]);
  });

  test("wyrzucony kapsel nikogo już nie potrąca", () => {
    const motion = simulate([[60, 0], [20, 0]], [shot(RIGHT, 100), shot(RIGHT, 80)], [0]);
    expect(motion.rest).toEqual([null, null]);
    expect(motion.hits).toEqual([]);
    expect(motion.exits[0]!.t).toBeLessThan(motion.exits[1]!.t);
  });

  test("potrącony kapsel też może wypaść", () => {
    const motion = simulate([[0, 0], [50, 0]], [shot(RIGHT, 80), null], [0]);
    expect(motion.rest[1]).toBeNull();
    expect(motion.hits[0].t).toBeLessThan(motion.exits[1]!.t);
  });
});

describe("symulacja", () => {
  const FIXTURES = Array.from({ length: 200 }, (_, seed) => {
    const rng = createRng(seed + 1);
    const n = 2 + (seed % 5);
    const from = startPositions(n, START_RADII[seed % 2]);
    const shots = randomShots(n, rng);
    return { seed, n, from, shots, motion: simulate(from, shots, gapAngles(n)) };
  });

  test("fixture’y mają zderzenia i wypadnięcia, więc testy niżej coś sprawdzają", () => {
    expect(FIXTURES.filter(({ motion }) => motion.hits.length > 1).length).toBeGreaterThan(50);
    expect(FIXTURES.filter(({ motion }) => motion.exits.some(Boolean)).length).toBeGreaterThan(20);
  });

  test("zawsze staje, liczby są skończone, nikt nie leży poza stołem", () => {
    for (const { seed, motion } of FIXTURES) {
      expect(motion.seconds, `seed ${seed}`).toBeLessThan(6.1);
      expect(JSON.parse(JSON.stringify(motion)), `seed ${seed}`).toEqual(motion);
      motion.rest.forEach((at, seat) => {
        expect(at === null, `seed ${seed}: kapsel ${seat}`).toBe(motion.exits[seat] !== null);
        if (at) expect(length(at), `seed ${seed}: kapsel ${seat}`).toBeLessThanOrEqual(RIM + 1e-6);
      });
    }
  });

  test("kapsle nie nachodzą na siebie ani w ruchu, ani na końcu", () => {
    for (const { seed, motion } of FIXTURES) {
      for (const at of [...motion.frames.map((f) => f.at), motion.rest]) {
        for (let i = 0; i < at.length; i++) {
          for (let j = i + 1; j < at.length; j++) {
            const [p, q] = [at[i], at[j]];
            if (p && q) expect(distance(p, q), `seed ${seed}: ${i}-${j}`).toBeGreaterThan(2 * CAP_RADIUS - 0.1);
          }
        }
      }
    }
  });

  test("zderzenia nie dodają energii", () => {
    // Średnia prędkość między klatkami nie przekracza chwilowej, więc suma kwadratów nie może przebić startu.
    for (const { seed, shots, motion } of FIXTURES) {
      const initial = shots.reduce((sum, s) => sum + (s ? 2 * 80 * s.power * 2.4 : 0), 0);
      const regular = motion.frames.filter((f) => Math.abs(f.t / 0.05 - Math.round(f.t / 0.05)) < 1e-6);
      for (let k = 1; k < regular.length; k++) {
        const dt = regular[k].t - regular[k - 1].t;
        const energy = regular[k].at.reduce((sum, at, seat) => {
          const before = regular[k - 1].at[seat];
          return at && before ? sum + (distance(at, before) / dt) ** 2 : sum;
        }, 0);
        expect(energy, `seed ${seed}, klatka ${k}`).toBeLessThanOrEqual(initial * 1.02 + 10);
      }
    }
  });

  test("te same dane dają identyczny wynik i nie są zmieniane", () => {
    for (const { n, from, shots, motion } of FIXTURES.slice(0, 40)) {
      expect(simulate(deepFreeze(structuredClone(from)), deepFreeze(structuredClone(shots)), deepFreeze(gapAngles(n)))).toEqual(motion);
    }
  });

  test("kolejność graczy nie zmienia ruchu", () => {
    for (const { seed, n, from, shots, motion } of FIXTURES) {
      const back = simulate([...from].reverse(), [...shots].reverse(), gapAngles(n));
      motion.rest.forEach((at, seat) => {
        const other = back.rest[n - 1 - seat];
        expect(other === null, `seed ${seed}`).toBe(at === null);
        if (at && other) near(other, at, 0.05);
      });
    }
  });

  test("obrót stołu o jedno miejsce obraca cały wynik", () => {
    for (const { seed, n, shots, motion } of FIXTURES) {
      if (360 % n) continue;
      const turn = 360 / n;
      const from = startPositions(n, START_RADII[seed % 2]);
      const moved = shots.map((_, seat) => shots[(seat + n - 1) % n]).map((s) => s && shot(s.angle + turn, s.power));
      const turned = simulate(from, moved, gapAngles(n));
      motion.rest.forEach((at, seat) => {
        const other = turned.rest[(seat + 1) % n];
        expect(other === null, `seed ${seed}`).toBe(at === null);
        if (at && other) near(other, polar(angleOf(at) + turn, length(at)), 0.05);
      });
    }
  });

  test("powtórka: klatka co 0,05 s, najwyżej 240, pierwsza to start, ostatnia to koniec", () => {
    for (const { seed, from, motion } of FIXTURES) {
      const { frames, seconds } = motion;
      expect(frames.length, `seed ${seed}`).toBeLessThanOrEqual(MAX_FRAMES);
      expect(frames[0].t).toBe(0);
      frames[0].at.forEach((at, seat) => near(at as Point, from[seat], 0.01));
      for (let k = 1; k < frames.length; k++) expect(frames[k].t).toBeGreaterThan(frames[k - 1].t);
      for (let t = 0.05; t < seconds; t += 0.05) expect(frames.some((f) => Math.abs(f.t - t) < 0.001), `seed ${seed}, ${t.toFixed(2)} s`).toBe(true);
      const last = frames[frames.length - 1];
      expect(Math.abs(last.t - seconds)).toBeLessThan(0.001);
      last.at.forEach((at, seat) => {
        const end = motion.rest[seat];
        if (end === null) expect(at).toBeNull();
        else near(at as Point, end, 0.01);
      });
    }
  });

  test("powtórka zachowuje ostre zakręty: ma klatkę przy krawędzi i w chwili potrącenia", () => {
    const bank = simulate([[0, 72]], [shot(DOWN, 63)], []);
    expect(Math.max(...bank.frames.map((f) => length(f.at[0] as Point)))).toBeGreaterThan(93.7);
    const hit = simulate([[0, 40], [0, 0]], [shot(UP, 25), null], []);
    expect(hit.frames.some((f) => Math.abs(f.t - hit.hits[0].t) < 0.001)).toBe(true);
  });
});

describe("przykłady z zasad", () => {
  const points = (motion: ReturnType<typeof simulate>) => motion.rest.map((at) => (at ? pointsAt(length(at)) : 0));

  test("prosto: siła 30 staje na środku, 34 jeszcze daje 5, 35 już 3", () => {
    expect(points(table(2, 72, [shot(UP, 30), null]))).toEqual([5, 0]);
    expect(points(table(2, 72, [shot(UP, 34), null]))).toEqual([5, 0]);
    expect(points(table(2, 72, [shot(UP, 35), null]))).toEqual([3, 0]);
  });

  test("samo dotknięcie pola 5 daje 3 punkty", () => {
    const motion = table(2, 72, [shot(UP, 23), null]);
    expect(length(rest(motion))).toBeCloseTo(16.8, 5);
    expect(points(motion)).toEqual([3, 0]);
  });

  test("od krawędzi: siła 63 za siebie wraca na środek", () => {
    const motion = table(2, 72, [shot(DOWN, 63), null]);
    expect(length(rest(motion))).toBeLessThanOrEqual(2);
    expect(points(motion)).toEqual([5, 0]);
  });

  test("czołowo: dwa równe strzały w środek w duecie dają po 5", () => {
    const motion = table(2, 72, [shot(UP, 30), shot(DOWN, 30)]);
    near(rest(motion, 0), [0, 6 + 6 * 0.5 ** 2], PER_BOUNCE);
    expect(points(motion)).toEqual([5, 5]);
  });

  test("w duecie słabsze odbicie dotyczy kapsli, nie krawędzi, i działa w partii", () => {
    const shots = { [A]: shot(UP, 60), [B]: shot(DOWN, 60) };
    const s = round(fixed(TWO), shots);
    expect(view(s, A).replay!.frames).toEqual(table(2, 72, [shots[A], shots[B]]).frames);
    // Styk 6 j. od środka, z 144 j. zostaje 78 i każdy wraca z połową prędkości.
    near(view(s, A).replay!.frames.at(-1)!.at[0] as Point, [0, 6 + 78 * 0.5 ** 2], PER_BOUNCE);
    near(rest(table(2, 72, [shot(DOWN, 63), null])), [0, 94 - (63 * 2.4 - 22) * 0.85 ** 2], PER_BOUNCE);
  });

  test("wybicie: mocny strzał z boku wyrzuca kapsel jadący do środka", () => {
    const motion = table(4, 72, [shot(246, 97), shot(RIGHT, 30), null, null]);
    expect(motion.exits.map(Boolean)).toEqual([false, true, false, false]);
    expect(Math.abs(motion.hits[0].t - 0.4)).toBeLessThan(0.05);
    expect(Math.abs(angleOf(motion.exits[1]!.at) - 225)).toBeLessThanOrEqual(10);
    expect(points(motion)).toEqual([5, 0, 0, 0]);
  });
});

// ---------- Pomocnicy partii ----------

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

/** Każdy stan w testach jest zamrożony: mutacja w applyMove kończy test błędem. */
const start = (players: string[] = THREE, seed = 1): State => deepFreeze(game.setup(players, createRng(seed)));
const SCHEDULE = [72, 82, 72, 82, 72, 82, 72, 82];
/** Partia z ustalonymi odległościami startu, zaczyna od 72. */
/** Ustalone odległości i sama tarcza, chyba że test podaje układy. */
const fixed = (players: string[], layouts?: Layout[]): State => deepFreeze(arrange(start(players), SCHEDULE, layouts));

const CLIENT = { source: "client" } as const;
const TIMEOUT = { source: "timeout" } as const;

function send(s: State, player: string, move: Move, context: typeof CLIENT | typeof TIMEOUT = CLIENT): State {
  expect(game.validateMove(s, player, move, context), `${player}: ${JSON.stringify(move)}`).toBe(true);
  return deepFreeze(game.applyMove(s, player, move, createRng(1)));
}
const rejects = (s: State, player: string, move: unknown, context?: typeof CLIENT | typeof TIMEOUT) =>
  expect(game.validateMove(s, player, move as Move, context), JSON.stringify(move)).toBe(false);

const stamp = (s: State) => ({ nonce: s.nonce, round: s.round });
const shoot = (s: State, angle = 270, power = 30): Move => ({ type: "shoot", angle, power, ...stamp(s) });
const pass = (s: State): Move => ({ type: "pass", ...stamp(s) });
const stay = (s: State): Move => ({ type: "stay", ...stamp(s) });
const next = (s: State): Move => ({ type: "next", ...stamp(s) });
const view = (s: State, player: string) => game.playerView(s, player) as View;

/** Runda: podane osoby strzelają, reszcie kończy się czas. */
function round(s: State, shots: Record<string, Shot>, order = s.players): State {
  return order.reduce((acc, p) => (shots[p] ? send(acc, p, shoot(acc, shots[p].angle, shots[p].power)) : send(acc, p, pass(acc), TIMEOUT)), s);
}
const allNext = (s: State) => s.players.reduce((acc, p) => send(acc, p, next(acc)), s);

const at = (s: State, player: string): Point => view(s, player).positions[s.players.indexOf(player)];

/** Samotny strzał w środek z dowolnego miejsca: 5 punktów, gdy droga jest wolna. */
const bull = (s: State, player: string): Shot => shot(Math.round(angleOf(at(s, player))) + 180, Math.round(length(at(s, player)) / 2.4));

/** Pełna partia, w której w kolejnych rundach punktuje jedna wskazana osoba (null: nikt). */
function match(players: string[], scorers: (string | null)[]): State {
  // Kapsle zostają na polu 5, więc przed każdą rundą test odstawia wszystkich na starty.
  const reset = (s: State) => deepFreeze({ ...s, positions: startPositions(players.length, 72) });
  return scorers.reduce<State>((acc, scorer) => {
    const s = reset(acc);
    return allNext(round(s, scorer ? { [scorer]: bull(s, scorer) } : {}));
  }, fixed(players));
}
/** W duecie: strzał ze startu prosto w lukę po prawej. */
const fall = (s: State, player: string): Shot => {
  const [x, y] = at(s, player);
  return shot(Math.round(angleOf([94 - x, -y])), 100);
};
const eight = (player: string | null) => Array.from({ length: 8 }, () => player);

function timeoutAll(s: State, onEach: (s: State) => void = () => {}): State {
  let acc = s;
  for (let steps = 0; game.waitingFor(acc).length; steps++) {
    if (steps > 200) throw new Error("partia się nie kończy");
    const player = game.waitingFor(acc)[0];
    acc = send(acc, player, game.timeoutMove!(acc, player, createRng(steps)), TIMEOUT);
    onEach(acc);
  }
  return acc;
}

describe("definicja i setup", () => {
  test("2-6 graczy, bez trybów, rekordu i podglądu", () => {
    expect([game.id, game.name]).toEqual(["kapsle", "Kapsle"]);
    expect([game.minPlayers, game.maxPlayers]).toEqual([2, 6]);
    expect([game.modes, game.record, game.live]).toEqual([undefined, undefined, undefined]);
    expect([ROUNDS, AIM_SECONDS, REVEAL_SECONDS]).toEqual([8, 25, 10]);
  });

  test.each([2, 3, 4, 5, 6])("%i graczy: świeża partia czeka na strzały wszystkich", (n) => {
    const players = SIX.slice(0, n);
    const s = start(players);
    expect(s.players).toEqual(players);
    expect([s.phase, s.round]).toEqual(["aim", 1]);
    expect(game.waitingFor(s)).toEqual(players);
    expect(game.isOver(s)).toBeNull();
    const v = view(s, A);
    expect(v.score).toEqual(Object.fromEntries(players.map((p) => [p, 0])));
    expect([v.rounds, v.ready, v.replay, v.myShot]).toEqual([[], [], null, null]);
  });

  const schedule = (seed: number) => {
    const seen: number[] = [];
    let s = start(TWO, seed);
    while (s.phase !== "over") {
      // A co rundę wypada przez lukę, więc co rundę wraca na start.
      if (s.phase === "aim") seen.push(Math.round(length(at(s, A))));
      s = s.phase === "aim" ? round(s, { [A]: fall(s, A) }) : allNext(s);
    }
    return seen;
  };

  test("każda odległość startu wypada w czterech rundach, kolejność zależy od ziarna", () => {
    const orders = Array.from({ length: 10 }, (_, i) => schedule(i + 1));
    for (const order of orders) expect([...order].sort()).toEqual([72, 72, 72, 72, 82, 82, 82, 82]);
    expect(new Set(orders.map(String)).size).toBeGreaterThan(1);
    expect(schedule(5)).toEqual(schedule(5));
  });

  test("układy pól z rng: tylko dozwolone kolejności, różne w różnych partiach, wyspy pasują do liczby graczy", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      const { layouts } = start(FOUR, seed);
      const order = layouts.map((l) => l.id);
      expect(LAYOUT_ORDERS).toContainEqual(order);
      seen.add(String(order));
      for (const l of layouts) expect(l.centers).toHaveLength(l.id === "wyspy" ? 2 : 1);
    }
    expect(seen.size).toBeGreaterThan(5);
  });

  test("nonce z rng: to samo ziarno to samo, rewanż ma inny", () => {
    expect(start(TWO, 5)).toEqual(start(TWO, 5));
    expect(new Set(Array.from({ length: 10 }, (_, i) => start(TWO, i + 1).nonce)).size).toBe(10);
  });
});

describe("walidacja", () => {
  test("wartości brzegowe strzału przechodzą, sąsiednie nie", () => {
    const s = start();
    for (const angle of [0, 359]) expect(game.validateMove(s, A, shoot(s, angle, 50))).toBe(true);
    for (const power of [1, 100]) expect(game.validateMove(s, A, shoot(s, 90, power))).toBe(true);
    for (const angle of [-1, 360, 1.5, NaN, Infinity, "90", null, undefined]) rejects(s, A, { ...shoot(s), angle });
    for (const power of [0, 101, -5, 50.5, NaN, Infinity, "50", null, undefined]) rejects(s, A, { ...shoot(s), power });
  });

  test("moveSchema odrzuca śmieci z sieci", () => {
    const s = start();
    for (const junk of [null, undefined, 5, "shoot", [], {}, { type: "shoot" }, { ...shoot(s), type: "strzal" }, { type: "next" }, { type: "next", nonce: "1", round: 1 }]) {
      expect(game.moveSchema.safeParse(junk).success, JSON.stringify(junk)).toBe(false);
      rejects(s, A, junk);
    }
  });

  test("obcy i obserwator odpadają w każdej fazie", () => {
    const s = start();
    const r = round(s, {});
    for (const player of [STRANGER, OBSERVER]) {
      rejects(s, player, shoot(s));
      rejects(s, player, pass(s), TIMEOUT);
      rejects(r, player, next(r));
    }
  });

  test("stary nonce i inna runda odpadają", () => {
    const s = start();
    rejects(s, A, { ...shoot(s), nonce: (s.nonce + 1) % 2 ** 32 });
    for (const wrong of [0, 2, 9]) rejects(s, A, { ...shoot(s), round: wrong });
    const two = allNext(round(s, {}));
    rejects(two, A, shoot(s));
    const r = round(two, {});
    rejects(r, A, { ...next(r), round: 1 });
  });

  test("ruch w złej fazie odpada", () => {
    const s = start();
    rejects(s, A, next(s));
    const r = round(s, {});
    rejects(r, A, shoot(r));
    rejects(r, A, pass(r), TIMEOUT);
  });

  test("zatwierdzenie jest nieodwołalne: drugi strzał, pass i drugie next odpadają", () => {
    const s = start();
    const a = send(s, A, shoot(s));
    rejects(a, A, shoot(a, 90, 10));
    rejects(a, A, pass(a), TIMEOUT);
    const skipped = send(s, A, pass(s), TIMEOUT);
    rejects(skipped, A, shoot(skipped));
    const r = round(s, {});
    const n = send(r, A, next(r));
    rejects(n, A, next(n));
  });

  test("pass tylko z zegara, pole source z klienta nic nie daje", () => {
    const s = start();
    expect(game.validateMove(s, A, pass(s), TIMEOUT)).toBe(true);
    rejects(s, A, pass(s));
    rejects(s, A, pass(s), CLIENT);
    rejects(s, A, { ...pass(s), source: "timeout" }, CLIENT);
    rejects(s, A, { ...pass(s), context: TIMEOUT });
  });

  test("zostań: ruch gracza w celowaniu, nieodwołalny jak strzał", () => {
    const s = start();
    expect(game.validateMove(s, A, stay(s))).toBe(true);
    for (const player of [STRANGER, OBSERVER]) rejects(s, player, stay(s));
    rejects(s, A, { ...stay(s), nonce: (s.nonce + 1) % 2 ** 32 });
    rejects(s, A, { ...stay(s), round: 2 });
    const a = send(s, A, stay(s));
    rejects(a, A, shoot(a));
    rejects(a, A, stay(a));
    rejects(send(s, A, shoot(s)), A, stay(s));
    const r = round(s, {});
    rejects(r, A, stay(r));
  });

  test("po końcu żaden ruch nie przechodzi", () => {
    const end = match(TWO, eight(null));
    expect(end.phase).toBe("over");
    for (const player of TWO) {
      rejects(end, player, shoot(end));
      rejects(end, player, next(end));
      rejects(end, player, pass(end), TIMEOUT);
    }
  });
});

describe("runda", () => {
  test("czeka na wszystkich i rozstrzyga się raz, przy ostatnim strzale", () => {
    let s = fixed(THREE);
    s = send(s, B, shoot(s, 0, 1));
    expect([s.phase, game.waitingFor(s)]).toEqual(["aim", [A, C]]);
    s = send(s, C, pass(s), TIMEOUT);
    expect(game.waitingFor(s)).toEqual([A]);
    expect(view(s, A).rounds).toEqual([]);
    s = send(s, A, shoot(s));
    expect([s.phase, s.round, game.waitingFor(s)]).toEqual(["reveal", 1, THREE]);
    expect(view(s, A).rounds).toEqual([{ [A]: 5, [B]: 0, [C]: 0 }]);
    expect(view(s, A).score).toEqual({ [A]: 5, [B]: 0, [C]: 0 });
  });

  test("wynik rundy to wynik symulacji z układu tej rundy", () => {
    const shots: Record<string, Shot> = { [A]: shot(246, 97), [B]: shot(0, 30) };
    const s = round(fixed(FOUR), shots);
    const motion = table(4, 72, [shots[A], shots[B], null, null]);
    const { replay } = view(s, OBSERVER);
    expect(replay?.shots).toEqual({ [A]: shots[A], [B]: shots[B], [C]: null, [D]: null });
    expect([replay?.frames, replay?.hits, replay?.exits]).toEqual([motion.frames, motion.hits, motion.exits]);
    expect(view(s, OBSERVER).rounds).toEqual([{ [A]: 5, [B]: 0, [C]: 0, [D]: 0 }]);
  });

  test("kolejność wiadomości nie zmienia wyniku", () => {
    const rng = createRng(8);
    for (let i = 0; i < 10; i++) {
      const picked = randomShots(6, rng);
      const shots = Object.fromEntries(SIX.flatMap((p, seat) => (picked[seat] ? [[p, picked[seat]]] : []))) as Record<string, Shot>;
      const s = fixed(SIX);
      const forward = round(s, shots);
      for (const order of [[...SIX].reverse(), [C, F, A, E, B, D]]) expect(view(round(s, shots, order), OBSERVER)).toEqual(view(forward, OBSERVER));
    }
  });

  test("id graczy nie wpływają na wynik, tylko miejsca", () => {
    const other = ["zenon", "1", "ola", "Ala"];
    const shots = [shot(262, 80), shot(5, 41), shot(90, 60), shot(177, 33)];
    const gained = (players: string[]) => {
      const s = round(fixed(players), Object.fromEntries(players.map((p, i) => [p, shots[i]])));
      return players.map((p) => view(s, OBSERVER).score[p]);
    };
    expect(gained(other)).toEqual(gained(FOUR));
  });

  test("nieruszony kapsel ma 0, potrącony punktuje bez własnego strzału", () => {
    expect(view(round(fixed(TWO), {}), A).score).toEqual({ [A]: 0, [B]: 0 });
    // A przez środek w stojący kapsel B; B odbija się od krawędzi za sobą i wraca w stronę tarczy.
    const s = round(fixed(TWO), { [A]: shot(270, 100) });
    const at = view(s, A).replay!.frames.at(-1)!.at;
    for (const [seat, p] of TWO.entries()) expect(view(s, A).score[p]).toBe(pointsAt(length(at[seat] as Point)));
    // Przypadek z punktami bez strzału: czterech graczy, ktoś trafia w stojącego tak, że ten wjeżdża na tarczę.
    const rng = createRng(3);
    let pushed = 0;
    for (let i = 0; i < 300 && !pushed; i++) {
      const shots = Object.fromEntries([A, C, D].map((p, k) => [p, shot(Math.floor(rng() * 360), 60 + Math.floor(rng() * 40) + k)]).map(([p, v]) => [p, { ...(v as Shot), power: Math.min(100, (v as Shot).power) }]));
      pushed = view(round(fixed(FOUR), shots), A).score[B];
    }
    expect(pushed).toBeGreaterThan(0);
  });

  test("odsłona czeka na wszystkich, potem wszyscy zostają tam, gdzie stanęli, także na polu 5", () => {
    let s = round(fixed(THREE), { [A]: shot(270, 30) });
    s = send(s, B, next(s));
    expect([s.phase, game.waitingFor(s), view(s, A).ready]).toEqual(["reveal", [A, C], [B]]);
    s = send(send(s, C, next(s)), A, next(s));
    expect([s.phase, s.round, game.waitingFor(s)]).toEqual(["aim", 2, THREE]);
    expect(view(s, A)).toMatchObject({ ready: [], replay: null, myShot: null, score: { [A]: 5, [B]: 0, [C]: 0 } });
    near(at(s, A), [0, 0], 1e-5);
    for (const [i, p] of [[1, B], [2, C]] as const) near(at(s, p), startPositions(3, 72)[i], 1e-9);
    s = round(s, { [A]: shot(270, 30) });
    near(view(s, A).replay!.frames[0].at[0] as Point, [0, 0], 0.01);
    expect(view(s, A).rounds).toHaveLength(2);
  });
});

describe("kapsle zostają na stole", () => {
  test("druga runda zaczyna się dokładnie tam, gdzie kapsel stanął; zostań punktuje za to miejsce", () => {
    // 72 − 22 × 2,4 = 19,2 j. od środka: 3 punkty.
    let s = allNext(round(fixed(TWO), { [A]: shot(UP, 22) }));
    near(at(s, A), [0, 19.2], 1e-5);
    const before = at(s, A);
    s = send(send(s, A, stay(s)), B, stay(s));
    expect(view(s, A).rounds).toEqual([{ [A]: 3, [B]: 0 }, { [A]: 3, [B]: 0 }]);
    expect(view(s, A).replay?.shots).toEqual({ [A]: null, [B]: null });
    s = allNext(s);
    expect(at(s, A)).toEqual(before);
    // Strzał liczy się od nowego miejsca: 19,2 − 8 × 2,4 = 0.
    s = round(s, { [A]: shot(UP, 8) });
    expect(view(s, A).score[A]).toBe(11);
  });

  test("w trakcie odsłony położenia to nadal układ sprzed strzałów", () => {
    const s = fixed(THREE);
    expect(view(round(s, { [A]: shot(UP, 22) }), B).positions).toEqual(view(s, B).positions);
  });

  test("wypadnięty kapsel wraca na start następnej rundy, potrącający zostaje", () => {
    const s = allNext(round(fixed(FOUR), { [A]: shot(UP, 22), [B]: shot(DOWN, 100) }));
    near(at(s, A), [0, 19.2], 1e-5);
    near(at(s, B), startPositions(4, 82)[1], 1e-9);
  });

  test("zajęty start: wracający staje obok, na tym samym okręgu, bez nakładania", () => {
    // B stoi dokładnie na starcie A, a A wypada przez lukę po prawej.
    const base = fixed(TWO);
    const s = deepFreeze({ ...base, positions: [[60, 0], [0, 82]] as Point[] });
    const after = allNext(round(s, { [A]: shot(RIGHT, 100) }));
    expect(at(after, B)).toEqual([0, 82]);
    expect(length(at(after, A))).toBeCloseTo(82, 6);
    // Przy 82 j. przesunięcie o 9 stopni daje 12,87 j., a o 6 stopni tylko 8,58 j.
    near(at(after, A), polar(99, 82), 1e-6);
  });

  test("runda punktuje według swojego układu: to samo miejsce daje co rundę co innego", () => {
    // 72 − 18 × 2,4 = 28,8 j. od środka: tarcza 3, pierścień 5. Wyspa w duecie leży z boku, 47,7 j. dalej.
    const side = islands(2, 0);
    let s = allNext(round(fixed(TWO, [TARGET, RING, side, RING, TARGET, RING, side, TARGET]), { [A]: shot(UP, 18) }));
    for (let i = 0; i < 2; i++) {
      s = send(send(s, A, stay(s)), B, stay(s));
      if (!i) s = allNext(s);
    }
    expect(view(s, A).rounds.map((r) => r[A])).toEqual([3, 5, 0]);
  });

  test("w całych losowych partiach położenia są na stole, nie nakładają się i wynikają z poprzedniej rundy", () => {
    const rng = createRng(40);
    let returned = 0;
    let kept = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const players = SIX.slice(0, 2 + (seed % 5));
      let s = start(players, seed);
      while (s.phase !== "over") {
        const { positions } = view(s, A);
        positions.forEach((p, i) => {
          expect(length(p)).toBeLessThanOrEqual(RIM + 1e-6);
          for (const q of positions.slice(i + 1)) expect(distance(p, q)).toBeGreaterThan(2 * CAP_RADIUS - 0.01);
        });
        const picked = randomShots(players.length, rng);
        const shown = round(s, Object.fromEntries(players.flatMap((p, i) => (picked[i] ? [[p, picked[i]]] : []))) as Record<string, Shot>);
        s = allNext(shown);
        if (s.phase === "over") break;
        const { replay, rounds } = view(shown, A);
        players.forEach((p, i) => {
          expect(rounds.at(-1)![p]).toBe(replay!.exits[i] ? 0 : pointsIn(view(shown, A).layout, replay!.frames.at(-1)!.at[i] as Point));
          if (replay!.exits[i]) {
            returned++;
            expect(START_RADII.some((r) => Math.abs(length(at(s, p)) - r) < 1e-6)).toBe(true);
          } else {
            kept++;
            near(at(s, p), replay!.frames.at(-1)!.at[i] as Point, 0.01);
          }
        });
      }
    }
    expect(returned).toBeGreaterThan(5);
    expect(kept).toBeGreaterThan(100);
  });
});

describe("koniec", () => {
  test("ósma runda też ma odsłonę, koniec dopiero po komplecie next", () => {
    let s = fixed(TWO);
    for (let i = 0; i < 7; i++) s = allNext(round(s, {}));
    s = round(s, { [B]: bull(s, B) });
    expect([s.phase, s.round, game.isOver(s)]).toEqual(["reveal", 8, null]);
    expect(view(s, A).rounds).toHaveLength(8);
    s = send(s, A, next(s));
    expect(game.isOver(s)).toBeNull();
    s = send(s, B, next(s));
    expect([s.phase, game.waitingFor(s)]).toEqual(["over", []]);
    expect(game.isOver(s)).toEqual({ winner: B, ranking: [B, A] });
    expect(view(s, A).replay).not.toBeNull();
    expect(view(s, A).score).toEqual({ [A]: 0, [B]: 5 });
  });

  test.each(SIX.map((p) => [p]))("wygrać może każdy: %s", (winner) => {
    const end = match(SIX, eight(winner));
    expect(view(end, OBSERVER).score[winner]).toBe(40);
    expect(game.isOver(end)?.winner).toBe(winner);
    expect(game.places?.(end)).toEqual(Object.fromEntries(SIX.map((p) => [p, p === winner ? 1 : 2])));
  });

  test("ranking idzie po sumie punktów", () => {
    const end = match(FOUR, [C, C, C, C, A, A, D, null]);
    expect(view(end, A).score).toEqual({ [A]: 10, [B]: 0, [C]: 20, [D]: 5 });
    expect(game.isOver(end)).toEqual({ winner: C, ranking: [C, A, D, B] });
    expect(game.places?.(end)).toEqual({ [A]: 2, [B]: 4, [C]: 1, [D]: 3 });
  });

  test("remis na górze: wspólne pierwsze miejsce, następne trzecie, bez zwycięzcy", () => {
    const end = match(THREE, [A, B, A, B, A, B, A, B]);
    expect(view(end, A).score).toEqual({ [A]: 20, [B]: 20, [C]: 0 });
    expect(game.isOver(end)?.winner).toBeUndefined();
    expect(game.isOver(end)?.ranking).toHaveLength(3);
    expect(game.places?.(end)).toEqual({ [A]: 1, [B]: 1, [C]: 3 });
  });

  test("suma punktów to suma z rund", () => {
    const rng = createRng(21);
    let s = start(SIX, 21);
    while (s.phase !== "over") {
      const picked = randomShots(6, rng);
      s = s.phase === "aim" ? round(s, Object.fromEntries(SIX.flatMap((p, i) => (picked[i] ? [[p, picked[i]]] : []))) as Record<string, Shot>) : allNext(s);
    }
    const { rounds, score } = view(s, A);
    expect(rounds).toHaveLength(8);
    for (const p of SIX) {
      expect(score[p]).toBe(rounds.reduce((sum, r) => sum + r[p], 0));
      for (const r of rounds) expect([0, 1, 2, 3, 5]).toContain(r[p]);
    }
  });
});

describe("limity", () => {
  test("limit celowania to pass, limit odsłony to next", () => {
    const s = start();
    expect(game.timeoutMove?.(s, A, createRng(1))).toEqual(pass(s));
    const r = round(s, {});
    expect(game.timeoutMove?.(r, A, createRng(1))).toEqual(next(r));
  });

  test.each([2, 6])("%i graczy: same limity kończą partię remisem bez punktów", (n) => {
    const players = SIX.slice(0, n);
    const end = timeoutAll(start(players), (s) => {
      for (const p of game.waitingFor(s)) expect(game.validateMove(s, p, game.timeoutMove!(s, p, createRng(2)), TIMEOUT)).toBe(true);
    });
    expect([end.phase, end.round]).toEqual(["over", 8]);
    expect(game.isOver(end)?.winner).toBeUndefined();
    expect(game.places?.(end)).toEqual(Object.fromEntries(players.map((p) => [p, 1])));
  });

  test("klucz czasu: nonce, runda i faza; cudzy ruch go nie zmienia", () => {
    const s = start();
    expect(game.turn?.(s)).toEqual({ key: `${s.nonce}:1:aim`, seconds: 25 });
    expect(game.turn?.(send(s, A, shoot(s)))).toEqual(game.turn?.(s));
    const r = round(s, {});
    expect(game.turn?.(r)).toEqual({ key: `${r.nonce}:1:reveal`, seconds: 10 });
    expect(game.turn?.(send(r, A, next(r)))).toEqual(game.turn?.(r));
    expect(game.turn?.(allNext(r))?.key).toBe(`${r.nonce}:2:aim`);
  });
});

describe("widok", () => {
  const FIELDS = ["layout", "myShot", "next", "nonce", "phase", "players", "positions", "ready", "replay", "round", "rounds", "score"];

  test("ma tylko znane pola, w każdej fazie i dla każdego", () => {
    const s = fixed(TWO);
    for (const state of [s, send(s, A, shoot(s)), round(s, {}), match(TWO, eight(A))]) {
      for (const viewer of [A, B, OBSERVER, STRANGER]) expect(Object.keys(view(state, viewer)).sort()).toEqual(FIELDS);
    }
  });

  test("własny zatwierdzony strzał widzi tylko jego autor", () => {
    const s = fixed(THREE);
    const a = send(s, A, shoot(s, 123, 45));
    expect(view(a, A).myShot).toEqual({ angle: 123, power: 45 });
    for (const viewer of [B, C, OBSERVER, STRANGER]) {
      expect(view(a, viewer).myShot).toBeNull();
      expect(view(a, viewer).ready).toEqual([A]);
    }
  });

  test("cudzy widok jest identyczny przy innym strzale i przy braku strzału", () => {
    const s = fixed(THREE);
    const variants = [send(s, A, shoot(s, 10, 10)), send(s, A, shoot(s, 200, 99)), send(s, A, stay(s)), send(s, A, pass(s), TIMEOUT)];
    for (const viewer of [B, OBSERVER, STRANGER]) {
      const seen = variants.map((state) => JSON.stringify(view(state, viewer)));
      expect(new Set(seen).size).toBe(1);
    }
  });

  test("następne odległości startu są tajne do swojej rundy", () => {
    const s = start(TWO);
    const one = arrange(s, [72, 72, 72, 72, 82, 82, 82, 82]);
    const two = arrange(s, [72, 82, 82, 82, 82, 72, 72, 72]);
    for (const viewer of [A, OBSERVER]) {
      expect(view(one, viewer)).toEqual(view(two, viewer));
      expect(view(round(one, { [A]: fall(one, A) }), viewer)).toEqual(view(round(two, { [A]: fall(two, A) }), viewer));
    }
    const after = (state: State) => length(at(allNext(round(state, { [A]: fall(state, A) })), A));
    expect(after(one)).toBeCloseTo(72, 6);
    expect(after(two)).toBeCloseTo(82, 6);
  });

  test("widać układ bieżącej rundy i następnej, dalsze są tajne, w ostatniej następnego nie ma", () => {
    const side = islands(2, 1);
    const layouts = [TARGET, side, RING, side, RING, TARGET, RING, TARGET];
    let s = fixed(TWO, layouts);
    for (let i = 0; i < ROUNDS; i++) {
      for (const state of [s, round(s, {})]) {
        for (const viewer of [A, OBSERVER]) expect([view(state, viewer).layout, view(state, viewer).next]).toEqual([layouts[i], layouts[i + 1] ?? null]);
      }
      s = allNext(round(s, {}));
    }
    expect([s.phase, view(s, A).layout, view(s, A).next]).toEqual(["over", TARGET, null]);
    const other = fixed(TWO, [TARGET, side, TARGET, RING, side, RING, side, TARGET]);
    expect(view(other, A)).toEqual(view(fixed(TWO, layouts), A));
  });

  test("po rozstrzygnięciu wszyscy widzą to samo, w tym strzały", () => {
    const s = round(fixed(THREE), { [A]: shot(270, 30), [B]: shot(30, 60) });
    const seen = [A, B, C, OBSERVER, STRANGER].map((viewer) => view(s, viewer));
    for (const v of seen) expect(v).toEqual(seen[0]);
    expect(seen[0].replay?.shots[B]).toEqual({ angle: 30, power: 60 });
  });
});

describe("zapis", () => {
  test("stan przeżywa JSON i zostaje mały, widok odsłony poniżej 32 KiB", () => {
    const rng = createRng(77);
    for (let seed = 1; seed <= 3; seed++) {
      let s = start(SIX, seed);
      while (s.phase !== "over") {
        expect(JSON.parse(JSON.stringify(s))).toEqual(s);
        expect(JSON.stringify(s).length).toBeLessThan(40 * 1024);
        expect(JSON.stringify(view(s, A)).length).toBeLessThan(32 * 1024);
        const picked = randomShots(6, rng);
        s = s.phase === "aim" ? round(s, Object.fromEntries(SIX.flatMap((p, i) => (picked[i] ? [[p, picked[i]]] : []))) as Record<string, Shot>) : allNext(s);
      }
    }
  });
});

test("Igrzyska: cztery rundy zamiast ośmiu, zwykła partia bez zmian", () => {
  const players = ["ania", "bartek"];
  const rounds = (mode?: string) => {
    const rng = createRng(3);
    let state = kapsle.setup(players, rng, mode);
    expect((kapsle.playerView(state, "") as { count: number }).count).toBe(mode ? 4 : 8);
    while (state.phase !== "over") for (const p of kapsle.waitingFor(state)) state = kapsle.applyMove(state, p, kapsle.timeoutMove!(state, p, rng), rng);
    return state.rounds.length;
  };
  expect(rounds(CUP_ID)).toBe(4);
  expect(rounds()).toBe(8);
});

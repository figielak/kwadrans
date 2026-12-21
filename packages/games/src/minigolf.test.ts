import { describe, expect, test } from "vitest";
import {
  BALL_RADIUS, BOUNCE, CAPTURE_SPEED, type Course, CUP_RADIUS, DECELERATION, FULL_DRAG, MAX_SECONDS, MAX_SPEED, MIN_DRAG,
  RANGE_PER_POWER, roll, SAMPLE_SECONDS, SAND_DECELERATION, shotFromDrag,
} from "./minigolf.ts";
import { HOLES } from "./minigolfHoles.ts";

// Testy napisane przed implementacją. Ustalają zasady (ZASADY-GIER.md §15). Oczekiwane położenia są policzone ze wzorów ruchu
// (zasięg, prędkość² = 2 × opóźnienie × droga, odbicie × 0,8), nie odczytane z symulacji.
// Fizyka:
// - swobodna piłka przejeżdża dokładnie siła × 2 j.,
// - ściana odbija z 80% prędkości zbliżania, składowa wzdłuż ściany zostaje; koniec ściany działa jak słupek,
// - piłka nie zakleszcza się w rogu i nie przechodzi przez ścianę przy żadnym kącie,
// - piasek hamuje cztery razy mocniej, przyspieszacz rozpędza, woda kończy ruch,
// - wolna piłka wpada do dołka, za szybka przelatuje bez zmiany toru,
// - ruch zawsze się kończy, zależy tylko od danych i nie zmienia toru wejściowego.
// Partia:
// - 2-6 graczy, każdy we własnym tempie, uderzenia nie odnawiają terminu,
// - najwyżej 6 uderzeń, potem 7; woda to dodatkowe uderzenie, wliczane do limitu, i powrót na miejsce,
// - po limicie czasu 7 dostaje każdy, kto nie skończył; pass tylko z zegara,
// - cudze piłki i tory widać po ukończeniu dołka, obserwator widzi je w odsłonie,
// - każdy dołek ma odsłonę; koniec dopiero po komplecie next,
// - wygrywa najmniejsza suma, równe sumy to wspólne miejsca, remis na górze bez zwycięzcy.

const UP = 2700;
const DOWN = 900;
const RIGHT = 0;
const LEFT = 1800;
/** Dopuszczalna różnica od rachunku ciągłego na jedno odbicie (ZASADY-GIER §15). */
const PER_BOUNCE = 1;

const box = (w: number, h: number): Course["outline"] => [[0, 0], [w, 0], [w, h], [0, h]];
/** Pusty tor tak duży, że nic nie przeszkadza; dołek daleko w rogu. */
const course = (over: Partial<Course> = {}): Course => ({ id: "test", name: "Test", tee: [500, 500], cup: [990, 990], outline: box(1000, 1000), ...over });
const distance = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function near(actual: readonly number[], expected: readonly number[], tolerance = 0.02) {
  expect(distance(actual, expected), `jest ${actual}, ma być ${expected}`).toBeLessThanOrEqual(tolerance);
}

describe("Minigolf: ruch piłki", () => {
  test.each([1, 8, 43, 100])("siła %i to dokładnie siła × 2 j. drogi", (power) => {
    const r = roll(course(), [500, 500], { angle: UP, power });
    near(r.end, [500, 500 - power * RANGE_PER_POWER]);
    expect(r.outcome).toBe("rest");
    expect(r.seconds).toBeCloseTo(Math.sqrt((2 * power * RANGE_PER_POWER) / DECELERATION), 1);
  });

  test("kąt jest w dziesiątych stopnia, zgodnie z ruchem wskazówek zegara od prawej", () => {
    near(roll(course(), [500, 500], { angle: RIGHT, power: 50 }).end, [600, 500]);
    near(roll(course(), [500, 500], { angle: DOWN, power: 50 }).end, [500, 600]);
    const a = (12.3 * Math.PI) / 180;
    near(roll(course(), [500, 500], { angle: 123, power: 50 }).end, [500 + 100 * Math.cos(a), 500 + 100 * Math.sin(a)]);
  });

  test("ściana oddaje 80% prędkości, więc 64% pozostałej drogi", () => {
    // Do styku 40 - 2,5 = 37,5 j., zostaje 62,5 × 0,64 = 40.
    const r = roll(course({ outline: box(1000, 1000) }), [500, 40], { angle: UP, power: 50 });
    near(r.end, [500, BALL_RADIUS + 62.5 * BOUNCE ** 2], PER_BOUNCE);
    expect(r.hits).toHaveLength(1);
    expect(r.hits[0].speed).toBeCloseTo(Math.sqrt(2 * DECELERATION * 62.5), 0);
  });

  test("skos: składowa wzdłuż ściany zostaje, prostopadła maleje do 80%", () => {
    const r = roll(course(), [500, 40], { angle: 3150, power: 100 });
    const at = r.hits[0].at;
    const [dx, dy] = [r.end[0] - at[0], r.end[1] - at[1]];
    expect(dx).toBeGreaterThan(0);
    expect(dy / dx).toBeCloseTo(BOUNCE, 1);
  });

  test("koniec ściany odbija jak słupek: na wprost wraca, obok zbacza", () => {
    const walls: Course["walls"] = [[500, 300, 500, 400]];
    const back = roll(course({ walls }), [500, 450], { angle: UP, power: 50 });
    near(back.end, [500, 402.5 + 52.5 * 0.64], PER_BOUNCE);
    const side = roll(course({ walls }), [501.5, 450], { angle: UP, power: 50 });
    expect(side.end[0]).toBeGreaterThan(510);
    // Dalej niż promień od końca nie ma styku.
    near(roll(course({ walls }), [502.6, 450], { angle: UP, power: 50 }).end, [502.6, 350]);
  });

  test("ściana odbija z obu stron", () => {
    const walls: Course["walls"] = [[400, 450, 600, 450]];
    expect(roll(course({ walls }), [500, 500], { angle: UP, power: 100 }).end[1]).toBeGreaterThan(450);
    expect(roll(course({ walls }), [500, 400], { angle: DOWN, power: 100 }).end[1]).toBeLessThan(450);
  });

  test("piłka wpadająca w róg wychodzi z niego i staje w torze", () => {
    const r = roll(course({ outline: box(100, 100), cup: [90, 10] }), [30, 30], { angle: 2250, power: 60 });
    expect(r.end[0]).toBeGreaterThan(10);
    near([r.end[0], 0], [r.end[1], 0], 0.05);
  });

  test("ostry róg nie zakleszcza piłki", () => {
    const outline: Course["outline"] = [[0, 0], [100, 100], [0, 100]];
    const r = roll(course({ outline, cup: [10, 90] }), [20, 60], { angle: 2600, power: 100 });
    expect(r.seconds).toBeLessThan(MAX_SECONDS);
    expect(r.end[1]).toBeGreaterThan(r.end[0]);
  });

  test("pełna siła nie przechodzi przez ścianę przy żadnym kącie, na żadnym dołku, i zawsze się kończy", () => {
    for (const hole of Object.values(HOLES)) {
      // Bez dołka i wody, żeby piłka naprawdę dojeżdżała do ścian.
      const dry = { ...hole, water: [], cup: [-50, -50] as [number, number] };
      const { outline } = hole;
      const inside = ([x, y]: readonly number[]) => outline.reduce((odd, [ax, ay], i) => {
        const [bx, by] = outline[(i + 1) % outline.length];
        return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !odd : odd;
      }, false);
      for (let angle = 0; angle < 3600; angle += 7) {
        const r = roll(dry, hole.tee, { angle, power: 100 });
        expect(r.seconds, `${hole.id} ${angle}`).toBeLessThan(MAX_SECONDS);
        for (const [, x, y] of r.frames) expect(inside([x, y]), `${hole.id} ${angle}: ${x}, ${y}`).toBe(true);
      }
    }
  });

  test("piasek skraca drogę czterokrotnie, licząc od wjazdu środka piłki", () => {
    const sand: Course["sand"] = [[[400, 0], [600, 0], [600, 480], [400, 480]]];
    // 20 j. po trawie, z pozostałych 80 zostaje 80 / 4 = 20.
    near(roll(course({ sand }), [500, 500], { angle: UP, power: 50 }).end, [500, 480 - (80 * DECELERATION) / SAND_DECELERATION], 0.5);
  });

  test("przyspieszacz rozpędza w swoim kierunku, a prędkość nie przekracza MAX_SPEED", () => {
    const boosters: Course["boosters"] = [{ x: 480, y: 440, w: 40, h: 40, angle: 270 }];
    const free = roll(course(), [500, 500], { angle: UP, power: 30 });
    const fast = roll(course({ boosters }), [500, 500], { angle: UP, power: 30 });
    expect(fast.end[1]).toBeLessThan(free.end[1] - 50);
    // Długi pas: po nim droga nie przekracza zasięgu z MAX_SPEED.
    const long = roll(course({ boosters: [{ x: 480, y: 300, w: 40, h: 190, angle: 270 }] }), [500, 500], { angle: UP, power: 100 });
    expect(300 - long.end[1]).toBeLessThanOrEqual(MAX_SPEED ** 2 / (2 * DECELERATION) + 1);
    // Pod prąd zawraca.
    expect(roll(course({ boosters: [{ x: 480, y: 440, w: 40, h: 40, angle: 90 }] }), [500, 500], { angle: UP, power: 20 }).end[1]).toBeGreaterThan(480);
  });

  test("nawet przyspieszacz pchający w ścianę kończy ruch najpóźniej po MAX_SECONDS", () => {
    const r = roll(course({ boosters: [{ x: 0, y: 0, w: 1000, h: 1000, angle: 270 }] }), [500, 20], { angle: UP, power: 50 });
    expect(r.seconds).toBeLessThanOrEqual(MAX_SECONDS);
    expect(r.end[1]).toBeGreaterThanOrEqual(BALL_RADIUS - 0.01);
  });

  test("woda kończy ruch na brzegu", () => {
    const r = roll(course({ water: [[[400, 400], [600, 400], [600, 450], [400, 450]]] }), [500, 500], { angle: UP, power: 100 });
    expect(r.outcome).toBe("water");
    near(r.end, [500, 450], 0.5);
  });

  test("wolna piłka wpada do dołka, za krótka staje przed nim", () => {
    const { prosta } = HOLES;
    expect(roll(prosta, prosta.tee, { angle: UP, power: 43 })).toMatchObject({ outcome: "holed", end: prosta.cup });
    expect(roll(prosta, prosta.tee, { angle: UP, power: 41 }).outcome).toBe("holed");
    const short = roll(prosta, prosta.tee, { angle: UP, power: 40 });
    expect(short.outcome).toBe("rest");
    near(short.end, [50, 30]);
  });

  test("za szybka piłka przelatuje bez zmiany toru, a w drodze powrotnej może wpaść", () => {
    const { prosta } = HOLES;
    expect(roll(prosta, prosta.tee, { angle: UP, power: 59 }).outcome).toBe("holed");
    const over = roll(prosta, prosta.tee, { angle: UP, power: 60 });
    expect(over.outcome).toBe("rest");
    near(over.end, [50, 18.7], PER_BOUNCE);
    const back = roll(prosta, prosta.tee, { angle: UP, power: 70 });
    expect(back.outcome).toBe("holed");
    expect(back.hits).toHaveLength(1);
  });

  test("dołek łapie do 4 j. od środka i do 70 j./s", () => {
    expect([CUP_RADIUS, CAPTURE_SPEED]).toEqual([4, 70]);
    const open = course({ cup: [500, 400] });
    expect(roll(open, [503.9, 500], { angle: UP, power: 55 }).outcome).toBe("holed");
    expect(roll(open, [504.1, 500], { angle: UP, power: 55 }).outcome).toBe("rest");
  });

  test("próbki idą co 0,1 s, mają chwile odbić, a ostatnia to miejsce końca", () => {
    const r = roll(HOLES.zakret, HOLES.zakret.tee, { angle: UP, power: 90 });
    expect(r.frames[0]).toEqual([0, ...HOLES.zakret.tee]);
    const times = r.frames.map(([t]) => t);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    for (let i = 1; i < times.length; i++) expect(times[i] - times[i - 1]).toBeLessThanOrEqual(SAMPLE_SECONDS + 0.001);
    expect(r.hits.length).toBeGreaterThan(0);
    for (const hit of r.hits) expect(times).toContain(hit.t);
    expect(r.frames.at(-1)!.slice(1)).toEqual(r.end);
    expect(times.at(-1)).toBe(r.seconds);
    for (const value of r.frames.flat().concat(r.end)) expect(Math.round(value * 1000) / 1000).toBe(value);
  });

  test("ten sam strzał daje ten sam ruch i nie zmienia toru", () => {
    const hole = HOLES["skrot-nad-woda"];
    const before = JSON.stringify(hole);
    const shot = { angle: 2875, power: 77 };
    expect(roll(hole, hole.tee, shot)).toEqual(roll(hole, hole.tee, shot));
    expect(JSON.stringify(hole)).toBe(before);
  });

  test("gest: kierunek przeciągnięcia, pół szerokości toru to pełna siła, krótki gest nic nie znaczy", () => {
    const side = 300;
    expect(shotFromDrag(0, -side * FULL_DRAG, side)).toEqual({ angle: UP, power: 100 });
    expect(shotFromDrag(-side, 0, side)).toEqual({ angle: LEFT, power: 100 });
    expect(shotFromDrag(side * FULL_DRAG * 0.3, 0, side)).toEqual({ angle: RIGHT, power: 30 });
    expect(shotFromDrag(1000, -0.01, 1000)!.angle).toBe(0);
    expect(shotFromDrag(side * MIN_DRAG * 0.99, 0, side)).toBeNull();
    expect(shotFromDrag(10, 10, 0)).toBeNull();
  });
});

describe("Minigolf: dołki", () => {
  test.each(Object.values(HOLES).map((h) => [h.name, h] as const))("%s: tor mieści się w 100 × 125, start i dołek są w torze z zapasem", (_, hole) => {
    for (const [x, y] of hole.outline) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(100);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(125);
    }
    // Piłka ze startu we wszystkie strony przejeżdża 5 j. bez odbicia, a dołek jest dalej niż jedno dotknięcie.
    for (const angle of [RIGHT, DOWN, LEFT, UP]) expect(roll(hole, hole.tee, { angle, power: 2 }).hits).toHaveLength(0);
    expect(distance(hole.tee, hole.cup)).toBeGreaterThan(20);
  });

  test("każdy dołek da się trafić pierwszym uderzeniem", () => {
    for (const hole of Object.values(HOLES)) {
      let aces = 0;
      for (let angle = 0; angle < 3600; angle += 5) for (let power = 20; power <= 100; power += 5) if (roll(hole, hole.tee, { angle, power }).outcome === "holed") aces++;
      expect(aces, hole.id).toBeGreaterThan(0);
    }
  });

  test("Skrót nad wodą: mostkiem prosto do dołka, krzywo do wody, a z prawej jest sucha droga", () => {
    const hole = HOLES["skrot-nad-woda"];
    expect(roll(hole, hole.tee, { angle: UP, power: 50 }).outcome).toBe("holed");
    expect(roll(hole, hole.tee, { angle: 2640, power: 50 }).outcome).toBe("water");
    expect(roll(hole, [81, 110], { angle: UP, power: 45 })).toMatchObject({ outcome: "rest", end: [81, 20] });
  });
});

import { describe, expect, test } from "vitest";
import { createRng } from "./core.ts";
import {
  arrange, BALL_RADIUS, BOUNCE, CAPTURE_SPEED, type Course, CUP_RADIUS, CYCLE_TICKS, DECELERATION, FAILED, FULL_DRAG, MAX_SECONDS, MAX_SPEED, MAX_STROKES,
  MIN_DRAG, minigolf as game, type Move, PLAY_SECONDS, PORTAL_RADIUS, RANGE_PER_POWER, REVEAL_SECONDS, roll, SAMPLE_SECONDS, SAND_DECELERATION, shotFromDrag,
  TICKS_PER_SECOND,
  type State, type View,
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
// - wiatrak zamyka przejście w stałym cyklu od `tick`, ale nigdy na piłce, która w nim jest,
// - portal zachowuje prędkość, kierunek daje wyjście, działa w jedną stronę,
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

  test("gest to proca: piłka leci odwrotnie do odciągnięcia, a mała siła ma dłuższą drogę palca", () => {
    const side = 300;
    const full = side * FULL_DRAG;
    expect(shotFromDrag(0, full, side)).toEqual({ angle: UP, power: 100 });
    expect(shotFromDrag(side * 2, 0, side)).toEqual({ angle: LEFT, power: 100 });
    expect(shotFromDrag(-full / 2, 0, side)).toEqual({ angle: RIGHT, power: 35 });
    expect(shotFromDrag(-1000, 0.01, 1000)!.angle).toBe(0);
    // Najkrótszy gest to bardzo słabe uderzenie, a powrót palcem do początku anuluje.
    expect(shotFromDrag(0, side * MIN_DRAG, side)!.power).toBeLessThanOrEqual(5);
    expect(shotFromDrag(0, side * MIN_DRAG * 0.99, side)).toBeNull();
    expect(shotFromDrag(10, 10, 0)).toBeNull();
  });
});

describe("Minigolf: wiatrak i portal", () => {
  /** Ściana w poprzek z przejściem 490-510 na wysokości 400, zamkniętym w tyknięciach 20-60. */
  const mill = course({ walls: [[0, 400, 490, 400], [510, 400, 1000, 400]], gates: [{ wall: [490, 400, 510, 400], closed: [20, 60] }] });
  const through = (y: number, tick: number, power = 100) => roll(mill, [500, y], { angle: UP, power, tick }).end[1] < 400;

  test("cykl ma 60 tyknięć po 1/20 s", () => expect([CYCLE_TICKS, TICKS_PER_SECOND]).toEqual([60, 20]));

  test("otwarte przejście przepuszcza, zamknięte odbija jak ściana", () => {
    // 10 j. do ściany z pełną siłą to mniej niż 2 tyknięcia.
    expect([0, 10, 17].map((tick) => through(410, tick))).toEqual([true, true, true]);
    expect([20, 40, 57].map((tick) => through(410, tick))).toEqual([false, false, false]);
    const closed = roll(mill, [500, 410], { angle: UP, power: 100, tick: 30 });
    const wall = roll({ ...mill, gates: [], walls: [[0, 400, 1000, 400]] }, [500, 410], { angle: UP, power: 100 });
    expect(closed.end).toEqual(wall.end);
  });

  test("liczy się chwila dojazdu, nie uderzenia, i cykl się powtarza", () => {
    // Siła 50, 60 j. drogi: v0 = 126,5, dojazd po 0,54 s, czyli około 11 tyknięć.
    expect(through(460, 5, 50)).toBe(true);
    expect(through(460, 12, 50)).toBe(false);
    expect(through(460, 40, 50)).toBe(false);
    expect(through(460, 52, 50)).toBe(true);
  });

  test("nie zamyka się na piłce, która jest w przejściu, a potem działa dalej", () => {
    // Stoi w zamkniętym przejściu: wyjeżdża bez zderzenia w obie strony.
    for (const angle of [UP, DOWN]) {
      const r = roll(mill, [500, 400], { angle, power: 10, tick: 30 });
      expect(r.hits).toHaveLength(0);
      near(r.end, [500, angle === UP ? 380 : 420]);
    }
    // Wyjechała, odbiła się od ściany i wraca: przejście jest już ścianą.
    const back = roll({ ...mill, walls: [...mill.walls!, [450, 380, 550, 380]] }, [500, 400], { angle: UP, power: 60, tick: 20 });
    expect(back.end[1]).toBeLessThan(400);
    expect(back.hits.length).toBeGreaterThan(1);
  });

  test("piłka oparta o zamknięte przejście nie przechodzi przez nie", () => {
    for (const y of [402.5, 402.49]) expect(roll(mill, [500, y], { angle: UP, power: 50, tick: 25 }).end[1]).toBeGreaterThan(400);
  });

  test("żadne tyknięcie cyklu nie zakleszcza piłki", () => {
    for (let tick = 0; tick < CYCLE_TICKS; tick++) {
      for (const power of [8, 20, 47, 100]) {
        for (const angle of [UP, 2650, 2790]) {
          const r = roll(mill, [500, 415], { angle, power, tick });
          expect(r.seconds, `${tick} ${power} ${angle}`).toBeLessThan(3);
          // Z miejsca postoju zawsze da się ruszyć w którąś stronę.
          expect([UP, DOWN].some((a) => distance(roll(mill, r.end, { angle: a, power: 10, tick }).end, r.end) > 10), `${tick} ${power} ${angle}`).toBe(true);
        }
      }
    }
  });

  test("portal: ta sama prędkość, kierunek z wyjścia, droga liczy się dalej", () => {
    const portals: Course["portals"] = [{ from: [500, 400], to: [200, 200], angle: 0 }];
    const r = roll(course({ portals }), [500, 500], { angle: UP, power: 80 });
    // Wejście 4 j. przed środkiem: 96 j. drogi, zostają 64 j. w prawo od wyjścia.
    near(r.end, [200 + 160 - (100 - PORTAL_RADIUS), 200], 0.5);
    // Skok to dwie próbki w tej samej chwili, więc na ekranie piłka nie przejeżdża przez tor.
    const jump = r.frames.findIndex(([, x], i) => i > 0 && x < 300);
    expect(r.frames[jump][0]).toBe(r.frames[jump - 1][0]);
    expect(r.frames[jump].slice(1)).toEqual([200, 200]);
  });

  test("portal działa w jedną stronę i omija go piłka dalej niż 4 j.", () => {
    const portals: Course["portals"] = [{ from: [500, 400], to: [200, 200], angle: 0 }];
    near(roll(course({ portals }), [150, 200], { angle: RIGHT, power: 50 }).end, [250, 200]);
    near(roll(course({ portals }), [504.1, 500], { angle: UP, power: 80 }).end, [504.1, 340]);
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

  /** Najmniej uderzeń znalezione przez przeszukanie: kolejne uderzenia z miejsc postoju poprzednich. */
  function fewest(hole: Course) {
    let spots = [hole.tee];
    for (let n = 1; n <= 3; n++) {
      const next = new Map<string, [number, number]>();
      for (const spot of spots) {
        for (const power of [45, 60, 80, 100, 25]) {
          for (let angle = 0; angle < 3600; angle += 20) {
            for (const tick of hole.gates ? [0, 20, 40] : [0]) {
              const r = roll(hole, spot, { angle, power, tick });
              if (r.outcome === "holed") return n;
              if (r.outcome === "rest") next.set(r.end.map((v) => Math.round(v / 8)).join(), r.end);
            }
          }
        }
      }
      spots = [...next.values()];
    }
    return null;
  }

  test.each(Object.values(HOLES).map((h) => [h.name, h] as const))("%s: da się przejść w najwyżej 3 uderzeniach", (_, hole) => {
    expect(fewest(hole)).toBe(hole.id === "rozped" ? 2 : 1);
  });

  test("pula to 12 dołków, po cztery z każdej trudności, a klucz to id", () => {
    const all = Object.entries(HOLES);
    expect(all).toHaveLength(12);
    for (const level of [1, 2, 3]) expect(all.filter(([, h]) => h.level === level)).toHaveLength(4);
    for (const [id, h] of all) expect(h.id).toBe(id);
    expect(new Set(all.map(([, h]) => h.name)).size).toBe(12);
  });

  test("trudne dołki mają linię ryzykowną i bezpieczną", () => {
    const { wyspa } = HOLES;
    const mill = HOLES["mlyn-na-skroty"];
    const boost = HOLES["pod-prad"];
    const maze = HOLES.serpentyna;
    // Młyn: otwarty wpuszcza prosto do dołka, zamknięty odbija; z prawej strony przejście jest zawsze.
    expect(roll(mill, mill.tee, { angle: UP, power: 50, tick: 52 }).outcome).toBe("holed");
    expect(roll(mill, mill.tee, { angle: UP, power: 50, tick: 20 }).end[1]).toBeGreaterThan(62);
    for (const tick of [0, 20, 40]) expect(roll(mill, [80, 110], { angle: UP, power: 40, tick }).end[1]).toBeLessThan(62);
    // Wyspa: mostek prosto do dołka, obok woda, a brzegiem sucho.
    expect(roll(wyspa, wyspa.tee, { angle: UP, power: 45 }).outcome).toBe("holed");
    expect(roll(wyspa, wyspa.tee, { angle: 2620, power: 45 }).outcome).toBe("water");
    expect(roll(wyspa, [18, 110], { angle: UP, power: 45 }).outcome).toBe("rest");
    // Pod prąd: za słabe uderzenie wraca, a z prawej prądu nie ma.
    expect(roll(boost, boost.tee, { angle: UP, power: 60 }).end[1]).toBeGreaterThan(80);
    expect(roll(boost, [70, 110], { angle: UP, power: 30 }).end[1]).toBeCloseTo(50, 0);
    // Serpentyna: wąska przerwa na skróty w dolnej ścianie i szeroka przy bandzie.
    expect(roll(maze, [39, 110], { angle: UP, power: 28 }).end[1]).toBeLessThan(82);
    expect(roll(maze, [79, 110], { angle: UP, power: 28 }).end[1]).toBeLessThan(82);
  });

  test("Skrót nad wodą: mostkiem prosto do dołka, krzywo do wody, a z prawej jest sucha droga", () => {
    const hole = HOLES["skrot-nad-woda"];
    expect(roll(hole, hole.tee, { angle: UP, power: 50 }).outcome).toBe("holed");
    expect(roll(hole, hole.tee, { angle: 2640, power: 50 }).outcome).toBe("water");
    expect(roll(hole, [81, 110], { angle: UP, power: 45 })).toMatchObject({ outcome: "rest", end: [81, 20] });
  });
});

// ---------- Partia ----------

const A = "ania";
const B = "bartek";
const C = "celina";
const TWO = [A, B];
const SIX = [A, B, C, "darek", "ewa", "filip"];
const OBSERVER = "";

/** Uderzenia na Prostej: trafienie, bezpieczne pudło i pudło w miejscu przy ścianie startowej. */
const ACE = { angle: UP, power: 43 };
const MISS = { angle: LEFT, power: 1 };
const start = (players = TWO, holes = ["prosta", "skrot-nad-woda"]) => arrange(game.setup(players, createRng(1)), holes);

const stroke = (state: State, player: string, shot = ACE, tick = 0) => ({
  type: "stroke" as const, ...shot, tick, nonce: state.nonce, hole: state.hole, stroke: state.balls[player].strokes + 1,
});
const next = (state: State): Move => ({ type: "next", nonce: state.nonce, hole: state.hole });
const pass = (state: State): Move => ({ type: "pass", nonce: state.nonce, hole: state.hole });

function send(state: State, player: string, move: Move, source: "client" | "timeout" = "client") {
  expect(game.validateMove(state, player, move, { source }), `${player}: ${JSON.stringify(move)}`).toBe(true);
  return game.applyMove(state, player, move, createRng(9));
}
const hit = (state: State, player: string, shot = ACE) => send(state, player, stroke(state, player, shot));
/** Kończy dołek trafieniem w podanym łącznym uderzeniu. */
function finish(state: State, player: string, strokes: number) {
  for (let i = 1; i < strokes; i++) state = hit(state, player, { angle: i % 2 ? LEFT : RIGHT, power: 1 });
  return hit(state, player);
}
const allNext = (state: State) => state.players.reduce((s, p) => send(s, p, next(s)), state);
const view = (state: State, player: string) => game.playerView(state, player) as View;

describe("Minigolf: partia", () => {
  test("definicja: 2-6 graczy, bez trybów, rekordu i podglądu na żywo", () => {
    expect([game.id, game.name, game.minPlayers, game.maxPlayers]).toEqual(["minigolf", "Minigolf", 2, 6]);
    expect([game.modes, game.record, game.live]).toEqual([undefined, undefined, undefined]);
    expect([PLAY_SECONDS, REVEAL_SECONDS, MAX_STROKES, FAILED]).toEqual([60, 20, 6, 7]);
  });

  test("setup: dziewięć różnych dołków, 3 łatwe, 3 średnie i 3 trudne, wszyscy na starcie", () => {
    const s = game.setup(SIX, createRng(1));
    expect([s.phase, s.hole]).toEqual(["play", 1]);
    for (const p of SIX) expect(s.balls[p]).toEqual({ at: HOLES[s.holes[0]].tee, strokes: 0, score: null, rolls: [] });
    expect(game.waitingFor(s)).toEqual(SIX);
    expect(game.isOver(s)).toBeNull();
    expect(game.setup(SIX, createRng(1))).toEqual(s);
    expect(game.setup(SIX, createRng(2)).nonce).not.toBe(s.nonce);
  });

  test("losowanie: rosnąca trudność bez powtórek, a w wielu partiach każdy dołek", () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 60; seed++) {
      const { holes } = game.setup(TWO, createRng(seed));
      expect(holes.map((id) => HOLES[id].level)).toEqual([1, 1, 1, 2, 2, 2, 3, 3, 3]);
      expect(new Set(holes).size).toBe(9);
      for (const id of holes) seen.add(id);
    }
    expect(seen.size).toBe(12);
  });

  test("każdy gra we własnym tempie: jeden może uderzać kilka razy z rzędu", () => {
    let s = start();
    s = hit(s, A, MISS);
    s = hit(s, A, MISS);
    expect(s.balls[A].strokes).toBe(2);
    expect(s.balls[A].at).toEqual([46, 110]);
    expect(s.balls[B].strokes).toBe(0);
    expect(game.waitingFor(s)).toEqual(TWO);
  });

  test("kto trafił, nie uderza dalej, a reszta gra", () => {
    const s = finish(start(), B, 2);
    expect(s.balls[B]).toMatchObject({ strokes: 2, score: 2, at: HOLES.prosta.cup });
    expect(game.waitingFor(s)).toEqual([A]);
    expect(game.validateMove(s, B, stroke(s, B))).toBe(false);
    expect(game.validateMove(s, A, stroke(s, A))).toBe(true);
  });

  test("to samo uderzenie wysłane dwa razy liczy się raz", () => {
    const s = start();
    const move = stroke(s, A, MISS);
    expect(game.validateMove(send(s, A, move), A, move)).toBe(false);
  });

  test("obcy, obserwator, zły nonce, dołek i faza odpadają", () => {
    const s = start();
    const move = stroke(s, A);
    for (const who of ["obcy", OBSERVER]) expect(game.validateMove(s, who, move)).toBe(false);
    for (const wrong of [{ nonce: s.nonce + 1 }, { hole: 2 }, { hole: 0 }, { stroke: 2 }, { stroke: 0 }, { tick: 1 }]) {
      expect(game.validateMove(s, A, { ...move, ...wrong } as Move), JSON.stringify(wrong)).toBe(false);
    }
    expect(game.validateMove(s, A, next(s))).toBe(false);
    const shown = hit(hit(s, A), B);
    expect(shown.phase).toBe("reveal");
    expect(game.validateMove(shown, A, { ...move, stroke: 2 })).toBe(false);
  });

  test("zakres: kąt 0-3599, siła 1-100, tylko liczby całkowite", () => {
    const s = start();
    const move = stroke(s, A);
    for (const ok of [{ angle: 0 }, { angle: 3599 }, { power: 1 }, { power: 100 }]) expect(game.validateMove(s, A, { ...move, ...ok } as Move), JSON.stringify(ok)).toBe(true);
    for (const bad of [{ angle: -1 }, { angle: 3600 }, { angle: 1.5 }, { angle: "90" }, { power: 0 }, { power: 101 }, { power: 2.5 }, { power: null }, { tick: undefined }, { tick: -1 }, { tick: 60 }, { tick: 0.5 }]) {
      expect(game.moveSchema.safeParse({ ...move, ...bad }).success, JSON.stringify(bad)).toBe(false);
      expect(game.validateMove(s, A, { ...move, ...bad } as Move), JSON.stringify(bad)).toBe(false);
    }
  });

  test("wiatrak: każde tyknięcie jest dozwolone, trafia do toru, a serwer liczy ruch od niego", () => {
    const s = start(TWO, ["wiatrak"]);
    for (const tick of [0, 1, 59]) {
      expect(game.validateMove(s, A, stroke(s, A, ACE, tick))).toBe(true);
      const after = send(s, A, stroke(s, A, ACE, tick));
      expect(after.balls[A].rolls[0]).toEqual(roll(HOLES.wiatrak, HOLES.wiatrak.tee, { ...ACE, tick }));
      expect(after.balls[A].rolls[0].tick).toBe(tick);
    }
  });

  test("pass jest tylko z zegara i daje 7", () => {
    const s = hit(start(), A, MISS);
    expect(game.validateMove(s, A, pass(s))).toBe(false);
    expect(game.validateMove(s, A, pass(s), { source: "client" })).toBe(false);
    expect(send(s, A, pass(s), "timeout").balls[A].score).toBe(FAILED);
  });

  test("szóste uderzenie może trafić (6), a nietrafione kończy dołek z 7", () => {
    expect(finish(start(), A, 6).balls[A].score).toBe(6);
    let s = start();
    for (let i = 0; i < 5; i++) s = hit(s, A, { angle: i % 2 ? RIGHT : LEFT, power: 1 });
    expect(s.balls[A]).toMatchObject({ strokes: 5, score: null });
    s = hit(s, A, MISS);
    expect(s.balls[A]).toMatchObject({ strokes: 6, score: FAILED });
    expect(game.waitingFor(s)).toEqual([B]);
  });

  test("woda: dodatkowe uderzenie i powrót tam, skąd uderzono", () => {
    let s = start(TWO, ["skrot-nad-woda"]);
    s = hit(s, A, { angle: UP, power: 5 });
    const { at } = s.balls[A];
    s = hit(s, A, { angle: 2640, power: 60 });
    expect(s.balls[A]).toMatchObject({ at, strokes: 3, score: null });
    expect(s.balls[A].rolls.at(-1)!.outcome).toBe("water");
  });

  test("woda na granicy: czwarte uderzenie zostawia jedno, piąte kończy dołek z 7", () => {
    const water = { angle: 2640, power: 60 };
    const after = (n: number) => {
      let s = start(TWO, ["skrot-nad-woda"]);
      for (let i = 0; i < n; i++) s = hit(s, A, { angle: i % 2 ? RIGHT : LEFT, power: 1 });
      return hit(s, A, water).balls[A];
    };
    expect(after(3)).toMatchObject({ strokes: 5, score: null });
    expect(after(4)).toMatchObject({ strokes: 6, score: FAILED });
    expect(after(5)).toMatchObject({ strokes: 6, score: FAILED });
  });

  test("limit czasu: ruch zegara jest poprawny w każdej fazie, a 7 dostaje każdy, kto nie skończył", () => {
    let s = finish(start([A, B, C]), A, 2);
    s = hit(s, B, MISS);
    for (const p of game.waitingFor(s)) s = send(s, p, game.timeoutMove!(s, p, createRng(1)), "timeout");
    expect(s.phase).toBe("reveal");
    expect(s.scores).toEqual({ [A]: [2], [B]: [FAILED], [C]: [FAILED] });
    for (const p of game.waitingFor(s)) s = send(s, p, game.timeoutMove!(s, p, createRng(1)), "timeout");
    expect([s.phase, s.hole]).toEqual(["play", 2]);
  });

  test("klucz czasu nie zmienia się od uderzeń ani od Dalej, tylko z fazą i dołkiem", () => {
    let s = start();
    const key = () => game.turn!(s).key;
    const play = key();
    expect(game.turn!(s).seconds).toBe(PLAY_SECONDS);
    s = hit(hit(s, A, MISS), B);
    expect(key()).toBe(play);
    s = hit(s, A);
    const shown = key();
    expect(s.phase).toBe("reveal");
    expect(shown).not.toBe(play);
    expect(game.turn!(s).seconds).toBe(REVEAL_SECONDS);
    s = send(s, A, next(s));
    expect(key()).toBe(shown);
    expect(game.waitingFor(s)).toEqual([B]);
    expect(game.validateMove(s, A, next(s))).toBe(false);
    s = send(s, B, next(s));
    expect(new Set([play, shown, key()]).size).toBe(3);
  });

  test("następny dołek zaczyna się ze startu, bez starych torów", () => {
    const s = allNext(hit(hit(start(), A), B));
    expect([s.phase, s.hole, s.ready]).toEqual(["play", 2, []]);
    for (const p of TWO) expect(s.balls[p]).toEqual({ at: HOLES["skrot-nad-woda"].tee, strokes: 0, score: null, rolls: [] });
    expect(s.scores).toEqual({ [A]: [1], [B]: [1] });
  });

  test.each([[TWO], [SIX]])("cała partia (%#): ostatni dołek też ma odsłonę, wygrywa najmniejsza suma", (players) => {
    let s = start(players, ["prosta", "prosta"]);
    // Wygrywa ostatni przy stole: 1 + 1, pozostali 2 i więcej.
    const last = players.at(-1)!;
    for (let hole = 0; hole < 2; hole++) {
      players.forEach((p, i) => { s = finish(s, p, p === last ? 1 : 2 + (i % 2)); });
      expect(s.phase).toBe("reveal");
      expect(game.isOver(s)).toBeNull();
      s = allNext(s);
    }
    expect(s.phase).toBe("over");
    expect(game.waitingFor(s)).toEqual([]);
    expect(game.isOver(s)).toMatchObject({ winner: last });
    expect(game.isOver(s)!.ranking![0]).toBe(last);
    expect(view(s, A).total[last]).toBe(2);
    for (const move of [next(s), pass(s)]) for (const source of ["client", "timeout"] as const) expect(game.validateMove(s, A, move, { source })).toBe(false);
  });

  test("równe sumy to wspólne miejsce, remis na górze nie ma zwycięzcy", () => {
    let s = start([A, B, C], ["prosta", "prosta"]);
    for (const [a, b, c] of [[1, 3, 3], [3, 1, 3]]) s = allNext(finish(finish(finish(s, A, a), B, b), C, c));
    expect(game.isOver(s)!.winner).toBeUndefined();
    expect(game.places!(s)).toEqual({ [A]: 1, [B]: 1, [C]: 3 });
  });

  test("applyMove nie zmienia poprzedniego stanu, a stan przeżywa JSON", () => {
    const s = start();
    const before = JSON.stringify(s);
    const after = hit(s, A);
    expect(JSON.stringify(s)).toBe(before);
    expect(JSON.parse(JSON.stringify(after))).toEqual(after);
  });
});

describe("Minigolf: co widać", () => {
  /** B trafił drugim, C jest po jednym uderzeniu, A jeszcze nie grał. */
  const middle = () => hit(finish(start([A, B, C]), B, 2), C, MISS);
  const hidden = (v: View, id: string) => v.balls[id].at === null && v.balls[id].rolls === null;

  test("grający widzi swoją piłkę, a u rywali tylko liczbę uderzeń i to, kto skończył", () => {
    const v = view(middle(), A);
    expect(v.balls[A].at).toEqual(HOLES.prosta.tee);
    expect([hidden(v, B), hidden(v, C)]).toEqual([true, true]);
    expect(v.balls[B]).toMatchObject({ strokes: 2, score: 2 });
    expect(v.balls[C]).toMatchObject({ strokes: 1, score: null });
    // Nic z cudzej piłki nie przecieka żadnym innym polem.
    expect(JSON.stringify(v)).not.toContain("frames");
    expect(JSON.stringify(v)).not.toContain(JSON.stringify(middle().balls[C].at));
  });

  test("kto skończył, widzi piłki i tory wszystkich", () => {
    const s = middle();
    const v = view(s, B);
    for (const p of [A, B, C]) expect(v.balls[p]).toEqual(s.balls[p]);
  });

  test("obserwator i obce id widzą piłki dopiero w odsłonie", () => {
    let s = middle();
    for (const who of [OBSERVER, "obcy"]) for (const p of [A, B, C]) expect(hidden(view(s, who), p)).toBe(true);
    s = finish(hit(s, A), C, 1);
    expect(s.phase).toBe("reveal");
    for (const who of [OBSERVER, A]) expect(view(s, who).balls).toEqual(s.balls);
  });

  test("widok podaje bieżący dołek i ich liczbę, nie następne", () => {
    const v = view(start(), A);
    expect([v.course, v.hole, v.count]).toEqual(["prosta", 1, 2]);
    expect(JSON.stringify(v)).not.toContain("skrot-nad-woda");
  });

  test("suma liczy tylko zakończone dołki", () => {
    let s = finish(start(), A, 2);
    expect(view(s, A).total).toEqual({ [A]: 0, [B]: 0 });
    s = finish(s, B, 3);
    expect(view(s, A).total).toEqual({ [A]: 2, [B]: 3 });
  });
});

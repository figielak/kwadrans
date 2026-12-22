import { describe, expect, test } from "vitest";
import { createRng } from "./core.ts";
import {
  CASTS,
  createHaul,
  createTrip,
  type Fish,
  type Haul,
  type HaulFish,
  haulPhase,
  isHaulInput,
  JERK_WARNING,
  MAX_TICKS,
  POINTS,
  replayHaul,
  SIZES,
  SLACK_TICKS,
  SNAP_TICKS,
  stepHaul,
  TEMPERAMENTS,
} from "./ryby.ts";

// Testy napisane przed implementacją. Ustalają zasady prototypu „Na ryby”:
// - wyprawa to 10 rzutów, w każdym trzy cienie: mały, średni i duży; każdy ma temperament, punkty i gotowy plan szarpnięć,
// - punkty zależą od wielkości: mały 10-40, średni 35-70, duży 65-100,
// - trzymanie napina żyłkę i przyciąga rybę, puszczenie luzuje i pozwala jej odpłynąć,
// - napięcie 100 przez 36 ticków z rzędu zrywa żyłkę, napięcie 0 przez 120 ticków z rzędu uwalnia rybę, po 60 s ryba ucieka,
// - każde szarpnięcie jest zapowiedziane 24 ticki wcześniej,
// - ryba o klasę cięższa niż wędka jest trudna, o dwie prawie beznadziejna, a mocniejsza wędka niczego nie ułatwia,
// - zapis holu to rosnące ticki, w których trzymanie i puszczenie się zmieniają, od trzymania; odtworzenie daje ten sam stan.

const RODS = [1, 2, 3, 4];
const SEEDS = Array.from({ length: 100 }, (_, i) => i + 1);
const trip = (seed: number) => createTrip(createRng(seed));
const allFish = (seeds = SEEDS) => seeds.flatMap((seed) => trip(seed).flat());
/** Ryba bez szarpnięć, do sprawdzania samych progów. */
const quiet = (over: Partial<Fish> = {}): Fish => ({ size: "medium", temperament: "calm", points: 50, jerks: [], ...over });

/** Hol na żywo: `decide` mówi co tick, czy trzymać. Zwraca stan i zapis zmian. */
function play(fish: HaulFish, decide: (haul: Haul) => boolean, rod?: number) {
  let haul = createHaul(fish, rod);
  let holding = false;
  const input: number[] = [];
  while (haul.status === "fighting") {
    const next = decide(haul);
    if (next !== holding) input.push(haul.tick);
    holding = next;
    haul = stepHaul(haul, holding);
  }
  return { haul, input };
}
/** Uważny gracz: puszcza od zapowiedzi do końca szarpnięcia i pilnuje napięcia. */
const careful = (haul: Haul) => haulPhase(haul.fish, haul.tick) === "calm" && haul.tension < 60;

describe("wyprawa", () => {
  test("ma 10 rzutów po trzy cienie, po jednym każdej wielkości", () => {
    expect(CASTS).toBe(10);
    for (const seed of SEEDS) {
      const casts = trip(seed);
      expect(casts).toHaveLength(CASTS);
      for (const cast of casts) expect(cast.map((fish) => fish.size)).toEqual([...SIZES]);
    }
  });

  test("punkty są całkowite i mieszczą się w zakresie wielkości", () => {
    expect(POINTS).toEqual({ small: [10, 40], medium: [35, 70], big: [65, 100] });
    const seen = { small: new Set<number>(), medium: new Set<number>(), big: new Set<number>() };
    for (const { size, points } of allFish()) {
      const [min, max] = POINTS[size];
      expect(Number.isInteger(points)).toBe(true);
      expect(points).toBeGreaterThanOrEqual(min);
      expect(points).toBeLessThanOrEqual(max);
      seen[size].add(points);
    }
    for (const size of SIZES) for (const edge of POINTS[size]) expect(seen[size].has(edge), `${size} ${edge}`).toBe(true);
  });

  test("w każdej wyprawie są wszystkie cztery temperamenty", () => {
    expect([...TEMPERAMENTS].sort()).toEqual(["calm", "diver", "jerky", "stubborn"]);
    for (const seed of SEEDS) expect(new Set(trip(seed).flat().map((fish) => fish.temperament)).size).toBe(4);
  });

  test("to samo ziarno daje tę samą wyprawę, inne inną, a całość to zwykły JSON", () => {
    expect(trip(7)).toEqual(trip(7));
    expect(trip(7)).not.toEqual(trip(8));
    expect(JSON.parse(JSON.stringify(trip(7)))).toEqual(trip(7));
  });
});

describe("szarpnięcia", () => {
  test("nie nachodzą na siebie, a każde ma miejsce na pełną zapowiedź", () => {
    expect(JERK_WARNING).toBe(24);
    for (const { jerks } of allFish()) {
      expect(jerks.length).toBeGreaterThan(0);
      let end = 0;
      for (const { at, ticks } of jerks) {
        expect(Number.isInteger(at) && Number.isInteger(ticks) && ticks > 0).toBe(true);
        expect(at - JERK_WARNING).toBeGreaterThanOrEqual(end);
        end = at + ticks;
      }
    }
  });

  test("faza to zapowiedź przez 24 ticki, potem szarpnięcie, potem spokój", () => {
    for (const fish of allFish([1, 2, 3])) {
      const expected = Array.from({ length: MAX_TICKS }, () => "calm");
      for (const { at, ticks } of fish.jerks) expected.fill("warning", at - JERK_WARNING, at).fill("jerk", at, at + ticks);
      expect(Array.from({ length: MAX_TICKS }, (_, tick) => haulPhase(fish, tick))).toEqual(expected.slice(0, MAX_TICKS));
    }
  });

  test("trzymanie przy szarpnięciu napina żyłkę mocniej niż trzymanie w spokoju", () => {
    const hold = (fish: Fish) => stepHaul(createHaul(fish), true).tension;
    for (const temperament of TEMPERAMENTS) {
      const fish = quiet({ temperament });
      expect(hold({ ...fish, jerks: [{ at: 0, ticks: 30 }] })).toBeGreaterThan(hold(fish));
    }
  });
});

describe("hol", () => {
  test("trzymanie napina i przyciąga, puszczenie luzuje i oddala", () => {
    const start = stepHaul(stepHaul(createHaul(quiet()), true), true);
    const held = stepHaul(start, true);
    const released = stepHaul(start, false);
    expect(held.tension).toBeGreaterThan(start.tension);
    expect(held.distance).toBeLessThan(start.distance);
    expect(released.tension).toBeLessThan(start.tension);
    expect(released.distance).toBeGreaterThan(start.distance);
  });

  test("krok nie zmienia poprzedniego stanu, a skończony hol stoi w miejscu", () => {
    const haul = createHaul(quiet());
    const copy = structuredClone(haul);
    stepHaul(haul, true);
    expect(haul).toEqual(copy);
    const { haul: over } = play(quiet(), () => false);
    expect(stepHaul(over, true)).toEqual(over);
  });

  test("napięcie zostaje w zakresie 0-100, a odległość nie spada poniżej zera", () => {
    for (const fish of allFish([1, 2, 3])) {
      play(fish, (haul) => {
        expect(haul.tension).toBeGreaterThanOrEqual(0);
        expect(haul.tension).toBeLessThanOrEqual(100);
        expect(haul.distance).toBeGreaterThan(0);
        return haul.tick % 200 < 110;
      });
    }
  });

  test("ciągłe trzymanie zrywa żyłkę na każdej dużej rybie", () => {
    for (const fish of allFish().filter(({ size }) => size === "big")) expect(play(fish, () => true).haul.status).toBe("snapped");
  });

  test("żyłka pęka dokładnie po 36 tickach pełnego napięcia z rzędu", () => {
    expect(SNAP_TICKS).toBe(36);
    let full = 0;
    const { haul } = play(quiet({ size: "big" }), ({ tension }) => {
      if (tension === 100) full++;
      return true;
    });
    // Ostatni, zrywający tick kończy hol, więc `decide` już go nie widzi.
    expect([haul.status, haul.tension, full]).toEqual(["snapped", 100, SNAP_TICKS - 1]);
  });

  test("puszczenie na chwilę zeruje licznik pełnego napięcia", () => {
    let full = 0;
    let rescued = false;
    const { haul } = play(quiet({ size: "big" }), ({ tension }) => {
      full = tension === 100 ? full + 1 : 0;
      if (full < SNAP_TICKS - 1 || rescued) return !rescued;
      rescued = true;
      return false;
    });
    expect([rescued, haul.status]).toEqual([true, "slack"]);
  });

  test("bez trzymania ryba zawsze się uwalnia", () => {
    for (const fish of allFish()) expect(play(fish, () => false).haul.status).toBe("slack");
  });

  test("ryba uwalnia się dokładnie po 120 tickach luźnej żyłki z rzędu", () => {
    expect(SLACK_TICKS).toBe(120);
    let loose = 0;
    const { haul } = play(quiet(), ({ tension }) => {
      if (tension === 0) loose++;
      return false;
    });
    expect([haul.status, loose]).toEqual(["slack", SLACK_TICKS - 1]);
  });

  test("po 60 s nierozstrzygnięty hol kończy się ucieczką", () => {
    expect(MAX_TICKS).toBe(3600);
    const { haul } = play(quiet({ size: "big" }), ({ tick }) => tick % 100 === 0);
    expect([haul.status, haul.tick]).toEqual(["timeout", MAX_TICKS]);
  });

  test("uważny gracz wyciąga ryby każdej wielkości i temperamentu", () => {
    const landed = new Set<string>();
    for (const fish of allFish()) {
      const { haul } = play(fish, careful);
      if (haul.status !== "landed") continue;
      expect(haul.distance).toBe(0);
      landed.add(`${fish.size} ${fish.temperament}`);
    }
    expect(landed.size).toBe(SIZES.length * TEMPERAMENTS.length);
  });
});

describe("wędka i ciężka ryba", () => {
  // Ryba bez klasy pasuje do każdej wędki; klasa ponad wędkę szybciej napina żyłkę.
  const heavy = (weight: number, over: Partial<Fish> = {}) => ({ ...quiet(over), weight });
  /** Zwykły gracz: na zapowiedź i koniec szarpnięcia reaguje po 0,3 s. Bezbłędny refleks wyciąga prawie wszystko, więc nie mierzy trudności. */
  const human = (haul: Haul) => haulPhase(haul.fish, haul.tick - 18) === "calm" && haul.tension < 72;
  const landed = (over: number) => {
    const fish = allFish(SEEDS.slice(0, 40));
    return fish.filter((f) => play({ ...f, weight: 1 + over }, human, 1).haul.status === "landed").length / fish.length;
  };

  test("wędka pasująca albo mocniejsza niczego nie zmienia", () => {
    for (const fish of allFish([1, 2])) {
      const { haul, input } = play(fish, careful);
      for (const weight of RODS) {
        for (const rod of RODS.filter((r) => r >= weight)) {
          const { fish: _, ...rest } = replayHaul({ ...fish, weight }, input, rod);
          expect(haul, `klasa ${weight}, wędka ${rod}`).toMatchObject(rest);
        }
      }
    }
  });

  test("każda klasa ponad wędkę napina żyłkę szybciej, w spokoju i przy szarpnięciu", () => {
    for (const jerks of [[], [{ at: 0, ticks: 30 }]]) {
      const tension = [1, 2, 3].map((weight) => stepHaul(createHaul(heavy(weight, { jerks }), 1), true).tension);
      expect(tension[1]).toBeGreaterThan(tension[0]);
      expect(tension[2]).toBeGreaterThan(tension[1]);
    }
  });

  test("klasa nie zmienia odległości ani luzowania poza szarpnięciem", () => {
    const [light, over] = [1, 3].map((weight) => stepHaul(createHaul(heavy(weight), 1), false));
    expect([over.tension, over.distance]).toEqual([light.tension, light.distance]);
  });

  test("jedna klasa ponad wędkę jest trudna, ale możliwa, a dwie prawie beznadziejne", () => {
    const [match, one, two] = [0, 1, 2].map(landed);
    expect(one).toBeLessThan(match - 0.15);
    expect(one).toBeGreaterThan(0.2);
    expect(two).toBeLessThan(0.1);
  });

  test("siła od długości zmienia napinanie najwyżej o 10%", () => {
    const start = createHaul(quiet()).tension;
    const gain = (vigor?: number) => stepHaul(createHaul({ ...quiet(), vigor }), true).tension - start;
    expect(gain(1)).toBe(gain());
    expect(gain(0.9) / gain()).toBeCloseTo(0.9);
    expect(gain(1.1) / gain()).toBeCloseTo(1.1);
  });

  test("odtworzenie zgadza się z grą na żywo dla każdej wędki i klasy", () => {
    for (const fish of allFish([1, 2])) {
      for (const weight of RODS) {
        for (const rod of RODS) {
          const heavyFish = { ...fish, weight, vigor: 1.05 };
          const { haul, input } = play(heavyFish, careful, rod);
          expect(replayHaul(heavyFish, input, rod)).toEqual(haul);
        }
      }
    }
  });
});

describe("zapis holu", () => {
  test("odtworzenie daje ten sam stan co gra na żywo", () => {
    for (const fish of allFish(SEEDS.slice(0, 20))) {
      const rng = createRng(fish.points);
      let holding = false;
      for (const decide of [careful, () => true, () => false, () => (holding = rng() < 0.05 ? !holding : holding)]) {
        const { haul, input } = play(fish, decide);
        expect(isHaulInput(input)).toBe(true);
        expect(replayHaul(fish, input)).toEqual(haul);
      }
    }
  });

  test("zmiany po końcu holu nic nie dają", () => {
    const fish = trip(1)[0][2];
    const { haul, input } = play(fish, () => true);
    expect(replayHaul(fish, [...input, haul.tick, haul.tick + 5])).toEqual(haul);
  });

  test("przyjmuje poprawny zapis, także pusty", () => {
    for (const input of [[], [0], [0, 1, 2], [5, 90, MAX_TICKS - 1]]) expect(isHaulInput(input), JSON.stringify(input)).toBe(true);
  });

  test("odrzuca zepsuty zapis", () => {
    const bad = [[5, 5], [9, 4], [-1], [-1, 4], [1.5], [NaN], [Infinity], [MAX_TICKS], [0, MAX_TICKS + 1], ["3"], [null], null, undefined, "0", 7, { length: 0 }];
    for (const input of bad) expect(isHaulInput(input), JSON.stringify(input)).toBe(false);
  });
});

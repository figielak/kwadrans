import { describe, expect, test } from "vitest";
import { createRng } from "./core.ts";
import { JERK_WARNING, type Size, SIZES, TEMPERAMENTS } from "./ryby.ts";
import { BONUS, bonuses, coins, drawCast, GEAR, type Gear, hasSonar, haulFish, medal, type Rarity, SPECIES, type SpeciesId, speciesOf, WATERS, type Water } from "./rybyGatunki.ts";

// Testy napisane przed implementacją. Ustalają zasady z ZASADY-GIER.md §19:
// - 24 gatunki, po 8 na łowisko: 4 pospolite, 2 niepospolite, 1 rzadki, 1 legendarny,
// - łódka otwiera łowiska, spławik rzadkości (poziom 1, 2, 4 i 6, a 3 i 5 poprawiają szanse), a długość nie zależy od sprzętu,
// - echosonda obejmuje kolejne łowiska od poziomu 2,
// - rzut to po jednej rybie każdej wielkości,
// - medale od 60, 80 i 95% zakresu długości, monety rosną z długością.

const RODS = [1, 2, 3, 4];
const FLOATS = [1, 2, 3, 4, 5, 6];
/** Poziom spławika, od którego bierze rzadkość. */
const OPENS: Record<Rarity, number> = { common: 1, uncommon: 2, rare: 4, legendary: 6 };
const gear = (over: Partial<Gear> = {}): Gear => ({ rod: 1, float: 1, boat: 3, sonar: 1, ...over });
const inWater = (water: Water) => SPECIES.filter((s) => s.water === water);
const casts = (water: Water, g: Gear, count: number, seed = 1) => {
  const rng = createRng(seed);
  return Array.from({ length: count }, () => drawCast(water, g, rng));
};
/** Ułamek zakresu długości gatunku. */
const share = ({ species, mm }: { species: SpeciesId; mm: number }) => {
  const [min, max] = speciesOf(species).mm;
  return (mm - min) / (max - min);
};

describe("katalog", () => {
  test("ma 24 gatunki o stałych, niepowtarzalnych id", () => {
    // Klucze w bazie: tej listy nie wolno zmieniać, można tylko dopisywać.
    expect(SPECIES.map((s) => s.id)).toEqual([
      "ploc", "karas", "lin", "karp", "wzdrega", "amur", "wegorz", "zlota-rybka",
      "okon", "leszcz", "sandacz", "szczupak", "sielawa", "bolen", "sum", "szczupak-widmo",
      "sledz", "makrela", "fladra", "dorsz", "belona", "halibut", "miecznik", "latimeria",
    ]);
    expect(new Set(SPECIES.map((s) => s.name)).size).toBe(24);
  });

  test("każde łowisko ma 4 pospolite, 2 niepospolite, 1 rzadki i 1 legendarny gatunek", () => {
    expect(WATERS).toEqual(["staw", "jezioro", "glebina"]);
    for (const water of WATERS) {
      const count = (rarity: Rarity) => inWater(water).filter((s) => s.rarity === rarity).length;
      expect([count("common"), count("uncommon"), count("rare"), count("legendary")], water).toEqual([4, 2, 1, 1]);
    }
  });

  test("same pospolite dają na każdym łowisku wszystkie wielkości i temperamenty", () => {
    for (const water of WATERS) {
      const common = inWater(water).filter((s) => s.rarity === "common");
      expect(new Set(common.map((s) => s.size))).toEqual(new Set(SIZES));
      expect(new Set(common.map((s) => s.temperament))).toEqual(new Set(TEMPERAMENTS));
    }
  });

  test("legendarna ryba ma cień jak któraś pospolita z tego łowiska", () => {
    for (const legend of SPECIES.filter((s) => s.rarity === "legendary")) {
      const twins = inWater(legend.water).filter((s) => s.rarity === "common" && s.size === legend.size && s.temperament === legend.temperament);
      expect(twins.length, legend.id).toBe(1);
    }
  });

  test("klasy, długości i monety są całkowite, a zakresy rosną", () => {
    for (const s of SPECIES) {
      expect(RODS, s.id).toContain(s.weight);
      for (const [min, max] of [s.mm, s.coins]) {
        expect(Number.isInteger(min) && Number.isInteger(max) && min > 0 && max > min, s.id).toBe(true);
      }
    }
  });

  test("ceny sprzętu: przeciętny gracz łowi na następny zakup najwyżej około 90 ryb (symulacja z 27-14)", () => {
    expect(GEAR).toEqual({ rod: [0, 450, 2600, 7500], float: [0, 400, 1300, 2100, 4500, 9500], boat: [0, 1000, 4800], sonar: [0, 1600, 3600, 8500] });
  });

  test("sprzęt ma 4 wędki, 6 spławików, 3 łódki i 4 poziomy echosondy, pierwszy poziom za darmo, każdy następny droższy", () => {
    expect([GEAR.rod.length, GEAR.float.length, GEAR.boat.length, GEAR.sonar.length]).toEqual([4, 6, 3, 4]);
    for (const prices of Object.values(GEAR)) {
      expect(prices[0]).toBe(0);
      for (let i = 1; i < prices.length; i++) expect(prices[i]).toBeGreaterThan(prices[i - 1]);
    }
  });
});

describe("rzut", () => {
  test("daje po jednej rybie każdej wielkości z tego łowiska", () => {
    for (const water of WATERS) {
      for (const float of FLOATS) {
        for (const cast of casts(water, gear({ float }), 200)) {
          expect(cast.map((fish) => speciesOf(fish.species).size)).toEqual([...SIZES]);
          for (const fish of cast) expect(speciesOf(fish.species).water).toBe(water);
        }
      }
    }
  });

  test("to samo ziarno daje ten sam rzut, a całość to zwykły JSON", () => {
    const [cast] = casts("jezioro", gear({ float: 6 }), 1, 7);
    expect(casts("jezioro", gear({ float: 6 }), 1, 7)[0]).toEqual(cast);
    expect(casts("jezioro", gear({ float: 6 }), 1, 8)[0]).not.toEqual(cast);
    expect(JSON.parse(JSON.stringify(cast))).toEqual(cast);
  });

  test("łowisko bez swojej łódki jest zamknięte", () => {
    WATERS.forEach((water, i) => {
      for (const boat of [1, 2, 3]) {
        const cast = () => drawCast(water, gear({ boat }), createRng(1));
        if (boat > i) expect(cast).not.toThrow();
        else expect(cast).toThrow();
      }
    });
  });

  test("spławik otwiera rzadkości po kolei, a najlepszy daje wszystkie 24 gatunki", () => {
    for (const water of WATERS) {
      for (const float of FLOATS) {
        const seen = new Set(casts(water, gear({ float }), 5000).flat().map((fish) => fish.species));
        const open = inWater(water).filter((s) => OPENS[s.rarity] <= float);
        expect(seen, `${water} ${float}`).toEqual(new Set(open.map((s) => s.id)));
      }
    }
  });

  test("lepszy spławik poprawia szanse, a legendarna bierze w około 1% rzutów z najlepszym", () => {
    for (const water of WATERS) {
      // Rzuty losowane raz na spławik: plany szarpnięć są drogie.
      const drawn = FLOATS.map((float) => casts(water, gear({ float }), 8000).map((cast) => cast.map((fish) => speciesOf(fish.species).rarity)));
      const odds = (float: number, rarity: Rarity) => drawn[float - 1].filter((cast) => cast.includes(rarity)).length / 8000;
      // Spławiki 3 i 5 niczego nie otwierają, więc muszą być odczuwalnie lepsze od poprzednich.
      for (const float of [3, 5]) expect(odds(float, "uncommon")).toBeGreaterThan(odds(float - 1, "uncommon") * 1.1);
      expect(odds(5, "rare")).toBeGreaterThan(odds(4, "rare") * 1.3);
      for (const rarity of ["uncommon", "rare"] as const) expect(odds(6, rarity)).toBeGreaterThan(odds(5, rarity) * 0.9);
      const legendary = odds(6, "legendary");
      expect(legendary).toBeGreaterThan(0.005);
      expect(legendary).toBeLessThan(0.02);
    }
  });

  test("wędka, łódka i echosonda nie zmieniają losowania", () => {
    const base = casts("staw", gear({ rod: 1, boat: 1, float: 3 }), 50);
    expect(casts("staw", gear({ rod: 4, boat: 3, float: 3, sonar: 4 }), 50)).toEqual(base);
  });

  test("długość jest całkowita, w zakresie gatunku i ma ten sam rozkład przy każdym spławiku", () => {
    for (const float of FLOATS) {
      const fish = WATERS.flatMap((water) => casts(water, gear({ float }), 4000)).flat();
      expect(fish.filter((f) => !Number.isInteger(f.mm) || share(f) < 0 || share(f) > 1)).toEqual([]);
      // Kwadrat losowej liczby: powyżej progu p jest 1 - √p ryb.
      for (const edge of [0.25, 0.6, 0.95]) {
        const above = fish.filter((f) => share(f) >= edge).length / fish.length;
        expect(Math.abs(above - (1 - Math.sqrt(edge))), `spławik ${float}, próg ${edge}`).toBeLessThan(0.01);
      }
    }
  });

  test("plan szarpnięć mieści każdą zapowiedź", () => {
    for (const { jerks } of casts("glebina", gear({ float: 6 }), 100).flat()) {
      expect(jerks.length).toBeGreaterThan(0);
      let end = 0;
      for (const { at, ticks } of jerks) {
        expect(at - JERK_WARNING).toBeGreaterThanOrEqual(end);
        end = at + ticks;
      }
    }
  });
});

describe("premie", () => {
  /** Płoć ma od 120 do 350 mm: brąz od 258, srebro od 304, złoto od 339. */
  const [none, bronze, silver, gold] = [200, 260, 310, 345];
  const { staw } = BONUS;

  test("rosną z łowiskiem i z kolorem medalu", () => {
    expect(BONUS).toEqual({
      staw: { species: 20, bronze: 10, silver: 20, gold: 50 },
      jezioro: { species: 100, bronze: 50, silver: 100, gold: 250 },
      glebina: { species: 300, bronze: 150, silver: 300, gold: 750 },
    });
  });

  test("nowy gatunek płaci raz, a od razu z medalem płaci też za medal", () => {
    expect(bonuses("ploc", none, undefined)).toEqual([{ kind: "species", coins: staw.species }]);
    expect(bonuses("ploc", bronze, undefined)).toEqual([{ kind: "species", coins: staw.species }, { kind: "bronze", coins: staw.bronze }]);
    expect(bonuses("ploc", none, none)).toEqual([]);
  });

  test("lepszy medal płaci za wszystkie pominięte kolory, a ten sam albo gorszy nic", () => {
    expect(bonuses("ploc", gold, none)).toEqual([{ kind: "gold", coins: staw.bronze + staw.silver + staw.gold }]);
    expect(bonuses("ploc", gold, bronze)).toEqual([{ kind: "gold", coins: staw.silver + staw.gold }]);
    for (const [now, best] of [[bronze, bronze], [bronze + 5, bronze], [bronze, gold], [silver, gold], [gold, gold]]) expect(bonuses("ploc", now, best)).toEqual([]);
  });
});

test("echosonda obejmuje kolejne łowiska od poziomu 2", () => {
  for (const sonar of [1, 2, 3, 4]) expect(WATERS.filter((water) => hasSonar(water, gear({ sonar })))).toEqual(WATERS.slice(0, sonar - 1));
});

describe("ryba w holu", () => {
  test("ma wielkość, temperament, klasę i szarpnięcia, bez gatunku i długości", () => {
    const fish = { species: "sum" as const, mm: 2500, jerks: [{ at: 90, ticks: 40 }] };
    expect(haulFish(fish)).toEqual({ size: "big", temperament: "stubborn", weight: 4, jerks: fish.jerks, vigor: 1.1 });
  });

  test("długość zmienia siłę od 0,9 do 1,1 w pięciu stopniach, żeby nie zdradzała centymetrów", () => {
    for (const { id, mm: [min, max] } of SPECIES) {
      const vigors = Array.from({ length: max - min + 1 }, (_, i) => haulFish({ species: id, mm: min + i, jerks: [] }).vigor ?? NaN);
      expect(vigors).toEqual([...vigors].sort((a, b) => a - b));
      const steps = [...new Set(vigors)];
      expect(steps).toHaveLength(5);
      expect(steps[0]).toBeCloseTo(0.9);
      expect(steps[2]).toBeCloseTo(1);
      expect(steps[4]).toBeCloseTo(1.1);
    }
  });
});

describe("medale i monety", () => {
  test("medal jest od 60, 80 i 95% zakresu długości gatunku", () => {
    for (const { id, mm: [min, max] } of SPECIES) {
      const at = (percent: number) => min + Math.ceil(((max - min) * percent) / 100);
      expect(medal(id, min)).toBeNull();
      expect([medal(id, at(60) - 1), medal(id, at(60))]).toEqual([null, "bronze"]);
      expect([medal(id, at(80) - 1), medal(id, at(80))]).toEqual(["bronze", "silver"]);
      expect([medal(id, at(95) - 1), medal(id, at(95))]).toEqual(["silver", "gold"]);
      expect(medal(id, max)).toBe("gold");
    }
  });

  test("monety są całkowite, nie maleją z długością i trafiają w oba końce zakresu", () => {
    for (const { id, mm: [min, max], coins: [low, high] } of SPECIES) {
      expect([coins(id, min), coins(id, max)]).toEqual([low, high]);
      let last = low;
      for (let mm = min; mm <= max; mm++) {
        const value = coins(id, mm);
        expect(Number.isInteger(value)).toBe(true);
        expect(value).toBeGreaterThanOrEqual(last);
        last = value;
      }
    }
  });

  test("na jednym łowisku rzadsza ryba tej samej wielkości jest warta więcej", () => {
    const order: Rarity[] = ["common", "uncommon", "rare", "legendary"];
    const middle = (id: SpeciesId) => speciesOf(id).coins[0] + speciesOf(id).coins[1];
    for (const water of WATERS) {
      for (const size of SIZES as readonly Size[]) {
        const same = inWater(water).filter((s) => s.size === size).sort((a, b) => order.indexOf(a.rarity) - order.indexOf(b.rarity));
        for (let i = 1; i < same.length; i++) {
          if (same[i].rarity !== same[i - 1].rarity) expect(middle(same[i].id), same[i].id).toBeGreaterThan(middle(same[i - 1].id));
        }
      }
    }
  });
});

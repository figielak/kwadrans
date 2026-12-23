import { describe, expect, test } from "vitest";
import { createRng } from "./core.ts";
import { createHaul, haulPhase, MAX_TICKS, replayHaul, type Size, SIZES, stepHaul, TICKS_PER_SECOND } from "./ryby.ts";
import { BONUS, bonuses, coins, GEAR, haulFish, SPECIES, type SpeciesId, speciesOf, WATERS } from "./rybyGatunki.ts";
import { act, type Action, actionSchema, newSave, type Outcome, publicSave, readSave, type Refusal, type Save } from "./rybyWyprawa.ts";

// Testy napisane przed implementacją. Ustalają zasady z ZASADY-GIER.md §19:
// - zapis to zwykły JSON: wersja, monety, sprzęt, wyprawa albo null,
// - wyprawa trwa, dopóki gracz nie wróci na brzeg: wybór cienia, hol, monety od razu; strata nic nie daje i zaczyna następny rzut,
// - ten sam wynik wysłany drugi raz dostaje pierwszą odpowiedź i nie płaci ponownie,
// - nowy gatunek i pierwszy medal danego koloru w gatunku dają jednorazową premię, liczoną z albumu sprzed połowu,
// - wynik szybszy niż hol (tolerancja 1 s) jest odrzucany,
// - pierwsza wyprawa profilu uczy: dwa rzuty z jedną małą rybą, najpierw bez szarpnięć, od trzeciego zwykły wybór,
// - sprzęt kupuje się po kolei i poza wyprawą,
// - `publicSave` nie zdradza gatunku ani długości cieni; echosonda dodaje tylko, że gatunku nie ma jeszcze w albumie.

const NOW = 1_000_000;
/** Pusty album. */
const NONE: ReadonlySet<SpeciesId> = new Set();
const RICH = 1_000_000;
/** Album z najdłuższą rybą każdego gatunku: żadna następna nie daje premii. */
const FULL: ReadonlyMap<SpeciesId, number> = new Map(SPECIES.map((s) => [s.id, s.mm[1]]));

/** Akcja, która musi się udać. */
function ok(save: Save, action: Action, now = NOW, seed = 1, album = FULL): Outcome {
  const result = act(save, action, createRng(seed), now, album);
  if ("refusal" in result) throw new Error(`Odmowa: ${result.refusal}`);
  return result;
}
const refused = (save: Save, action: Action, now = NOW): Refusal | null => {
  const result = act(save, action, createRng(1), now, FULL);
  return "refusal" in result ? result.refusal : null;
};
/** Gracz po nauce; pierwsza wyprawa profilu ma osobne testy. */
const save = (over: Partial<Save> = {}): Save => ({ ...newSave(), hauls: 10, ...over });
const started = (seed = 1, over: Partial<Save> = {}) => ok(save(over), { type: "startTrip", water: "staw" }, NOW, seed).save;
const picked = (seed = 1, size: Size = "small", over: Partial<Save> = {}) => ok(started(seed, over), { type: "pick", size }).save;

const hookedOf = (s: Save) => {
  if (!s.trip?.hooked) throw new Error("Brak ryby na haczyku");
  return s.trip.hooked;
};
const hidden = (s: Save) => {
  if (!s.trip) throw new Error("Brak wyprawy");
  const fish = s.trip.shadows.find((f) => speciesOf(f.species).size === hookedOf(s).size);
  if (!fish) throw new Error("Brak ryby tej wielkości");
  return fish;
};
/** Zapis uważnego holu ryby na haczyku i czas, kiedy najwcześniej się kończy. */
function haul(s: Save) {
  const fish = haulFish(hidden(s));
  let state = createHaul(fish, s.gear.rod);
  let holding = false;
  const ticks: number[] = [];
  while (state.status === "fighting") {
    const next = haulPhase(fish, state.tick) === "calm" && state.tension < 60;
    if (next !== holding) ticks.push(state.tick);
    holding = next;
    state = stepHaul(state, holding);
  }
  const { waitMs } = hookedOf(s);
  return { landed: state.status === "landed", end: NOW + waitMs + (state.tick / TICKS_PER_SECOND) * 1000, action: { type: "finish", haul: hookedOf(s).id, ticks } satisfies Action };
}
const lose = (s: Save): Action => ({ type: "finish", haul: hookedOf(s).id, ticks: [] });

describe("zapis", () => {
  test("nowy gracz ma zero monet, pierwszy poziom sprzętu i żadnej wyprawy", () => {
    expect(newSave()).toMatchObject({ version: 2, coins: 0, gear: { rod: 1, float: 1, boat: 1, sonar: 1 }, trip: null });
  });

  test("akcja nie zmienia poprzedniego zapisu, a każdy stan to zwykły JSON", () => {
    let s = save({ coins: RICH });
    for (const action of [{ type: "buy", item: "rod", level: 2 }, { type: "startTrip", water: "staw" }, { type: "pick", size: "small" }] satisfies Action[]) {
      const copy = structuredClone(s);
      const next = ok(s, action).save;
      expect(s).toEqual(copy);
      expect(JSON.parse(JSON.stringify(next))).toEqual(next);
      s = next;
    }
    const copy = structuredClone(s);
    const { action, end } = haul(s);
    ok(s, action, end);
    expect(s).toEqual(copy);
  });
});

describe("wczytanie zapisu", () => {
  test("bieżąca wersja wraca bez zmian, razem z rybą na haczyku", () => {
    const s = picked();
    expect(readSave(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });

  test("inna wersja zachowuje monety, sprzęt i numer holu, a traci tylko wyprawę", () => {
    const old = { version: 1, coins: 777, gear: { rod: 3, float: 2, boat: 2 }, hauls: 41, trip: { water: "staw", rubbish: true } };
    expect(readSave(old)).toEqual({ ...newSave(), coins: 777, gear: { rod: 3, float: 2, boat: 2, sonar: 1 }, hauls: 41 });
  });

  test("zepsuty zapis rzuca, zamiast po cichu wyzerować postęp", () => {
    for (const bad of [null, "x", {}, { version: 0 }, { version: 0, coins: "5", gear: {}, hauls: 1 }, { version: 0, coins: 5, gear: null, hauls: 1 }, { version: 0, coins: 5, gear: {} }]) {
      expect(() => readSave(bad), JSON.stringify(bad)).toThrow();
    }
  });
});

describe("wyprawa", () => {
  test("startuje z pierwszym rzutem i trzema cieniami", () => {
    const { trip } = started();
    expect(trip).toMatchObject({ water: "staw", hooked: null, casts: 0, landed: 0, row: 0, coins: 0, best: null });
    expect(trip?.shadows.map((f) => speciesOf(f.species).size)).toEqual([...SIZES]);
  });

  test("zamknięte łowisko i druga wyprawa naraz są odrzucane", () => {
    expect(refused(save(), { type: "startTrip", water: "jezioro" })).toBe("water");
    expect(refused(save({ gear: { rod: 1, float: 1, boat: 2, sonar: 1 } }), { type: "startTrip", water: "jezioro" })).toBeNull();
    expect(refused(started(), { type: "startTrip", water: "staw" })).toBe("phase");
  });

  test("wyciągnięta ryba płaci od razu i zaczyna następny rzut", () => {
    let checked = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const before = picked(seed);
      const { landed, action, end } = haul(before);
      if (!landed) continue;
      const { species, mm } = hidden(before);
      const { save: after, events } = ok(before, action, end, seed + 100);
      const paid = coins(species, mm);
      expect(events).toEqual([{ type: "caught", species, mm, coins: paid }]);
      expect(after.coins).toBe(before.coins + paid);
      expect(after.trip).toMatchObject({ hooked: null, casts: 1, landed: 1, row: 1, coins: paid, best: { species, mm, coins: paid } });
      expect(after.trip?.shadows).not.toEqual(before.trip?.shadows);
      checked++;
    }
    expect(checked).toBeGreaterThan(20);
  });

  test("stracona ryba nic nie daje i zużywa rzut", () => {
    const before = picked();
    const { save: after, events } = ok(before, lose(before));
    expect(events).toEqual([{ type: "lost", reason: "slack" }]);
    expect(after.coins).toBe(before.coins);
    expect(after.trip).toMatchObject({ hooked: null, casts: 1, landed: 0, row: 0, coins: 0, best: null });
  });

  test("wyprawa nie ma limitu rzutów, a jej zapis nie rośnie", () => {
    let s = started();
    const sizes = [];
    for (let cast = 1; cast <= 200; cast++) {
      s = ok(s, { type: "pick", size: SIZES[cast % 3] }, NOW, cast).save;
      s = ok(s, lose(s), NOW, cast).save;
      expect(s.trip?.casts).toBe(cast);
      sizes.push(JSON.stringify({ ...s.trip, shadows: [] }).length);
    }
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThan(10);
  });

  test("wyprawa pamięta monety, serię i najcenniejszą rybę, a strata przerywa tylko serię", () => {
    let s = started(3);
    const paid: number[] = [];
    for (let cast = 1; cast <= 8; cast++) {
      s = ok(s, { type: "pick", size: "small" }, NOW, cast).save;
      const { action, end } = haul(s);
      const result = ok(s, action, end, cast + 50);
      s = result.save;
      for (const e of result.events) if (e.type === "caught") paid.push(e.coins);
    }
    expect(paid.length).toBeGreaterThan(3);
    expect(s.trip).toMatchObject({ casts: 8, landed: paid.length, coins: paid.reduce((a, b) => a + b, 0), best: { coins: Math.max(...paid) } });
    s = ok(s, { type: "pick", size: "small" }).save;
    const after = ok(s, lose(s)).save;
    expect(after.trip).toEqual({ ...s.trip, hooked: null, shadows: after.trip?.shadows, casts: 9, row: 0 });
  });

  test("wyprawę można przerwać także w trakcie holu, a monety zostają", () => {
    expect(ok(started(1, { coins: 50 }), { type: "leaveTrip" }).save).toMatchObject({ coins: 50, trip: null });
    expect(ok(picked(1, "big", { coins: 50 }), { type: "leaveTrip" }).save).toMatchObject({ coins: 50, trip: null });
  });

  test("akcja w złej fazie jest odrzucana", () => {
    const finish: Action = { type: "finish", haul: 1, ticks: [] };
    for (const action of [{ type: "pick", size: "small" }, finish, { type: "leaveTrip" }] satisfies Action[]) expect(refused(save(), action)).toBe("phase");
    expect(refused(started(), finish)).toBe("phase");
    expect(refused(picked(), { type: "pick", size: "small" })).toBe("phase");
  });
});

describe("nauka w pierwszej wyprawie", () => {
  const CASTS = 6;
  /** Pierwsze rzuty nowego profilu; każdą rybę oddaje, a na końcu wraca na brzeg. */
  const firstTrip = (seed: number) => {
    let s = ok(newSave(), { type: "startTrip", water: "staw" }, NOW, seed).save;
    const casts = [];
    while (s.trip && casts.length < CASTS) {
      casts.push({ shadows: s.trip.shadows, lessons: publicSave(s, NONE).trip?.lessons });
      s = ok(s, { type: "pick", size: "small" }, NOW, seed + casts.length).save;
      s = ok(s, lose(s), NOW, seed + 100 * casts.length).save;
    }
    return { casts, after: ok(s, { type: "leaveTrip" }).save };
  };

  test("dwa rzuty mają po jednej małej pospolitej rybie, pierwszą bez szarpnięć, a od trzeciego jest zwykły wybór", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const { casts } = firstTrip(seed);
      expect(casts).toHaveLength(CASTS);
      expect(casts.map((c) => c.shadows.length)).toEqual([1, 1, ...Array(CASTS - 2).fill(3)]);
      for (const { shadows: [fish] } of casts.slice(0, 2)) expect(speciesOf(fish.species)).toMatchObject({ size: "small", rarity: "common" });
      expect(casts[0].shadows[0].jerks).toEqual([]);
      expect(casts[1].shadows[0].jerks.length).toBeGreaterThan(0);
      expect(casts.every((c) => c.lessons)).toBe(true);
    }
  });

  test("pierwszą rybę wyciąga samo trzymanie, a druga szarpnie, zanim da się ją wyciągnąć", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const [first, second] = firstTrip(seed).casts.map((c) => c.shadows[0]);
      expect(replayHaul(haulFish(first), [0], 1).status).toBe("landed");
      let state = createHaul(haulFish(second), 1);
      while (state.tick < second.jerks[0].at && state.status === "fighting") state = stepHaul(state, true);
      expect(state.status).toBe("fighting");
    }
  });

  test("w nauce nie ma innych cieni do wyboru", () => {
    const s = ok(newSave(), { type: "startTrip", water: "staw" }).save;
    expect([refused(s, { type: "pick", size: "big" }), refused(s, { type: "pick", size: "small" })]).toEqual(["input", null]);
  });

  test("następna wyprawa jest już bez nauki, także gdy pierwszą przerwano po holu", () => {
    const after = firstTrip(1).after;
    const quit = ok(ok(ok(newSave(), { type: "startTrip", water: "staw" }).save, { type: "pick", size: "small" }).save, { type: "leaveTrip" }).save;
    for (const s of [after, quit]) {
      const next = ok(s, { type: "startTrip", water: "staw" }).save;
      expect(next.trip?.shadows).toHaveLength(3);
      expect(publicSave(next, NONE).trip?.lessons).toBe(false);
    }
  });
});

describe("wynik holu", () => {
  /** Pierwsze ziarno, przy którym uważny gracz wyciąga rybę. */
  const landing = () => {
    for (let seed = 1; ; seed++) {
      const s = picked(seed);
      const h = haul(s);
      if (h.landed) return { s, ...h };
    }
  };

  test("ten sam wynik drugi raz daje pierwszą odpowiedź i nie płaci ponownie", () => {
    const { s, action, end } = landing();
    const first = ok(s, action, end);
    const again = ok(first.save, action, end + 5000, 99);
    expect(again.events).toEqual(first.events);
    expect(again.save).toEqual(first.save);
    // Powtórka z inną treścią też niczego nie zmienia.
    expect(ok(first.save, { ...action, ticks: [] }, end).events).toEqual(first.events);
    // Także gdy gracz zdążył już wybrać następny cień.
    const next = ok(first.save, { type: "pick", size: "big" }, end).save;
    expect(ok(next, action, end)).toEqual({ save: next, events: first.events });
  });

  test("wynik można powtórzyć także po powrocie na brzeg, a starszego już nie", () => {
    let s = picked();
    const old = lose(s);
    s = ok(ok(s, old).save, { type: "pick", size: "small" }).save;
    const last = lose(s);
    const { save: settled, events } = ok(s, last);
    const ashore = ok(settled, { type: "leaveTrip" }).save;
    expect(ok(ashore, last)).toEqual({ save: ashore, events });
    expect(refused(ashore, old)).toBe("phase");
  });

  test("numer holu nie powtarza się między wyprawami", () => {
    const first = picked();
    const again = ok(ok(ok(first, { type: "leaveTrip" }).save, { type: "startTrip", water: "staw" }).save, { type: "pick", size: "small" }).save;
    expect(hookedOf(again).id).toBeGreaterThan(hookedOf(first).id);
    expect(refused(again, lose(first))).toBe("phase");
  });

  test("wyciągnięcie szybsze niż hol jest odrzucane z tolerancją 1 s", () => {
    const { s, action, end } = landing();
    expect(refused(s, action, end - 1001)).toBe("early");
    expect(refused(s, action, end - 999)).toBeNull();
    // Hol trwa dalej, więc uczciwy wynik po czasie przechodzi.
    expect(refused(s, action, end)).toBeNull();
  });

  test("strata nie czeka na zegar", () => {
    const s = picked();
    expect(refused(s, lose(s), NOW)).toBeNull();
  });

  test("zepsuty zapis dotknięć jest odrzucany", () => {
    const s = picked();
    for (const ticks of [[5, 5], [9, 4], [-1], [1.5], [MAX_TICKS]]) expect(refused(s, { type: "finish", haul: hookedOf(s).id, ticks }, NOW + 1e6)).toBe("input");
  });

  test("ryba bierze po 1-3 s", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const { waitMs } = hookedOf(ok(started(), { type: "pick", size: "small" }, NOW, seed).save);
      expect(Number.isInteger(waitMs)).toBe(true);
      expect(waitMs).toBeGreaterThanOrEqual(1000);
      expect(waitMs).toBeLessThanOrEqual(3000);
    }
  });
});

describe("premie", () => {
  const catches = () =>
    Array.from({ length: 60 }, (_, i) => picked(i + 1, "medium")).flatMap((s) => {
      const h = haul(s);
      return h.landed ? [{ s, ...h, fish: hidden(s) }] : [];
    });
  const sum = (list: readonly { coins: number }[]) => list.reduce((total, b) => total + b.coins, 0);

  test("wchodzą do monet i zarobku wyprawy, a cena ryby zostaje osobno", () => {
    const all = catches();
    expect(all.length).toBeGreaterThan(30);
    for (const { s, action, end, fish: { species, mm } } of all) {
      const { save: after, events } = ok(s, action, end, 1, new Map());
      const extra = bonuses(species, mm, undefined);
      const paid = coins(species, mm);
      expect(extra[0]).toEqual({ kind: "species", coins: BONUS.staw.species });
      expect(events).toEqual([{ type: "caught", species, mm, coins: paid, bonuses: extra }]);
      expect(after.coins - s.coins).toBe(paid + sum(extra));
      expect(after.trip).toMatchObject({ coins: paid + sum(extra), best: { species, mm, coins: paid } });
    }
  });

  test("powtórzony wynik oddaje tę samą premię i nie płaci jej drugi raz, także gdy ryba jest już w albumie", () => {
    const { s, action, end, fish } = catches()[0];
    const first = ok(s, action, end, 1, new Map());
    expect(ok(first.save, action, end, 1, new Map([[fish.species, fish.mm]]))).toEqual({ save: first.save, events: first.events });
  });

  test("strata nie daje premii", () => {
    const s = picked();
    expect(ok(s, lose(s), NOW, 1, new Map()).save.coins).toBe(s.coins);
  });
});

describe("sklep", () => {
  test("kupuje następny poziom za jego cenę, aż do ostatniego", () => {
    for (const item of ["rod", "float", "boat", "sonar"] as const) {
      let s = save({ coins: RICH });
      let spent = 0;
      for (let level = 2; level <= GEAR[item].length; level++) {
        const { save: next, events } = ok(s, { type: "buy", item, level });
        spent += GEAR[item][level - 1];
        expect(events).toEqual([{ type: "bought", item, level }]);
        expect([next.gear[item], next.coins]).toEqual([level, RICH - spent]);
        s = next;
      }
      expect(refused(s, { type: "buy", item, level: GEAR[item].length + 1 })).toBe("max");
    }
  });

  test("brakuje jednej monety: odmowa, dokładna kwota wystarcza", () => {
    const price = GEAR.float[1];
    expect(refused(save({ coins: price - 1 }), { type: "buy", item: "float", level: 2 })).toBe("coins");
    expect(ok(save({ coins: price }), { type: "buy", item: "float", level: 2 }).save.coins).toBe(0);
  });

  test("powtórzony zakup nie kupuje następnego poziomu, a poziomów nie da się przeskoczyć", () => {
    const once = ok(save({ coins: RICH }), { type: "buy", item: "rod", level: 2 }).save;
    expect(refused(once, { type: "buy", item: "rod", level: 2 })).toBe("level");
    expect(refused(once, { type: "buy", item: "rod", level: 4 })).toBe("level");
    const last = GEAR.rod.length;
    expect(refused(save({ coins: RICH, gear: { rod: last, float: 1, boat: 1, sonar: 1 } }), { type: "buy", item: "rod", level: last })).toBe("level");
  });

  test("w trakcie wyprawy sklep jest zamknięty", () => {
    expect(refused(started(1, { coins: RICH }), { type: "buy", item: "rod", level: 2 })).toBe("phase");
  });
});

describe("widok gracza", () => {
  const rich: Partial<Save> = { gear: { rod: 4, float: 6, boat: 3, sonar: 4 } };

  test("cienie mają tylko wielkość i temperament", () => {
    const s = started(3);
    expect(publicSave(s, NONE).trip?.shadows).toEqual(
      s.trip?.shadows.map((f) => ({ size: speciesOf(f.species).size, temperament: speciesOf(f.species).temperament })),
    );
    expect(publicSave(s, NONE).trip?.fish).toBeNull();
  });

  test("po wyborze dochodzą liczby holu tylko tej jednej ryby, a hol u klienta jest ten sam co na serwerze", () => {
    for (let seed = 1; seed <= 20; seed++) {
      for (const size of SIZES) {
        const s = picked(seed, size);
        const view = publicSave(s, NONE);
        const fish = view.trip?.fish;
        if (!fish) throw new Error("Brak ryby w widoku");
        expect(fish.jerks).toEqual(hidden(s).jerks);
        const { action } = haul(s);
        const [client, server] = [replayHaul(fish, action.ticks, view.gear.rod), replayHaul(haulFish(hidden(s)), action.ticks, s.gear.rod)];
        expect({ ...client, fish: null }).toEqual({ ...server, fish: null });
      }
    }
  });

  test("nigdzie nie ma gatunku ani długości cieni, przed holem i w jego trakcie", () => {
    for (let seed = 1; seed <= 100; seed++) {
      for (const s of [started(seed, rich), picked(seed, "medium", rich)]) {
        // Szarpnięcia i czas brania są jawne, a mogą się przypadkiem równać czyjejś długości.
        const text = JSON.stringify(publicSave(s, NONE), (key, value: unknown) => (key === "jerks" || key === "waitMs" ? undefined : value));
        for (const { species, mm } of s.trip?.shadows ?? []) {
          expect(text).not.toContain(species);
          expect(text).not.toMatch(new RegExp(`:${mm}\\b`));
        }
        expect(text).not.toMatch(/species|"mm"|legendary|rare/);
      }
    }
  });

  test("klasa ryby, którą wędka udźwignie, nie zdradza legendarnej", () => {
    const s = picked(1, "small", { gear: { rod: 4, float: 6, boat: 3, sonar: 4 } });
    expect(publicSave(s, NONE).trip?.fish?.weight).toBe(4);
  });

  test("echosonda zaznacza cienie gatunków spoza albumu, tylko na swoich łowiskach", () => {
    for (const [i, water] of WATERS.entries()) {
      for (const sonar of [1, 2, 3, 4]) {
        for (let seed = 1; seed <= 20; seed++) {
          const s = ok(save({ gear: { rod: 1, float: 6, boat: 3, sonar } }), { type: "startTrip", water }, NOW, seed).save;
          // Co drugi gatunek jest już w albumie.
          const album = new Set(SPECIES.filter((_, n) => n % 2).map((species) => species.id));
          const expected = s.trip?.shadows.map((f) => (sonar > i + 1 ? !album.has(f.species) : undefined));
          expect(publicSave(s, album).trip?.shadows.map((f) => f.unseen)).toEqual(expected);
        }
      }
    }
  });

  test("przebieg wyprawy jest jawny", () => {
    const run = { casts: 7, landed: 5, row: 2, coins: 90, best: { species: "karp" as const, mm: 500, coins: 33 } };
    const s = started();
    if (!s.trip) throw new Error("Brak wyprawy");
    expect(publicSave({ ...s, trip: { ...s.trip, ...run } }, NONE).trip).toMatchObject(run);
  });
});

describe("akcje z sieci", () => {
  test("schemat przyjmuje pięć akcji", () => {
    const actions: Action[] = [{ type: "startTrip", water: "glebina" }, { type: "pick", size: "big" }, { type: "finish", haul: 3, ticks: [0, 40] }, { type: "buy", item: "sonar", level: 2 }, { type: "leaveTrip" }];
    for (const action of actions) expect(actionSchema.parse(action)).toEqual(action);
  });

  test("odrzuca nieznane i zepsute", () => {
    const long = Array.from({ length: MAX_TICKS + 1 }, (_, i) => i);
    const bad = [
      null, "pick", {}, { type: "cheat" }, { type: "startTrip", water: "ocean" }, { type: "pick", size: "huge" }, { type: "buy", item: "coins", level: 2 }, { type: "buy", item: "rod" }, { type: "buy", item: "rod", level: 1.5 },
      { type: "finish", haul: 1 }, { type: "finish", haul: 1, ticks: [0.5] }, { type: "finish", haul: 1, ticks: ["1"] }, { type: "finish", haul: 1, ticks: long },
    ];
    for (const action of bad) expect(actionSchema.safeParse(action).success, JSON.stringify(action)?.slice(0, 60)).toBe(false);
  });
});

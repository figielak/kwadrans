import { describe, expect, test } from "vitest";
import { createRng } from "./core.ts";
import { createHaul, haulPhase, type Size, SIZES, stepHaul, TICKS_PER_SECOND } from "./ryby.ts";
import { coins, haulFish, isOpen, SPECIES, speciesOf, WATERS } from "./rybyGatunki.ts";
import type { Action } from "./rybyWyprawa.ts";
import { actAttempt, type Attempt, CONTEST, contestActionSchema, contestPoints, contestTable, contestWater, publicAttempt, startAttempt } from "./rybyZawody.ts";

// Testy napisane przed implementacją. Ustalają zasady z ZASADY-GIER.md §19, „Zawody tygodnia”:
// - łowiska zmieniają się co tydzień po kolei, a sprzęt jest pożyczony i zależy tylko od łowiska,
// - podejście to 10 rzutów; ryby rzutu zależą tylko od jego losowości, a nie od wcześniejszych wyborów,
// - punkty to monety za rybę, a za dużą połowa, bez premii; strata daje 0 i zużywa rzut,
// - w podejściu nie ma sklepu, nauki ani echosondy, a gatunek i długość są tajne jak na wyprawie,
// - liczy się najlepsze podejście, a równe punkty to to samo miejsce.

const NOW = 1_000_000;
const LATER = NOW + 10 * 60_000;
/** Losowość ryb jednego rzutu, wspólna dla wszystkich graczy. */
const castRng = (cast: number) => createRng(1000 + cast);
const start = (water: (typeof WATERS)[number] = "staw") => startAttempt(water, castRng(0));

function ok(attempt: Attempt, action: Action, now = LATER, rng = castRng(attempt.trip.casts + 1)) {
  const result = actAttempt(attempt, action, rng, now);
  if ("refusal" in result) throw new Error(`Odmowa: ${result.refusal}`);
  return result;
}
const refusal = (attempt: Attempt, action: Action, now = LATER) => {
  const result = actAttempt(attempt, action, castRng(99), now);
  return "refusal" in result ? result.refusal : null;
};
const pick = (attempt: Attempt, size: Size = "small", waitSeed = 5) => ok(attempt, { type: "pick", size }, NOW, createRng(waitSeed)).attempt;

const hookedOf = ({ trip }: Attempt) => {
  if (!trip.hooked) throw new Error("Brak ryby na haczyku");
  return trip.hooked;
};
const hidden = (attempt: Attempt) => {
  const fish = attempt.trip.shadows.find(({ species }) => speciesOf(species).size === hookedOf(attempt).size);
  if (!fish) throw new Error("Brak ryby tej wielkości");
  return fish;
};
const lose = (attempt: Attempt): Action => ({ type: "finish", haul: hookedOf(attempt).id, ticks: [] });
/** Zapis uważnego holu i czas, kiedy się kończy. */
function haul(attempt: Attempt) {
  const fish = haulFish(hidden(attempt));
  let state = createHaul(fish, attempt.gear.rod);
  let holding = false;
  const ticks: number[] = [];
  while (state.status === "fighting") {
    const next = haulPhase(fish, state.tick) === "calm" && state.tension < 60;
    if (next !== holding) ticks.push(state.tick);
    holding = next;
    state = stepHaul(state, holding);
  }
  const { id, waitMs } = hookedOf(attempt);
  return { landed: state.status === "landed", end: NOW + waitMs + (state.tick / TICKS_PER_SECOND) * 1000, action: { type: "finish", haul: id, ticks } satisfies Action };
}
/** Całe podejście samych strat. */
function finished() {
  let attempt = start();
  for (let cast = 0; cast < CONTEST.casts; cast++) {
    const hooked = pick(attempt);
    attempt = ok(hooked, lose(hooked)).attempt;
  }
  return attempt;
}

describe("tydzień i pożyczony sprzęt", () => {
  test("10 rzutów i 3 podejścia", () => {
    expect(CONTEST).toMatchObject({ casts: 10, attempts: 3 });
  });

  test("łowiska idą po kolei i wracają", () => {
    const waters = [0, 1, 2, 3].map((n) => contestWater(2970 + n));
    expect(new Set(waters.slice(0, 3))).toEqual(new Set(WATERS));
    expect(waters[3]).toBe(waters[0]);
    for (const n of [0, 1, 2]) expect(WATERS.indexOf(waters[n + 1])).toBe((WATERS.indexOf(waters[n]) + 1) % 3);
  });

  test("sprzęt otwiera swoje łowisko, udźwignie na nim każdą małą i średnią rybę pospolitą i nie ma echosondy", () => {
    for (const water of WATERS) {
      const loan = CONTEST.loan[water];
      expect(isOpen(water, loan)).toBe(true);
      expect(loan.sonar).toBe(1);
      expect(start(water).gear).toEqual(loan);
      for (const s of SPECIES) if (s.water === water && s.rarity === "common" && s.size !== "big") expect(s.weight, s.name).toBeLessThanOrEqual(loan.rod);
    }
  });
});

describe("punkty", () => {
  test("wędka i spławik są dostrojone symulacją", () => {
    expect(WATERS.map((water) => [CONTEST.loan[water].rod, CONTEST.loan[water].float])).toEqual([[2, 4], [3, 4], [3, 4]]);
  });

  test("mała i średnia ryba daje tyle punktów, ile monet, a duża połowę", () => {
    for (const { id, size, mm: [min, max] } of SPECIES) {
      for (const mm of [min, Math.round((min + max) / 2), max]) {
        expect(contestPoints(id, mm), id).toBe(size === "big" ? Math.round(coins(id, mm) / 2) : coins(id, mm));
      }
    }
    expect(contestPoints("karp", 1100)).toBe(45);
  });

  test("duża ryba ma te same punkty w odpowiedzi, w powtórzonej odpowiedzi, w sumie i jako najlepsza ryba", () => {
    let checked = 0;
    for (let seed = 1; seed <= 30 && checked < 3; seed++) {
      const attempt = pick(startAttempt("staw", createRng(seed)), "big");
      const played = haul(attempt);
      if (!played.landed) continue;
      checked++;
      const { species, mm } = hidden(attempt);
      const caught = { species, mm, coins: contestPoints(species, mm) };
      const first = ok(attempt, played.action);
      expect(first.events).toEqual([{ type: "caught", ...caught }]);
      expect(ok(first.attempt, played.action).events).toEqual(first.events);
      expect(first.attempt.trip).toMatchObject({ coins: caught.coins, best: caught });
    }
    expect(checked).toBe(3);
  });

  test("najlepsza ryba to ta z największą liczbą punktów, a nie monet", () => {
    let checked = 0;
    for (let seed = 1; seed <= 200 && !checked; seed++) {
      const attempt = pick(startAttempt("staw", createRng(seed)), "big");
      const played = haul(attempt);
      const { species, mm } = hidden(attempt);
      const points = contestPoints(species, mm);
      if (!played.landed || coins(species, mm) <= points + 1) continue;
      const best = { species: "wegorz", mm: 400, coins: points + 1 } as const;
      const next = ok({ ...attempt, trip: { ...attempt.trip, coins: best.coins, best } }, played.action).attempt;
      expect(next.trip).toMatchObject({ best, coins: best.coins + points });
      checked++;
    }
    expect(checked).toBe(1);
  });
});

describe("podejście", () => {
  test("zaczyna się bez punktów, od trzech cieni i bez nauki", () => {
    for (const water of WATERS) {
      const { trip } = start(water);
      expect(trip).toMatchObject({ water, casts: 0, landed: 0, coins: 0, lessons: false, hooked: null });
      expect(trip.shadows.map(({ species }) => speciesOf(species).size)).toEqual([...SIZES]);
    }
  });

  test("dwaj gracze mają w każdym rzucie te same ryby, cokolwiek wybrali i złowili wcześniej", () => {
    let ala = start();
    let ola = start();
    let landed = 0;
    for (let cast = 0; cast < CONTEST.casts; cast++) {
      expect(ala.trip.shadows).toEqual(ola.trip.shadows);
      const a = pick(ala, "small", cast);
      const o = pick(ola, SIZES[1 + (cast % 2)], 100 + cast);
      const played = haul(a);
      if (played.landed) landed++;
      ala = ok(a, played.action).attempt;
      ola = ok(o, lose(o)).attempt;
    }
    expect(landed).toBeGreaterThan(0);
    expect(ala.trip.landed).toBe(landed);
    expect(ola.trip).toMatchObject({ landed: 0, coins: 0 });
  });

  test("ryba daje tyle punktów, ile monet, bez premii", () => {
    const attempt = pick(start());
    const { species, mm } = hidden(attempt);
    const played = haul(attempt);
    expect(played.landed).toBe(true);
    const next = ok(attempt, played.action);
    expect(next.events).toEqual([{ type: "caught", species, mm, coins: coins(species, mm) }]);
    expect(next.attempt.trip).toMatchObject({ coins: coins(species, mm), casts: 1, landed: 1 });
  });

  test("strata daje 0 punktów i zużywa rzut", () => {
    const attempt = pick(start());
    const next = ok(attempt, lose(attempt));
    expect(next.events).toEqual([{ type: "lost", reason: "slack" }]);
    expect(next.attempt.trip).toMatchObject({ coins: 0, casts: 1, landed: 0, hooked: null });
  });

  test("powtórzony wynik oddaje pierwszą odpowiedź i to samo podejście", () => {
    const attempt = pick(start());
    const { action } = haul(attempt);
    const first = ok(attempt, action);
    const again = ok(first.attempt, action);
    expect(again.events).toEqual(first.events);
    expect(again.attempt).toBe(first.attempt);
  });

  test("wynik szybszy niż hol jest odrzucany", () => {
    const attempt = pick(start());
    const { action, end } = haul(attempt);
    expect(refusal(attempt, action, end - 1500)).toBe("early");
    expect(refusal(attempt, action, end)).toBeNull();
  });

  test("po 10 rzutach nie ma cieni ani następnego rzutu, a ostatni wynik da się powtórzyć", () => {
    const attempt = finished();
    expect(attempt.trip).toMatchObject({ casts: 10, shadows: [], hooked: null });
    for (const size of SIZES) expect(refusal(attempt, { type: "pick", size })).toBe("phase");
    const last = attempt.last;
    if (!last) throw new Error("Brak ostatniego wyniku");
    const again = ok(attempt, { type: "finish", haul: last.haul, ticks: [] });
    expect(again.attempt).toBe(attempt);
    expect(again.events).toEqual(last.events);
  });

  test("sklep, nowa wyprawa i powrót na brzeg są odrzucane", () => {
    const attempt = { ...start(), coins: 1_000_000 };
    for (const action of [{ type: "buy", item: "rod", level: 3 }, { type: "startTrip", water: "staw" }, { type: "leaveTrip" }] satisfies Action[]) {
      expect(refusal(attempt, action), action.type).toBe("phase");
    }
  });

  test("akcja nie zmienia poprzedniego podejścia, a stan to zwykły JSON", () => {
    const attempt = start();
    const before = structuredClone(attempt);
    const hooked = pick(attempt);
    expect(attempt).toEqual(before);
    const copy = structuredClone(hooked);
    const next = ok(hooked, haul(hooked).action).attempt;
    expect(hooked).toEqual(copy);
    expect(JSON.parse(JSON.stringify(next))).toEqual(next);
  });
});

describe("widok gracza", () => {
  test("podaje pozostałe rzuty, także po końcu", () => {
    expect(publicAttempt(start()).castsLeft).toBe(10);
    const hooked = pick(start());
    expect(publicAttempt(hooked).castsLeft).toBe(10);
    expect(publicAttempt(ok(hooked, lose(hooked)).attempt).castsLeft).toBe(9);
    expect(publicAttempt(finished())).toMatchObject({ castsLeft: 0, trip: { casts: 10, shadows: [] } });
  });

  test("nie zdradza gatunku ani długości, przed holem i w jego trakcie", () => {
    for (const water of WATERS) {
      const attempt = start(water);
      for (const state of [attempt, pick(attempt, "big")]) {
        const view = publicAttempt(state);
        for (const shadow of view.trip.shadows) expect(Object.keys(shadow).sort()).toEqual(["size", "temperament"]);
        const text = JSON.stringify(view);
        expect(text).not.toContain("species");
        expect(text).not.toContain('"mm"');
        for (const { id } of SPECIES) expect(text).not.toContain(`"${id}"`);
      }
    }
  });
});

describe("ranking", () => {
  const row = (profile: number, points: number, nick = `Gracz ${profile}`) => ({ profile, nick, points });

  test("liczy najlepsze podejście każdej karty, od największej liczby punktów", () => {
    expect(contestTable([row(1, 50), row(2, 80), row(1, 120), row(1, 10)])).toEqual([{ ...row(1, 120), place: 1 }, { ...row(2, 80), place: 2 }]);
  });

  test("remis dzieli miejsce, a następne jest pominięte", () => {
    expect(contestTable([row(3, 40), row(1, 90), row(2, 90), row(4, 0)]).map(({ profile, place }) => [profile, place])).toEqual([[1, 1], [2, 1], [3, 3], [4, 4]]);
  });

  test("dwie karty o tym samym nicku to dwa wiersze", () => {
    expect(contestTable([row(1, 5, "Ala"), row(2, 7, "Ala")])).toHaveLength(2);
  });

  test("pusty tydzień i niezmienione wejście", () => {
    expect(contestTable([])).toEqual([]);
    const rows = [row(1, 1), row(2, 2)];
    contestTable(rows);
    expect(rows).toEqual([row(1, 1), row(2, 2)]);
  });
});

describe("akcje z sieci", () => {
  const where = { week: 2970, attempt: 1 };

  test("schemat przyjmuje start, wybór i wynik z numerem tygodnia i podejścia", () => {
    for (const action of [{ type: "start", ...where }, { type: "pick", size: "big", ...where }, { type: "finish", haul: 2, ticks: [1, 5], ...where }]) {
      expect(contestActionSchema.parse(action)).toEqual(action);
    }
  });

  test("odrzuca akcje wyprawy, czwarte podejście i brak numerów, bo numery holi powtarzają się między podejściami", () => {
    for (const bad of [
      { type: "buy", item: "rod", level: 2, ...where }, { type: "startTrip", water: "staw", ...where }, { type: "leaveTrip", ...where },
      { type: "start", week: 2970, attempt: 4 }, { type: "start", week: 2970, attempt: 0 }, { type: "start", week: 1.5, attempt: 1 },
      { type: "pick", size: "big" }, { type: "finish", haul: 2, ticks: [], week: 2970 }, { type: "pick", size: "huge", ...where }, null,
    ]) expect(contestActionSchema.safeParse(bad).success, JSON.stringify(bad)).toBe(false);
  });
});

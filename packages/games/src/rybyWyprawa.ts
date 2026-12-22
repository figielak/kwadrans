import { z } from "zod";
import type { Rng } from "./core.ts";
import { between, CASTS, type HaulFish, type HaulStatus, isHaulInput, MAX_TICKS, replayHaul, type Size, SIZES, type Temperament, TICKS_PER_SECOND } from "./ryby.ts";
import { coins, drawCast, GEAR, type Gear, type GearItem, hasSonar, haulFish, type HiddenFish, isOpen, type SpeciesId, speciesOf, type Water, WATERS } from "./rybyGatunki.ts";

// Wyprawa, sklep i zapis postępu w „Na ryby” jako czyste funkcje. Zasady: ZASADY-GIER.md §19.
// Zapis trzyma serwer; gracz dostaje tylko `publicSave`.

export const SAVE_VERSION = 1;
/** Czas od wyboru cienia do brania. */
const WAIT_MS = [1000, 3000] as const;
/** O tyle wynik może wyprzedzić zegar serwera. */
const EARLY_MS = 1000;

export type Catch = { species: SpeciesId; mm: number; coins: number };
/** Gatunek w albumie: ile sztuk, najdłuższa i kiedy pierwsza. */
export type AlbumEntry = { species: SpeciesId; count: number; mm: number; firstAt: number };
export type Event =
  | ({ type: "caught" } & Catch)
  | { type: "lost"; reason: Exclude<HaulStatus, "fighting" | "landed"> }
  | { type: "tripOver" }
  | { type: "bought"; item: GearItem; level: number };

/** Ryba na haczyku. `id` to numer holu, po którym poznajemy powtórzony wynik; `at` to czas wyboru cienia. */
type Hooked = { id: number; size: Size; at: number; waitMs: number };
export type Trip = {
  water: Water;
  /** Tajne ryby bieżącego rzutu w kolejności `SIZES`. */
  shadows: HiddenFish[];
  hooked: Hooked | null;
  /** Skończone rzuty, null to stracona ryba. */
  catches: (Catch | null)[];
};
export type Save = {
  version: number;
  coins: number;
  gear: Gear;
  trip: Trip | null;
  /** Ile holów zaczął gracz; numer kolejnego. */
  hauls: number;
  /** Ostatni rozliczony hol i jego odpowiedź, na wypadek powtórzonego wyniku. */
  last: { haul: number; events: Event[] } | null;
};

export const actionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("startTrip"), water: z.enum(WATERS) }),
  z.object({ type: z.literal("pick"), size: z.enum(SIZES) }),
  z.object({ type: z.literal("finish"), haul: z.number().int(), ticks: z.array(z.number().int()).max(MAX_TICKS) }),
  z.object({ type: z.literal("buy"), item: z.enum(["rod", "float", "boat", "sonar"]) }),
  z.object({ type: z.literal("leaveTrip") }),
]);
export type Action = z.infer<typeof actionSchema>;

/** `phase`: nie teraz, `water`: brak łódki, `input`: zepsuty zapis holu, `early`: szybciej niż hol, `coins`: za mało monet, `max`: nie ma lepszego. */
export type Refusal = "phase" | "water" | "input" | "early" | "coins" | "max";
export type Outcome = { save: Save; events: Event[] };
type Result = Outcome | { refusal: Refusal };

export const newSave = (): Save => ({ version: SAVE_VERSION, coins: 0, gear: { rod: 1, float: 1, boat: 1, sonar: 1 }, trip: null, hauls: 0, last: null });

/**
 * Zapis odczytany z bazy. Inna wersja zachowuje monety, sprzęt i numer holu, a traci tylko niedokończoną wyprawę.
 * Zepsuty zapis rzuca: lepszy błąd niż po cichu wyzerowany postęp.
 */
export function readSave(value: unknown): Save {
  const old = value as Partial<Save> | null;
  if (!old || !Number.isInteger(old.coins) || !Number.isInteger(old.hauls) || !old.gear) throw new Error("Zepsuty zapis Na ryby");
  if (old.version === SAVE_VERSION) return old as Save;
  const fresh = newSave();
  return { ...fresh, coins: old.coins as number, gear: { ...fresh.gear, ...old.gear }, hauls: old.hauls as number };
}

const refuse = (refusal: Refusal): Result => ({ refusal });
const hookedFish = ({ shadows }: Trip, { size }: Hooked) => shadows[SIZES.indexOf(size)];

function startTrip(save: Save, water: Water, rng: Rng): Result {
  if (save.trip) return refuse("phase");
  if (!isOpen(water, save.gear)) return refuse("water");
  return { save: { ...save, trip: { water, shadows: drawCast(water, save.gear, rng), hooked: null, catches: [] } }, events: [] };
}

function pick(save: Save, size: Size, rng: Rng, now: number): Result {
  if (!save.trip || save.trip.hooked) return refuse("phase");
  const id = save.hauls + 1;
  return { save: { ...save, hauls: id, trip: { ...save.trip, hooked: { id, size, at: now, waitMs: between(WAIT_MS, rng) } } }, events: [] };
}

function finish(save: Save, haul: number, ticks: number[], rng: Rng, now: number): Result {
  if (save.last?.haul === haul) return { save, events: save.last.events };
  const { trip } = save;
  if (!trip?.hooked || trip.hooked.id !== haul) return refuse("phase");
  if (!isHaulInput(ticks)) return refuse("input");
  const hidden = hookedFish(trip, trip.hooked);
  const { status, tick } = replayHaul(haulFish(hidden), ticks, save.gear.rod);
  let caught: Catch | null = null;
  const events: Event[] = [];
  if (status === "landed") {
    // Strata nie czeka na zegar: nic nie płaci, a po odświeżeniu strony klient oddaje hol od razu.
    if (now < trip.hooked.at + trip.hooked.waitMs + (tick / TICKS_PER_SECOND) * 1000 - EARLY_MS) return refuse("early");
    caught = { species: hidden.species, mm: hidden.mm, coins: coins(hidden.species, hidden.mm) };
    events.push({ type: "caught", ...caught });
  } else if (status !== "fighting") events.push({ type: "lost", reason: status });
  const catches = [...trip.catches, caught];
  const over = catches.length === CASTS;
  if (over) events.push({ type: "tripOver" });
  return {
    save: {
      ...save,
      coins: save.coins + (caught?.coins ?? 0),
      trip: over ? null : { ...trip, shadows: drawCast(trip.water, save.gear, rng), hooked: null, catches },
      last: { haul, events },
    },
    events,
  };
}

function buy(save: Save, item: GearItem): Result {
  if (save.trip) return refuse("phase");
  const level = save.gear[item] + 1;
  const price: number | undefined = GEAR[item][level - 1];
  if (price === undefined) return refuse("max");
  if (save.coins < price) return refuse("coins");
  return { save: { ...save, coins: save.coins - price, gear: { ...save.gear, [item]: level } }, events: [{ type: "bought", item, level }] };
}

/** Jedyne wejście do zmiany zapisu. Zwraca nowy zapis ze zdarzeniami albo powód odmowy. `now` w ms. */
export function act(save: Save, action: Action, rng: Rng, now: number): Result {
  switch (action.type) {
    case "startTrip":
      return startTrip(save, action.water, rng);
    case "pick":
      return pick(save, action.size, rng, now);
    case "finish":
      return finish(save, action.haul, action.ticks, rng, now);
    case "buy":
      return buy(save, action.item);
    case "leaveTrip":
      return save.trip ? { save: { ...save, trip: null }, events: [] } : refuse("phase");
  }
}

export type PublicSave = {
  coins: number;
  gear: Gear;
  trip: {
    water: Water;
    /** `unseen`: gatunku nie ma w albumie; pole jest tylko na łowisku z echosondą. */
    shadows: { size: Size; temperament: Temperament; unseen?: boolean }[];
    hooked: { id: number; size: Size; waitMs: number } | null;
    /** Liczby holu ryby na haczyku. */
    fish: HaulFish | null;
    catches: (Catch | null)[];
  } | null;
};

/** Widok gracza: cienie bez gatunku i długości, liczby holu dopiero po wyborze. `album`: gatunki, które gracz już złowił. */
export function publicSave({ coins, gear, trip }: Save, album: ReadonlySet<SpeciesId>): PublicSave {
  if (!trip) return { coins, gear, trip: null };
  const { water, hooked, catches } = trip;
  const shadows = trip.shadows.map(({ species }) => {
    const { size, temperament } = speciesOf(species);
    return hasSonar(water, gear) ? { size, temperament, unseen: !album.has(species) } : { size, temperament };
  });
  if (!hooked) return { coins, gear, trip: { water, shadows, hooked: null, fish: null, catches } };
  const fish = haulFish(hookedFish(trip, hooked));
  return {
    coins,
    gear,
    trip: {
      water,
      shadows,
      hooked: { id: hooked.id, size: hooked.size, waitMs: hooked.waitMs },
      // Klasa do udźwignięcia jest dla holu obojętna, a odróżniałaby legendarną od pospolitej o tym samym cieniu.
      fish: { ...fish, weight: Math.max(fish.weight ?? 1, gear.rod) },
      catches,
    },
  };
}

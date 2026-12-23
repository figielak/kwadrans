import { z } from "zod";
import type { Rng } from "./core.ts";
import { between, type HaulFish, type HaulStatus, isHaulInput, MAX_TICKS, replayHaul, type Size, SIZES, type Temperament, TICKS_PER_SECOND } from "./ryby.ts";
import { type Bonus, bonuses, coins, drawCast, GEAR, type Gear, type GearItem, hasSonar, haulFish, type HiddenFish, isOpen, type SpeciesId, speciesOf, type Water, WATERS } from "./rybyGatunki.ts";

// Wyprawa, sklep i zapis postępu w „Na ryby” jako czyste funkcje. Zasady: ZASADY-GIER.md §19.
// Zapis trzyma serwer; gracz dostaje tylko `publicSave`.

/** 2: wyprawa bez limitu rzutów trzyma sumy zamiast listy ryb. */
export const SAVE_VERSION = 2;
/** Czas od wyboru cienia do brania. */
const WAIT_MS = [1000, 3000] as const;
/** O tyle wynik może wyprzedzić zegar serwera. */
const EARLY_MS = 1000;

export type Catch = { species: SpeciesId; mm: number; coins: number };
/** Gatunek w albumie: ile sztuk, najdłuższa i kiedy pierwsza. */
export type AlbumEntry = { species: SpeciesId; count: number; mm: number; firstAt: number };
export type Event =
  /** `coins` to sama ryba; `bonuses` tylko wtedy, gdy jakieś są. */
  | ({ type: "caught"; bonuses?: Bonus[] } & Catch)
  | { type: "lost"; reason: Exclude<HaulStatus, "fighting" | "landed"> }
  | { type: "bought"; item: GearItem; level: number };

/** Ryba na haczyku. `id` to numer holu, po którym poznajemy powtórzony wynik; `at` to czas wyboru cienia. */
type Hooked = { id: number; size: Size; at: number; waitMs: number };
/** Dotychczasowy przebieg wyprawy: same sumy, bo rzutów może być dowolnie dużo. */
export type Run = {
  casts: number;
  landed: number;
  /** Ryby wyciągnięte z rzędu. */
  row: number;
  /** Zarobek razem z premiami. */
  coins: number;
  /** Najcenniejsza ryba. */
  best: Catch | null;
};
/** Trwa, dopóki gracz nie wróci na brzeg. */
export type Trip = Run & {
  water: Water;
  /** Pierwsza wyprawa profilu: pierwsze rzuty uczą holu. */
  lessons: boolean;
  /** Tajne ryby bieżącego rzutu, najwyżej jedna każdej wielkości, od najmniejszej. */
  shadows: HiddenFish[];
  hooked: Hooked | null;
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

export const pickAction = z.object({ type: z.literal("pick"), size: z.enum(SIZES) });
export const finishAction = z.object({ type: z.literal("finish"), haul: z.number().int(), ticks: z.array(z.number().int()).max(MAX_TICKS) });
export const actionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("startTrip"), water: z.enum(WATERS) }),
  pickAction,
  finishAction,
  z.object({ type: z.literal("buy"), item: z.enum(["rod", "float", "boat", "sonar"]), level: z.number().int() }),
  z.object({ type: z.literal("leaveTrip") }),
]);
export type Action = z.infer<typeof actionSchema>;

/** `phase`: nie teraz, `water`: brak łódki, `input`: zepsuty zapis holu albo cień, którego nie ma, `early`: szybciej niż hol, `coins`: za mało monet, `max`: nie ma lepszego, `level`: to nie jest następny poziom, na przykład powtórzony zakup. */
export type Refusal = "phase" | "water" | "input" | "early" | "coins" | "max" | "level";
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

const runOf = ({ casts, landed, row, coins, best }: Trip): Run => ({ casts, landed, row, coins, best });
const refuse = (refusal: Refusal): Result => ({ refusal });
const fishOf = ({ shadows }: Trip, size: Size) => shadows.find(({ species }) => speciesOf(species).size === size);
function hookedFish(trip: Trip, { size }: Hooked): HiddenFish {
  const fish = fishOf(trip, size);
  if (!fish) throw new Error("Zepsuty zapis Na ryby: brak ryby na haczyku");
  return fish;
}

/** Rzut o numerze `cast` od 0. W nauce dwa pierwsze mają po jednej małej rybie: najpierw samo trzymanie, potem puszczanie przy szarpnięciu. */
function nextCast(water: Water, gear: Gear, lessons: boolean, cast: number, rng: Rng): HiddenFish[] {
  const fish = drawCast(water, gear, rng);
  if (!lessons || cast > 1) return fish;
  return [cast === 0 ? { ...fish[0], jerks: [] } : fish[0]];
}

function startTrip(save: Save, water: Water, rng: Rng): Result {
  if (save.trip) return refuse("phase");
  if (!isOpen(water, save.gear)) return refuse("water");
  const lessons = save.hauls === 0;
  return { save: { ...save, trip: { water, lessons, shadows: nextCast(water, save.gear, lessons, 0, rng), hooked: null, casts: 0, landed: 0, row: 0, coins: 0, best: null } }, events: [] };
}

function pick(save: Save, size: Size, rng: Rng, now: number): Result {
  if (!save.trip || save.trip.hooked) return refuse("phase");
  if (!fishOf(save.trip, size)) return refuse("input");
  const id = save.hauls + 1;
  return { save: { ...save, hauls: id, trip: { ...save.trip, hooked: { id, size, at: now, waitMs: between(WAIT_MS, rng) } } }, events: [] };
}

function finish(save: Save, haul: number, ticks: number[], rng: Rng, now: number, album: ReadonlyMap<SpeciesId, number>): Result {
  if (save.last?.haul === haul) return { save, events: save.last.events };
  const { trip } = save;
  if (!trip?.hooked || trip.hooked.id !== haul) return refuse("phase");
  if (!isHaulInput(ticks)) return refuse("input");
  const hidden = hookedFish(trip, trip.hooked);
  const { status, tick } = replayHaul(haulFish(hidden), ticks, save.gear.rod);
  let caught: Catch | null = null;
  let earned = 0;
  const events: Event[] = [];
  if (status === "landed") {
    // Strata nie czeka na zegar: nic nie płaci, a po odświeżeniu strony klient oddaje hol od razu.
    if (now < trip.hooked.at + trip.hooked.waitMs + (tick / TICKS_PER_SECOND) * 1000 - EARLY_MS) return refuse("early");
    caught = { species: hidden.species, mm: hidden.mm, coins: coins(hidden.species, hidden.mm) };
    const extra = bonuses(hidden.species, hidden.mm, album.get(hidden.species));
    earned = extra.reduce((sum, bonus) => sum + bonus.coins, caught.coins);
    events.push({ type: "caught", ...caught, ...(extra.length && { bonuses: extra }) });
  } else if (status !== "fighting") events.push({ type: "lost", reason: status });
  const casts = trip.casts + 1;
  const run: Run = caught
    ? { casts, landed: trip.landed + 1, row: trip.row + 1, coins: trip.coins + earned, best: trip.best && trip.best.coins >= caught.coins ? trip.best : caught }
    : { ...runOf(trip), casts, row: 0 };
  return {
    save: {
      ...save,
      coins: save.coins + earned,
      trip: { ...trip, ...run, shadows: nextCast(trip.water, save.gear, trip.lessons, casts, rng), hooked: null },
      last: { haul, events },
    },
    events,
  };
}

function buy(save: Save, item: GearItem, level: number): Result {
  if (save.trip) return refuse("phase");
  if (level !== save.gear[item] + 1) return refuse("level");
  const price: number | undefined = GEAR[item][level - 1];
  if (price === undefined) return refuse("max");
  if (save.coins < price) return refuse("coins");
  return { save: { ...save, coins: save.coins - price, gear: { ...save.gear, [item]: level } }, events: [{ type: "bought", item, level }] };
}

/** Jedyne wejście do zmiany zapisu. Zwraca nowy zapis ze zdarzeniami albo powód odmowy. `now` w ms, `album`: najdłuższa złowiona ryba każdego gatunku, do premii. */
export function act(save: Save, action: Action, rng: Rng, now: number, album: ReadonlyMap<SpeciesId, number>): Result {
  switch (action.type) {
    case "startTrip":
      return startTrip(save, action.water, rng);
    case "pick":
      return pick(save, action.size, rng, now);
    case "finish":
      return finish(save, action.haul, action.ticks, rng, now, album);
    case "buy":
      return buy(save, action.item, action.level);
    case "leaveTrip":
      return save.trip ? { save: { ...save, trip: null }, events: [] } : refuse("phase");
  }
}

export type PublicSave = {
  coins: number;
  gear: Gear;
  trip: (Run & {
    water: Water;
    lessons: boolean;
    /** `unseen`: gatunku nie ma w albumie; pole jest tylko na łowisku z echosondą. */
    shadows: { size: Size; temperament: Temperament; unseen?: boolean }[];
    hooked: { id: number; size: Size; waitMs: number } | null;
    /** Liczby holu ryby na haczyku. */
    fish: HaulFish | null;
  }) | null;
};

/** Wszystko, co serwer mówi graczowi o jego postępie. */
export type PlayerState = { nick: string; save: PublicSave; album: AlbumEntry[] };

/** Pobity cudzy rekord: do kogo należał i ile miał. */
export type BeatenRecord = { nick: string; mm: number };
/** Wiadomość o pobitym rekordzie: `winner` i `loser` to nicki, `won` i `lost` mówią, czy chodzi o mnie. */
export type RecordNews = { id: number; species: SpeciesId; mm: number; previous: number; winner: string; loser: string; won: boolean; lost: boolean; at: number; unread: boolean };
/** Rekordy złowionych gatunków i ostatnie wiadomości, od najnowszej. */
export type RecordsView = { records: { species: SpeciesId; mm: number; nick: string; me: boolean }[]; news: RecordNews[] };
/** Kafel na ekranie głównym. `beaten`: ktoś pobił mój rekord, a ja jeszcze o tym nie czytałem, `fresh`: otwarte zawody bez mojego podejścia, `place`: moje miejsce w zawodach, `album`: ile mam gatunków. */
export type TileView = { beaten: boolean; fresh: boolean; place: number | null; album: number };

/** Widok gracza: cienie bez gatunku i długości, liczby holu dopiero po wyborze. `album`: gatunki, które gracz już złowił. */
export function publicSave({ coins, gear, trip }: Save, album: ReadonlySet<SpeciesId>): PublicSave {
  if (!trip) return { coins, gear, trip: null };
  const { water, lessons, hooked } = trip;
  const shadows = trip.shadows.map(({ species }) => {
    const { size, temperament } = speciesOf(species);
    return hasSonar(water, gear) ? { size, temperament, unseen: !album.has(species) } : { size, temperament };
  });
  if (!hooked) return { coins, gear, trip: { ...runOf(trip), water, lessons, shadows, hooked: null, fish: null } };
  const fish = haulFish(hookedFish(trip, hooked));
  return {
    coins,
    gear,
    trip: {
      ...runOf(trip),
      water,
      lessons,
      shadows,
      hooked: { id: hooked.id, size: hooked.size, waitMs: hooked.waitMs },
      // Klasa do udźwignięcia jest dla holu obojętna, a odróżniałaby legendarną od pospolitej o tym samym cieniu.
      fish: { ...fish, weight: Math.max(fish.weight ?? 1, gear.rod) },
    },
  };
}

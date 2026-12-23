import { z } from "zod";
import type { Rng } from "./core.ts";
import { coins, type Gear, SPECIES, type SpeciesId, speciesOf, type Water, WATERS } from "./rybyGatunki.ts";
import { act, type Action, type Event, finishAction, newSave, pickAction, publicSave, type PublicSave, type Refusal, type Save, type Trip } from "./rybyWyprawa.ts";

// Zawody tygodnia w „Na ryby” jako czyste funkcje. Zasady: ZASADY-GIER.md §19.
// Podejście to osobny zapis z pożyczonym sprzętem, prowadzony przez `act`; ze zwykłym postępem nic go nie łączy.

export const CONTEST = {
  casts: 10,
  attempts: 3,
  /** Sprzęt pożyczony na czas podejścia. Bez echosondy, bo zależy od albumu gracza. */
  loan: {
    staw: { rod: 2, float: 4, boat: 1, sonar: 1 },
    jezioro: { rod: 3, float: 4, boat: 2, sonar: 1 },
    glebina: { rod: 3, float: 4, boat: 3, sonar: 1 },
  } satisfies Record<Water, Gear>,
} as const;

/** Punkty podejścia to `trip.coins`, a punkty ryby `Catch.coins`. Po ostatnim rzucie `trip` zostaje, ale bez cieni. */
export type Attempt = Save & { trip: Trip };
export type AttemptOutcome = { attempt: Attempt; events: Event[] };

/** Numer tygodnia i podejścia, bo numery holi powtarzają się między podejściami: spóźniony wynik nie może trafić do następnego. */
const where = { week: z.number().int(), attempt: z.number().int().min(1).max(CONTEST.attempts) };
export const contestActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("start"), ...where }),
  pickAction.extend(where),
  finishAction.extend(where),
]);
export type ContestAction = z.infer<typeof contestActionSchema>;

/** Odmowy zasad oraz `locked`: przed końcem pierwszej wyprawy, `week`: inny tydzień niż bieżący, `attempt`: nie to podejście. */
export type ContestRefusal = Refusal | "locked" | "week" | "attempt";

/** Album z rekordową rybą każdego gatunku: żadna ryba nie daje w nim premii. */
const FULL_ALBUM: ReadonlyMap<SpeciesId, number> = new Map(SPECIES.map(({ id, mm }) => [id, mm[1]]));
const ALL_SPECIES: ReadonlySet<SpeciesId> = new Set(FULL_ALBUM.keys());

/** Duża ryba liczy się za połowę: za pełne monety dobry gracz wygrywał prawie każdy tydzień, a największy cień był najlepszy dla każdego. */
export function contestPoints(id: SpeciesId, mm: number): number {
  const full = coins(id, mm);
  return speciesOf(id).size === "big" ? Math.round(full / 2) : full;
}

/** `week`: kolejny numer tygodnia. */
export const contestWater = (week: number): Water => WATERS[week % WATERS.length];

/** `rng`: losowość rzutu 0, ta sama dla wszystkich graczy. */
export function startAttempt(water: Water, rng: Rng): Attempt {
  // Niezerowa liczba holi, żeby `act` nie włączył rzutów uczących.
  const result = act({ ...newSave(), gear: { ...CONTEST.loan[water] }, hauls: 1 }, { type: "startTrip", water }, rng, 0, FULL_ALBUM);
  if ("refusal" in result || !result.save.trip) throw new Error(`Pożyczony sprzęt nie otwiera łowiska ${water}`);
  return { ...result.save, trip: result.save.trip };
}

/**
 * Wybór cienia albo wynik holu; reszta akcji wyprawy jest odrzucana. Powtórzony wynik oddaje to samo podejście.
 * `rng` dla `finish` to losowość rzutu `trip.casts + 1`, ta sama dla wszystkich. `pick` losuje jawny czas brania,
 * więc musi dostać inną: z losowości rzutu gracz odczytałby z tego czasu ukryte ryby.
 */
export function actAttempt(attempt: Attempt, action: Action, rng: Rng, now: number): AttemptOutcome | { refusal: Refusal } {
  if (action.type !== "pick" && action.type !== "finish") return { refusal: "phase" };
  if (action.type === "pick" && attempt.trip.casts >= CONTEST.casts) return { refusal: "phase" };
  const result = act(attempt, action, rng, now, FULL_ALBUM);
  if ("refusal" in result) return result;
  const { save } = result;
  if (save === attempt) return { attempt, events: result.events };
  if (!save.trip) throw new Error("Zepsute podejście w zawodach: brak wyprawy");
  const events = result.events.map((event) => (event.type === "caught" ? { ...event, coins: contestPoints(event.species, event.mm) } : event));
  let { coins: points, best } = attempt.trip;
  for (const event of events) {
    if (event.type !== "caught") continue;
    points += event.coins;
    if (!best || event.coins > best.coins) best = { species: event.species, mm: event.mm, coins: event.coins };
  }
  const trip = { ...save.trip, coins: points, best, shadows: save.trip.casts < CONTEST.casts ? save.trip.shadows : [] };
  const last = action.type === "finish" ? { haul: action.haul, events } : save.last;
  return { attempt: { ...save, coins: points, trip, last }, events };
}

export type PublicAttempt = PublicSave & { trip: NonNullable<PublicSave["trip"]>; castsLeft: number };

/** Widok gracza, tak samo bez gatunków i długości jak na wyprawie. */
export function publicAttempt(attempt: Attempt): PublicAttempt {
  const view = publicSave(attempt, ALL_SPECIES);
  if (!view.trip) throw new Error("Zepsute podejście w zawodach: brak wyprawy");
  return { ...view, trip: view.trip, castsLeft: CONTEST.casts - attempt.trip.casts };
}

export type ContestRow = { profile: number; nick: string; points: number };

/** Ranking tygodnia z wierszy wszystkich podejść: najlepsze każdej karty, a miejsce to 1 + liczba kart ze ściśle lepszym wynikiem. */
export function contestTable(rows: readonly ContestRow[]): (ContestRow & { place: number })[] {
  const best = new Map<number, ContestRow>();
  for (const row of rows) {
    const known = best.get(row.profile);
    if (!known || row.points > known.points) best.set(row.profile, row);
  }
  const sorted = [...best.values()].sort((a, b) => b.points - a.points);
  return sorted.map((row) => ({ ...row, place: 1 + sorted.filter(({ points }) => points > row.points).length }));
}

/** Wiersz rankingu dla gracza; `me` zamiast numeru profilu. */
export type ContestPlace = { nick: string; points: number; place: number; me: boolean };
/** Zawody oczami gracza. `end`: koniec tygodnia w ms, `podium`: miejsca 1-3 poprzedniego tygodnia. */
export type ContestView = {
  week: number;
  end: number;
  water: Water;
  locked: boolean;
  attempts: { no: number; points: number; landed: number; casts: number; ended: boolean }[];
  open: (PublicAttempt & { no: number }) | null;
  table: ContestPlace[];
  podium: ContestPlace[];
};

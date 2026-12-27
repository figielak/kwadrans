import { z } from "zod";
import { type GameDefinition, type PlayerId, ranked, type Rng, shuffle } from "./core.ts";
import { CITIES } from "./mapa-dane.ts";

const TURN_SECONDS = 180;
export const ROUNDS = 10;
/** Partia idzie od łatwych do trudnych: ile rund i z ilu kolejnych miast puli (od największego). */
export const TIERS = [
  { rounds: 3, pool: 15 },
  { rounds: 4, pool: 20 },
  { rounds: 3, pool: CITIES.length - 35 },
];
/** Pole gry: prostokąt geograficzny w stopniach, kontur Polski z marginesem. */
export const BOUNDS = { west: 13.9, east: 24.3, south: 48.9, north: 54.95 };
/** Kara za rundę po limicie czasu w km; więcej niż przekątna pola, czyli niż najgorsza uczciwa runda. */
export const MAX_ERROR = 1000;
const EARTH_KM = 6371;

const rad = (deg: number) => (deg * Math.PI) / 180;

// ponytail: odwzorowanie walcowe równoodległościowe (stopnie liniowo na x i y), rysunek zniekształcony do ok. 6% na północy i południu;
// wynik liczy się z lat/lon, więc to tylko wygląd. Przy Europie trzeba prawdziwego odwzorowania.
/** Szerokość pola do wysokości: stopień długości na 52°N jest krótszy niż stopień szerokości. */
export const ASPECT = ((BOUNDS.east - BOUNDS.west) * Math.cos(rad(52))) / (BOUNDS.north - BOUNDS.south);

/** Pozycja na polu, 0-1 w obu osiach; (0, 0) to róg północno-zachodni. */
export type Point = { x: number; y: number };
export type Place = { lat: number; lon: number };
export type City = Place & { name: string };

/** `progress` niesie dotychczasowe punkty, na wypadek limitu czasu; brakująca runda kosztuje MAX_ERROR. */
export type Move = { type: "result" | "progress"; taps: Point[] };

export interface State {
  players: PlayerId[];
  cities: City[];
  /** Suma odległości w km (int). */
  results: Record<PlayerId, number>;
  taps: Record<PlayerId, Point[]>;
  /** Odpowiedzi z ruchów `progress`: po limicie wynik liczy się z nich. Brak w partiach zapisanych przed wersją 2.4.1. */
  partial?: Record<PlayerId, Point[]>;
}

export type View = State;

export const place = ({ lat, lon }: Place): Point => ({
  x: (lon - BOUNDS.west) / (BOUNDS.east - BOUNDS.west),
  y: (BOUNDS.north - lat) / (BOUNDS.north - BOUNDS.south),
});

export const locate = ({ x, y }: Point): Place => ({
  lat: BOUNDS.north - y * (BOUNDS.north - BOUNDS.south),
  lon: BOUNDS.west + x * (BOUNDS.east - BOUNDS.west),
});

/** Odległość po ortodromie w km (haversine). */
export function distance(a: Place, b: Place): number {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(h));
}

/** Błąd rundy: odległość wskazanego punktu od miasta w pełnych km. */
export const error = (city: Place, tap: Point): number => Math.round(distance(city, locate(tap)));

// NaN i nieskończoność też tu odpadają: porównanie z NaN jest fałszywe.
const inField = (v: number) => v >= 0 && v <= 1;

/** Miasta partii: z każdego progu losowe, progi po kolei. */
function draw(rng: Rng): City[] {
  let from = 0;
  return TIERS.flatMap(({ rounds, pool }) => {
    const tier = CITIES.slice(from, from + pool);
    from += pool;
    return shuffle(tier, rng).slice(0, rounds).map(([name, lat, lon]) => ({ name, lat, lon }));
  });
}

// ponytail: miasta ze współrzędnymi są w widoku od startu (ekran pokazuje je w odsłonie), da się podejrzeć; między znajomymi wystarczy.
export const mapa: GameDefinition<State, Move> = {
  id: "mapa",
  name: "Mapa",
  minPlayers: 1,
  maxPlayers: 6,
  live: { kind: "round", total: ROUNDS },
  turnSeconds: TURN_SECONDS,
  // Stały klucz: ruch progress nie odnawia limitu, nawet gdy gra już tylko jedna osoba.
  turn: () => ({ key: "run", seconds: TURN_SECONDS }),
  moveSchema: z.discriminatedUnion("type", [
    z.object({ type: z.literal("result"), taps: z.array(z.object({ x: z.number(), y: z.number() })).max(ROUNDS) }),
    z.object({ type: z.literal("progress"), taps: z.array(z.object({ x: z.number(), y: z.number() })).min(1).max(ROUNDS) }),
  ]),

  setup: (players, rng) => ({
    players,
    cities: draw(rng),
    results: {},
    taps: {},
    partial: {},
  }),

  // Niepełny wynik daje tylko zegar serwera: klient kończy partię kompletem rund.
  validateMove: (state, player, { type, taps }, context) =>
    state.players.includes(player) &&
    !(player in state.results) &&
    taps.length <= ROUNDS &&
    taps.every((t) => inField(t.x) && inField(t.y)) &&
    (type === "progress" || taps.length === 0 || taps.length === ROUNDS || context?.source === "timeout"),

  applyMove: (state, player, { type, taps }) =>
    type === "progress"
      ? { ...state, partial: { ...state.partial, [player]: taps } }
      : {
          ...state,
          results: { ...state.results, [player]: state.cities.reduce((sum, city, i) => sum + (taps[i] ? error(city, taps[i]) : MAX_ERROR), 0) },
          taps: { ...state.taps, [player]: taps },
        },

  playerView: (state): View => state,

  ...ranked((state: State) => state.results, (a, b) => a - b, { lower: true, score: (r) => r }),

  waitingFor: (state) => state.players.filter((p) => !(p in state.results)),

  timeoutMove: (state, player) => ({ type: "result", taps: state.partial?.[player] ?? [] }),
};

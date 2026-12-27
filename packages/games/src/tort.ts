import { z } from "zod";
import { type GameDefinition, type PlayerId, ranked, shuffle } from "./core.ts";

/** Liczby kawałków kolejnych tortów; każda raz w partii, w losowej kolejności. */
const PIECES = [3, 4, 5, 6, 7];
const TURN_SECONDS = 120;
export const CAKES = PIECES.length;
/** Torty na tyle kawałków mają podwójną porcję: zawsze te same, żeby każda partia była tak samo trudna. */
export const DOUBLE = [4, 6];
/** Kara za tort po limicie czasu, w % tortu; więcej niż najgorszy uczciwy (wszystkie cięcia w jednym miejscu = (n − 1)/n). */
export const MAX_ERROR = 100;

/** `first`: kąt gotowego cięcia w stopniach. `double`: pierwszy kawałek od niego (zgodnie z zegarem) ma być dwa razy większy od pozostałych. */
export type Cake = { pieces: number; first: number; double: boolean };
/** Kawałek: od którego kąta, jak duży i jaki miał być (stopnie). */
export type Slice = { from: number; size: number; want: number };

/** Dla każdego tortu `pieces − 1` kątów cięć w stopniach. `progress` niesie dotychczasowe torty, na wypadek limitu czasu; brakujący to MAX_ERROR. */
export type Move = { type: "result" | "progress"; cuts: number[][] };

export interface State {
  players: PlayerId[];
  cakes: Cake[];
  /** Suma błędów w dziesiątych częściach procenta (int). */
  results: Record<PlayerId, number>;
  cuts: Record<PlayerId, number[][]>;
  /** Odpowiedzi z ruchów `progress`: po limicie wynik liczy się z nich. Brak w partiach zapisanych przed wersją 2.4.1. */
  partial?: Record<PlayerId, number[][]>;
}

export type View = State;

/** Kawałki zgodnie z zegarem od gotowego cięcia. Tort sprzed podwójnych porcji nie ma `double`, więc dzieli się po równo. */
export function slices({ pieces, first, double }: Cake, cuts: number[]): Slice[] {
  const from = [0, ...cuts.map((a) => (a - first + 360) % 360).sort((a, b) => a - b)];
  const unit = 360 / (pieces + (double ? 1 : 0));
  return from.map((a, i) => ({ from: (first + a) % 360, size: (from[i + 1] ?? 360) - a, want: double && i === 0 ? 2 * unit : unit }));
}

/** Błąd tortu w % całego tortu: tyle trzeba by przełożyć między kawałkami, żeby każdy miał swoją wielkość (połowa sumy odchyłek). */
export const error = (cake: Cake, cuts: number[]): number => (slices(cake, cuts).reduce((sum, p) => sum + Math.abs(p.size - p.want), 0) / 2 / 360) * 100;

// ponytail: torty są w widoku od startu (jak odcinki w Środku), da się podejrzeć; między znajomymi wystarczy.
export const tort: GameDefinition<State, Move> = {
  id: "tort",
  name: "Tort",
  minPlayers: 1,
  maxPlayers: 6,
  live: { kind: "round", total: CAKES },
  turnSeconds: TURN_SECONDS,
  // Stały klucz: ruch progress nie odnawia limitu, nawet gdy gra już tylko jedna osoba.
  turn: () => ({ key: "run", seconds: TURN_SECONDS }),
  moveSchema: z.discriminatedUnion("type", [
    z.object({ type: z.literal("result"), cuts: z.array(z.array(z.number()).max(Math.max(...PIECES) - 1)).max(CAKES) }),
    z.object({ type: z.literal("progress"), cuts: z.array(z.array(z.number()).max(Math.max(...PIECES) - 1)).min(1).max(CAKES) }),
  ]),

  setup: (players, rng) => ({
    players,
    cakes: shuffle(PIECES, rng).map((pieces) => ({ pieces, first: Math.floor(rng() * 360), double: DOUBLE.includes(pieces) })),
    results: {},
    partial: {},
    cuts: {},
  }),

  // Niepełny wynik daje tylko zegar serwera: klient kończy partię kompletem rund.
  validateMove: (state, player, { type, cuts }, context) =>
    state.players.includes(player) &&
    !(player in state.results) &&
    cuts.length <= CAKES &&
    // NaN i nieskończoność też tu odpadają: porównanie z NaN jest fałszywe.
    cuts.every((list, i) => list.length === state.cakes[i].pieces - 1 && list.every((a) => a >= 0 && a < 360)) &&
    (type === "progress" ? cuts.length > 0 : cuts.length === 0 || cuts.length === CAKES || context?.source === "timeout"),

  applyMove: (state, player, { type, cuts }) => {
    if (type === "progress") return { ...state, partial: { ...state.partial, [player]: cuts } };
    const sum = state.cakes.reduce((s, cake, i) => s + (cuts[i] ? error(cake, cuts[i]) : MAX_ERROR), 0);
    return {
      ...state,
      results: { ...state.results, [player]: Math.round(sum * 10) },
      cuts: { ...state.cuts, [player]: cuts },
    };
  },

  playerView: (state): View => state,

  ...ranked((state: State) => state.results, (a, b) => a - b, { lower: true, score: (r) => r }),

  waitingFor: (state) => state.players.filter((p) => !(p in state.results)),

  timeoutMove: (state, player) => ({ type: "result", cuts: state.partial?.[player] ?? [] }),
};

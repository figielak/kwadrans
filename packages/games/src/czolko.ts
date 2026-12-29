import { z } from "zod";
import { type GameDefinition, type PlayerId, type Rng, rankPlaces, rankResults, shuffle } from "./core.ts";
import { DECKS } from "./czolko-dane.ts";

export const MODES = [
  { id: "ogolne", name: "Ogólne", hint: "postacie, miejsca, rzeczy; podpowiadacie słowami", default: true },
  { id: "pokaz", name: "Pokaż to", hint: "same gesty, bez mówienia" },
  { id: "dorosli", name: "Dla dorosłych", hint: "imprezowe i z podtekstem, 18+" },
];
const DEFAULT = MODES.find((m) => m.default)!;

export const READY_SECONDS = 45;
/** Odliczanie pokazuje klient; serwer dolicza je do limitu zgadywania. */
export const COUNTDOWN_SECONDS = 3;
export const PLAY_SECONDS = 60;
export const CHECK_SECONDS = 30;
/** Haseł w jednej turze: uczciwa gra nie zbliża się do tej liczby, a talia nie da się przeklikać. */
export const MAX_WORDS = 60;
/** Tylu graczy mieści gra na jednym telefonie; pokój ma `maxPlayers`. */
export const LOCAL_MAX = 10;

export type Move =
  | { type: "start"; nonce: number; turn: number; tilt: boolean }
  | { type: "mark"; nonce: number; turn: number; index: number; hit: boolean }
  | { type: "undo"; nonce: number; turn: number; index: number }
  | { type: "take"; nonce: number; turn: number }
  | { type: "end"; nonce: number; turn: number }
  | { type: "fix"; nonce: number; turn: number; index: number; hit: boolean }
  | { type: "best"; nonce: number; turn: number; player: PlayerId }
  | { type: "next"; nonce: number; turn: number };
export type Phase = "ready" | "play" | "check" | "over";
export type TurnRecord = { guesser: PlayerId; words: { word: string; hit: boolean }[]; count: number; best: PlayerId | null; bonus: number };

export interface State {
  players: PlayerId[];
  nonce: number;
  deck: string;
  /** Liczba tur w partii i numer bieżącej (od 0). */
  turns: number;
  turn: number;
  phase: Phase;
  tilt: boolean;
  /** Kto ma przyciski w turze bez przechylania; null poza nią. */
  clicker: PlayerId | null;
  /** Zakryta talia, następne hasło na początku; nigdy w widoku. */
  pile: string[];
  /** Hasła tury: oznaczone, bieżące i następne, a od `check` tylko pokazane. */
  words: string[];
  /** Zgadnięte (true) albo nie, po jednym na oznaczone hasło. */
  marks: boolean[];
  history: TurnRecord[];
}

export type View = Omit<State, "pile"> & { guesser: PlayerId; totals: Record<PlayerId, number> };

const guesserOf = (s: State) => s.players[s.turn % s.players.length];
const nextOf = (s: State) => s.players[(s.turn + 1) % s.players.length];
const hitsOf = (s: State) => s.marks.filter(Boolean).length;
const bonusFor = (count: number) => Math.ceil(count / 2);
const compare = (a: number, b: number) => b - a;

/** Punkty z samych liczb tur, żeby serwer mógł je policzyć także za partię na jednym telefonie. */
export function scoreTurns(players: PlayerId[], turns: { guesser: PlayerId; count: number; best: PlayerId | null }[]): Record<PlayerId, number> {
  const totals: Record<PlayerId, number> = Object.fromEntries(players.map((p) => [p, 0]));
  for (const { guesser, count, best } of turns) {
    totals[guesser] += count;
    if (best !== null) totals[best] += bonusFor(count);
  }
  return totals;
}

/** Dobiera do hasła bieżącego i następnego; pustą talię tasuje od nowa bez haseł tury. */
function deal(s: State, rng: Rng): State {
  const words = [...s.words];
  let pile = s.pile;
  while (words.length < Math.min(s.marks.length + 2, MAX_WORDS)) {
    if (pile.length === 0) pile = shuffle(DECKS[s.deck].filter((word) => !words.includes(word)), rng);
    words.push(pile[0]);
    pile = pile.slice(1);
  }
  return { ...s, words, pile };
}

/** Zapisuje turę i przechodzi do następnej osoby albo kończy partię (hasła ostatniej tury są w historii). */
function close(s: State, best: PlayerId | null): State {
  const count = hitsOf(s);
  const record: TurnRecord = {
    guesser: guesserOf(s),
    words: s.words.map((word, i) => ({ word, hit: s.marks[i] })),
    count,
    best,
    bonus: best === null ? 0 : bonusFor(count),
  };
  const last = s.turn === s.turns - 1;
  return { ...s, history: [...s.history, record], turn: last ? s.turn : s.turn + 1, phase: last ? "over" : "ready", tilt: false, clicker: null, words: [], marks: [] };
}

const stamp = { nonce: z.number().int().min(0), turn: z.number().int().min(0) };
const index = z.number().int().min(0).max(MAX_WORDS - 1);
const moveSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("start"), ...stamp, tilt: z.boolean() }),
  z.object({ type: z.literal("mark"), ...stamp, index, hit: z.boolean() }),
  z.object({ type: z.literal("undo"), ...stamp, index }),
  z.object({ type: z.literal("take"), ...stamp }),
  z.object({ type: z.literal("end"), ...stamp }),
  z.object({ type: z.literal("fix"), ...stamp, index, hit: z.boolean() }),
  z.object({ type: z.literal("best"), ...stamp, player: z.string() }),
  z.object({ type: z.literal("next"), ...stamp }),
]);

export const czolko: GameDefinition<State, Move> = {
  id: "czolko",
  name: "Czółko",
  minPlayers: 3,
  maxPlayers: 6,
  modes: MODES,
  moveSchema,

  setup: (players, rng, modeId) => {
    const deck = (MODES.find((m) => m.id === modeId) ?? DEFAULT).id;
    return {
      players,
      nonce: Math.floor(rng() * 2 ** 32),
      deck,
      turns: players.length * (players.length <= 5 ? 2 : 1),
      turn: 0,
      phase: "ready",
      tilt: false,
      clicker: null,
      pile: shuffle(DECKS[deck], rng),
      words: [],
      marks: [],
      history: [],
    };
  },

  validateMove: (s, player, move, context) => {
    if (s.phase === "over" || !s.players.includes(player) || !moveSchema.safeParse(move).success) return false;
    if (move.nonce !== s.nonce || move.turn !== s.turn) return false;
    const mine = player === guesserOf(s);
    const fromClock = context?.source === "timeout";
    switch (move.type) {
      case "start":
        return s.phase === "ready" && mine;
      case "mark":
        return s.phase === "play" && (s.tilt ? mine : player === s.clicker) && move.index === s.marks.length;
      case "undo":
        return s.phase === "play" && player === s.clicker && s.marks.length > 0 && move.index === s.marks.length - 1;
      case "take":
        return s.phase === "play" && !s.tilt && !mine && player !== s.clicker;
      case "end":
        return fromClock && mine && (s.phase === "ready" || s.phase === "play");
      case "fix":
        return s.phase === "check" && mine && move.index < s.marks.length && s.marks[move.index] !== move.hit;
      case "best":
        return s.phase === "check" && mine && hitsOf(s) > 0 && move.player !== player && s.players.includes(move.player);
      case "next":
        return s.phase === "check" && mine && (fromClock || hitsOf(s) === 0);
    }
  },

  applyMove: (s, player, move, rng) => {
    switch (move.type) {
      case "start":
        return deal({ ...s, phase: "play", tilt: move.tilt, clicker: move.tilt ? null : nextOf(s) }, rng);
      case "mark":
        return deal({ ...s, marks: [...s.marks, move.hit] }, rng);
      // Hasła odkryte po cofniętym zostają w `words`, więc wrócą w tej samej kolejności.
      case "undo":
        return { ...s, marks: s.marks.slice(0, -1) };
      case "take":
        return { ...s, clicker: player };
      case "end": {
        if (s.phase === "ready") return close(s, null);
        // Hasło przerwane przez czas zostaje jako niezgadnięte, a niepokazane następne wraca na wierzch talii.
        const shown = Math.min(s.marks.length + 1, s.words.length);
        return { ...s, phase: "check", words: s.words.slice(0, shown), pile: [...s.words.slice(shown), ...s.pile], marks: Array.from({ length: shown }, (_, i) => s.marks[i] ?? false) };
      }
      case "fix":
        return { ...s, marks: s.marks.map((hit, i) => (i === move.index ? move.hit : hit)) };
      case "best":
        return close(s, move.player);
      case "next":
        return close(s, null);
    }
  },

  // Hasło bieżące zna też zgadujący, bo to jego telefon je pokazuje (świadomy wyjątek, ZASADY-GIER §21); następne tylko on.
  playerView: (s, player): View => {
    const { pile, ...open } = s;
    const words = s.phase === "play" && player !== guesserOf(s) ? s.words.slice(0, s.marks.length + 1) : s.words;
    return { ...open, words, guesser: guesserOf(s), totals: scoreTurns(s.players, s.history) };
  },

  isOver: (s) => (s.phase === "over" ? rankResults(s.players, scoreTurns(s.players, s.history), compare) : null),
  places: (s) => rankPlaces(s.players, scoreTurns(s.players, s.history), compare),
  waitingFor: (s) => (s.phase === "over" ? [] : [guesserOf(s)]),
  turn: (s) => ({
    key: `${s.nonce}:${s.turn}:${s.phase}`,
    seconds: { ready: READY_SECONDS, play: COUNTDOWN_SECONDS + PLAY_SECONDS, check: CHECK_SECONDS, over: 0 }[s.phase],
  }),
  timeoutMove: (s) => ({ type: s.phase === "check" ? "next" : "end", nonce: s.nonce, turn: s.turn }),
};

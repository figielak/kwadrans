import { z } from "zod";
import { type GameDefinition, normalize, type PlayerId, rankPlaces, rankResults, shuffle } from "./core.ts";
import { WORDS } from "./kalambury-dane.ts";

export const MODES = [
  { id: "krotka", name: "Krótka", hint: "każdy rysuje raz", draws: 1, default: true },
  { id: "dluga", name: "Długa", hint: "każdy rysuje dwa razy", draws: 2 },
];
const DEFAULT = MODES.find((m) => m.default)!;

export const CHOICES = 3;
export const ANSWER_MAX = 30;
/** Współrzędne płótna 0-1000, niezależnie od ekranu. */
export const SIDE = 1000;
/** Paleta: 5 kolorów i gumka (ostatnia); barwy zna tylko ekran, zasady widzą indeks. */
export const INKS = 6;
export const ERASER = INKS - 1;
/** Punktów (par x, y) w jednym ruchu i w całym rysunku. */
export const BATCH_POINTS = 100;
export const MAX_POINTS = 2000;
/** Pudeł na gracza w rundzie: bez tego klepanie Entera zapchałoby czat i łącze. */
export const MAX_GUESSES = 30;
/** Za trafienie według kolejności; przy 6 graczach zgaduje najwyżej 5 osób. */
export const GUESS_POINTS = [10, 8, 6, 5, 4];
/** Dla rysującego za każdego, kto zgadł. */
export const DRAWER_POINTS = 3;
/** Rysowanie ma dwie połowy; po pierwszej odsłania się litera hasła. */
export const HALF_SECONDS = 40;
const SECONDS = { choose: 15, draw: HALF_SECONDS, reveal: 6 };

export type Move =
  | { type: "choose"; index: number }
  | { type: "line"; points: number[]; start: boolean; color: number }
  | { type: "undo" }
  | { type: "clear" }
  | { type: "hint" }
  | { type: "guess"; text: string }
  | { type: "pass" }
  | { type: "next" };

/** Kreska: indeks palety i płaska lista x, y. */
export type Stroke = { color: number; points: number[] };

export type Phase = "choose" | "draw" | "reveal" | "over";

export interface State {
  players: PlayerId[];
  /** Nic nie losuje, tylko odróżnia partie (rewanż montuje grę na kliencie od nowa). */
  nonce: number;
  rounds: number;
  round: number;
  phase: Phase;
  drawer: PlayerId;
  /** Hasła do wyboru, po CHOICES na rundę; nigdy w widoku. */
  words: string[];
  /** Wybrane hasło rundy, "" przed wyborem. */
  word: string;
  strokes: Stroke[];
  /** Rysunek sprzed „Wyczyść”, do przywrócenia przez „Cofnij”; zna go tylko rysujący. */
  cleared: Stroke[];
  /** Połowa rysowania: 0, potem 1 (po odsłonięciu litery). */
  half: number;
  /** Indeksy odsłoniętych liter hasła. */
  revealed: number[];
  /** Pudła rundy. */
  chat: { player: PlayerId; text: string }[];
  /** Kto zgadł, w kolejności trafień. */
  guessed: PlayerId[];
  passed: PlayerId[];
  /** Kto kliknął „Dalej” po odsłonie. */
  ready: PlayerId[];
  roundScores: Record<PlayerId, number>;
  totals: Record<PlayerId, number>;
  /** Kto wyszedł z partii: nie zgaduje, nie rysuje i nikt na niego nie czeka. */
  gone?: PlayerId[];
  /** Ile kolejek przepadło przez wyjścia; `round` liczy je dalej, bo wskazuje rysującego i hasła. */
  skipped?: number;
  /** Rysujący wyszedł w trakcie rysowania: runda bez punktów. */
  broken?: true;
}

/** `round` i `rounds` w widoku liczą tylko rundy, które się odbywają. */
export type View = Omit<State, "words" | "skipped"> & {
  /** Hasła do wyboru, tylko u rysującego w fazie wyboru. */
  choices: string[];
  /** Hasło z literami zamienionymi na „_” (dla zgadujących). */
  hint: string;
};

const isGone = (s: State, player: PlayerId) => s.gone?.includes(player) ?? false;
const present = (s: State) => s.players.filter((p) => !isGone(s, p));
const guessers = (s: State) => present(s).filter((p) => p !== s.drawer && !s.guessed.includes(p) && !s.passed.includes(p));
const drawerOf = (s: State, round: number) => s.players[round % s.players.length];
/** Kolejki po bieżącej, w których rysujący jest obecny. */
const ahead = (s: State) => Array.from({ length: s.rounds - s.round - 1 }, (_, i) => s.round + 1 + i).filter((r) => !isGone(s, drawerOf(s, r)));
const points = (s: State) => s.strokes.reduce((n, stroke) => n + stroke.points.length / 2, 0);

function newRound({ broken: _, ...state }: State, round: number): State {
  const drawer = drawerOf(state, round);
  return { ...state, round, phase: "choose", drawer, word: "", strokes: [], cleared: [], half: 0, revealed: [], chat: [], guessed: [], passed: [], ready: [], roundScores: {} };
}

/** Następna kolejka obecnej osoby; każda kolejka mija raz, więc powroty nie wydłużają partii. */
function advance(s: State): State {
  const [round] = ahead(s);
  if (round === undefined) return { ...s, phase: "over" };
  // Runda porzucona przy wyborze hasła też się nie odbyła.
  const skipped = round - s.round - (s.phase === "choose" ? 0 : 1);
  return newRound(skipped ? { ...s, skipped: (s.skipped ?? 0) + skipped } : s, round);
}

/** Koniec rysowania: punkty rundy (bez nich, gdy wyszedł rysujący), potem odsłona albo koniec partii. */
function score(s: State): State {
  const roundScores = Object.fromEntries(s.players.map((p) => [p, 0]));
  if (!s.broken) {
    s.guessed.forEach((p, i) => (roundScores[p] = GUESS_POINTS[i]));
    roundScores[s.drawer] = DRAWER_POINTS * s.guessed.length;
  }
  const totals = Object.fromEntries(s.players.map((p) => [p, s.totals[p] + roundScores[p]]));
  return { ...s, roundScores, totals, phase: ahead(s).length ? "reveal" : "over" };
}

/** Dalej, gdy bieżącą fazę skończyli wszyscy obecni. */
function settle(s: State): State {
  if (s.phase === "draw" && guessers(s).length === 0) return score(s);
  if (s.phase === "reveal" && present(s).every((p) => s.ready.includes(p))) return advance(s);
  return s;
}

const coord = z.number().int().min(0).max(SIDE);

export const kalambury: GameDefinition<State, Move> = {
  id: "kalambury",
  name: "Kalambury",
  minPlayers: 2,
  maxPlayers: 6,
  modes: MODES,
  moveSchema: z.discriminatedUnion("type", [
    z.object({ type: z.literal("choose"), index: z.number().int() }),
    z.object({ type: z.literal("line"), points: z.array(coord).max(BATCH_POINTS * 2), start: z.boolean(), color: z.number().int() }),
    z.object({ type: z.literal("undo") }),
    z.object({ type: z.literal("clear") }),
    z.object({ type: z.literal("hint") }),
    z.object({ type: z.literal("guess"), text: z.string().max(ANSWER_MAX) }),
    z.object({ type: z.literal("pass") }),
    z.object({ type: z.literal("next") }),
  ]),

  setup: (players, rng, modeId) => {
    const mode = MODES.find((m) => m.id === modeId) ?? DEFAULT;
    const rounds = players.length * mode.draws;
    const words = shuffle(WORDS, rng).slice(0, rounds * CHOICES);
    const totals = Object.fromEntries(players.map((p) => [p, 0]));
    return newRound({ players, nonce: Math.floor(rng() * 2 ** 32), rounds, words, totals } as unknown as State, 0);
  },

  validateMove: (s, player, move, context = { source: "client" }) => {
    if (!present(s).includes(player)) return false;
    const drawing = s.phase === "draw" && player === s.drawer;
    switch (move.type) {
      case "choose":
        return s.phase === "choose" && player === s.drawer && move.index >= 0 && move.index < CHOICES;
      case "line": {
        const { points: p } = move;
        // validateMove jest jedynym strażnikiem, więc zakres współrzędnych sprawdza też sam, nie tylko schemat.
        if (!drawing || p.length < 2 || p.length % 2 || !p.every((n) => coord.safeParse(n).success)) return false;
        if (!move.start && s.strokes.length === 0) return false;
        if (move.start && !(move.color >= 0 && move.color < INKS)) return false;
        return points(s) + p.length / 2 <= MAX_POINTS;
      }
      case "undo":
        return drawing && (s.strokes.length > 0 || s.cleared.length > 0);
      case "clear":
        return drawing && s.strokes.length > 0;
      case "hint":
        return context.source === "timeout" && drawing && s.half === 0;
      case "guess":
        return (
          s.phase === "draw" &&
          guessers(s).includes(player) &&
          move.text.trim().length > 0 &&
          s.chat.filter((m) => m.player === player).length < MAX_GUESSES
        );
      case "pass":
        return s.phase === "draw" && guessers(s).includes(player);
      case "next":
        return s.phase === "reveal" && !s.ready.includes(player);
    }
  },

  applyMove: (s, player, move, rng) => {
    switch (move.type) {
      case "choose":
        return { ...s, phase: "draw", word: s.words[s.round * CHOICES + move.index] };
      case "line": {
        if (move.start) return { ...s, strokes: [...s.strokes, { color: move.color, points: move.points }] };
        const strokes = [...s.strokes];
        const last = strokes[strokes.length - 1];
        strokes[strokes.length - 1] = { ...last, points: [...last.points, ...move.points] };
        return { ...s, strokes };
      }
      case "undo":
        return s.strokes.length ? { ...s, strokes: s.strokes.slice(0, -1) } : { ...s, strokes: s.cleared, cleared: [] };
      case "clear":
        return { ...s, strokes: [], cleared: s.strokes };
      case "hint": {
        const letters = [...s.word].flatMap((c, i) => (c === " " ? [] : [i]));
        return { ...s, half: 1, revealed: [letters[Math.floor(rng() * letters.length)]] };
      }
      case "guess":
      case "pass": {
        const hit = move.type === "guess" && normalize(move.text) === normalize(s.word);
        const next =
          move.type === "pass"
            ? { ...s, passed: [...s.passed, player] }
            : hit
              ? { ...s, guessed: [...s.guessed, player] }
              : { ...s, chat: [...s.chat, { player, text: move.text.trim() }] };
        return settle(next);
      }
      case "next":
        return settle({ ...s, ready: [...s.ready, player] });
    }
  },

  leave: (state, player) => {
    const s = { ...state, gone: [...(state.gone ?? []), player] };
    // Przed wyborem hasła nie ma czego odsłaniać, więc od razu wybiera następna osoba.
    if (player === s.drawer && s.phase === "choose") return advance(s);
    if (player === s.drawer && s.phase === "draw") return score({ ...s, broken: true });
    return settle(s);
  },
  rejoin: (s, player) => ({ ...s, gone: (s.gone ?? []).filter((p) => p !== player) }),

  // Lista haseł nie wychodzi z serwera. Hasło rundy zna tylko rysujący, dopóki trwa wybór i rysowanie.
  playerView: (s, player): View => {
    const { words, skipped = 0, ...rest } = s;
    const secret = (s.phase === "choose" || s.phase === "draw") && player !== s.drawer;
    return {
      ...rest,
      round: s.round - skipped,
      rounds: s.round - skipped + 1 + ahead(s).length,
      word: secret ? "" : s.word,
      cleared: player === s.drawer ? s.cleared : [],
      hint: [...s.word].map((c, i) => (c === " " || s.revealed.includes(i) ? c : "_")).join(""),
      choices: s.phase === "choose" && player === s.drawer ? words.slice(s.round * CHOICES, (s.round + 1) * CHOICES) : [],
    };
  },

  isOver: (s) => (s.phase === "over" ? rankResults(s.players, s.totals, (a, b) => b - a) : null),
  places: (s) => rankPlaces(s.players, s.totals, (a, b) => b - a),

  waitingFor: (s) => {
    if (s.phase === "choose") return [s.drawer];
    if (s.phase === "draw") return s.half === 0 ? [s.drawer] : guessers(s);
    if (s.phase === "reveal") return present(s).filter((p) => !s.ready.includes(p));
    return [];
  },

  turn: (s) => ({ key: s.phase === "draw" ? `draw:${s.round}:${s.half}` : `${s.phase}:${s.round}`, seconds: s.phase === "over" ? 0 : SECONDS[s.phase] }),

  timeoutMove: (s) => {
    if (s.phase === "choose") return { type: "choose", index: 0 };
    if (s.phase === "draw") return s.half === 0 ? { type: "hint" } : { type: "pass" };
    return { type: "next" };
  },
};

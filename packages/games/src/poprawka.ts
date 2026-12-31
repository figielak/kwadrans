import { z } from "zod";
import { type GameDefinition, type PlayerId, rankPlaces, rankResults, type Rng, shuffle } from "./core.ts";

export const SUBJECTS = ["matma", "fizyka", "chemia", "polski"] as const;
export const GRADES = ["2", "3", "3.5", "4", "4.5", "5"] as const;
export const MAX_HAND = 18;
export const TURN_SECONDS = 25;
export const MIN_TURNS = 90;
export const KOLOKWIUM_DRAW = 2;
/** Karty na start przy 2-3 osobach i przy 4-6. */
export const HAND_SMALL = 7;
export const HAND_BIG = 5;

export type Subject = (typeof SUBJECTS)[number];
export type Symbol = (typeof GRADES)[number] | "kolokwium" | "dziekanka" | "zmiana" | "termin" | "warunek" | "przepisywanie" | "sesja";
/** Karta bez przedmiotu pasuje zawsze, a przedmiot wybiera grający. */
export type Card = { symbol: Symbol; subject: Subject | null };

const copies = (n: number, card: Card): Card[] => Array.from({ length: n }, () => card);
/** Cała talia; id karty to jej miejsce w tej tablicy, stałe w każdej partii. */
export const CARDS: readonly Card[] = [
  ...SUBJECTS.flatMap((subject) => [
    ...GRADES.flatMap((symbol) => copies(2, { symbol, subject })),
    ...copies(2, { symbol: "kolokwium", subject }),
    ...(["dziekanka", "zmiana", "termin"] as const).map((symbol): Card => ({ symbol, subject })),
  ]),
  ...copies(4, { symbol: "warunek", subject: null }),
  ...copies(3, { symbol: "przepisywanie", subject: null }),
  ...copies(3, { symbol: "sesja", subject: null }),
];

export type Move =
  | { type: "play"; card: number; subject?: Subject; target?: PlayerId; nonce: number; turn: number }
  | { type: "draw"; nonce: number; turn: number }
  | { type: "pass"; nonce: number; turn: number }
  | { type: "timeout"; nonce: number; turn: number };
export type Phase = "play" | "drawn" | "extra" | "over";
/** Ostatnie jawne zdarzenie; `drew` to liczby dobranych kart, nigdy same karty. */
export type Event = {
  seq: number;
  player: PlayerId;
  action: Move["type"];
  card?: number;
  /** Przedmiot wybrany przy karcie bez przedmiotu. */
  subject?: Subject;
  drew: Record<PlayerId, number>;
  swap?: [PlayerId, PlayerId];
  skipped?: PlayerId;
};
export type State = {
  players: PlayerId[];
  nonce: number;
  phase: Phase;
  /** Numer tury od 1; dodatkowe zagranie to ta sama tura. */
  turn: number;
  dir: 1 | -1;
  current: PlayerId;
  hands: Record<PlayerId, number[]>;
  /** Talia, pierwsza karta idzie pierwsza (tajna). */
  deck: number[];
  /** Stos, wierzch na końcu. */
  pile: number[];
  /** Obowiązujący przedmiot: z wierzchniej karty albo wybrany. */
  subject: Subject;
  /** Karta dobrana w tej turze, w fazie `drawn` (tajna dla innych). */
  drawn: number | null;
  event: Event | null;
  /** Osoby, które wyszły w trakcie: ich ręka czeka poza grą. Brak pola: nikt nie wyszedł. */
  gone?: PlayerId[];
};
export type View = Pick<State, "players" | "nonce" | "phase" | "turn" | "dir" | "current" | "subject" | "drawn" | "event" | "gone"> & {
  top: number;
  deck: number;
  counts: Record<PlayerId, number>;
  /** Własna ręka; obserwator ma pustą. */
  hand: number[];
  /** Pozostałe ręce tych, którzy są w grze, dopiero po końcu. */
  hands: Record<PlayerId, number[]> | null;
};

const stamp = { nonce: z.number().int().min(0).max(2 ** 32 - 1), turn: z.number().int().min(1).max(999) };
const moveSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("play"),
    card: z.number().int().min(0).max(CARDS.length - 1),
    subject: z.enum(SUBJECTS).optional(),
    target: z.string().max(64).optional(),
    ...stamp,
  }),
  z.object({ type: z.literal("draw"), ...stamp }),
  z.object({ type: z.literal("pass"), ...stamp }),
  z.object({ type: z.literal("timeout"), ...stamp }),
]);

export const handSize = (players: number) => (players <= 3 ? HAND_SMALL : HAND_BIG);
/** Najmniejsza wielokrotność liczby graczy, nie mniejsza niż `MIN_TURNS`. */
export const turnLimit = (players: number) => Math.ceil(MIN_TURNS / players) * players;
const isGrade = (id: number) => (GRADES as readonly string[]).includes(CARDS[id].symbol);

/** Czy karta pasuje do wierzchu stosu przy obowiązującym przedmiocie. */
export function fits(card: number, top: number, subject: Subject): boolean {
  const { subject: own, symbol } = CARDS[card];
  return own === null || own === subject || symbol === CARDS[top].symbol;
}

/** Z kim wolno się zamienić po zagraniu Przepisywania: osoby z mniejszą liczbą kart niż zostanie grającemu. */
export const swapTargets = (counts: Record<PlayerId, number>, players: PlayerId[], player: PlayerId) =>
  players.filter((p) => p !== player && counts[p] < counts[player] - 1);

/** Osoby w grze, w kolejności miejsc: tylko one mają tury i tylko je trafiają karty. */
export const inGame = ({ players, gone }: Pick<State, "players" | "gone">) => players.filter((p) => !gone?.includes(p));

/** Osoba `steps` miejsc dalej w kierunku gry, licząc samych obecnych. `from` może właśnie wychodzić. */
export function after(state: Pick<State, "players" | "gone" | "dir">, from: PlayerId, steps = 1): PlayerId {
  const ring = state.players.filter((p) => p === from || !state.gone?.includes(p));
  return ring[(ring.indexOf(from) + state.dir * steps + ring.length * steps) % ring.length];
}

const countsOf = (state: State) => Object.fromEntries(state.players.map((p) => [p, state.hands[p].length]));
const topOf = (state: State) => state.pile[state.pile.length - 1];

/** Dobiera do `count` kart (limit ręki, pusta talia to przetasowany stos) i dopisuje liczbę do zdarzenia. */
function draw(state: State, player: PlayerId, count: number, rng: Rng): State {
  let { deck, pile } = state;
  const hand = [...state.hands[player]];
  const before = hand.length;
  while (count-- > 0 && hand.length < MAX_HAND) {
    if (!deck.length) {
      deck = shuffle(pile.slice(0, -1), rng);
      pile = pile.slice(-1);
    }
    if (!deck.length) break;
    hand.push(deck[0]);
    deck = deck.slice(1);
  }
  const drew = hand.length - before;
  if (!drew) return { ...state, deck, pile };
  return {
    ...state,
    deck,
    pile,
    hands: { ...state.hands, [player]: hand },
    event: state.event && { ...state.event, drew: { ...state.event.drew, [player]: (state.event.drew[player] ?? 0) + drew } },
  };
}

/** Koniec tury: następna osoba (`steps` 2 pomija jedną) albo koniec partii po ostatniej turze limitu. */
function endTurn(state: State, steps = 1): State {
  if (state.turn >= turnLimit(state.players.length)) return { ...state, phase: "over", drawn: null };
  return { ...state, phase: "play", drawn: null, turn: state.turn + 1, current: after(state, state.current, steps) };
}

/** Kolejność: karta z ręki → przedmiot → dobranie z Warunku → pusta ręka → pozostałe efekty → następna osoba. */
function playCard(state: State, move: Move & { type: "play" }, rng: Rng): State {
  const me = state.current;
  const { symbol, subject } = CARDS[move.card];
  let s: State = {
    ...state,
    drawn: null,
    hands: { ...state.hands, [me]: state.hands[me].filter((id) => id !== move.card) },
    pile: [...state.pile, move.card],
    subject: subject ?? move.subject!,
    event: { ...state.event!, card: move.card, ...(subject ? {} : { subject: move.subject! }) },
  };
  if (symbol === "warunek") s = draw(s, me, 1, rng);
  if (!s.hands[me].length) return { ...s, phase: "over" };
  const skip = (state: State) => endTurn({ ...state, event: { ...state.event!, skipped: after(state, me) } }, 2);

  switch (symbol) {
    case "kolokwium":
      return endTurn(draw(s, after(s, me), KOLOKWIUM_DRAW, rng));
    case "dziekanka":
      return skip(s);
    case "zmiana":
      s = { ...s, dir: s.dir === 1 ? -1 : 1 };
      return inGame(s).length === 2 ? skip(s) : endTurn(s);
    case "termin":
      return s.hands[me].some((id) => fits(id, move.card, s.subject)) ? { ...s, phase: "extra" } : endTurn(s);
    case "przepisywanie":
      if (move.target === undefined) return endTurn(s);
      return endTurn({
        ...s,
        hands: { ...s.hands, [me]: s.hands[move.target], [move.target]: s.hands[me] },
        event: { ...s.event!, swap: [me, move.target] },
      });
    case "sesja":
      for (let i = 1; i < inGame(s).length; i++) s = draw(s, after(s, me, i), 1, rng);
      return endTurn(s);
    default:
      return endTurn(s);
  }
}

/**
 * Stół do testów i podglądu: podane ręce, wierzch, talia i numer tury, reszta kart w talii,
 * a przy podanej talii pod wierzchem stosu. Każda karta zostaje dokładnie raz.
 */
export function arrange(state: State, table: { hands?: Record<PlayerId, number[]>; top?: number; subject?: Subject; deck?: number[]; turn?: number }): State {
  const top = table.top ?? topOf(state);
  const given = new Set([top, ...Object.values(table.hands ?? {}).flat(), ...(table.deck ?? [])]);
  const hands = Object.fromEntries(state.players.map((p) => [p, table.hands?.[p] ?? state.hands[p].filter((id) => !given.has(id))]));
  const used = new Set([...given, ...Object.values(hands).flat()]);
  const rest = [...state.deck, ...state.pile, ...Object.values(state.hands).flat()].filter((id) => !used.has(id));
  return {
    ...state,
    hands,
    deck: table.deck ?? rest,
    pile: table.deck ? [...rest, top] : [top],
    subject: table.subject ?? CARDS[top].subject ?? state.subject,
    turn: table.turn ?? state.turn,
  };
}

const compare = (a: number, b: number) => a - b;

export const poprawka: GameDefinition<State, Move> = {
  id: "poprawka",
  name: "Poprawka",
  minPlayers: 2,
  maxPlayers: 6,
  moveSchema,

  setup: (players, rng) => {
    const cards = shuffle(CARDS.map((_, id) => id), rng);
    const [top] = cards.splice(cards.findIndex(isGrade), 1);
    const size = handSize(players.length);
    return {
      players,
      nonce: Math.floor(rng() * 2 ** 32),
      phase: "play",
      turn: 1,
      dir: 1,
      current: players[0],
      hands: Object.fromEntries(players.map((p) => [p, cards.splice(0, size)])),
      deck: cards,
      pile: [top],
      subject: CARDS[top].subject!,
      drawn: null,
      event: null,
    };
  },

  validateMove: (state, player, move, context) => {
    if (state.phase === "over" || player !== state.current || !moveSchema.safeParse(move).success) return false;
    if (move.nonce !== state.nonce || move.turn !== state.turn) return false;
    if (move.type === "timeout") return context?.source === "timeout";
    if (move.type === "draw") return state.phase === "play";
    if (move.type === "pass") return state.phase !== "play";
    if (!state.hands[player].includes(move.card) || !fits(move.card, topOf(state), state.subject)) return false;
    if (state.phase === "drawn" && move.card !== state.drawn) return false;
    const card = CARDS[move.card];
    if ((card.subject === null) !== (move.subject !== undefined)) return false;
    const targets = card.symbol === "przepisywanie" ? swapTargets(countsOf(state), inGame(state), player) : [];
    return targets.length ? move.target !== undefined && targets.includes(move.target) : move.target === undefined;
  },

  applyMove: (state, player, move, rng) => {
    const s: State = { ...state, event: { seq: (state.event?.seq ?? 0) + 1, player, action: move.type, drew: {} } };
    if (move.type === "play") return playCard(s, move, rng);
    if (move.type === "pass" || state.phase !== "play") return endTurn(s);
    const next = draw(s, player, 1, rng);
    const got = next.hands[player].length > state.hands[player].length;
    // Po limicie tura musi się skończyć: klucz `turn()` zmienia się tylko z turą, a bez nowego klucza zegar by stanął.
    return move.type === "timeout" || !got ? endTurn(next) : { ...next, phase: "drawn", drawn: next.hands[player].at(-1)! };
  },

  playerView: (state, player): View => ({
    players: state.players,
    nonce: state.nonce,
    phase: state.phase,
    turn: state.turn,
    dir: state.dir,
    current: state.current,
    subject: state.subject,
    top: topOf(state),
    deck: state.deck.length,
    counts: countsOf(state),
    hand: Object.hasOwn(state.hands, player) ? state.hands[player] : [],
    drawn: player === state.current ? state.drawn : null,
    event: state.event,
    hands: state.phase === "over" ? Object.fromEntries(inGame(state).map((p) => [p, state.hands[p]])) : null,
    ...(state.gone?.length && { gone: state.gone }),
  }),

  // Wyjście w swojej turze kończy ją, także po dobraniu i po Terminie zerowym; karty zostają w ręce.
  leave: (state, player) => {
    const s = { ...state, gone: [...(state.gone ?? []), player] };
    return state.phase !== "over" && state.current === player ? endTurn(s) : s;
  },
  rejoin: (state, player) => ({ ...state, gone: (state.gone ?? []).filter((p) => p !== player) }),

  isOver: (state) => (state.phase === "over" ? rankResults(state.players, countsOf(state), compare) : null),
  places: (state) => rankPlaces(state.players, countsOf(state), compare),
  waitingFor: (state) => (state.phase === "over" ? [] : [state.current]),
  turn: (state) => ({ key: `${state.nonce}:${state.turn}`, seconds: state.phase === "over" ? 0 : TURN_SECONDS }),
  timeoutMove: (state) => ({ type: "timeout", nonce: state.nonce, turn: state.turn }),
};

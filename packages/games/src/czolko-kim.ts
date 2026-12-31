import { type MoveContext, nextSeat, type PlayerId, type Rng, shuffle } from "./core.ts";
import type { Move, State } from "./czolko.ts";
import { DECKS } from "./czolko-dane.ts";

/** Tryb „Kim jestem?” (ZASADY-GIER §21): każdy ma własne hasło, którego nie widzi, i pyta o nie po kolei, aż wszyscy skończą. */
export const KIM = "kim";
export const KIM_SECONDS = 60;
/** Tyle kolejek na osobę mieści partia; bez limitu uśpiony telefon trzymałby ją bez końca. */
export const KIM_ROUNDS = 30;

export type KimData = {
  words: Record<PlayerId, string>;
  /** Miejsce pytającego w `players`. */
  at: number;
  /** Kto zgadł, od pierwszej osoby. */
  solved: PlayerId[];
  quit: PlayerId[];
  /** Stan sprzed ostatniego kliknięcia `by`; null, gdy nie ma czego cofać. */
  undo: { by: PlayerId; at: number; solved: PlayerId[] } | null;
};
export type KimState = State & { kim: KimData };
export interface KimView {
  /** Hasło albo null, gdy patrzący nie może go znać. */
  words: Record<PlayerId, string | null>;
  solved: PlayerId[];
  quit: PlayerId[];
  canBack: boolean;
}

export const isKim = (s: State): s is KimState => s.kim !== undefined;

const outOf = ({ kim, gone = [] }: KimState) => [...kim.solved, ...kim.quit, ...gone];
/** Pierwsza obecna osoba po pytającym, także taka, która już zgadła. */
const clickerFor = (s: KimState) => s.players[nextSeat(s.players, s.kim.at, s.gone)];
export const kimAsker = (s: KimState) => s.players[s.kim.at];
export const kimNext = (s: KimState) => s.players[nextSeat(s.players, s.kim.at, outOf(s))];

/** Nowa kolejka osoby z miejsca `at`; numer rośnie zawsze, żeby spóźniony ruch odpadł, a zegar ruszył od nowa. */
function open(s: KimState, at: number): KimState {
  const next = { ...s, turn: s.turn + 1, kim: { ...s.kim, at } };
  return { ...next, clicker: clickerFor(next) };
}

function advance(s: KimState): KimState {
  const out = outOf(s);
  if (s.turn + 1 >= s.turns || s.players.every((p) => out.includes(p))) return { ...s, phase: "over", clicker: null, kim: { ...s.kim, undo: null } };
  return open(s, nextSeat(s.players, s.kim.at, out));
}

export function kimSetup(base: State, rng: Rng): KimState {
  const words = shuffle(DECKS.ogolne, rng);
  const s: KimState = {
    ...base,
    turns: base.players.length * KIM_ROUNDS,
    phase: "play",
    kim: { words: Object.fromEntries(base.players.map((p, i) => [p, words[i]])), at: Math.floor(rng() * base.players.length), solved: [], quit: [], undo: null },
  };
  return { ...s, clicker: clickerFor(s) };
}

/** Partia trwa, `player` jest obecny, a numer kolejki się zgadza: sprawdza to `czolko.ts`. */
export function kimValidate(s: KimState, player: PlayerId, move: Move, context?: MoveContext): boolean {
  const mine = player === kimAsker(s);
  switch (move.type) {
    case "pass":
    case "hit":
      return !mine && player === s.clicker;
    case "take":
      return !mine && player !== s.clicker;
    case "quit":
      return mine;
    case "back":
      return s.kim.undo?.by === player;
    case "end":
      return mine && context?.source === "timeout";
    default:
      return false;
  }
}

export function kimApply(s: KimState, player: PlayerId, move: Move): KimState {
  const { kim } = s;
  const undo = { by: player, at: kim.at, solved: kim.solved };
  switch (move.type) {
    case "pass":
      return advance({ ...s, kim: { ...kim, undo } });
    case "hit":
      return advance({ ...s, kim: { ...kim, undo, solved: [...kim.solved, kimAsker(s)] } });
    case "quit":
      return advance({ ...s, kim: { ...kim, undo: null, quit: [...kim.quit, player] } });
    case "end":
      return advance({ ...s, kim: { ...kim, undo: null } });
    case "take":
      return { ...s, clicker: player };
    case "back":
      return kim.undo ? open({ ...s, kim: { ...kim, solved: kim.undo.solved, undo: null } }, kim.undo.at) : s;
    default:
      return s;
  }
}

/** Pierwsza osoba dostaje tyle, ilu graczy zaczęło, każda następna o 1 mniej. */
export const kimTotals = (s: KimState): Record<PlayerId, number> =>
  Object.fromEntries(s.players.map((p) => [p, s.kim.solved.includes(p) ? s.players.length - s.kim.solved.indexOf(p) : 0]));

export function kimView({ kim, players, phase }: KimState, viewer: PlayerId): KimView {
  // Zgadnięcie, które można jeszcze cofnąć, nie odsłania hasła: po cofnięciu ta osoba zgaduje dalej.
  const known = [...(kim.undo ?? kim).solved, ...kim.quit];
  const seated = players.includes(viewer);
  const visible = (p: PlayerId) => phase === "over" || known.includes(p) || (seated && p !== viewer);
  return {
    words: Object.fromEntries(players.map((p) => [p, visible(p) ? kim.words[p] : null])),
    solved: kim.solved,
    quit: kim.quit,
    canBack: kim.undo?.by === viewer,
  };
}

/** `gone` jest już zmienione. */
export function kimLeft(s: KimState, player: PlayerId): KimState {
  const left: KimState = { ...s, kim: { ...s.kim, undo: null } };
  if (player === kimAsker(s)) return advance(left);
  return player === s.clicker ? { ...left, clicker: clickerFor(left) } : left;
}

import { createRng, czolko, type CzolkoMove, type CzolkoState, type LocalTurn, type MemberId, type MoveContext, shuffle } from "@kwadrans/games";

/**
 * Czółko na jednym telefonie (ZASADY-GIER §21): te same zasady co w pokoju, tylko liczy je telefon.
 * Zegar ma tu samo zgadywanie. Przygotowanie i poprawki czekają, bo telefon właśnie idzie z rąk do rąk.
 */
export interface LocalMatch {
  /** Klucz imprezy w tym telefonie: kod po końcu imprezy może dostać inna. */
  party: string;
  id: string;
  /** `look`: postać z chwili startu, żeby wynik miał ją też bez internetu. */
  people: { id: MemberId; nick: string; look?: string }[];
  startedAt: number;
  endedAt: number | null;
  /** Koniec zgadywania; null w pozostałych fazach. */
  deadline: number | null;
  state: CzolkoState;
}

export type LocalMove = CzolkoMove extends infer M ? (M extends CzolkoMove ? Omit<M, "nonce" | "turn"> : never) : never;

/** Hasła użyte na tej imprezie idą na koniec talii, więc wracają dopiero, gdy innych zabraknie. */
export function newLocal(info: Pick<LocalMatch, "party" | "id" | "people">, deck: string, used: string[], seed: number, now: number): LocalMatch {
  const rng = createRng(seed);
  const state = czolko.setup(info.people.map((p) => String(p.id)), rng, deck);
  const seen = new Set(used);
  const pile = [...state.pile.filter((word) => !seen.has(word)), ...shuffle(state.pile.filter((word) => seen.has(word)), rng)];
  return { ...info, startedAt: now, endedAt: null, deadline: null, state: { ...state, pile } };
}

/** Ruch osoby, która teraz trzyma albo dotyka telefonu; niedozwolony niczego nie zmienia. */
export function actLocal(match: LocalMatch, move: LocalMove, now: number, source: MoveContext["source"] = "client"): LocalMatch {
  const { state } = match;
  const full = { nonce: state.nonce, turn: state.turn, ...move } as CzolkoMove;
  const [guesser] = czolko.waitingFor(state);
  const player = move.type === "mark" || move.type === "undo" ? state.clicker : guesser;
  if (!player || !czolko.validateMove(state, player, full, { source })) return match;
  const next = czolko.applyMove(state, player, full, createRng(now));
  const deadline = next.phase !== "play" ? null : state.phase === "play" ? match.deadline : now + czolko.turn!(next).seconds * 1000;
  return { ...match, state: next, deadline, endedAt: next.phase === "over" ? now : null };
}

/** Kończy zgadywanie, gdy minął czas, także po odświeżeniu strony. */
export const tickLocal = (match: LocalMatch, now: number): LocalMatch => (match.deadline !== null && now >= match.deadline ? actLocal(match, { type: "end" }, now, "timeout") : match);
/** Tura kogoś, kto odszedł od stołu: przepada z zerem. */
export const skipLocal = (match: LocalMatch, now: number): LocalMatch => (match.state.phase === "ready" ? actLocal(match, { type: "end" }, now, "timeout") : match);

/** To, co idzie na serwer: liczby tur bez haseł. */
export const localTurns = (match: LocalMatch): LocalTurn[] =>
  match.state.history.map(({ guesser, count, best }) => ({ guesser: Number(guesser), count, best: best === null ? null : Number(best) }));
export const localSeconds = (match: LocalMatch) => Math.min(86_400, Math.max(0, Math.round(((match.endedAt ?? match.startedAt) - match.startedAt) / 1000)));

/** Wszystko, co stół już widział, razem z hasłami tej partii. */
export const usedWords = (used: string[], { state }: LocalMatch): string[] => [...new Set([...used, ...state.history.flatMap((turn) => turn.words.map((w) => w.word)), ...state.words])];

/** Rewanż: zaczyna kolejna osoba, a kolejność przy stole zostaje. */
export const rotate = <T,>(list: T[]): T[] => [...list.slice(1), ...list.slice(0, 1)];

/** Odsłona haseł po turze: co 40 ms, a przy długiej liście gęściej, żeby całość zmieściła się w 0,6 s. */
export const wordDelay = (i: number, count: number) => Math.round(i * Math.min(40, 380 / Math.max(1, count)));

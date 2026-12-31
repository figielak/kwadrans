import { z } from "zod";
import { type GameDefinition, normalize, type PlayerId, rankPlaces, rankResults } from "./core.ts";

export const CATEGORIES = ["Państwo", "Miasto", "Zwierzę", "Roślina", "Rzecz", "Imię"] as const;
/** Bez Ą Ć Ę Ń Ó Ś Ź Ż Q V X Y: na nie prawie nic nie ma. Bez Ł: z państw jest tylko Łotwa, więc ta runda byłaby słabsza od innych. */
export const LETTERS = "ABCDEFGHIJKLMNOPRSTUWZ";
export const ROUNDS = 5;
export const ANSWER_MAX = 30;

export type Cell = { player: PlayerId; category: number };

export type Move =
  | { type: "write"; answers: string[]; done: boolean }
  | { type: "vote"; rejected: Cell[] }
  | { type: "next" };

export type Phase = "write" | "vote" | "summary" | "over";

export interface State {
  players: PlayerId[];
  /** Nic nie losuje, tylko odróżnia partie (rewanż montuje grę na kliencie od nowa). */
  nonce: number;
  /** Litery kolejnych rund; w widoku przyszłe są puste. */
  letters: string[];
  round: number;
  phase: Phase;
  /** Odpowiedzi rundy (w pisaniu: szkice). */
  answers: Record<PlayerId, string[]>;
  /** Kto skończył pisać. */
  done: PlayerId[];
  /** Kto pierwszy oddał kartkę (STOP) w tej rundzie pisania. */
  stop: PlayerId | null;
  votes: Record<PlayerId, Cell[]>;
  /** Kto kliknął „Dalej” po podsumowaniu. */
  ready: PlayerId[];
  /** Punkty ostatniej rundy, po kategorii. */
  roundScores: Record<PlayerId, number[]>;
  totals: Record<PlayerId, number>;
  /** Kto wyszedł z partii: nikt na niego nie czeka. Odpowiedzi i głos z bieżącej rundy zostają. */
  gone?: PlayerId[];
}

export type View = State;

const SECONDS = { write: 90, stop: 7, vote: 45, summary: 20 };
const EMPTY = CATEGORIES.map(() => "");
const present = (s: State) => s.players.filter((p) => !s.gone?.includes(p));

/** Niepusta i na właściwą literę (Ł to inna litera niż L). */
export const fits = (letter: string, answer: string) => answer.trim().slice(0, 1).toLocaleUpperCase("pl") === letter;

function score(state: State): Record<PlayerId, number[]> {
  const { players, votes } = state;
  const letter = state.letters[state.round];
  // Kto wyszedł, zanim cokolwiek napisał, nie ma wpisu, a kto wyszedł bez głosu, nie podnosi progu większości.
  const answers = Object.fromEntries(players.map((p) => [p, state.answers[p] ?? EMPTY]));
  const voters = players.filter((p) => p in votes);
  const flags = (p: PlayerId, c: number) => voters.filter((v) => votes[v].some((x) => x.player === p && x.category === c)).length;
  const valid = (p: PlayerId, c: number) => fits(letter, answers[p][c]) && flags(p, c) <= voters.filter((v) => v !== p).length / 2;
  const scores = Object.fromEntries(players.map((p) => [p, CATEGORIES.map(() => 0)]));
  CATEGORIES.forEach((_, c) => {
    const ok = players.filter((p) => valid(p, c));
    for (const p of ok) {
      const same = ok.filter((q) => normalize(answers[q][c]) === normalize(answers[p][c])).length;
      scores[p][c] = ok.length === 1 ? 15 : same > 1 ? 5 : 10;
    }
  });
  return scores;
}

function newRound(state: State, round: number): State {
  return { ...state, round, phase: "write", answers: {}, done: [], stop: null, votes: {}, ready: [] };
}

/** Następna faza, gdy bieżącą skończyli wszyscy obecni. */
function settle(s: State): State {
  const all = (list: PlayerId[]) => present(s).every((p) => list.includes(p));
  if (s.phase === "write" && all(s.done)) return { ...s, phase: "vote", stop: null };
  if (s.phase === "vote" && all(Object.keys(s.votes))) {
    const roundScores = score(s);
    const totals = Object.fromEntries(s.players.map((p) => [p, s.totals[p] + roundScores[p].reduce((a, b) => a + b, 0)]));
    return { ...s, roundScores, totals, phase: s.round === ROUNDS - 1 ? "over" : "summary" };
  }
  if (s.phase === "summary" && all(s.ready)) return newRound(s, s.round + 1);
  return s;
}

export const panstwaMiasta: GameDefinition<State, Move> = {
  id: "panstwa-miasta",
  name: "Państwa-miasta",
  minPlayers: 2,
  maxPlayers: 6,
  moveSchema: z.discriminatedUnion("type", [
    z.object({ type: z.literal("write"), answers: z.array(z.string().max(ANSWER_MAX)).length(CATEGORIES.length), done: z.boolean() }),
    z.object({
      type: z.literal("vote"),
      rejected: z.array(z.object({ player: z.string(), category: z.number().int() })).max(CATEGORIES.length * 6),
    }),
    z.object({ type: z.literal("next") }),
  ]),

  setup: (players, rng) => {
    const pool = [...LETTERS];
    const letters = Array.from({ length: ROUNDS }, () => pool.splice(Math.floor(rng() * pool.length), 1)[0]);
    const totals = Object.fromEntries(players.map((p) => [p, 0]));
    return newRound({ players, nonce: Math.floor(rng() * 2 ** 32), letters, totals, roundScores: {} } as unknown as State, 0);
  },

  validateMove: (state, player, move) => {
    if (!present(state).includes(player)) return false;
    switch (move.type) {
      case "write":
        return state.phase === "write" && !state.done.includes(player);
      case "vote":
        return (
          state.phase === "vote" &&
          !(player in state.votes) &&
          move.rejected.every((c) => c.player !== player && state.players.includes(c.player) && c.category >= 0 && c.category < CATEGORIES.length)
        );
      case "next":
        return state.phase === "summary" && !state.ready.includes(player);
    }
  },

  applyMove: (state, player, move) => {
    switch (move.type) {
      case "write": {
        const s = { ...state, answers: { ...state.answers, [player]: move.answers } };
        if (!move.done) return s;
        s.done = [...s.done, player];
        s.stop ??= player;
        return settle(s);
      }
      case "vote":
        return settle({ ...state, votes: { ...state.votes, [player]: move.rejected } });
      case "next":
        return settle({ ...state, ready: [...state.ready, player] });
    }
  },

  // Szkic zostaje w `answers`, ale kartki nikt nie oddaje, więc wyjście nie daje STOP.
  leave: (state, player) => settle({ ...state, gone: [...(state.gone ?? []), player] }),
  rejoin: (state, player) => ({ ...state, gone: (state.gone ?? []).filter((p) => p !== player) }),

  // W pisaniu każdy widzi tylko swój szkic, w głosowaniu tylko swój głos; potem wszystko jest jawne.
  // Litery przyszłych rund są puste (długość tablicy to dalej liczba rund), żeby nie dało się przygotować odpowiedzi.
  playerView: (state, player): View => {
    const own = <T>(rec: Record<PlayerId, T>) => (player in rec ? { [player]: rec[player] } : {});
    const shown = { ...state, letters: state.letters.map((l, i) => (i <= state.round ? l : "")) };
    if (state.phase === "write") return { ...shown, answers: own(state.answers) };
    if (state.phase === "vote") return { ...shown, votes: own(state.votes) };
    return shown;
  },

  isOver: (state) => (state.phase === "over" ? rankResults(state.players, state.totals, (a, b) => b - a) : null),
  places: (state) => rankPlaces(state.players, state.totals, (a, b) => b - a),

  waitingFor: (state) => {
    const not = (list: PlayerId[]) => present(state).filter((p) => !list.includes(p));
    if (state.phase === "write") return not(state.done);
    if (state.phase === "vote") return not(Object.keys(state.votes));
    if (state.phase === "summary") return not(state.ready);
    return [];
  },

  // Bez id w kluczu: kto dał STOP i wrócił po wyjściu, ma nowe id, a licznik biegnie dalej.
  turn: (state) => ({
    key: `${state.phase}:${state.round}:${state.stop ? "stop" : ""}`,
    seconds: state.phase === "write" ? (state.stop ? SECONDS.stop : SECONDS.write) : state.phase === "over" ? 0 : SECONDS[state.phase],
  }),

  timeoutMove: (state, player) => {
    if (state.phase === "write") return { type: "write", answers: state.answers[player] ?? EMPTY, done: true };
    if (state.phase === "vote") return { type: "vote", rejected: [] };
    return { type: "next" };
  },
};

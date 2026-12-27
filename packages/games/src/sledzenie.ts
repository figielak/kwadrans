import { z } from "zod";
import { type GameDefinition, type PlayerId, ranked } from "./core.ts";

const TURN_SECONDS = 360;
export const BALLS = 8;
export const TARGETS = 3;
export const ROUNDS = 20;
export const SHOW_MS = 1500;
/** Najdłuższy ruch; pierwsze rundy są krótsze (`moveMs`), bo wolne i łatwe czekanie nudziło. */
export const MOVE_MS = 5000;
export const RADIUS = 0.06;
export const SPEED_START = 0.3;
export const SPEED_STEP = 0.06;

export type Ball = { x: number; y: number; angle: number };
export type Result = { rounds: number; hits: number };
/** Wskazania z kolejnych rozegranych rund; `progress` niesie dotychczasowe, na wypadek limitu czasu. */
export type Move = { type: "result" | "progress"; picks: number[][] };

export interface State {
  players: PlayerId[];
  rounds: Ball[][];
  results: Record<PlayerId, Result>;
  /** Odpowiedzi z ruchów `progress`: po limicie wynik liczy się z nich. Brak w partiach zapisanych przed wersją 2.4.1. */
  partial?: Record<PlayerId, number[][]>;
}

export type View = State;

/** Odstęp środków na starcie i po zatrzymaniu; po zatrzymaniu kulki się dotyka, a 0,15 boku pola 328 px to 49 px. */
const GAP = 2 * RADIUS + 0.02;
const END_GAP = 0.15;
/** Krok próbkowania mijanek (ms). */
const PASS_STEP = 20;
const FIELD = 1 - 2 * RADIUS;

function reflectAxis(value: number): number {
  const span = FIELD;
  const wrapped = ((value - RADIUS) % (2 * span) + 2 * span) % (2 * span);
  return wrapped < span ? RADIUS + wrapped : 1 - RADIUS - (wrapped - span);
}

/** Czas ruchu w rundzie (od 0): 3 s, potem co rundę o 0,5 s dłużej, od piątej rundy 5 s. */
export const moveMs = (round: number) => Math.min(MOVE_MS, 3000 + 500 * round);

/** Trudne mijanki: ile razy cel i inna kulka zbliżyły się na mniej niż promień, czyli zaszły na siebie co najmniej w połowie. */
export function passes(balls: Ball[], round: number): number {
  const close = new Set<number>();
  let count = 0;
  for (let t = 0; t <= moveMs(round); t += PASS_STEP) {
    const at = balls.map((ball) => position(ball, round, t));
    for (let i = 0; i < TARGETS; i++) {
      for (let j = TARGETS; j < balls.length; j++) {
        const key = i * balls.length + j;
        if (Math.hypot(at[i].x - at[j].x, at[i].y - at[j].y) >= RADIUS) close.delete(key);
        else if (!close.has(key)) {
          close.add(key);
          count += 1;
        }
      }
    }
  }
  return count;
}

/** Ile trudnych mijanek ma mieć runda (±1): tyle, ile średnio daje samo losowanie, więc tempo wyzwania się nie zmienia, znika tylko szczęście. */
export const passesAim = (round: number) => Math.round(2 + 0.9 * round);

function scatter(rng: () => number, count: number, round: number): Ball[] {
  const items: Ball[] = [];
  const end = moveMs(round);
  while (items.length < count) {
    const ball = {
      x: RADIUS + rng() * FIELD,
      y: RADIUS + rng() * FIELD,
      angle: rng() * Math.PI * 2,
    };
    const startOk = items.every((other) => Math.hypot(ball.x - other.x, ball.y - other.y) >= GAP);
    const to = position(ball, round, end);
    const endOk = items.every((other) => {
      const at = position(other, round, end);
      return Math.hypot(to.x - at.x, to.y - at.y) >= END_GAP;
    });
    if (startOk && endOk) items.push(ball);
  }
  return items;
}

/** Losuje układ, aż ma tyle mijanek, ile chce runda (zwykle do trzech prób). */
function deal(rng: () => number, round: number): Ball[] {
  for (;;) {
    const balls = scatter(rng, BALLS, round);
    if (Math.abs(passes(balls, round) - passesAim(round)) <= 1) return balls;
  }
}

export function position(ball: Ball, round: number, t: number): { x: number; y: number } {
  if (t <= 0) return { x: ball.x, y: ball.y };

  const elapsed = Math.min(moveMs(round), Math.max(0, t));
  const speed = SPEED_START + round * SPEED_STEP;
  const distance = speed * (elapsed / 1000);
  const dx = Math.cos(ball.angle) * distance;
  const dy = Math.sin(ball.angle) * distance;

  return {
    x: reflectAxis(ball.x + dx),
    y: reflectAxis(ball.y + dy),
  };
}

export const sledzenie: GameDefinition<State, Move> = {
  id: "sledzenie",
  name: "Śledzenie",
  minPlayers: 1,
  maxPlayers: 6,
  live: { kind: "survival" },
  turnSeconds: TURN_SECONDS,
  // Stały klucz: ruch progress nie odnawia limitu, nawet gdy gra już tylko jedna osoba.
  turn: () => ({ key: "run", seconds: TURN_SECONDS }),
  moveSchema: z.discriminatedUnion("type", [
    z.object({ type: z.literal("result"), picks: z.array(z.array(z.number().int()).length(TARGETS)).max(ROUNDS) }),
    z.object({ type: z.literal("progress"), picks: z.array(z.array(z.number().int()).length(TARGETS)).min(1).max(ROUNDS) }),
  ]),

  setup: (players, rng) => ({
    players,
    rounds: Array.from({ length: ROUNDS }, (_, round) => deal(rng, round)),
    results: {},
    partial: {},
  }),

  validateMove: (state, player, move) => {
    if (!state.players.includes(player) || player in state.results) return false;
    if (move.picks.length === 0) return true;
    if (move.picks.length > ROUNDS) return false;
    return move.picks.every(
      (round) =>
        Array.isArray(round) &&
        round.length === TARGETS &&
        new Set(round).size === TARGETS &&
        round.every((idx) => Number.isInteger(idx) && idx >= 0 && idx < BALLS),
    );
  },

  applyMove: (state, player, move) => {
    if (move.type === "progress") return { ...state, partial: { ...state.partial, [player]: move.picks } };
    const picks = move.picks;
    let rounds = 0;
    let hits = 0;

    for (const round of picks) {
      const inTargets = round.filter((idx) => idx < TARGETS).length;
      if (inTargets === TARGETS) {
        rounds += 1;
        continue;
      }
      hits = inTargets;
      break;
    }

    return {
      ...state,
      results: {
        ...state.results,
        [player]: { rounds, hits },
      },
    };
  },

  playerView: (state): View => state,

  ...ranked((state: State) => state.results, (a, b) => b.rounds - a.rounds || b.hits - a.hits, { lower: false, score: (r) => r.rounds, tie: { lower: false, score: (r) => r.hits } }),

  waitingFor: (state) => state.players.filter((player) => !(player in state.results)),

  timeoutMove: (state, player) => ({ type: "result", picks: state.partial?.[player] ?? [] }),
};

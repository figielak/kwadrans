import { GAMES, minigolfRoll, MINIGOLF_HOLES } from "@kwadrans/games";
import { LocalMatch, seatId } from "./lokalna.ts";

// Kadry do zrzutów na strony gier (`/dev/kadr?gra=<id>&nr=<n>`), tylko w `pnpm dev`. Stany każdej gry mają inny kształt, stąd `any`.
type Any = any;
export type Kadr = {
  people: number;
  mode?: string;
  seed?: number;
  /** Czyj telefon widać; liczone po ułożeniu partii, bo role rozdaje los. */
  me?: (state: Any) => string;
  /** Ile sekund zostaje na zegarze. */
  left?: number;
  play?: (match: LocalMatch) => void;
  /** Podgląd rywali z kanału `live`. */
  live?: Record<string, number>;
};

const until = (m: LocalMatch, done: (s: Any) => boolean, step: () => boolean = () => m.tick()) => {
  for (let i = 0; i < 3000; i++) {
    if (done(m.state) || m.def.isOver(m.state)) return;
    if (!step()) throw new Error(`${m.gameId}: partia stoi, ${JSON.stringify(m.state).slice(0, 200)}`);
  }
};
const S = (m: LocalMatch) => m.state as Any;
const patch = (m: LocalMatch, change: object) => {
  m.state = { ...S(m), ...change };
};
/** Ruch ze znacznikiem partii i rundy, którego wymagają gry z `nonce`. */
const stamped = (m: LocalMatch, id: string, move: object) => {
  const { nonce, round, rev, turn, hole, heat } = S(m);
  if (!m.move(id, { nonce, round, rev, turn, hole, heat, ...move })) throw new Error(`${m.gameId}: odrzucony ruch ${JSON.stringify(move)}`);
};

/** Najlepsze uderzenie z kilkuset sprawdzonych: wpada albo kończy najbliżej dołka. */
function putt(m: LocalMatch, id: string, precision: number) {
  const s = S(m);
  const hole = MINIGOLF_HOLES[s.holes[s.hole - 1]];
  const ball = s.balls[id];
  let best = { angle: 0, power: 50, d: Number.POSITIVE_INFINITY };
  for (const power of [30, 45, 60, 80, 100])
    for (let angle = 0; angle < 3600; angle += precision) {
      const r = minigolfRoll(hole, ball.at, { angle, power });
      const d = r.outcome === "holed" ? 0 : r.outcome === "water" ? 999 : Math.hypot(r.end[0] - hole.cup[0], r.end[1] - hole.cup[1]);
      if (d < best.d) best = { angle, power, d };
    }
  stamped(m, id, { type: "stroke", angle: best.angle, power: best.power, tick: 0, stroke: ball.strokes + 1 });
}

export const KADRY: Record<string, Kadr[]> = {
  labirynt: [
    {
      people: 4, seed: 5, me: () => seatId(0),
      play: (m) => {
        const walls = [[3, 3, "h"], [5, 4, "v"], [1, 5, "h"], [4, 6, "h"], [6, 2, "h"], [2, 1, "v"], [0, 3, "h"], [6, 6, "v"], [4, 1, "h"]];
        // Pionki idą najkrótszą drogą, co drugą turę ktoś stawia ściankę.
        for (let t = 0; t < 20; t++) {
          const id = m.def.waitingFor(m.state)[0];
          const wall = t % 2 ? walls.pop() : undefined;
          if (wall && m.move(id, { type: "wall", x: wall[0], y: wall[1], dir: wall[2] })) continue;
          m.tick();
        }
      },
    },
  ],
  licytacja: [
    { people: 4, seed: 9, left: 11, play: (m) => until(m, (s) => s.round >= 6 && s.phase === "choose") },
    { people: 4, seed: 9, left: 5, play: (m) => until(m, (s) => s.round >= 6 && s.phase === "reveal") },
  ],
  poprawka: [
    {
      people: 4, seed: 3, left: 21, me: (s) => s.current,
      play: (m) =>
        until(m, (s) => s.turn >= 14 && s.phase === "play" && s.hands[s.current].length >= 4 && s.hands[s.current].length <= 7, () => {
          const s = S(m);
          const subjects = ["matma", "fizyka", "chemia", "polski"];
          for (const card of s.phase === "play" ? s.hands[s.current] : [])
            for (const subject of [undefined, ...subjects])
              for (const target of [undefined, ...s.players]) if (m.move(s.current, { type: "play", card, subject, target, nonce: s.nonce, turn: s.turn })) return true;
          return m.move(s.current, { type: s.phase === "play" ? "draw" : "pass", nonce: s.nonce, turn: s.turn });
        }),
    },
  ],
  kapsle: [
    {
      people: 4, seed: 11, left: 17,
      play: (m) =>
        until(m, (s) => s.round >= 4 && s.phase === "aim", () => {
          const s = S(m);
          if (s.phase !== "aim") return m.tick();
          for (const id of s.players) {
            if (id in s.shots) continue;
            const [x, y] = s.positions[id] ?? s.positions[s.players.indexOf(id)];
            const angle = (Math.round((Math.atan2(-y, -x) * 180) / Math.PI) + 360 + Math.floor(m.rng() * 16) - 8) % 360;
            stamped(m, id, { type: "shoot", angle, power: Math.max(8, Math.min(100, Math.round(Math.hypot(x, y) / 2.4 + 4 * m.rng()))) });
          }
          return true;
        }),
    },
  ],
  minigolf: [
    {
      people: 4, seed: 4, left: 38,
      play: (m) => {
        until(m, (s) => s.hole >= 5 && s.phase === "play", () => {
          const s = S(m);
          if (s.phase !== "play") return m.tick();
          for (const [i, id] of s.players.entries()) while (S(m).phase === "play" && S(m).hole === s.hole && S(m).balls[id].score === null) putt(m, id, 90 + 47 * i);
          return true;
        });
        for (const [i, id] of S(m).players.entries()) if (i !== 0) putt(m, id, 170 + 90 * i);
      },
    },
  ],
  "wyscig-kurczakow": [{ people: 4, seed: 6, left: 50, live: { g1: 296, g2: 305, g3: 286 } }],
  "anonimowe-wyznania": [
    { people: 5, seed: 12, left: 24 },
    {
      people: 5, seed: 12, left: 12,
      play: (m) => S(m).players.forEach((id: string, i: number) => m.move(id, { type: "vote", round: 1, yes: i % 2 === 0, guess: [3, 2, 3, 4, 1][i] })),
    },
  ],
  "ranking-znajomych": [
    { people: 5, seed: 8, left: 26 },
    {
      people: 5, seed: 8, left: 12,
      play: (m) => S(m).players.forEach((id: string, i: number) => m.move(id, { type: "vote", round: 1, order: [["g2", "g1", "g0"], ["g2", "g0", "g3"], ["g1", "g2", "g4"], ["g2", "g1", "g3"], ["g2", "g3", "g1"]][i] })),
    },
  ],
  "piec-sekund": [
    { people: 5, seed: 21, left: 4, me: (s) => s.players[(s.round - 1) % s.players.length], play: (m) => until(m, (s) => s.round >= 3 && s.phase === "play") },
    { people: 5, seed: 21, me: (s) => s.judge, left: 9, play: (m) => until(m, (s) => s.round >= 3 && s.phase === "check") },
  ],
  "bez-filtra": [
    {
      people: 5, seed: 2, left: 41, me: (s) => s.players[1],
      play: (m) => {
        const [a, b, c, d, e] = S(m).players;
        patch(m, { promptId: "p018", hands: { ...S(m).hands, [a]: S(m).hands[a], [b]: ["a022", "a006", "a047", "a001", "a015", "a029", "a003"].slice(0, S(m).hands[b].length), [c]: S(m).hands[c], [d]: S(m).hands[d], [e]: S(m).hands[e] } });
      },
    },
    {
      people: 5, seed: 2, left: 30, me: (s) => s.players[0],
      play: (m) => {
        const cards = ["a022", "a006", "a047", "a029"];
        const [judge, ...rest] = S(m).players as string[];
        patch(m, { promptId: "p018", hands: { ...S(m).hands, ...Object.fromEntries(rest.map((id, i) => [id, [cards[i], ...S(m).hands[id].slice(1)]])) } });
        rest.forEach((id, i) => m.move(id, { type: "submit", round: 1, cardId: cards[i] }));
        until(m, (s) => s.phase === "pick", () => m.move(judge, { type: "next", round: 1, step: S(m).opened }));
      },
    },
  ],
  podrobka: [
    {
      people: 5, seed: 17, left: 40,
      play: (m) => {
        S(m).players.forEach((id: string, i: number) => stamped(m, id, { type: "write", answer: ["25 km", "40 km", "15 km", "5 km", "30 km"][i], done: true }));
      },
    },
  ],
  czolko: [
    {
      people: 5, seed: 31, left: 34, me: (s) => s.clicker,
      play: (m) => {
        stamped(m, seatId(0), { type: "start" });
        [true, true, false, true].forEach((hit, index) => stamped(m, S(m).clicker, { type: "mark", index, hit }));
      },
    },
    { people: 5, seed: 31, left: 34, me: () => seatId(0), play: (m) => stamped(m, seatId(0), { type: "start" }) },
  ],
  tajniacy: [
    { people: 6, seed: 14, left: 70, me: (s) => s.players.find((id: string) => s.teams[id] === s.active && s.captains[s.active] !== id), play: spies },
    { people: 6, seed: 14, left: 70, me: (s) => s.captains[s.active], play: spies },
  ],
  mafia: [
    { people: 10, seed: 23, left: 25, me: (s) => s.players.find((id: string) => s.roles[id] === "mafia"), play: (m) => town(m, "night") },
    { people: 10, seed: 23, left: 170, me: (s) => s.alive.find((id: string) => s.roles[id] === "citizen"), play: (m) => town(m, "day") },
    { people: 10, seed: 23, left: 25, me: (s) => s.alive.find((id: string) => s.roles[id] === "citizen"), play: (m) => town(m, "vote") },
  ],
  "pod-przykrywka": [
    { people: 7, seed: 5, left: 25, play: (m) => until(m, (s) => s.phase === "clues", () => ready(m)) },
    { people: 7, seed: 5, left: 25, play: (m) => until(m, (s) => s.phase === "vote", () => ready(m)) },
  ],
  sloik: [{ people: 1, seed: 1, left: 200 }],
  klocki: [{ people: 1, seed: 1, left: 200 }],
};

function ready(m: LocalMatch) {
  const [id] = m.def.waitingFor(m.state);
  stamped(m, id, { type: "ready" });
  return true;
}

function spies(m: LocalMatch) {
  for (const id of ["g0", "g1"]) stamped(m, id, { type: "captain" });
  for (const id of S(m).players) if (S(m).phase === "teams") stamped(m, id, { type: "ready" });
  const guess = (card: string) => {
    const s = S(m);
    const id = m.def.waitingFor(s)[0];
    stamped(m, id, { type: "guess", index: s.key.findIndex((k: string, i: number) => k === card && s.revealed[i] === null) });
  };
  const clue = (count: number) => stamped(m, m.def.waitingFor(m.state)[0], { type: "clue", count });
  for (const good of [2, 1, 2]) {
    clue(good);
    const side = S(m).active;
    for (let i = 0; i < good; i++) guess(side);
    if (S(m).phase === "guess" && S(m).active === side) guess("neutral");
  }
  clue(2);
}

function town(m: LocalMatch, phase: string) {
  until(m, (s) => s.phase === phase, () => {
    const s = S(m);
    const [id] = m.def.waitingFor(s);
    if (["deal", "day", "verdict"].includes(s.phase)) return ready(m);
    // Mafia wskazuje jedną osobę, reszta losowo.
    const victim = s.alive.find((p: string) => s.roles[p] === "citizen" && p !== "g0");
    const targets = s.roles[id] === "mafia" ? [victim, ...s.alive] : [...s.alive].sort(() => m.rng() - 0.5);
    return targets.some((target: string) => m.move(id, { type: "pick", target, nonce: s.nonce, rev: s.rev })) || m.tick();
  });
}

export function kadr(gameId: string, nr: number) {
  const recipe = KADRY[gameId]?.[nr] ?? { people: Math.min(4, GAMES[gameId].maxPlayers) };
  const match = new LocalMatch(gameId, recipe.people, recipe.mode, recipe.seed ?? 1);
  recipe.play?.(match);
  return { match, me: recipe.me?.(match.state) ?? seatId(0), left: recipe.left ?? 30, live: recipe.live };
}

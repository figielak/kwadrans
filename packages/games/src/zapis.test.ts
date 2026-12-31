import { describe, expect, test } from "vitest";
import { createRng, CUP_ID, GAMES, ZAWODY_IDS } from "./index.ts";

// Zapis pokoi (faza 13): stan każdej gry musi przetrwać JSON.stringify i JSON.parse bez zmiany znaczenia.
// Dwie partie z tym samym ziarnem: jedna w pamięci, druga po każdym ruchu zapisana i odczytana jak z bazy.
// Rozjazd oznacza wartość, której JSON nie przenosi (Infinity, NaN, undefined w tablicy, Set, Map, Date).

const SEEDS = [1, 2];
const MAX_STEPS = 100_000;
/** Pokój trafia do SQLite w jednym wierszu; stan partii ma zostać mały także w najdłuższej grze. */
const MAX_BYTES = 256 * 1024;
const utf8 = new TextEncoder();

const thaw = <T>(value: T): T => JSON.parse(JSON.stringify(value));

/** Sam timeoutMove nie kupuje, nie stawia ścianek, nie pisze odpowiedzi nie strzela kapslem, nie uderza piłki i nie zagrywa karty. */
const EAGER: Record<string, (rng: () => number, state: unknown) => unknown[]> = {
  "kampus-tour": (rng) => [{ type: "buy" }, { type: "buyout" }, { type: "build", level: 1 }, { type: "travel", tile: Math.floor(rng() * 32) }],
  labirynt: (rng) => (rng() < 0.3 ? [{ type: "wall", x: Math.floor(rng() * 8), y: Math.floor(rng() * 8), dir: rng() < 0.5 ? "h" : "v" }] : []),
  kapsle: (rng, state) => {
    const { nonce, round } = state as { nonce: number; round: number };
    return [{ type: "shoot", nonce, round, angle: Math.floor(rng() * 360), power: 1 + Math.floor(rng() * 100) }];
  },
  minigolf: (rng, state) => {
    const { nonce, hole } = state as { nonce: number; hole: number };
    const shot = { type: "stroke", nonce, hole, tick: 0, angle: Math.floor(rng() * 3600), power: 1 + Math.floor(rng() * 100) };
    return [1, 2, 3, 4, 5, 6].map((stroke) => ({ ...shot, stroke }));
  },
  "wyscig-kurczakow": (rng, state) => {
    const { nonce, heat } = state as { nonce: number; heat: number };
    const input = [...new Set(Array.from({ length: 60 }, () => Math.floor(rng() * 2700)))].sort((a, b) => a - b);
    return [{ type: "result", nonce, heat, input }];
  },
  podrobka: (_, state) => {
    const { nonce, round, players } = state as { nonce: number; round: number; players: string[] };
    return [{ type: "write", nonce, round, answer: "odpowiedź", done: true }, ...players.map((target) => ({ type: "vote", nonce, round, target }))];
  },
  tajniacy: (_, state) => {
    const { nonce, rev, revealed } = state as { nonce: number; rev: number; revealed: unknown[] };
    return [{ type: "ready", nonce, rev }, { type: "captain", nonce, rev }, { type: "clue", nonce, rev, count: 2 },
      { type: "guess", nonce, rev, index: revealed.indexOf(null) }];
  },
  // Sam zegar nikogo nie wskaże. Kolejność osób jest losowa, żeby partie dochodziły do dogrywki.
  mafia: (rng, state) => {
    const { nonce, rev, players, cards } = state as { nonce: number; rev: number; players: string[]; cards: Record<string, string> };
    const from = Math.floor(rng() * players.length);
    const order = [...players.slice(from), ...players.slice(0, from)];
    const plays = Object.values(cards).flatMap((card) => [[], ...order.map((id) => [id]), order.slice(0, 2)].map((targets) => ({ type: "play", nonce, rev, card, targets })));
    return [...(rng() < 0.5 ? plays : []), { type: "ready", nonce, rev }, ...order.map((target) => ({ type: "pick", nonce, rev, target }))];
  },
  // Sam zegar nikogo nie wskaże ani nie zgadnie słowa.
  "pod-przykrywka": (rng, state) => {
    const { nonce, rev, players } = state as { nonce: number; rev: number; players: string[] };
    const from = Math.floor(rng() * players.length);
    const order = [...players.slice(from), ...players.slice(0, from)];
    return [{ type: "ready", nonce, rev }, ...order.map((target) => ({ type: "pick", nonce, rev, target })), { type: "guess", nonce, rev, word: "pudło" }];
  },
  // Hasła oznacza osoba spoza `waitingFor`, więc to sprawdza `czolko.test.ts`; tu przechodzą same fazy.
  czolko: (_, state) => {
    const { nonce, turn } = state as { nonce: number; turn: number };
    return [{ type: "start", nonce, turn }];
  },
  poprawka: (rng, state) => {
    const { nonce, turn, current, players, hands } = state as { nonce: number; turn: number; current: string; players: string[]; hands: Record<string, number[]> };
    const plays = hands[current].flatMap((card) => [{ card }, { card, subject: "matma" }, ...players.map((target) => ({ card, subject: "matma", target }))]);
    const draw = { type: "draw", nonce, turn };
    return [...(rng() < 0.3 ? [draw] : []), ...plays.map((play) => ({ type: "play", nonce, turn, ...play })), draw, { type: "pass", nonce, turn }];
  },
};

const CASES = Object.values(GAMES).flatMap((game) =>
  // Zawody mają też ukryty tryb skrócony: Igrzyska.
  [...(game.modes ?? [undefined]), ...(ZAWODY_IDS.includes(game.id) ? [{ id: CUP_ID, name: "Igrzyska" }] : [])].map((mode) => ({ game, mode: mode?.id, name: mode ? `${game.name} (${mode.name})` : game.name })),
);

describe.each(CASES)("$name: stan przeżywa zapis", ({ game, mode }) => {
  test.each([...new Set([game.minPlayers, game.maxPlayers])])("%i graczy: partia zapisywana po każdym ruchu toczy się tak samo", (n) => {
    for (const seed of SEEDS) {
      const players = Array.from({ length: n }, (_, i) => `p${i + 1}`);
      const rng = createRng(seed);
      const savedRng = createRng(seed);
      let live = game.setup(players, rng, mode);
      let saved = thaw(game.setup(players, savedRng, mode));

      for (let steps = 0; ; steps++) {
        if (steps > MAX_STEPS) throw new Error(`seed ${seed}: partia się nie kończy`);
        const label = `seed ${seed}, ruch ${steps}`;
        expect(saved, `${label}: stan`).toEqual(live);
        expect(game.waitingFor(saved), `${label}: na kogo czekamy`).toEqual(game.waitingFor(live));
        // Widoki porównujemy jako tekst: tak idą do klienta, a to dużo tańsze niż głębokie porównanie w każdym ruchu.
        for (const viewer of [...players, ""]) expect(JSON.stringify(game.playerView(saved, viewer)), `${label}: widok ${viewer}`).toBe(JSON.stringify(game.playerView(live, viewer)));
        const result = game.isOver(live);
        expect(game.isOver(saved), `${label}: wynik`).toEqual(result);
        if (result) {
          // Wynik i miejsca też trafiają do zapisu pokoju.
          expect(thaw(result), `${label}: wynik w JSON`).toEqual(result);
          if (game.places && result.ranking) expect(game.places(saved), `${label}: miejsca`).toEqual(game.places(live));
          break;
        }

        const waiting = game.waitingFor(live);
        const pick = rng();
        savedRng();
        const teams = game.id === "tajniacy" && live.phase === "teams";
        const player = teams ? waiting.find(p => !live.captains[live.teams[p]]) ?? waiting[0] : waiting[Math.floor(pick * waiting.length)];
        const eager = rng() < 0.7 || teams || (game.id === "mafia" && live.phase === "deal");
        savedRng();
        const choose = (state: unknown, random: () => number) =>
          (eager ? EAGER[game.id]?.(random, state).find((m) => game.validateMove(state, player, m)) : undefined) ?? game.timeoutMove!(state, player, random);
        const move = choose(live, rng);
        const savedMove = choose(saved, savedRng);
        expect(savedMove, `${label}: ruch`).toEqual(move);
        live = game.applyMove(live, player, move, rng);
        const json = JSON.stringify(game.applyMove(saved, player, savedMove, savedRng));
        expect(utf8.encode(json).byteLength, `${label}: rozmiar stanu`).toBeLessThan(MAX_BYTES);
        saved = JSON.parse(json);
      }
    }
  });
});

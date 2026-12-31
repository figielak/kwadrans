import { describe, expect, test } from "vitest";
import {
  createRng,
  CUP_ID,
  GAMES,
  MINI_GAME_IDS,
  PARTY_GAME_IDS,
  bezFiltra,
  canPick,
  LARGE_GAME_IDS,
  modesOf,
  isMainGame,
  PODROBKA_ANSWER_MAX,
  PODROBKA_ROUNDS,
  POPRAWKA_CARDS,
  POPRAWKA_MAX_HAND,
  POPRAWKA_TURN_SECONDS,
  renameId,
  PODROBKA_SUMMARY_SECONDS,
  PODROBKA_VOTE_SECONDS,
  PODROBKA_WRITE_SECONDS,
  ROOM_MESSAGES,
  roomColors,
  SOLO_GAME_IDS,
  soloState,
  ZAWODY_IDS,
} from "./index.ts";

// Kontrakt wspólny dla każdej gry z rejestru, sprawdzany na losowych partiach granych ruchami po limicie czasu:
// - ruch po limicie czasu każdego gracza, na którego czekamy, przechodzi przez moveSchema i validateMove,
// - ten sam ruch od kogoś spoza gry albo od gracza, na którego nie czekamy, jest odrzucany,
// - partia się kończy, po końcu nikt nie może już nic zrobić, a wynik wskazuje tylko graczy tej partii,
// - widok każdego gracza i obserwatora ("") da się wysłać jako JSON na każdym etapie,
// - mini-gra podaje po końcu miejsca z remisami (`places`), zgodne z rankingiem i zwycięzcą,
// - rekord jest skończony poza jawnym wyjątkiem: nowy timeout Schultego/Sudoku nie daje rekordu.

const STRANGER = "obcy";
const SEEDS = [1, 2, 3];
const MAX_STEPS = 100_000;
/** Fazy odwiedzone w losowych partiach, po id gry. */
const visited: Record<string, Set<string>> = {};

/** Ruchy „chętnego” gracza: sam timeoutMove nigdy nie kupuje (Kampus Tour) ani nie stawia ścianek (Labirynt). */
const EAGER: Record<string, (rng: () => number, state: unknown) => unknown[]> = {
  "kampus-tour": (rng) => [{ type: "buy" }, { type: "buyout" }, { type: "build", level: 1 }, { type: "travel", tile: Math.floor(rng() * 32) }],
  labirynt: (rng) => (rng() < 0.3 ? [{ type: "wall", x: Math.floor(rng() * 8), y: Math.floor(rng() * 8), dir: rng() < 0.5 ? "h" : "v" }] : []),
  // Sam timeoutMove zawsze daje pustą odpowiedź, a ta anuluje rundę: bez odpowiedzi od graczy partia nie dochodzi do głosowania.
  podrobka: (_, state) => {
    const { nonce, round, players } = state as { nonce: number; round: number; players: string[] };
    return [{ type: "write", nonce, round, answer: "odpowiedź", done: true }, ...players.map((target) => ({ type: "vote", nonce, round, target }))];
  },
  // Sam zegar pomija każdą turę już w przygotowaniu.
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
  // Sam timeoutMove tylko dobiera i kończy turę, więc nigdy nie zagra karty.
  poprawka: (rng, state) => {
    const { nonce, turn, current, players, hands } = state as { nonce: number; turn: number; current: string; players: string[]; hands: Record<string, number[]> };
    const plays = hands[current].flatMap((card) => [{ card }, { card, subject: "matma" }, ...players.map((target) => ({ card, subject: "matma", target }))]);
    const draw = { type: "draw", nonce, turn };
    return [...(rng() < 0.3 ? [draw] : []), ...plays.map((play) => ({ type: "play", nonce, turn, ...play })), draw, { type: "pass", nonce, turn }];
  },
};

test("rejestr: id z sieci nie trafia w pola prototypu obiektu, a klucz to id gry", () => {
  for (const id of ["constructor", "toString", "__proto__", "hasOwnProperty", "nie-ma-takiej"]) expect(GAMES[id], id).toBeUndefined();
  expect(Object.keys(GAMES)).toHaveLength(55);
  for (const [id, game] of Object.entries(GAMES)) expect(game.id).toBe(id);
});

test("Bez filtra jest grą główną dla 3-6 osób dostępną na Imprezie", () => {
  expect(GAMES["bez-filtra"]).toBe(bezFiltra);
  expect(bezFiltra).toMatchObject({ minPlayers: 3, maxPlayers: 6 });
  expect(PARTY_GAME_IDS).toContain(bezFiltra.id);
  expect(MINI_GAME_IDS).not.toContain(bezFiltra.id);
});

test.each(["mafia", "pod-przykrywka"])("%s jest grą główną tylko przy dużym stole imprezy", (id) => {
  expect(isMainGame(id)).toBe(true);
  expect(PARTY_GAME_IDS).not.toContain(id);
  expect(LARGE_GAME_IDS).toEqual(["tajniacy", "mafia", "pod-przykrywka", "czolko"]);
  for (const party of [null, {}]) expect(canPick(id, party)).toBe(false);
  expect(canPick(id, { large: true })).toBe(true);
  expect(roomColors(true)).toHaveLength(GAMES[id].maxPlayers);
  expect(["tajniacy", "kapsle", "stoper", "nie-ma"].map((game) => canPick(game, { large: true }))).toEqual([true, false, false, false]);
  expect([canPick("tajniacy", null), canPick("kampus-tour", null), canPick("kampus-tour", {}), canPick("nie-ma", null)]).toEqual([true, true, false, false]);
});

test("Czółko przy dużym stole ma tylko „Kim jestem?”, gdzie indziej wszystkie tryby", () => {
  const ids = (party: { large?: true } | null) => modesOf("czolko", party)?.map((m) => m.id);
  expect(ids({ large: true })).toEqual(["kim"]);
  for (const party of [null, {}]) expect(ids(party)).toEqual(["ogolne", "pokaz", "dorosli", "kim"]);
  expect(modesOf("pod-przykrywka", { large: true })).toBe(GAMES["pod-przykrywka"].modes);
  expect(modesOf("mafia", { large: true })).toBeUndefined();
  expect([canPick("czolko", null), canPick("czolko", {}), canPick("czolko", { large: true })]).toEqual([true, true, true]);
});

test("mini-gry mają zasady narzucone z góry: tryby tylko w grach głównych", () => {
  for (const game of Object.values(GAMES)) if (game.minPlayers === 1) expect(game.modes, game.id).toBeUndefined();
});

describe("07-11: klasyfikacja live wszystkich mini-gier", () => {
  const expected = {
    liczenie: { kind: "score" }, stroop: { kind: "score" }, inny: { kind: "score" },
    obrot: { kind: "score" }, literowka: { kind: "score" }, dziesiatki: { kind: "score" },
    sloik: { kind: "score" }, klocki: { kind: "score" },
    simon: { kind: "survival" }, "w-pamieci": { kind: "survival" }, sledzenie: { kind: "survival" },
    kubki: { kind: "survival" }, wieza: { kind: "survival" },
    kropki: { kind: "round", total: 10 }, kat: { kind: "round", total: 10 }, rok: { kind: "round", total: 10 },
    schulte: { kind: "round", total: 25 }, sudoku: { kind: "round", total: 10 }, balon: { kind: "round", total: 10 },
    srodek: { kind: "round", total: 10 }, mapa: { kind: "round", total: 10 }, tort: { kind: "round", total: 5 },
    nozyczki: { kind: "round", total: 5 }, kolor: { kind: "round", total: 5 }, kolo: { kind: "round", total: 10 },
    zakupy: { kind: "round", total: 10 },
  };
  const silence = ["refleks", "stoj", "stoper", "przytrzymaj", "zaslona", "rytm"];

  test.each(Object.entries(expected))("%s: rodzaj i liczba etapów zgodne z tabelą", (id, live) => {
    expect(GAMES[id]).toHaveProperty("live", live);
  });

  test.each(silence)("%s: cisza pomiaru bez pola live", (id) => {
    expect(GAMES[id]).not.toHaveProperty("live");
  });

  test("tabela obejmuje wszystkie 32 gry solo: 8 score, 5 survival, 13 round i 6 ciszy", () => {
    expect([...Object.keys(expected), ...silence].sort()).toEqual([...SOLO_GAME_IDS].sort());
    for (const [kind, count] of [["score", 8], ["survival", 5], ["round", 13]] as const) {
      expect(SOLO_GAME_IDS.filter((id) => GAMES[id].live?.kind === kind)).toHaveLength(count);
    }
    for (const id of SOLO_GAME_IDS) {
      if (GAMES[id].live?.kind === "round") {
        expect(Number.isInteger(GAMES[id].live!.total)).toBe(true);
        expect(GAMES[id].live!.total).toBeGreaterThan(0);
      }
    }
  });

  test("z gier głównych `live` ma tylko Wyścig kurczaków: położenie rywali na torze", () => {
    expect(GAMES["wyscig-kurczakow"].live).toEqual({ kind: "position" });
    for (const game of Object.values(GAMES).filter((g) => g.minPlayers > 1 && g.id !== "wyscig-kurczakow")) expect(game).not.toHaveProperty("live");
  });
});

test.each([0, 9999])("live: schema przyjmuje graniczną wartość %i", (value) => {
  expect(ROOM_MESSAGES).toHaveProperty("live");
  expect(ROOM_MESSAGES.live.safeParse({ value }).success).toBe(true);
});

test.each([-1, 10_000, 1.5, "1", null, undefined, NaN, Infinity])("live: schema odrzuca %s", (value) => {
  expect(ROOM_MESSAGES).toHaveProperty("live");
  expect(ROOM_MESSAGES.live.safeParse({ value }).success).toBe(false);
});

test("pickGame: id gry albo null (powrót do listy gier)", () => {
  expect(ROOM_MESSAGES.pickGame.safeParse({ gameId: "statki" }).success).toBe(true);
  expect(ROOM_MESSAGES.pickGame.safeParse({ gameId: null }).success).toBe(true);
  expect(ROOM_MESSAGES.pickGame.safeParse({ gameId: 1 }).success).toBe(false);
  expect(ROOM_MESSAGES.pickGame.safeParse({}).success).toBe(false);
});

test("turniej: gospodarz ustawia długość, grę zaznacza każdy (jedna gra na wiadomość)", () => {
  expect(ROOM_MESSAGES.pickTournament.safeParse({ length: 8 }).success).toBe(true);
  expect(ROOM_MESSAGES.pickTournament.safeParse({ length: "8" }).success).toBe(false);
  expect(ROOM_MESSAGES.markGame.safeParse({ id: "stoper", mark: "must" }).success).toBe(true);
  expect(ROOM_MESSAGES.markGame.safeParse({ id: "stoper", mark: "skip" }).success).toBe(true);
  expect(ROOM_MESSAGES.markGame.safeParse({ id: "stoper", mark: "any" }).success).toBe(true);
  expect(ROOM_MESSAGES.markGame.safeParse({ id: "stoper", mark: "moze" }).success).toBe(false);
  expect(ROOM_MESSAGES.markGame.safeParse({ id: 1, mark: "must" }).success).toBe(false);
});

// Gra z trybami przechodzi kontrakt w każdym trybie.
const CASES = Object.values(GAMES).flatMap((game) =>
  // Zawody mają też ukryty tryb skrócony: Igrzyska.
  [...(game.modes ?? [undefined]), ...(ZAWODY_IDS.includes(game.id) ? [{ id: CUP_ID, name: "Igrzyska" }] : [])].map((mode) => ({ game, mode: mode?.id, name: mode ? `${game.name} (${mode.name})` : game.name })),
);

describe.each(CASES)("$name: kontrakt", ({ game, mode }) => {
  test("walidacja z trzema argumentami zachowuje kontekst klienta", () => {
    const rng = createRng(1);
    const state = game.setup(Array.from({ length: game.minPlayers }, (_, i) => `p${i + 1}`), rng, mode);
    const player = game.waitingFor(state)[0];
    const move = game.timeoutMove!(state, player, rng);
    expect(game.validateMove(state, player, move)).toBe(game.validateMove(state, player, move, { source: "client" }));
    expect(game.validateMove(state, STRANGER, move)).toBe(false);
  });

  test.each([...new Set([game.minPlayers, game.maxPlayers])])("%i graczy: losowa partia do końca", (n) => {
    for (const seed of SEEDS) {
      const players = Array.from({ length: n }, (_, i) => `p${i + 1}`);
      const rng = createRng(seed);
      const views = (s: unknown) => [...players, ""].map((viewer) => JSON.stringify(game.playerView(s, viewer)));
      const seen = new Map<string, unknown>();
      const phases = (visited[game.id] ??= new Set());
      let s = game.setup(players, rng, mode);

      for (let steps = 0; !game.isOver(s); steps++) {
        if (steps > MAX_STEPS) throw new Error(`seed ${seed}: partia się nie kończy`);
        const waiting = game.waitingFor(s);
        expect(waiting.length, "w trakcie gry zawsze na kogoś czekamy").toBeGreaterThan(0);
        for (const p of waiting) {
          const fallback = game.timeoutMove!(s, p, rng);
          expect(game.moveSchema.safeParse(fallback).success, `seed ${seed}, ruch ${steps}: schemat ${JSON.stringify(fallback)}`).toBe(true);
          expect(game.validateMove(s, p, fallback, { source: "timeout" }), `seed ${seed}, ruch ${steps}: timeoutMove ${p} ${JSON.stringify(fallback)}`).toBe(true);
        }
        const teams = game.id === "tajniacy" && s.phase === "teams";
        const player = teams ? waiting.find(p => !s.captains[s.teams[p]]) ?? waiting[0] : waiting[Math.floor(rng() * waiting.length)];
        const eager = teams || (game.id === "mafia" && s.phase === "deal") || rng() < 0.7 ? EAGER[game.id]?.(rng, s).find((m) => game.validateMove(s, player, m)) : undefined;
        const move = eager ?? game.timeoutMove!(s, player, rng);
        const context = { source: eager === undefined ? "timeout" : "client" } as const;
        phases.add((s as { phase?: string }).phase ?? "");
        const label = `seed ${seed}, ruch ${steps}: ${JSON.stringify(move).slice(0, 80)}`;

        expect(game.moveSchema.safeParse(move).success, label).toBe(true);
        expect(game.validateMove(s, player, move, context), label).toBe(true);
        expect(game.validateMove(s, STRANGER, move, context), `${label} (obcy)`).toBe(false);
        for (const other of players) {
          if (!waiting.includes(other)) expect(game.validateMove(s, other, move, context), `${label} (${other} poza turą)`).toBe(false);
        }
        views(s);

        seen.set(JSON.stringify(move), move);
        s = game.applyMove(s, player, move, rng);
      }

      expect(game.waitingFor(s)).toEqual([]);
      views(s);
      const { winner, ranking } = game.isOver(s)!;
      if (winner !== undefined) expect(players, `seed ${seed}: zwycięzca`).toContain(winner);
      if (ranking) {
        expect([...ranking].sort(), `seed ${seed}: ranking to wszyscy gracze, każdy raz`).toEqual([...players].sort());
        if (winner !== undefined) expect(ranking[0]).toBe(winner);
      }
      if (game.minPlayers === 1) {
        const places = game.places!(s);
        expect(Object.keys(places).sort(), `seed ${seed}: miejsca wszystkich graczy`).toEqual([...players].sort());
        const order = ranking!.map((p) => places[p]);
        expect(order, `seed ${seed}: miejsca rosną wzdłuż rankingu`).toEqual([...order].sort((a, b) => a - b));
        expect(order[0]).toBe(1);
        expect(winner !== undefined, `seed ${seed}: zwycięzca tylko przy samodzielnym 1. miejscu`).toBe(n > 1 && order.filter((x) => x === 1).length === 1);
        for (const p of players) expect(Number.isFinite(game.record!.score(s, p)), `seed ${seed}: rekord ${p}`).toBe(!["schulte", "sudoku"].includes(game.id));
      }
      for (const move of seen.values()) {
        for (const player of [...players, STRANGER]) {
          expect(game.validateMove(s, player, move), `seed ${seed}, po końcu: ${player} ${JSON.stringify(move).slice(0, 80)}`).toBe(false);
          expect(game.validateMove(s, player, move, { source: "timeout" }), `seed ${seed}, timeout po końcu: ${player}`).toBe(false);
        }
      }
    }
  });
});

describe("Podróbka w rejestrze", () => {
  test("jest grą główną 3-6 osób, poza mini-grami, bez record, live i modes", () => {
    const game = GAMES.podrobka;
    expect(game.id).toBe("podrobka");
    expect(game.name).toBe("Podróbka");
    expect(game.minPlayers).toBe(3);
    expect(game.maxPlayers).toBe(6);
    expect(MINI_GAME_IDS).not.toContain("podrobka");
    expect(game.record).toBeUndefined();
    expect(game.live).toBeUndefined();
    expect(game.modes).toBeUndefined();
  });

  test("stałe zasad są dostępne z przedrostkiem PODROBKA_", () => {
    expect(PODROBKA_ROUNDS).toBe(6);
    expect(PODROBKA_WRITE_SECONDS).toBe(30);
    expect(PODROBKA_VOTE_SECONDS).toBe(60);
    expect(PODROBKA_SUMMARY_SECONDS).toBe(15);
    expect(PODROBKA_ANSWER_MAX).toBe(30);
  });
});

test("Poprawka w rejestrze: gra główna 2-6 osób bez record, live i modes, stałe z przedrostkiem", () => {
  const game = GAMES.poprawka;
  expect([game.id, game.name, game.minPlayers, game.maxPlayers]).toEqual(["poprawka", "Poprawka", 2, 6]);
  expect(MINI_GAME_IDS).not.toContain("poprawka");
  for (const key of ["record", "live", "modes"]) expect(game).not.toHaveProperty(key);
  expect([POPRAWKA_CARDS.length, POPRAWKA_MAX_HAND, POPRAWKA_TURN_SECONDS]).toEqual([78, 18, 25]);
});

test("losowe partie przeszły przez każdą fazę gier wielofazowych (timeoutMove sprawdzony w każdej)", () => {
  const expected: Record<string, string[]> = {
    "kampus-tour": ["pick", "roll", "card", "buy", "buyout", "build", "sell", "juwenalia"],
    chinczyk: ["roll", "move"],
    statki: ["placing", "battle"],
    "panstwa-miasta": ["write", "vote", "summary"],
    kalambury: ["choose", "draw", "reveal"],
    podrobka: ["write", "vote", "summary"],
    tajniacy: ["teams", "clue", "guess"],
    mafia: ["deal", "night", "day", "vote", "runoff", "verdict"],
    "pod-przykrywka": ["deal", "clues", "talk", "vote", "runoff", "guess", "verdict"],
    "anonimowe-wyznania": ["vote", "reveal"],
    "ranking-znajomych": ["vote", "reveal"],
    "piec-sekund": ["ready", "read", "play", "check"],
    "bez-filtra": ["submit", "read", "pick", "reveal"],
    czolko: ["ready", "play", "check"],
    licytacja: ["choose", "reveal"],
    kapsle: ["aim", "reveal"],
    minigolf: ["play", "reveal"],
    poprawka: ["play", "drawn", "extra"],
  };
  for (const [id, phases] of Object.entries(expected)) expect([...visited[id]].sort(), id).toEqual([...phases].sort());
});

// Rekord mini-gry to jedna liczba na gracza. Musi iść w tę samą stronę co miejsca: lepszy wynik (`good`) to 1. miejsce.
const quiz = (hits: number, errors = 0) => ({ times: Array.from({ length: hits }, () => 500), errors });
const timed = (hits: number, ms: number, errors = 0) => ({ times: Array.from({ length: hits }, () => ms), errors });
/** `tied`: ten sam główny wynik, o miejscu decyduje drugie kryterium (ta sama para: lepszy, gorszy). */
const RECORDS: Record<string, { lower: boolean; good: unknown; bad: unknown; field?: string; tied?: [unknown, unknown] }> = {
  simon: { lower: false, good: 7, bad: 3 },
  kubki: { lower: false, good: 7, bad: 3 },
  stroop: { lower: false, good: quiz(2), bad: quiz(1), tied: [timed(2, 400), timed(2, 600)] },
  liczenie: { lower: false, good: quiz(2), bad: quiz(1), tied: [timed(2, 400), timed(2, 600)] },
  inny: { lower: false, good: quiz(2), bad: quiz(1), tied: [timed(2, 400), timed(2, 600)] },
  dziesiatki: { lower: false, good: quiz(2), bad: quiz(1), tied: [timed(2, 400), timed(2, 600)] },
  obrot: { lower: false, good: quiz(3), bad: quiz(3, 2), tied: [timed(3, 400), timed(3, 600)] },
  literowka: { lower: false, good: quiz(3), bad: quiz(3, 2), tied: [timed(3, 400), timed(3, 600)] },
  stoj: { lower: false, good: quiz(4), bad: quiz(4, 1), tied: [timed(4, 450), timed(4, 600)] },
  sledzenie: { lower: false, good: { rounds: 5, hits: 0 }, bad: { rounds: 3, hits: 2 }, tied: [{ rounds: 4, hits: 2 }, { rounds: 4, hits: 1 }] },
  wieza: { lower: false, good: { height: 10, width: 0.2 }, bad: { height: 5, width: 0.5 }, tied: [{ height: 7, width: 0.5 }, { height: 7, width: 0.25 }] },
  sloik: { lower: false, good: { score: 900, top: 7, used: 120, bodies: [] }, bad: { score: 500, top: 9, used: 80, bodies: [] }, tied: [{ score: 700, top: 8, used: 90, bodies: [] }, { score: 700, top: 7, used: 120, bodies: [] }] },
  klocki: { lower: false, good: { score: 500, left: 20 }, bad: { score: 400, left: 0 }, tied: [{ score: 450, left: 7 }, { score: 450, left: 12 }] },
  "w-pamieci": { lower: false, good: { rounds: 5, diff: 9 }, bad: { rounds: 3, diff: 1 }, tied: [{ rounds: 4, diff: 1 }, { rounds: 4, diff: 6 }] },
  balon: { lower: false, good: { score: 90, popped: 3 }, bad: { score: 40, popped: 0 }, tied: [{ score: 60, popped: 1 }, { score: 60, popped: 4 }] },
  zakupy: { lower: false, good: { score: 9, hits: 9, wrong: 0, ms: 30_000 }, bad: { score: 6, hits: 8, wrong: 2, ms: 5000 }, tied: [{ score: 7, hits: 7, wrong: 0, ms: 8000 }, { score: 7, hits: 8, wrong: 1, ms: 12_000 }] },
  kolo: { lower: false, good: [{ score: 900, points: [] }, { score: 800, points: [] }], bad: [{ score: 950, points: [] }], field: "top" },
  refleks: { lower: true, good: 10, bad: 200 },
  stoper: { lower: true, good: 10, bad: 200 },
  rytm: { lower: true, good: 10, bad: 200 },
  przytrzymaj: { lower: true, good: 10, bad: 200 },
  zaslona: { lower: true, good: 10, bad: 200 },
  // Szybszy czas z pomyłką przegrywa: liczy się czas z karą.
  schulte: { lower: true, good: { ms: 20_000, mistakes: 0, splits: [] }, bad: { ms: 19_000, mistakes: 1, splits: [] } },
  sudoku: { lower: true, good: { ms: 20_000, mistakes: 0 }, bad: { ms: 19_000, mistakes: 1 } },
  kolor: { lower: true, good: 10, bad: 200 },
  kropki: { lower: true, good: 10, bad: 200 },
  kat: { lower: true, good: 10, bad: 200 },
  rok: { lower: true, good: 10, bad: 200 },
  srodek: { lower: true, good: 10, bad: 200 },
  mapa: { lower: true, good: 10, bad: 200 },
  tort: { lower: true, good: 10, bad: 200 },
  nozyczki: { lower: true, good: 10, bad: 200 },
};

test.each(SOLO_GAME_IDS)("%s: rekord idzie w tę samą stronę co miejsca", (id) => {
  const game = GAMES[id];
  const fixture = RECORDS[id];
  expect(fixture, "każda mini-gra ma przypadek w RECORDS").toBeDefined();
  const state = { ...game.setup(["a", "b"], createRng(1)), [fixture.field ?? "results"]: { a: fixture.good, b: fixture.bad } };
  const { lower, score } = game.record!;
  expect(lower).toBe(fixture.lower);
  const [good, bad] = [score(state, "a"), score(state, "b")];
  expect(lower ? good < bad : good > bad, `${good} ma być lepsze niż ${bad}`).toBe(true);
  expect(game.places!(state)).toEqual({ a: 1, b: 2 });

  // Gra, która rozstrzyga remisy drugim kryterium, podaje je też w rekordzie; inaczej ranking rekordów byłby pełen remisów.
  if (!fixture.tied) return expect(game.record!.tie, "gra bez drugiego kryterium nie ma `tie`").toBeUndefined();
  const tied = { ...state, [fixture.field ?? "results"]: { a: fixture.tied[0], b: fixture.tied[1] } };
  const tie = game.record!.tie!;
  expect(score(tied, "a")).toBe(score(tied, "b"));
  const [first, second] = [tie.score(tied, "a"), tie.score(tied, "b")];
  expect(tie.lower ? first < second : first > second, `${first} ma być lepsze niż ${second}`).toBe(true);
  expect(game.places!(tied)).toEqual({ a: 1, b: 2 });
});

// Ekran gry i zapis historii pytają o wynik także przed jego oddaniem (partia w toku, partia przerwana).
// Wyjątek wywracał cały ekran (czarny ekran w 1.7.0), więc brak wyniku to liczba nieskończona albo NaN, które serwer i klient pomijają.
test.each(SOLO_GAME_IDS)("%s: rekord bez oddanego wyniku to brak wyniku, nie wyjątek", (id) => {
  const game = GAMES[id];
  const state = game.setup(["a", "b"], createRng(1));
  expect(Number.isFinite(game.record!.score(state, "a"))).toBe(false);
  if (game.record!.tie) expect(Number.isFinite(game.record!.tie.score(state, "a"))).toBe(false);
});

// Rekordowa partia w rankingu: stan przycięty do jednego gracza pod kluczem "1", bez id sesji; wyzwanie zostaje, a wynik się nie zmienia.
test.each(SOLO_GAME_IDS)("%s: soloState zostawia jednego gracza i ten sam wynik", (id) => {
  const game = GAMES[id];
  const rng = createRng(3);
  let state = game.setup(["sesja-a", "sesja-b"], rng);
  for (let i = 0; i < 500 && !game.isOver(state); i++) {
    const player = game.waitingFor(state)[0];
    state = game.applyMove(state, player, game.timeoutMove!(state, player, rng), rng);
  }
  expect(game.isOver(state)).not.toBeNull();

  const solo = soloState(state, "sesja-b") as { players: string[] };
  expect(solo.players).toEqual(["1"]);
  expect(JSON.stringify(solo)).not.toContain("sesja-");
  expect(game.record!.score(solo, "1")).toBe(game.record!.score(state, "sesja-b"));
  expect(game.isOver(solo)?.ranking).toEqual(["1"]);
  // Wspólne dane wyzwania (wszystko poza mapami per gracz) zostają bez zmian.
  for (const [key, value] of Object.entries(state as Record<string, unknown>)) {
    const perPlayer = key === "players" || (typeof value === "object" && value !== null && !Array.isArray(value) && "sesja-b" in value);
    if (!perPlayer) expect((solo as Record<string, unknown>)[key]).toEqual(value);
  }
  expect(state.players).toEqual(["sesja-a", "sesja-b"]);
});

// P4-033/F4-021: dane z normalnych ruchów, a nie mapy z samego timeoutu.
test.each(["schulte", "kropki", "kat", "rok", "wieza", "balon", "sudoku", "kolo"])("%s: soloState zachowuje wypełnione mapy, wynik i widok obserwatora", (id) => {
  const game = GAMES[id], rng = createRng(42);
  const players = ["sesja-ania", "sesja-bartek"];
  let state = game.setup(players, rng);
  const send = (player: string, data: unknown) => {
    const move = game.moveSchema.parse(data);
    expect(game.validateMove(state, player, move)).toBe(true);
    state = game.applyMove(state, player, move, rng);
  };
  for (const [i, player] of players.entries()) {
    if (id === "kolo") {
      const points = Array.from({ length: 100 }, (_, at) => [0.5 + 0.3 * Math.cos(at * Math.PI / 50), 0.5 + 0.3 * Math.sin(at * Math.PI / 50)]);
      send(player, { type: "result", points });
      send(player, { type: "result", points: [] });
    } else {
      const so = Array(i + 1).fill(3);
      const progress = { schulte: { found: i + 1 }, sudoku: { filled: i + 1 }, rok: { answers: Array(i + 1).fill(1962) }, kropki: { answers: so }, kat: { answers: so }, balon: { pumps: so }, wieza: { stops: [600] } }[id];
      send(player, { type: "progress", ...progress });
      if (id === "schulte" || id === "sudoku") send(player, { type: "result", ms: 20000 + i * 1000, mistakes: i, ...(id === "schulte" ? { splits: Array(25).fill((20000 + i * 1000) / 25) } : {}) });
      else if (id === "wieza") send(player, { type: "result", stops: [600, 566] });
      else if (id === "balon") send(player, { type: "result", pumps: Array(10).fill(i + 1) });
      else {
        const answers = id === "kropki" ? state.rounds.map((r: unknown[]) => r.length) : id === "kat" ? state.rounds.map((r: { angle: number }) => r.angle) : state.events.map((e: { year: number }) => e.year);
        send(player, { type: "result", answers });
      }
    }
  }
  expect(game.isOver(state)).not.toBeNull();
  const before = structuredClone(state);
  for (const player of players) {
    const solo = JSON.parse(JSON.stringify(soloState(state, player)));
    const view = game.playerView(solo, "");
    expect(solo.players).toEqual(["1"]);
    expect(JSON.stringify(view)).not.toContain("sesja-");
    expect(game.record!.score(solo, "1")).toBe(game.record!.score(state, player));
    expect(game.isOver(solo)).toEqual({ ranking: ["1"] });
    const fields = id === "kolo" ? ["attempts", "top", "scores"] : ["progress", "results", ...({ schulte: [], sudoku: [], kropki: ["answers"], kat: ["answers"], rok: ["answers"], wieza: ["stops"], balon: ["pumps"] }[id] ?? [])];
    for (const field of fields) {
      expect(state[field][player], field).toBeDefined();
      expect(solo[field], field).toEqual({ "1": state[field][player] });
    }
    expect(view).toEqual(solo);
  }
  expect(state).toEqual(before);
});

describe("P4-034: jedna lista mini-gier i stałe z przedrostkiem gry", () => {
  test("F4-017: MINI_GAME_IDS to 30 gier z dawnego ręcznego zbioru w Game.tsx (bez Państw-miast)", () => {
    expect([...MINI_GAME_IDS].sort()).toEqual(
      ["tort", "zakupy", "zaslona", "nozyczki", "refleks", "simon", "stoper", "schulte", "sudoku", "stroop", "liczenie", "kolo", "kolor", "kropki", "rok", "srodek", "stoj", "sledzenie", "kubki", "wieza", "rytm", "inny", "obrot", "literowka", "mapa", "kat", "przytrzymaj", "balon", "w-pamieci", "dziesiatki"].sort(),
    );
  });

  test("gra dłuższa (`long`) jest do grania solo i ma rekord, ale nie jest mini-grą", () => {
    expect(SOLO_GAME_IDS.filter((id) => !MINI_GAME_IDS.includes(id))).toEqual(["sloik", "klocki"]);
    for (const id of ["sloik", "klocki"]) {
      expect(GAMES[id]).toMatchObject({ long: true, minPlayers: 1 });
      expect(GAMES[id].record).toBeDefined();
    }
    for (const id of MINI_GAME_IDS) expect(GAMES[id].long, id).toBeUndefined();
  });

  test("F4-051: stałe Śledzenia mają przedrostek SLEDZENIE_", async () => {
    const all: Record<string, unknown> = await import("./index.ts");
    for (const name of ["BALLS", "MOVE_MS", "RADIUS", "ROUNDS", "SHOW_MS", "SPEED_START", "SPEED_STEP", "TARGETS"]) {
      expect(name in all, name).toBe(false);
      expect(all[`SLEDZENIE_${name}`], name).toBeTypeOf("number");
    }
  });
});

// Powrót kodem pod nową sesją przejmuje miejsce rozłączonego: pokój przepisuje id gracza w stanie partii (`renameId`).
// Stan po przepisaniu musi być taki, jakby partia od początku toczyła się z nowym id.
describe("renameId: przepisanie id gracza w stanie partii", () => {
  const OLD = "stara-sesja";
  const NEW = "nowa-sesja";

  test("zmienia klucze i wartości na każdej głębokości, nie rusza oryginału ani podobnych napisów", () => {
    const state = { players: ["a", OLD], turn: OLD, hands: { [OLD]: [1, { owner: OLD }], a: [] }, note: `${OLD}!`, n: 3, none: null };
    const copy = structuredClone(state);
    expect(renameId(state, OLD, NEW)).toEqual({ players: ["a", NEW], turn: NEW, hands: { [NEW]: [1, { owner: NEW }], a: [] }, note: `${OLD}!`, n: 3, none: null });
    expect(state).toEqual(copy);
  });

  test("zachowuje kolejność kluczy (kolejność graczy w mapach)", () => {
    expect(Object.keys(renameId({ a: 1, [OLD]: 2, b: 3 }, OLD, NEW) as object)).toEqual(["a", NEW, "b"]);
  });

  for (const def of Object.values(GAMES)) {
    test(`${def.id}: partia z przepisanym id toczy się jak partia od początku z nowym id`, () => {
      const others = Array.from({ length: def.minPlayers - 1 }, (_, i) => `gracz-${i}`);
      const run = (id: string, rename: boolean) => {
        const rng = createRng(7);
        let state = def.setup([...others, id], rng);
        const states = [state];
        for (let step = 0; step < 40 && def.timeoutMove; step++) {
          const [player] = def.waitingFor(state);
          if (player === undefined) break;
          state = def.applyMove(state, player, def.timeoutMove(state, player, rng), rng);
          states.push(state);
        }
        return rename ? states.map((s) => renameId(s, OLD, NEW)) : states;
      };
      expect(run(OLD, true)).toEqual(run(NEW, false));
    });
  }
});

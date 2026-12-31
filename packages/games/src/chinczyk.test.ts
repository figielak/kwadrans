import { describe, expect, test } from "vitest";
import { createRng, renameId, type Rng, withoutLeft } from "./core.ts";
import { chinczyk as game, legalMoves, type Move, type State, type View } from "./chinczyk.ts";

// Testy napisane przed implementacją. Ustalają zasady:
// - 2-4 graczy, tor 40 pól, starty co 10 pól (przy 2 graczach naprzeciw: 0 i 20),
// - pozycja pionka liczona od własnego startu: -1 domek startowy, 0-39 tor, 40-43 domek końcowy,
// - rzut: Math.floor(rng() * 6) + 1; wyjście tylko na 6; przy wszystkich pionkach w domku 3 próby,
// - 6 daje kolejny rzut, trzecia szóstka z rzędu kończy turę,
// - zbicie odsyła do domku, na własny pionek wejść nie można, do domku końcowego tylko dokładnie,
// - pole startowe z pionkiem właściciela jest bezpieczne (rywal nie może na nim stanąć),
// - w domku końcowym nie wolno przeskakiwać własnych pionków,
// - brak ruchu oddaje turę; jeden możliwy ruch wykonuje się sam (pionki w domku startowym są nierozróżnialne),
// - gra trwa do pełnego rankingu,
// - tryb Szybki: pionek na starcie, wyjście na 1 i 6, nadwyżka oczek przepada, dodatkowy rzut za zbicie i za wejście
//   do domku, koniec po pierwszym graczu z 3 pionkami w domku, 20 s na turę.

const A = "ania";
const B = "bartek";
const C = "celina";
const D = "darek";

/** Kostka sterowana w testach: kolejne wywołania dają zadane oczka. */
function dice(...rolls: number[]): Rng {
  let i = 0;
  return () => {
    if (i >= rolls.length) throw new Error("test nie przewidział tylu rzutów");
    return (rolls[i++] - 1) / 6 + 0.001;
  };
}

const view = (s: State) => game.playerView(s, A) as View;

/** Ustawia pionki i gracza na turze (faza rzutu, bez serii szóstek). */
function put(s: State, pawns: Record<string, number[]>, turn: string): State {
  return { ...s, pawns: { ...s.pawns, ...pawns }, turn: s.players.indexOf(turn), phase: "roll", sixes: 0 };
}

function roll(s: State, player: string, n: number): State {
  expect(game.validateMove(s, player, { type: "roll" }), `${player} rzuca`).toBe(true);
  return game.applyMove(s, player, { type: "roll" }, dice(n));
}

function move(s: State, player: string, pawn: number): State {
  expect(game.validateMove(s, player, { type: "move", pawn }), `${player} rusza pionek ${pawn}`).toBe(true);
  return game.applyMove(s, player, { type: "move", pawn }, dice());
}

const two = () => game.setup([A, B], createRng(1));
const quick = (players = [A, B]) => game.setup(players, createRng(1), "szybki");

describe("setup", () => {
  test.each([2, 3, 4])("%i graczy: wszystkie pionki w domku, rzuca pierwszy", (n) => {
    const players = [A, B, C, D].slice(0, n);
    const s = game.setup(players, createRng(1));
    for (const p of players) expect(s.pawns[p]).toEqual([-1, -1, -1, -1]);
    expect(game.waitingFor(s)).toEqual([A]);
    expect(view(s).phase).toBe("roll");
  });

  test("przy 2 graczach starty są naprzeciw siebie", () => {
    expect(view(two()).starts).toEqual({ [A]: 0, [B]: 20 });
  });

  test("przy 4 graczach starty co 10 pól", () => {
    expect(view(game.setup([A, B, C, D], createRng(1))).starts).toEqual({ [A]: 0, [B]: 10, [C]: 20, [D]: 30 });
  });

  test("gra dla 2-4 graczy", () => {
    expect(game.minPlayers).toBe(2);
    expect(game.maxPlayers).toBe(4);
  });
});

describe("rzut", () => {
  test("rzuca tylko gracz na turze", () => {
    expect(game.validateMove(two(), B, { type: "roll" })).toBe(false);
    expect(game.validateMove(two(), "obcy", { type: "roll" })).toBe(false);
  });

  test("wynik rzutu widać w widoku", () => {
    const s = roll(put(two(), { [A]: [5, -1, -1, -1] }, A), A, 4);
    expect(view(s).dice).toBe(4);
  });

  test("w fazie wyboru pionka nie można rzucać ponownie", () => {
    const s = roll(put(two(), { [A]: [5, 15, -1, -1] }, A), A, 3);
    expect(view(s).phase).toBe("move");
    expect(game.validateMove(s, A, { type: "roll" })).toBe(false);
  });

  test("ruch pionkiem przed rzutem jest odrzucany", () => {
    expect(game.validateMove(put(two(), { [A]: [5, -1, -1, -1] }, A), A, { type: "move", pawn: 0 })).toBe(false);
  });
});

describe("domek startowy", () => {
  test("wszystkie w domku: 3 próby na szóstkę, potem tura przechodzi", () => {
    let s = two();
    s = roll(s, A, 3);
    expect(game.waitingFor(s)).toEqual([A]);
    s = roll(s, A, 2);
    expect(game.waitingFor(s)).toEqual([A]);
    s = roll(s, A, 5);
    expect(game.waitingFor(s)).toEqual([B]);
  });

  test("następny gracz też ma 3 próby", () => {
    let s = roll(roll(roll(two(), A, 1), A, 1), A, 1);
    s = roll(roll(s, B, 1), B, 1);
    expect(game.waitingFor(s)).toEqual([B]);
  });

  test("szóstka wyprowadza pionek na start i daje kolejny rzut", () => {
    const s = roll(two(), A, 6);
    expect(s.pawns[A]).toEqual([0, -1, -1, -1]);
    expect(game.waitingFor(s)).toEqual([A]);
    expect(view(s).phase).toBe("roll");
  });

  test("bez szóstki pionek nie wychodzi, nawet gdy na torze jest inny", () => {
    const s = roll(put(two(), { [A]: [5, -1, -1, -1] }, A), A, 3);
    expect(s.pawns[A]).toEqual([8, -1, -1, -1]); // jedyny ruch wykonał się sam
  });

  test("pionek na torze to jedna próba: nie-6 bez ruchu kończy turę od razu", () => {
    const s = roll(put(two(), { [A]: [38, 43, -1, -1] }, A), A, 5); // 38+5=43 zajęte, wyjście tylko na 6
    expect(game.waitingFor(s)).toEqual([B]);
  });

  test("bez pionków na torze (reszta w domku końcowym) też są 3 próby", () => {
    let s = roll(put(two(), { [A]: [43, 42, 41, -1] }, A), A, 3);
    expect(game.waitingFor(s)).toEqual([A]);
    s = roll(roll(s, A, 3), A, 3);
    expect(game.waitingFor(s)).toEqual([B]);
  });

  test("własny pionek na starcie blokuje wyjście", () => {
    const s = roll(put(two(), { [A]: [0, 10, -1, -1] }, A), A, 6);
    expect(view(s).phase).toBe("move");
    expect(legalMoves(s).sort()).toEqual([0, 1]);
  });
});

describe("ruch", () => {
  test("pionek idzie o liczbę oczek, po nie-6 tura przechodzi", () => {
    let s = roll(put(two(), { [A]: [5, 10, -1, -1] }, A), A, 3);
    s = move(s, A, 0);
    expect(s.pawns[A]).toEqual([8, 10, -1, -1]);
    expect(game.waitingFor(s)).toEqual([B]);
  });

  test("ruch pionkiem, którym nie można się ruszyć, jest odrzucany", () => {
    const s = roll(put(two(), { [A]: [5, 10, -1, -1] }, A), A, 3);
    expect(game.validateMove(s, A, { type: "move", pawn: 2 })).toBe(false);
    expect(game.validateMove(s, A, { type: "move", pawn: 7 })).toBe(false);
    expect(game.validateMove(s, B, { type: "move", pawn: 0 })).toBe(false);
  });

  test("nie można wejść na własny pionek", () => {
    const s = roll(put(two(), { [A]: [5, 8, -1, -1] }, A), A, 3);
    expect(s.pawns[A]).toEqual([5, 11, -1, -1]); // pionek 0 zablokowany, pionek 1 ruszył się sam
  });

  test("zbicie odsyła pionek przeciwnika do domku", () => {
    // B startuje z pola 20; pozycja 28 B to pole 8 na torze.
    const s = roll(put(two(), { [A]: [5, -1, -1, -1], [B]: [28, -1, -1, -1] }, A), A, 3);
    expect(s.pawns[A]).toEqual([8, -1, -1, -1]);
    expect(s.pawns[B]).toEqual([-1, -1, -1, -1]);
  });

  test("pole startowe z pionkiem właściciela jest bezpieczne: rywal nie może na nim stanąć", () => {
    const s = roll(put(two(), { [A]: [16, -1, -1, -1], [B]: [0, -1, -1, -1] }, A), A, 4); // pole 20
    expect(s.pawns[A]).toEqual([16, -1, -1, -1]);
    expect(s.pawns[B]).toEqual([0, -1, -1, -1]);
    expect(view(s).last?.note).toBe("none");
    expect(game.waitingFor(s)).toEqual([B]);
  });

  test("przy chronionym polu startowym rusza się inny pionek", () => {
    const s = roll(put(two(), { [A]: [16, 10, -1, -1], [B]: [0, -1, -1, -1] }, A), A, 4);
    expect(s.pawns[A]).toEqual([16, 14, -1, -1]);
  });

  test("chronione pole startowe wolno przeskoczyć", () => {
    const s = roll(put(two(), { [A]: [16, -1, -1, -1], [B]: [0, -1, -1, -1] }, A), A, 5);
    expect(s.pawns[A]).toEqual([21, -1, -1, -1]);
    expect(s.pawns[B]).toEqual([0, -1, -1, -1]);
  });

  test("wychodzący pionek zbija obcego na swoim polu startowym", () => {
    // Pozycja 20 u B to pole 0 toru, czyli start A.
    const s = roll(put(two(), { [B]: [20, -1, -1, -1] }, A), A, 6);
    expect(s.pawns[A]).toEqual([0, -1, -1, -1]);
    expect(s.pawns[B]).toEqual([-1, -1, -1, -1]);
  });

  test("tor jest wspólny: ruch przez start przeciwnika", () => {
    const s = roll(put(two(), { [A]: [18, -1, -1, -1] }, A), A, 4);
    expect(s.pawns[A]).toEqual([22, -1, -1, -1]);
  });

  test("zbicie działa też tuż za moim startem", () => {
    // B na pozycji 25 = pole 5 na torze; A z pozycji 2 o 3 zbija go na polu 5.
    const s = roll(put(two(), { [A]: [2, -1, -1, -1], [B]: [25, -1, -1, -1] }, A), A, 3);
    expect(s.pawns[B]).toEqual([-1, -1, -1, -1]);
  });
});

describe("domek końcowy", () => {
  test("wejście do domku dokładną liczbą oczek", () => {
    const s = roll(put(two(), { [A]: [38, 43, -1, -1] }, A), A, 4);
    expect(s.pawns[A]).toEqual([42, 43, -1, -1]);
  });

  test("przekroczenie domku i zajęte pole domku są niedozwolone", () => {
    const s0 = put(two(), { [A]: [38, 43, 42, 41] }, A);
    expect(legalMoves(roll(s0, A, 6))).toEqual([]);
    const s = roll(s0, A, 5); // 38+5=43 zajęte, reszta poza domkiem
    expect(s.pawns[A]).toEqual([38, 43, 42, 41]);
    expect(game.waitingFor(s)).toEqual([B]);
  });

  test("w domku końcowym można się jeszcze przesunąć", () => {
    const s = roll(put(two(), { [A]: [40, 43, 42, -1] }, A), A, 1);
    expect(s.pawns[A]).toEqual([41, 43, 42, -1]);
  });

  test("w domku końcowym nie wolno przeskoczyć własnego pionka", () => {
    // Pionek 0 musiałby minąć pole 41; pionek 1 ma wolną drogę.
    const s = roll(put(two(), { [A]: [40, 41, -1, -1] }, A), A, 2);
    expect(s.pawns[A]).toEqual([40, 43, -1, -1]);
  });

  test("wchodząc z toru też nie wolno przeskoczyć własnego pionka w domku", () => {
    const s = roll(put(two(), { [A]: [38, 40, -1, -1] }, A), A, 4);
    expect(s.pawns[A]).toEqual([38, 40, -1, -1]);
    expect(view(s).last?.note).toBe("none");
    expect(game.waitingFor(s)).toEqual([B]);
  });
});

describe("szóstki", () => {
  test("6 daje kolejny rzut po ruchu", () => {
    let s = roll(put(two(), { [A]: [5, -1, -1, -1] }, A), A, 6);
    expect(view(s).phase).toBe("move"); // ruch pionkiem albo wyjście
    s = move(s, A, 0);
    expect(game.waitingFor(s)).toEqual([A]);
    expect(view(s).phase).toBe("roll");
  });

  test("6 bez możliwego ruchu też daje kolejny rzut", () => {
    const s = roll(put(two(), { [A]: [38, 43, 42, 41] }, A), A, 6);
    expect(game.waitingFor(s)).toEqual([A]);
  });

  test("trzecia szóstka z rzędu kończy turę bez ruchu", () => {
    let s = put(two(), { [A]: [5, 15, -1, -1] }, A);
    s = move(roll(s, A, 6), A, 0); // 11
    s = move(roll(s, A, 6), A, 0); // 17
    s = roll(s, A, 6);
    expect(s.pawns[A]).toEqual([17, 15, -1, -1]);
    expect(game.waitingFor(s)).toEqual([B]);
  });

  test("seria szóstek liczy się od nowa w następnej turze", () => {
    let s = put(two(), { [A]: [5, 15, -1, -1], [B]: [5, -1, -1, -1] }, A);
    s = move(roll(s, A, 6), A, 0);
    s = move(roll(s, A, 6), A, 0);
    s = roll(s, A, 6); // tura przepada
    s = roll(s, B, 2); // B: jedyny ruch, wykonuje się sam
    s = move(roll(s, A, 6), A, 0);
    expect(game.waitingFor(s)).toEqual([A]); // to pierwsza szóstka w tej turze
  });
});

describe("koniec gry i ranking", () => {
  test("przy 2 graczach pierwszy, który wprowadzi wszystkie pionki, kończy partię", () => {
    const s = roll(put(two(), { [A]: [43, 42, 41, 39] }, A), A, 1);
    expect(game.isOver(s)).toEqual({ winner: A, ranking: [A, B] });
    expect(game.waitingFor(s)).toEqual([]);
    expect(game.validateMove(s, B, { type: "roll" })).toBe(false);
  });

  test("przy 3 graczach gra toczy się dalej, a skończony gracz wypada z kolejki", () => {
    let s = game.setup([A, B, C], createRng(1));
    s = roll(put(s, { [A]: [43, 42, 41, 39], [B]: [5, -1, -1, -1], [C]: [5, -1, -1, -1] }, A), A, 1);
    expect(game.isOver(s)).toBeNull();
    expect(game.waitingFor(s)).toEqual([B]);
    s = roll(s, B, 2);
    expect(game.waitingFor(s)).toEqual([C]);
    s = roll(s, C, 2);
    expect(game.waitingFor(s)).toEqual([B]); // A pominięta
  });

  test("4 graczy: pełny ranking, ostatni dopisany sam", () => {
    const home = [43, 42, 41, 39];
    let s = game.setup([A, B, C, D], createRng(1));
    s = roll(put(s, { [A]: [5, -1, -1, -1], [B]: home, [C]: home, [D]: home }, B), B, 1);
    expect(view(s).ranking).toEqual([B]);
    s = roll(s, C, 1);
    expect(game.isOver(s)).toBeNull();
    s = roll(s, D, 1);
    expect(game.isOver(s)).toEqual({ winner: B, ranking: [B, C, D, A] });
    expect(view(s).turn).toBeNull();
    expect(view(s).movable).toEqual([]);
  });

  test("ostatni pionek wprowadzony szóstką: bez dodatkowego rzutu", () => {
    let s = game.setup([A, B, C], createRng(1));
    s = roll(put(s, { [A]: [43, 42, 41, 34], [B]: [5, -1, -1, -1], [C]: [5, -1, -1, -1] }, A), A, 6);
    expect(view(s).ranking).toEqual([A]);
    expect(game.waitingFor(s)).toEqual([B]);
    expect(game.validateMove(s, A, { type: "roll" })).toBe(false);
  });

  test("wejście do domku końcowego nie zbija pionka stojącego na moim polu startowym", () => {
    // Pozycja 20 u B to pole 0 toru, czyli start A; pozycja 40 u A jest już poza torem.
    const s = roll(put(two(), { [A]: [39, 43, 42, 41], [B]: [20, -1, -1, -1] }, A), A, 1);
    expect(s.pawns[B]).toEqual([20, -1, -1, -1]);
    expect(view(s).last?.move).toEqual({ pawn: 0, from: 39, to: 40, captured: [] });
    expect(game.isOver(s)).toEqual({ winner: A, ranking: [A, B] });
  });

  test("ranking według kolejności kończenia", () => {
    let s = game.setup([A, B, C], createRng(1));
    s = roll(put(s, { [A]: [43, 42, 41, 39], [B]: [43, 42, 41, 39], [C]: [5, -1, -1, -1] }, A), A, 1);
    s = roll(s, B, 1);
    expect(game.isOver(s)).toEqual({ winner: A, ranking: [A, B, C] });
  });
});

describe("ostatnie zdarzenie (do animacji i komunikatów)", () => {
  test("na starcie brak zdarzenia", () => {
    expect(view(two()).last).toBeNull();
  });

  test("rzut z ruchem wykonanym samodzielnie: kto, ile, który pionek, skąd i dokąd", () => {
    const s = roll(put(two(), { [A]: [5, -1, -1, -1] }, A), A, 3);
    expect(view(s).last).toEqual({ roll: 1, player: A, dice: 3, move: { pawn: 0, from: 5, to: 8, captured: [] } });
  });

  test("przy wyborze pionka ruch dopisuje się po wyborze, numer rzutu bez zmian", () => {
    let s = roll(put(two(), { [A]: [5, 15, -1, -1] }, A), A, 3);
    expect(view(s).last).toEqual({ roll: 1, player: A, dice: 3 });
    s = move(s, A, 1);
    expect(view(s).last).toEqual({ roll: 1, player: A, dice: 3, move: { pawn: 1, from: 15, to: 18, captured: [] } });
  });

  test("wyjście z domku startowego zaczyna się od -1", () => {
    const s = roll(two(), A, 6);
    expect(view(s).last?.move).toEqual({ pawn: 0, from: -1, to: 0, captured: [] });
  });

  test("zbicie wskazuje zbitego gracza", () => {
    const s = roll(put(two(), { [A]: [5, -1, -1, -1], [B]: [28, -1, -1, -1] }, A), A, 3);
    expect(view(s).last?.move?.captured).toEqual([B]);
  });

  test("numer rzutu rośnie z każdym rzutem, także bez ruchu", () => {
    let s = roll(two(), A, 2);
    expect(view(s).last).toEqual({ roll: 1, player: A, dice: 2, note: "none" });
    s = roll(s, A, 2);
    expect(view(s).last?.roll).toBe(2);
  });

  test("trzecia szóstka z rzędu jest oznaczona", () => {
    let s = put(two(), { [A]: [5, 15, -1, -1] }, A);
    s = move(roll(s, A, 6), A, 0);
    s = move(roll(s, A, 6), A, 0);
    s = roll(s, A, 6);
    expect(view(s).last).toEqual({ roll: 3, player: A, dice: 6, note: "sixes" });
  });

  test("widok pokazuje pozostałe próby", () => {
    let s = two();
    expect(view(s).tries).toBe(3);
    s = roll(s, A, 2);
    expect(view(s).tries).toBe(2);
    s = roll(roll(s, A, 2), A, 2);
    expect(view(s).tries).toBe(3); // tura B
  });
});

describe("tura i limit czasu", () => {
  test("po limicie w fazie rzutu serwer rzuca", () => {
    const s = two();
    expect(game.timeoutMove!(s, A, createRng(1))).toEqual({ type: "roll" });
  });

  test("po limicie w fazie wyboru ruch jest dozwolony", () => {
    const s = roll(put(two(), { [A]: [5, 15, 25, -1] }, A), A, 3);
    for (let seed = 0; seed < 30; seed++) {
      const m = game.timeoutMove!(s, A, createRng(seed));
      expect(game.validateMove(s, A, m)).toBe(true);
    }
  });

  test("limit tury: 60 s w Klasycznym, 20 s w Szybkim, także liczony z widoku", () => {
    expect(game.turn!(two()).seconds).toBe(60);
    expect(game.turn!(quick()).seconds).toBe(20);
    expect(game.turn!(view(quick()) as unknown as State).seconds).toBe(20);
  });

  test("klucz limitu zmienia się po każdym rzucie i ruchu", () => {
    const key = (s: State) => game.turn!(s).key;
    const s0 = put(two(), { [A]: [5, 15, -1, -1] }, A);
    const s1 = roll(s0, A, 3);
    const s2 = move(s1, A, 0);
    expect(new Set([key(s0), key(s1), key(s2)]).size).toBe(3);
    // Rzut bez ruchu (kolejna próba na szóstkę) też odnawia limit.
    expect(key(roll(two(), A, 2))).not.toBe(key(two()));
  });
});

describe("tryby", () => {
  test("dwa tryby, domyślny Klasyczny; nieznany tryb to Klasyczny", () => {
    expect(game.modes?.map((m) => m.id)).toEqual(["klasyczny", "szybki"]);
    expect(game.modes?.find((m) => m.default)?.id).toBe("klasyczny");
    expect(view(two()).mode).toBe("klasyczny");
    const s = game.setup([A, B], createRng(1), "cokolwiek");
    expect(view(s).mode).toBe("klasyczny");
    expect(s.pawns[A]).toEqual([-1, -1, -1, -1]);
  });

  test("widok podaje cel każdego możliwego pionka", () => {
    const s = roll(put(two(), { [A]: [5, 15, 25, -1] }, A), A, 3);
    expect(view(s).targets).toEqual({ 0: 8, 1: 18, 2: 28 });
    expect(view(two()).targets).toEqual({});
  });
});

describe("tryb Szybki", () => {
  test("każdy zaczyna z jednym pionkiem na polu startowym", () => {
    const s = quick([A, B, C]);
    expect(view(s).mode).toBe("szybki");
    for (const p of [A, B, C]) expect(s.pawns[p]).toEqual([0, -1, -1, -1]);
    expect(game.waitingFor(s)).toEqual([A]);
    expect(game.isOver(s)).toBeNull();
  });

  test("wyjście z domku startowego na 1, bez kolejnego rzutu", () => {
    const s = roll(put(quick(), { [A]: [-1, -1, -1, -1] }, A), A, 1);
    expect(s.pawns[A]).toEqual([0, -1, -1, -1]);
    expect(game.waitingFor(s)).toEqual([B]);
  });

  test("wyjście na 6 daje kolejny rzut", () => {
    const s = roll(put(quick(), { [A]: [-1, -1, -1, -1] }, A), A, 6);
    expect(s.pawns[A]).toEqual([0, -1, -1, -1]);
    expect(game.waitingFor(s)).toEqual([A]);
  });

  test("nadwyżka oczek przepada: pionek wchodzi na najdalsze wolne pole domku", () => {
    const s = roll(put(quick(), { [A]: [39, 43, -1, -1] }, A), A, 5);
    expect(s.pawns[A]).toEqual([42, 43, -1, -1]);
  });

  test("przy wyborze widok pokazuje cel z obciętą nadwyżką", () => {
    const s = roll(put(quick(), { [A]: [38, 43, -1, -1] }, A), A, 6);
    expect(view(s).targets).toEqual({ 0: 42, 2: 0 });
  });

  test("pionek w domku nie cofa się na wolne pole za sobą", () => {
    const s = roll(put(quick(), { [A]: [42, 43, -1, -1] }, A), A, 5);
    expect(s.pawns[A]).toEqual([42, 43, -1, -1]);
    expect(view(s).last?.note).toBe("none");
  });

  test("własne pionki w domku wolno przeskakiwać", () => {
    // Ruszyć może też pionek z pola 40 (nadwyżka na 43), więc jest wybór.
    const s = move(roll(put(quick(), { [A]: [38, 40, -1, -1] }, A), A, 4), A, 0);
    expect(s.pawns[A]).toEqual([42, 40, -1, -1]);
  });

  test("zbicie daje dodatkowy rzut", () => {
    const s = roll(put(quick(), { [A]: [5, -1, -1, -1], [B]: [28, -1, -1, -1] }, A), A, 3);
    expect(s.pawns[B]).toEqual([-1, -1, -1, -1]);
    expect(view(s).phase).toBe("roll");
    expect(game.waitingFor(s)).toEqual([A]);
  });

  test("w Klasycznym zbicie nie daje dodatkowego rzutu", () => {
    const s = roll(put(two(), { [A]: [5, -1, -1, -1], [B]: [28, -1, -1, -1] }, A), A, 3);
    expect(game.waitingFor(s)).toEqual([B]);
  });

  test("wejście pionka z toru do domku daje dodatkowy rzut", () => {
    const s = roll(put(quick(), { [A]: [38, -1, -1, -1] }, A), A, 3);
    expect(s.pawns[A]).toEqual([41, -1, -1, -1]);
    expect(game.waitingFor(s)).toEqual([A]);
  });

  test("ruch wewnątrz domku nie daje dodatkowego rzutu", () => {
    const s = roll(put(quick(), { [A]: [40, -1, -1, -1] }, A), A, 2);
    expect(s.pawns[A]).toEqual([42, -1, -1, -1]);
    expect(game.waitingFor(s)).toEqual([B]);
  });

  // P4-025: równe dalsze miejsca w GameResult.places, ranking w stabilnej kolejności graczy.
  test("równe pionki w domku i suma pozycji dają to samo dalsze miejsce", () => {
    let s = quick([A, B, C, D]);
    s = put(s, { [A]: [43, 20, 6, -1], [B]: [5, -1, -1, -1], [C]: [43, 42, 39, -1], [D]: [43, 20, 6, -1] }, C);
    s = roll(s, C, 2);
    const result = game.isOver(s)!;
    expect(result).toEqual({ winner: C, ranking: [C, A, D, B], places: { [C]: 1, [A]: 2, [D]: 2, [B]: 4 } });
    expect(JSON.parse(JSON.stringify(result))).toEqual(result);
  });

  test("Klasyczny nie dodaje places: wynik bez tego pola jak dotąd", () => {
    let s = put(two(), { [A]: [43, 42, 41, 39], [B]: [5, -1, -1, -1] }, A);
    s = roll(s, A, 1);
    const result = game.isOver(s)!;
    expect(result).toEqual({ winner: A, ranking: [A, B] });
    expect("places" in result).toBe(false);
  });

  test("dwa pionki w domku jeszcze nie kończą gry", () => {
    const s = roll(put(quick(), { [A]: [43, 39, 5, -1] }, A), A, 2);
    expect(game.isOver(s)).toBeNull();
  });

  test("trzeci pionek w domku kończy partię od razu; reszta według pionków w domku, potem sumy pozycji", () => {
    let s = quick([A, B, C, D]);
    s = put(s, { [A]: [5, -1, -1, -1], [B]: [43, 5, 6, -1], [C]: [43, 42, 39, -1], [D]: [43, 20, 6, -1] }, C);
    s = roll(s, C, 2);
    expect(game.isOver(s)).toEqual({ winner: C, ranking: [C, D, B, A], places: { [C]: 1, [D]: 2, [B]: 3, [A]: 4 } });
    expect(game.waitingFor(s)).toEqual([]);
    expect(view(s).turn).toBeNull();
    expect(game.validateMove(s, D, { type: "roll" })).toBe(false);
  });

  test("po limicie ruch jest dozwolony", () => {
    const s = roll(put(quick(), { [A]: [5, 15, -1, -1] }, A), A, 1);
    expect(view(s).phase).toBe("move");
    for (let seed = 0; seed < 30; seed++) expect(game.validateMove(s, A, game.timeoutMove!(s, A, createRng(seed)))).toBe(true);
  });
});

describe("stan", () => {
  test("applyMove nie zmienia poprzedniego stanu", () => {
    const before = put(two(), { [A]: [5, -1, -1, -1] }, A);
    const snapshot = structuredClone(before);
    game.applyMove(before, A, { type: "roll" }, dice(3));
    expect(before).toEqual(snapshot);
  });

  test("stan przeżywa zapis do JSON", () => {
    const s = roll(put(two(), { [A]: [5, 15, -1, -1] }, A), A, 3);
    const restored = JSON.parse(JSON.stringify(s)) as State;
    expect(game.validateMove(restored, A, { type: "move", pawn: 1 })).toBe(true);
  });

  test("obaj gracze i obserwator widzą to samo", () => {
    const s = roll(two(), A, 6);
    expect(game.playerView(s, A)).toEqual(game.playerView(s, B));
    expect(game.playerView(s, A)).toEqual(game.playerView(s, ""));
  });

  test("schemat ruchu odrzuca śmieci z sieci", () => {
    const ok = (m: unknown) => game.moveSchema.safeParse(m).success;
    expect(ok({ type: "roll" } satisfies Move)).toBe(true);
    expect(ok({ type: "move", pawn: 2 } satisfies Move)).toBe(true);
    expect(ok({ type: "move", pawn: "2" })).toBe(false);
    expect(ok({ type: "move", pawn: 4 })).toBe(false);
    expect(ok({ type: "cheat" })).toBe(false);
  });
});

describe("P4-030: luki F4", () => {
  test.each([2, 3, 4])("F4-004: świeży Klasyczny dla %i graczy nie jest skończony", (n) => {
    expect(game.isOver(game.setup([A, B, C, D].slice(0, n), createRng(1), "klasyczny"))).toBeNull();
  });

  test.each([1.5, undefined, -1])("F4-008: schemat odrzuca pawn=%s", (pawn) => {
    expect(game.moveSchema.safeParse({ type: "move", pawn }).success).toBe(false);
  });

  test("F4-037: szóstka z wejściem do domku daje tylko jeden dodatkowy rzut", () => {
    let s = quick();
    // Pionki idą legalnie po torze, B nie wchodzi A w drogę.
    for (let turn = 0; turn < 7; turn++) {
      s = roll(s, A, 5);
      s = roll(s, B, 3);
    }
    expect(s.pawns[A][0]).toBe(35);
    s = move(roll(s, A, 6), A, 0);
    expect(s.pawns[A][0]).toBe(41);
    expect(game.waitingFor(s)).toEqual([A]);
    s = roll(s, A, 2);
    expect(s.pawns[A][0]).toBe(43);
    expect(game.waitingFor(s)).toEqual([B]);
  });
});

// 40-11: wyjście z trwającej partii i powrót na miejsce. Kto wyszedł, nie rzuca, ale jego pionki zostają na planszy.
describe("40-11: ktoś znika", () => {
  const HOME = [43, 42, 41, 40];
  const ONE = [5, -1, -1, -1];
  const four = (mode?: string) => put(game.setup([A, B, C, D], createRng(1), mode), { [A]: ONE, [B]: ONE, [C]: ONE, [D]: ONE }, A);
  const leave = (s: State, player: string) => game.leave!(s, player, dice());
  const rejoin = (s: State, player: string) => game.rejoin!(s, player);
  const key = (s: State) => game.turn!(s).key;
  /** Wynik, jaki pokaże platforma: bez osób, które wyszły. */
  const cut = (s: State, ...left: string[]) => withoutLeft(game.isOver(s)!, null, left);

  describe.each(["klasyczny", "szybki"])("%s", (mode) => {
    test("wyjście przed rzutem oddaje turę, a pionki zostają", () => {
      const s = leave(four(mode), A);
      expect(game.waitingFor(s)).toEqual([B]);
      expect(s).toMatchObject({ phase: "roll", sixes: 0, tries: 3 });
      expect(s.pawns).toEqual(four(mode).pawns);
      expect(game.validateMove(s, A, { type: "roll" })).toBe(false);
    });

    test("wyjście przy wyborze pionka: ruch przepada, następna osoba rzuca od nowa", () => {
      const s = leave(roll(put(four(mode), { [A]: [5, 15, -1, -1] }, A), A, 3), A);
      expect(s.pawns[A]).toEqual([5, 15, -1, -1]);
      expect(game.waitingFor(s)).toEqual([B]);
      expect(view(s)).toMatchObject({ phase: "roll", movable: [], targets: {} });
      expect(roll(s, B, 2).pawns[B]).toEqual([7, -1, -1, -1]);
    });

    test("dodatkowy rzut po szóstce przepada, a seria szóstek nie przechodzi na następną osobę", () => {
      let s = put(four(mode), { [A]: [5, 15, -1, -1] }, A);
      s = move(roll(s, A, 6), A, 0);
      s = move(roll(s, A, 6), A, 0);
      expect(game.waitingFor(s)).toEqual([A]);
      s = leave(s, A);
      expect(game.waitingFor(s)).toEqual([B]);
      s = roll(s, B, 6);
      expect(view(s)).toMatchObject({ phase: "move" }); // pierwsza szóstka Bartka, nie trzecia z rzędu
    });

    test("następna osoba ma pełne trzy próby, choć wychodząca zużyła swoje", () => {
      const base = [-1, -1, -1, -1];
      let s = roll(put(four(mode), { [A]: base, [B]: base }, A), A, 3);
      expect(s.tries).toBe(2);
      s = roll(leave(s, A), B, 3);
      expect(game.waitingFor(s)).toEqual([B]);
      expect(s.tries).toBe(2);
    });

    test("wyjście w cudzej turze nie rusza ani tury, ani zegara", () => {
      const s = roll(put(four(mode), { [A]: [5, 15, -1, -1] }, A), A, 3);
      const after = leave(s, C);
      expect(key(after)).toBe(key(s));
      expect(legalMoves(after)).toEqual(legalMoves(s));
      expect(game.waitingFor(after)).toEqual([A]);
    });

    test("wyjście w swojej turze zmienia klucz zegara", () => {
      expect(key(leave(four(mode), A))).not.toBe(key(four(mode)));
    });

    test("wychodzą dwie osoby: tura krąży między pozostałymi", () => {
      let s = leave(leave(four(mode), B), A);
      expect(game.waitingFor(s)).toEqual([C]);
      s = roll(s, C, 2);
      expect(game.waitingFor(s)).toEqual([D]);
      s = roll(s, D, 2);
      expect(game.waitingFor(s)).toEqual([C]);
    });

    test("powrót w cudzej turze: rzuca, gdy przyjdzie kolej, zegar bez zmian", () => {
      const gone = leave(four(mode), A);
      let s = rejoin(gone, A);
      expect(key(s)).toBe(key(gone));
      expect(game.waitingFor(s)).toEqual([B]);
      for (const p of [B, C, D]) s = roll(s, p, 2);
      expect(game.waitingFor(s)).toEqual([A]);
      expect(roll(s, A, 2).pawns[A]).toEqual([7, -1, -1, -1]);
    });

    test("powrót tuż przed swoją turą: rzuca zaraz po osobie na ruchu", () => {
      const s = rejoin(leave(four(mode), B), B);
      expect(game.waitingFor(s)).toEqual([A]);
      expect(game.waitingFor(roll(s, A, 2))).toEqual([B]);
    });

    test("powrót pod nowym id: te same pionki i start", () => {
      const s = rejoin(renameId(leave(four(mode), B), B, "nowy"), "nowy");
      expect(s.pawns.nowy).toEqual(ONE);
      expect(s.starts.nowy).toBe(10);
      expect(game.waitingFor(roll(s, A, 2))).toEqual(["nowy"]);
    });

    test("pionek osoby poza grą można zbić; wraca do domku startowego", () => {
      // Pozycja 38 u B to pole 8 toru.
      const s = roll(leave(put(four(mode), { [B]: [38, 20, -1, -1] }, A), B), A, 3);
      expect(s.pawns[B]).toEqual([-1, 20, -1, -1]);
      expect(view(s).last?.move?.captured).toEqual([B]);
      expect(rejoin(s, B).pawns[B]).toEqual([-1, 20, -1, -1]);
    });

    test("pionek osoby poza grą na jej polu startowym dalej jest bezpieczny", () => {
      const s = roll(leave(put(four(mode), { [A]: [7, -1, -1, -1], [B]: [0, -1, -1, -1] }, A), B), A, 3);
      expect(s.pawns[A]).toEqual([7, -1, -1, -1]);
      expect(s.pawns[B]).toEqual([0, -1, -1, -1]);
    });

    test("leave i rejoin nie zmieniają poprzedniego stanu", () => {
      const s = four(mode);
      const before = structuredClone(s);
      const gone = leave(s, A);
      const goneBefore = structuredClone(gone);
      rejoin(gone, A);
      expect(s).toEqual(before);
      expect(gone).toEqual(goneBefore);
    });
  });

  describe("Klasyczny: ranking", () => {
    const almost = [43, 42, 41, 39];

    test("kto skończył i wyszedł, zachowuje miejsce, a po powrocie nie dostaje tury", () => {
      let s = roll(put(four(), { [A]: almost }, A), A, 1);
      s = leave(s, A);
      expect(s.ranking).toEqual([A]);
      expect(game.waitingFor(s)).toEqual([B]);
      s = rejoin(s, A);
      expect(s.ranking).toEqual([A]);
      for (const p of [B, C, D]) s = roll(s, p, 2);
      expect(game.waitingFor(s)).toEqual([B]);
    });

    test("pierwszy skończył i wyszedł: wygrywa najlepsza z obecnych osób", () => {
      let s = roll(put(four(), { [A]: almost, [B]: almost, [C]: almost }, A), A, 1);
      s = roll(roll(leave(s, A), B, 1), C, 1);
      expect(game.isOver(s)).toEqual({ winner: A, ranking: [A, B, C, D] });
      expect(cut(s, A)).toEqual({ winner: B, ranking: [B, C, D], places: { [B]: 1, [C]: 2, [D]: 3 } });
    });

    test("pierwszy skończył, wyszedł i wrócił przed końcem: wygrywa on", () => {
      let s = roll(put(four(), { [A]: almost, [B]: almost, [C]: almost }, A), A, 1);
      s = rejoin(leave(s, A), A);
      s = roll(roll(s, B, 1), C, 1);
      expect(cut(s).winner).toBe(A);
    });

    test("bez nieobecnego zostaje jedna nieukończona osoba: koniec, a obecna stoi przed nieobecnym", () => {
      let s = roll(leave(put(four(), { [A]: almost, [C]: almost }, A), B), A, 1);
      expect(game.isOver(s)).toBeNull();
      s = roll(s, C, 1);
      expect(game.isOver(s)).toEqual({ winner: A, ranking: [A, C, D, B] });
      expect(cut(s, B)).toEqual({ winner: A, ranking: [A, C, D], places: { [A]: 1, [C]: 2, [D]: 3 } });
      expect(game.waitingFor(s)).toEqual([]);
    });

    test("samo wyjście też kończy partię, gdy gra już tylko jedna nieukończona osoba", () => {
      let s = roll(put(game.setup([A, B, C], createRng(1)), { [A]: almost, [B]: ONE, [C]: ONE }, A), A, 1);
      s = leave(s, B);
      expect(game.isOver(s)).toEqual({ winner: A, ranking: [A, C, B] });
      expect(game.waitingFor(s)).toEqual([]);
      expect(view(s).turn).toBeNull();
    });

    test("nieukończeni są już tylko nieobecni: koniec", () => {
      // Dwie osoby wyszły, dwie obecne kończą jedna po drugiej: druga nie musi już rzucać.
      const s = roll(leave(leave(put(four(), { [A]: almost, [C]: almost }, A), B), D), A, 1);
      expect(game.isOver(s)?.ranking).toEqual([A, C, B, D]);
      expect(cut(s, B, D)).toEqual({ winner: A, ranking: [A, C], places: { [A]: 1, [C]: 2 } });
    });

    test("nikt nie skończył, a zostały dwie osoby: gra toczy się dalej", () => {
      expect(game.isOver(leave(leave(four(), B), D))).toBeNull();
    });
  });

  describe("Szybki: miejsca", () => {
    test("nieobecny wypada z wyników, a równe miejsca obecnych zostają", () => {
      const pawns = { [A]: [43, 20, 6, -1], [B]: [43, 42, 5, -1], [C]: [43, 42, 39, -1], [D]: [43, 20, 6, -1] };
      const s = roll(leave(put(four("szybki"), pawns, C), B), C, 2);
      expect(game.isOver(s)).toEqual({ winner: C, ranking: [C, B, A, D], places: { [C]: 1, [B]: 2, [A]: 3, [D]: 3 } });
      expect(cut(s, B)).toEqual({ winner: C, ranking: [C, A, D], places: { [C]: 1, [A]: 2, [D]: 2 } });
    });

    test("nieobecny z równym miejscem nie zostawia dziury", () => {
      const pawns = { [A]: [43, 20, 6, -1], [B]: ONE, [C]: [43, 42, 39, -1], [D]: [43, 20, 6, -1] };
      const s = roll(leave(put(four("szybki"), pawns, C), D), C, 2);
      expect(cut(s, D)).toEqual({ winner: C, ranking: [C, A, B], places: { [C]: 1, [A]: 2, [B]: 3 } });
    });
  });
});

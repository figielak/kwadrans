import { describe, expect, test } from "vitest";
import { createRng, type PlayerId, renameId, withoutLeft } from "./core.ts";
import { GAMES } from "./index.ts";

// Wspólny test wychodzenia z partii (faza 40). `Table` robi z nieobecnym to samo co LobbyRoom (goOn, playForLeft, reseat):
// gra z `leave` pomija go sama, za resztę od razu idzie timeoutMove. Obecni grają zwykłymi ruchami klienta.
// Nowa gra to jeden wpis w `leave.test.ts` (wszyscy naraz) albo `leave.turns.test.ts` (po kolei): Vitest puszcza te pliki równolegle.
// Szczegółowe skutki wyjścia (punkty, karty) sprawdza test tej gry.

export type Any = any;
export interface Case {
  id: string;
  mode?: string;
  /** Ruch obecnej osoby; bez niego albo przy null gra za nią zegar. */
  play?: (state: Any, player: PlayerId) => unknown;
  /** Gra umie się skończyć wcześniej, gdy zostają dwie osoby. */
  endsAtTwo?: true;
  /** Ile ruchów mija między kolejnymi wyjściami na zmianę; domyślnie jeden. */
  pace?: number;
}

function freeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(freeze);
  }
  return value;
}

/** Bezpiecznik: żadna z gier nie ma tylu ruchów. */
const MAX_MOVES = 2000;

class Table {
  state: Any;
  left: PlayerId[] = [];
  moves = 0;
  readonly game;
  private readonly rng = createRng(7);
  private readonly entry: Case;
  private readonly seats: number;

  constructor(entry: Case, count: number, state?: Any) {
    this.entry = entry;
    this.game = GAMES[entry.id];
    this.seats = count;
    const players = Array.from({ length: count }, (_, i) => `p${i + 1}`);
    this.state = state ?? freeze(this.game.setup(players, this.rng, entry.mode));
  }

  get over() {
    return this.game.isOver(this.state);
  }
  /** Od czego serwer liczy limit: klucz fazy, a w grze bez `turn` miejsce osoby na ruchu. */
  get key(): string {
    return this.game.turn?.(this.state).key ?? this.waiting.map((p) => this.state.players.indexOf(p)).join();
  }
  get waiting() {
    return this.game.waitingFor(this.state);
  }

  private apply(player: PlayerId, move: unknown, source: "client" | "timeout") {
    expect(this.game.validateMove(this.state, player, move, { source }), `${player}: ${JSON.stringify(move)}`).toBe(true);
    this.state = freeze(this.game.applyMove(this.state, player, move, this.rng));
    // Pokój zapisuje stan jako JSON.
    expect(JSON.parse(JSON.stringify(this.state))).toEqual(this.state);
  }
  private clock(player: PlayerId) {
    this.apply(player, this.game.timeoutMove!(this.state, player, this.rng), "timeout");
  }

  /** Jak playForLeft: na nieobecnego nikt nie czeka, a za jednym razem idzie najwyżej tyle ruchów, ile pozwala serwer. */
  private playForLeft() {
    if (this.game.leave) return this.over || expect(this.waiting.filter((p) => this.left.includes(p))).toEqual([]);
    for (let moves = 0; !this.over; moves++) {
      const player = this.waiting.find((p) => this.left.includes(p));
      if (!player) return;
      expect(moves, "limit ruchów za nieobecnych").toBeLessThan(this.seats * 4);
      this.clock(player);
    }
  }

  /** Jeden ruch pierwszej osoby, na którą gra czeka. */
  step() {
    expect(++this.moves, "partia się nie kończy").toBeLessThan(MAX_MOVES);
    const [player] = this.waiting;
    expect(player, "nikt nie ma ruchu, a partia trwa").toBeDefined();
    const move = this.entry.play?.(this.state, player);
    if (move) this.apply(player, move, "client");
    else this.clock(player);
    this.playForLeft();
  }
  leave(player: PlayerId) {
    this.left.push(player);
    if (this.game.leave) this.state = freeze(this.game.leave(this.state, player, this.rng));
    this.playForLeft();
  }
  /** Powrót pod nowym id sesji, jak po wpisaniu kodu. Serwer nie rusza wtedy zegara, więc klucz fazy ma zostać. */
  rejoin(player: PlayerId) {
    const { key } = this;
    const id = `${player}-nowe`;
    expect(!!this.game.leave, "leave bez rejoin nie oddaje miejsca").toBe(!!this.game.rejoin);
    const renamed = renameId(this.state, player, id);
    this.state = freeze(this.game.rejoin ? this.game.rejoin(renamed, id) : renamed);
    this.left = this.left.filter((p) => p !== player);
    expect(this.key).toBe(key);
    return id;
  }
  finish() {
    while (!this.over) this.step();
    expect(this.waiting).toEqual([]);
    return this;
  }
  /** Wynik po obcięciu przez platformę: tylko obecni i miejsca od pierwszego. */
  check(present: PlayerId[]) {
    const result = this.over!;
    const cut = withoutLeft(result, this.game.places?.(this.state) ?? null, this.left);
    // Labirynt podaje samego zwycięzcę.
    if (!result.ranking) return expect(present).toContain(cut.winner);
    expect([...cut.ranking!].sort()).toEqual([...present].sort());
    if (this.left.length) expect(Math.min(...Object.values(cut.places!))).toBe(1);
    if (cut.winner) expect(present).toContain(cut.winner);
  }
}

/**
 * Stany, w których warto wyjść: początek, środek i koniec każdej fazy pierwszych dwóch rund i ostatniej.
 * W grze bez `turn` fazą jest tura jednej osoby. Stan się nie zmienia, więc każda próba rusza prosto z niego, bez grania od początku.
 */
function moments(entry: Case, count: number): { state: Any; early: boolean }[] {
  const table = new Table(entry, count);
  const phases = new Map<string, Any[]>();
  let turns = 0;
  while (!table.over) {
    const { key } = table;
    const phase = table.game.turn ? key : `tura ${turns}`;
    phases.set(phase, [...(phases.get(phase) ?? []), table.state]);
    table.step();
    if (table.key !== key) turns++;
  }
  const all = [...phases.values()];
  const pick = (list: Any[][], early: boolean) =>
    list.flatMap((states) => [...new Set([states[0], states[states.length >> 1], states.at(-1)])]).map((state) => ({ state, early }));
  return [...pick(all.slice(0, 4), true), ...pick(all.slice(4).slice(-2), false)];
}
const without = (table: Table, ...gone: PlayerId[]) => table.state.players.filter((p: PlayerId) => !gone.includes(p));

/** Wszystkie próby wyjścia i powrotu dla podanych gier. */
export const testLeaving = (cases: Case[]) => describe.each(cases)("$id $mode", (entry) => {
  test.each([3, 4])("%i osoby, jedna wychodzi w dowolnej chwili: reszta kończy", (count) => {
    for (const { state } of moments(entry, count)) {
      for (const quitter of ["p1", `p${count}`]) {
        const table = new Table(entry, count, state);
        table.leave(quitter);
        table.finish().check(without(table, quitter));
      }
    }
  });

  test("dwie osoby wychodzą jedna po drugiej, w tej samej chwili i później", () => {
    for (const { state } of moments(entry, 4)) {
      for (const pause of [0, 3]) {
        const table = new Table(entry, 4, state);
        table.leave("p2");
        for (let i = 0; i < pause && !table.over; i++) table.step();
        if (!table.over) table.leave("p4");
        table.finish().check(without(table, ...table.left));
      }
    }
  });

  test("powrót pod nowym id: miejsce w wynikach i znów własne ruchy", () => {
    for (const { state, early } of moments(entry, 4)) {
      for (const pause of [0, 5]) {
        const table = new Table(entry, 4, state);
        table.leave("p3");
        for (let i = 0; i < pause && !table.over; i++) table.step();
        if (table.over) continue;
        const id = table.rejoin("p3");
        let moved = false;
        while (!table.over) {
          moved ||= table.waiting.includes(id);
          table.step();
        }
        table.finish().check(table.state.players);
        expect(table.state.players[2]).toBe(id);
        // Pod koniec partii może nie być już do czego wracać.
        if (early && !pause) expect(moved, `wyjście w ${new Table(entry, 4, state).key}`).toBe(true);
      }
    }
  });

  test("obecni wychodzą i wracają na zmianę: partia nie staje", () => {
    const table = new Table(entry, 4);
    let ids: PlayerId[] = ["p1", "p2", "p3", "p4"];
    for (let i = 0; !table.over; i++) {
      const player = ids[i % 4];
      table.leave(player);
      if (table.over) break;
      ids = ids.map((id) => (id === player ? table.rejoin(player) : id));
      for (let move = 0; move < (entry.pace ?? 1) && !table.over; move++) table.step();
    }
    table.finish().check(without(table, ...table.left));
  });

  test("uśpiony telefon: miejsce zostaje, a za osobę gra zegar", () => {
    const table = new Table({ ...entry, play: (s, p) => (p === "p2" ? null : entry.play?.(s, p)) }, 4);
    table.finish().check(["p1", "p2", "p3", "p4"]);
  });

  test("zostają dwie osoby: partia trwa dalej albo kończy się zwykłym wynikiem", () => {
    const table = new Table(entry, 3, moments(entry, 3)[1].state);
    table.leave("p3");
    expect(!!table.over).toBe(!!entry.endsAtTwo);
    table.finish().check(["p1", "p2"]);
  });
});

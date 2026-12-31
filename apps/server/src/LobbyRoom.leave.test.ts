import { matchMaker } from "@colyseus/core";
import { createRng, type CzolkoView, GAMES, type LabiryntView, type LicytacjaView, type PodrobkaView, type PoprawkaView, SOLO_GAME_IDS, standings } from "@kwadrans/games";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { comeBack, createRoom, joinRoom, send, type TestSeat, view } from "./roomHarness.ts";

// Partia, która umie grać dalej (`GameDefinition.leave`): ani uśpiony telefon, ani celowe wyjście nie kończy jej reszcie.
let stats: typeof import("./LobbyRoom.ts").stats;
beforeAll(async () => {
  vi.stubEnv("DB_PATH", ":memory:");
  const module = await import("./LobbyRoom.ts");
  vi.unstubAllEnvs();
  stats = module.stats;
  await matchMaker.setup();
  matchMaker.defineRoomType("lobby", module.LobbyRoom);
});
beforeEach(() => void vi.useFakeTimers());
afterEach(async () => {
  for (const closing of matchMaker.disconnectAll()) closing.catch(() => {});
  await vi.advanceTimersByTimeAsync(2000);
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const MINUTE = 60_000;
const NICKS = ["Ala", "Ola", "Kuba", "Iga", "Jan"];
const tick = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const game = (seat: TestSeat) => view(seat).game!.view as CzolkoView;
async function match(n: number, gameId = "czolko") {
  const seats = [await createRoom({ nick: NICKS[0] })];
  for (const nick of NICKS.slice(1, n)) seats.push(await joinRoom(seats[0].roomId, { nick }));
  send(seats[0], "pickGame", { gameId });
  for (const seat of seats.slice(1)) send(seat, "ready", { ready: true });
  send(seats[0], "start");
  await tick(100);
  expect(view(seats[0]).phase).toBe("playing");
  return seats;
}
/** Jedna tura bez pośpiechu: 40 s przygotowania, zgadywanie i poprawki do końca limitu. */
async function turn(seats: TestSeat[], watcher: TestSeat) {
  await tick(40_000);
  const { guesser, nonce, turn } = game(watcher);
  const seat = seats.find((s) => s.sessionId === guesser);
  if (seat) send(seat, "move", { type: "start", nonce, turn });
  await tick(94_000);
}

describe("Czółko bez jednej osoby", () => {
  test("telefon zablokowany ponad 10 minut: partia trwa, a po powrocie jest to samo miejsce", async () => {
    const seats = await match(5);
    const [, , , , jan] = seats;
    jan.socket.drop();
    const present = seats.slice(0, 4);
    for (let i = 0; i < 6; i++) await turn(present, seats[0]);
    expect(view(seats[0]).phase).toBe("playing");
    expect(view(seats[0]).seats).toContain(jan.sessionId);
    const back = await comeBack(jan);
    await tick(100);
    expect(back.sessionId).toBe(jan.sessionId);
    expect(view(back).phase).toBe("playing");
    expect(view(seats[0]).players.find((p) => p.nick === "Jan")!.connected).toBe(true);
  });
  test("kto nie wrócił do końca partii, ma miejsce w wynikach, a z pokoju znika dopiero po niej", async () => {
    const seats = await match(5);
    seats[4].socket.drop();
    for (let i = 0; i < 20 && view(seats[0]).phase === "playing"; i++) await turn(seats.slice(0, 4), seats[0]);
    expect(view(seats[0]).phase).toBe("over");
    expect(view(seats[0]).game!.result!.ranking).toHaveLength(5);
    expect(view(seats[0]).evening.games).toBe(1);
    await tick(2 * MINUTE);
    expect(view(seats[0]).players.map((p) => p.nick)).toEqual(NICKS.slice(0, 4));
  });
  test("telefon zablokowany w lobby, tuż przed startem: miejsce też trzyma się do końca partii", async () => {
    const seats = [await createRoom({ nick: NICKS[0] })];
    for (const nick of NICKS.slice(1)) seats.push(await joinRoom(seats[0].roomId, { nick }));
    send(seats[0], "pickGame", { gameId: "czolko" });
    for (const seat of seats.slice(1)) send(seat, "ready", { ready: true });
    seats[4].socket.drop();
    await tick(1000);
    send(seats[0], "start");
    await tick(100);
    expect(view(seats[0]).seats).toContain(seats[4].sessionId);
    for (let i = 0; i < 6; i++) await turn(seats.slice(0, 4), seats[0]);
    expect(view(seats[0]).phase).toBe("playing");
    expect(view(seats[0]).seats).toContain(seats[4].sessionId);
  });
  test("w lobby rozłączony dalej znika po 10 minutach", async () => {
    const seats = [await createRoom({ nick: "Ala" })];
    seats.push(await joinRoom(seats[0].roomId, { nick: "Ola" }));
    seats[1].socket.drop();
    await tick(9 * MINUTE);
    expect(view(seats[0]).players).toHaveLength(2);
    await tick(2 * MINUTE);
    expect(view(seats[0]).players.map((p) => p.nick)).toEqual(["Ala"]);
  });
  test("celowe wyjście: reszta gra dalej i kończy z wynikiem", async () => {
    const written = vi.spyOn(stats, "recordMatch");
    const seats = await match(4);
    seats[0].socket.drop(4000);
    await tick(100);
    const present = seats.slice(1);
    expect(view(present[0]).phase).toBe("playing");
    expect(game(present[0]).guesser).toBe(present[0].sessionId);
    // Nowa tura ma pełny limit przygotowania.
    expect(view(present[0]).game!.msLeft).toBeGreaterThan(44_000);
    for (let i = 0; i < 20 && view(present[0]).phase === "playing"; i++) await turn(present, present[0]);
    expect(view(present[0]).game!.result!.ranking).toHaveLength(3);
    expect(view(present[0]).evening.games).toBe(1);
    expect(written.mock.calls.at(-1)![0]).toMatchObject({ outcome: "completed" });
    expect(written.mock.calls.at(-1)![0].players.filter((p) => p.left).map((p) => p.nick)).toEqual(["Ala"]);
  });
  test("zostaje jedna osoba: walkower jak dotąd", async () => {
    const seats = await match(3);
    seats[1].socket.drop(4000);
    await tick(100);
    expect(view(seats[0]).phase).toBe("playing");
    seats[2].socket.drop(4000);
    await tick(100);
    expect(view(seats[0])).toMatchObject({ phase: "over", game: { result: { winner: seats[0].sessionId } } });
  });
});

describe("40-08: Podróbka", () => {
  const round = (seat: TestSeat) => view(seat).game!.view as PodrobkaView;
  test("z czterech osób wychodzi jedna: następne rundy nie są anulowane, a zegar nie rusza od nowa przez powrót", async () => {
    const seats = await match(4, "podrobka");
    seats[3].socket.drop(4000);
    await tick(100);
    const present = seats.slice(0, 3);
    const answer = () => present.forEach((s) => send(s, "move", { type: "write", nonce: round(s).nonce, round: round(s).round, answer: "tak", done: true }));
    // Wyszła zwykła osoba albo Podróbka: w drugim razie pierwsza runda przepada.
    if (round(present[0]).phase === "summary") present.forEach((s) => send(s, "move", { type: "next", nonce: round(s).nonce, round: round(s).round }));
    await tick(100);
    answer();
    await tick(100);
    expect(round(present[0])).toMatchObject({ phase: "vote" });
    const before = view(present[0]).game!.msLeft!;
    await tick(5000);
    const back = await joinRoom(seats[0].roomId, { nick: "Iga" });
    await tick(100);
    expect(view(back).seats).toContain(back.sessionId);
    expect(view(back).game!.waitingFor).not.toContain(back.sessionId);
    expect(view(back).game!.msLeft!).toBeLessThan(before - 4500);
    await tick(80_000);
    expect(round(back).phase).toBe("write");
    expect(view(back).game!.waitingFor).toContain(back.sessionId);
  });
  test("z trzech osób zostają dwie: zwykły koniec z miejscami, bez walkowera", async () => {
    const written = vi.spyOn(stats, "recordMatch");
    const seats = await match(3, "podrobka");
    seats[2].socket.drop(4000);
    await tick(100);
    expect(view(seats[0])).toMatchObject({ phase: "over", game: { places: { [seats[0].sessionId]: 1, [seats[1].sessionId]: 1 } } });
    expect(view(seats[0]).game!.result!.winner).toBeUndefined();
    expect(written.mock.calls.at(-1)![0]).toMatchObject({ outcome: "completed" });
  });
});

describe("40-10: gry po kolei", () => {
  test.each(["memory", "kropki-i-kreski", "labirynt"])("%s: nowy limit tylko po wyjściu osoby na ruchu, powrót nie rusza zegara ani kolejki", async (id) => {
    const [a, b, c, d] = await match(4, id);
    await tick(10_000);
    c.socket.drop(4000);
    await tick(100);
    expect(view(a).game!.waitingFor).toEqual([a.sessionId]);
    expect(view(a).game!.msLeft!).toBeLessThan(51_000);
    a.socket.drop(4000);
    await tick(100);
    expect(view(b).game!.waitingFor).toEqual([b.sessionId]);
    expect(view(b).game!.msLeft!).toBeGreaterThan(59_000);
    await tick(10_000);
    // Kuba wraca tuż przed swoją turą, jeszcze w turze Oli.
    const back = await joinRoom(b.roomId, { nick: NICKS[2] });
    await tick(100);
    expect(view(back).game!.waitingFor).toEqual([b.sessionId]);
    expect(view(back).game!.msLeft!).toBeLessThan(51_000);
    b.socket.drop(4000);
    await tick(100);
    expect(view(d).game!.waitingFor).toEqual([back.sessionId]);
  });

  test("Labirynt podaje samego zwycięzcę: jest wygrana, punkty i historia, a osoba poza grą nie ma miejsca", async () => {
    const written = vi.spyOn(stats, "recordMatch");
    const seats = await match(4, "labirynt");
    const [ala, ola, kuba, iga] = seats;
    iga.socket.drop(4000);
    await tick(100);
    // Ala idzie prosto do mety, za resztę błądzi zegar: samych losowych kroków mogłoby nie starczyć w żadnym rozsądnym limicie.
    for (let i = 0; i < 100 && view(ala).phase === "playing"; i++) {
      const { pawns } = view(ala).game!.view as LabiryntView;
      if (view(ala).game!.waitingFor[0] === ala.sessionId) send(ala, "move", { type: "step", x: pawns[0].x, y: pawns[0].y - 1 });
      await tick(200);
      if (view(ala).phase === "playing") await tick(60_000);
    }
    const v = view(ala);
    expect(v.phase).toBe("over");
    const { winner } = v.game!.result!;
    expect([ala, ola, kuba].map((s) => s.sessionId)).toContain(winner);
    expect(v.scores[winner!]).toBe(1);
    expect(v.evening.table.map((r) => r.points).sort()).toEqual([0, 0, 2]);
    const { outcome, players } = written.mock.calls.at(-1)![0];
    expect(outcome).toBe("completed");
    expect(players.map((p) => p.place).sort()).toEqual([1, 2, 2, null].sort());
    expect(players.find((p) => p.left)).toMatchObject({ nick: "Iga", place: null, won: false });
  });
});

describe("40-12: Licytacja i Poprawka", () => {
  test("Licytacja: wyjście ostatniej brakującej osoby odsłania rundę z pełnym limitem, powrót nie rusza zegara", async () => {
    const licytacja = (seat: TestSeat) => view(seat).game!.view as LicytacjaView;
    const [a, b, c, d] = await match(4, "licytacja");
    const play = (seat: TestSeat, card: number) => send(seat, "move", { type: "play", card, nonce: licytacja(seat).nonce, round: licytacja(seat).round });
    await tick(5000);
    [a, b, c].forEach((seat, i) => play(seat, i + 1));
    await tick(100);
    d.socket.drop(4000);
    await tick(100);
    expect(licytacja(a)).toMatchObject({ phase: "reveal", history: [{ cancelled: [] }] });
    expect(Object.keys(licytacja(a).history[0].plays)).toHaveLength(3);
    expect(view(a).game!.msLeft!).toBeGreaterThan(9000);
    await tick(4000);
    const back = await joinRoom(a.roomId, { nick: NICKS[3] });
    await tick(100);
    expect(view(a).game!.msLeft!).toBeLessThan(6500);
    expect(licytacja(back).hands[back.sessionId]).toHaveLength(14);
    await tick(7000);
    expect(licytacja(back)).toMatchObject({ phase: "choose", round: 2 });
    expect(view(back).game!.waitingFor).toContain(back.sessionId);
  });

  test("Poprawka: ręki osoby poza grą nie ma w żadnym widoku ani w game.left, a po powrocie widzi ją tylko właściciel", async () => {
    const poprawka = (seat: TestSeat) => view(seat).game!.view as PoprawkaView;
    const [a, b, c, d] = await match(4, "poprawka");
    const watcher = await joinRoom(a.roomId, { nick: "Widz" });
    const { hand } = poprawka(a);
    await tick(5000);
    a.socket.drop(4000);
    await tick(100);
    // Wyszła osoba na ruchu: następna ma pełny limit.
    expect(view(b).game!.waitingFor).toEqual([b.sessionId]);
    expect(view(b).game!.msLeft!).toBeGreaterThan(24_000);
    const others = [b, c, d, watcher];
    const hidden = () => {
      for (const seat of others) {
        expect(JSON.stringify(view(seat))).not.toContain(JSON.stringify(hand));
        expect(poprawka(seat).hands).toBeNull();
      }
    };
    hidden();
    expect(Object.keys(view(b).game!.left![0]).sort()).toEqual(["color", "id", "nick"]);
    expect(poprawka(watcher)).toMatchObject({ hand: [], drawn: null });
    const back = await joinRoom(a.roomId, { nick: NICKS[0] });
    await tick(100);
    expect(poprawka(back).hand).toEqual(hand);
    expect(view(b).game!.waitingFor).toEqual([b.sessionId]);
    hidden();
  });
});

describe("40-02: gra bez leave", () => {
  test("dwa wyjścia w różnych rundach, nowy gospodarz i wynik tylko dla obecnych", async () => {
    const log = vi.spyOn(stats, "recordMatch");
    const [ala, ola, kuba, iga] = await match(4, "kapsle");
    ala.socket.drop(4000);
    await tick(100);
    expect(view(ola).hostId).toBe(ola.sessionId);
    expect(view(ola).game!.waitingFor).not.toContain(ala.sessionId);
    await tick(37_000);
    iga.socket.drop(4000);
    await tick(100);
    expect(view(ola).game!.left?.map((p) => p.nick)).toEqual(["Ala", "Iga"]);
    expect(view(ola).game!.waitingFor).toEqual([ola.sessionId, kuba.sessionId]);
    await tick(5 * MINUTE);
    const v = view(ola);
    expect(v.phase).toBe("over");
    expect(v.game!.result!.ranking).toEqual([ola.sessionId, kuba.sessionId]);
    expect(v.game!.places).toEqual({ [ola.sessionId]: 1, [kuba.sessionId]: 1 });
    expect(v.evening.table.map((p) => p.nick).sort()).toEqual(["Kuba", "Ola"]);
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0][0].players.filter((p) => p.left)).toMatchObject([
      { nick: "Ala", place: null, won: false }, { nick: "Iga", place: null, won: false },
    ]);
  });

  test("po wyjściu przedostatniej osoby jest walkower", async () => {
    const [a, b, c] = await match(3, "kapsle");
    b.socket.drop(4000);
    await tick(100);
    c.socket.drop(4000);
    await tick(100);
    expect(view(a).game!.result).toEqual({ winner: a.sessionId });
    expect(view(a).evening.games).toBe(0);
  });

  test("wyjście osoby poza kolejką nie odnawia zegara", async () => {
    const seats = await match(3, "chinczyk");
    const away = seats.slice(1).find((s) => !view(seats[0]).game!.waitingFor.includes(s.sessionId))!;
    await tick(5000);
    const before = view(seats[0]).game!.msLeft!;
    away.socket.drop(4000);
    await tick(100);
    expect(view(seats[0]).phase).toBe("playing");
    expect(view(seats[0]).game!.msLeft!).toBeLessThan(before - 4000);
  });

  test("przy pustym stole same rozłączone telefony nie trzymają pokoju", async () => {
    const seats = await match(4, "chinczyk");
    for (const seat of seats) seat.socket.drop();
    await tick(11 * MINUTE);
    expect(matchMaker.getLocalRoomById(seats[0].roomId)).toBeUndefined();
  });

  test("po 10 minutach przy działającym stole nadal można wrócić tokenem", async () => {
    const [a, b] = await match(4, "chinczyk");
    b.socket.drop();
    await tick(11 * MINUTE);
    expect(view(a).phase).toBe("playing");
    expect((await comeBack(b)).sessionId).toBe(b.sessionId);
  });

  test("obserwator zajmuje wolny kolor, pełny pokój nie przyjmuje kolejnej osoby", async () => {
    const [a, b] = await match(3, "kapsle");
    const color = view(a).players.find((p) => p.id === b.sessionId)!.color;
    b.socket.drop(4000);
    await tick(100);
    const guest = await joinRoom(a.roomId, { nick: "Inna" });
    expect(view(guest).seats).not.toContain(guest.sessionId);
    expect(view(guest).players.at(-1)!.color).toBe(color);
    for (const nick of ["Jan", "Iga", "Leo"]) await joinRoom(a.roomId, { nick });
    await expect(joinRoom(a.roomId, { nick: "Ola" })).rejects.toThrow();
  });

  test("restart zachowuje osobę poza grą i automatyczne pasy w następnych rundach", async () => {
    const [a, b] = await match(3, "kapsle");
    b.socket.drop(4000);
    await tick(100);
    const server = await import("./LobbyRoom.ts");
    const token = a.client.reconnectionToken;
    server.saveRooms();
    (matchMaker.getLocalRoomById(a.roomId) as InstanceType<typeof server.LobbyRoom>).onBeforeShutdown();
    await tick(1500);
    await server.restoreRooms();
    const back = await comeBack(a, token);
    await tick(37_000);
    expect(view(back).phase).toBe("playing");
    expect(view(back).game!.left).toMatchObject([{ id: b.sessionId, nick: "Ola" }]);
    expect(view(back).game!.waitingFor).not.toContain(b.sessionId);
  });

  test("błędna gra nie zapętla ruchów za nieobecnego", async () => {
    const [a, b] = await match(3, "kapsle");
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const apply = vi.spyOn(GAMES.kapsle, "applyMove").mockImplementation((state) => state);
    const record = vi.spyOn(stats, "recordMatch");
    b.socket.drop(4000);
    await tick(100);
    expect(apply).toHaveBeenCalledTimes(3 * 4);
    expect(error).toHaveBeenCalledOnce();
    expect(view(a).phase).toBe("over");
    expect(record.mock.calls[0][0].outcome).toBe("aborted");
  });

  test("40-04: kod przywraca rękę i miejsce mimo zajętego koloru", async () => {
    const [a, b] = await match(3, "poprawka");
    const hand = (view(b).game!.view as PoprawkaView).hand;
    const color = view(a).players[1].color;
    b.socket.drop(4000);
    await tick(100);
    await joinRoom(a.roomId, { nick: "Widz" });
    const back = await joinRoom(a.roomId, { nick: "Ola" });
    expect(view(back).seats[1]).toBe(back.sessionId);
    expect(view(back).players.at(-1)!.color).not.toBe(color);
    expect((view(back).game!.view as PoprawkaView).hand).toEqual(hand);
  });

  test("40-06: Czółko po świadomym wyjściu przywraca punkty i kolejkę", async () => {
    const [a, b] = await match(4);
    const { turn, nonce } = game(a);
    send(a, "move", { type: "start", turn, nonce });
    await tick(4000);
    send(b, "move", { type: "mark", turn, nonce, index: 0, hit: true });
    await tick(60_000);
    send(a, "move", { type: "best", turn, nonce, player: b.sessionId });
    await tick(100);
    const score = game(b).totals[b.sessionId];
    expect(score).toBeGreaterThan(0);
    b.socket.drop(4000);
    await tick(100);
    const back = await joinRoom(a.roomId, { nick: "Ola" });
    expect(view(back).seats[1]).toBe(back.sessionId);
    expect(game(back).totals[back.sessionId]).toBe(score);
  });
});

describe("40-04: powrót na miejsce po świadomym wyjściu", () => {
  const leave = async (seat: TestSeat) => {
    seat.socket.drop(4000);
    await tick(100);
  };
  const handOf = (seat: TestSeat) => (view(seat).game!.view as PoprawkaView).hand;

  test("trzy osoby wychodzą i wracają w innej kolejności: miejsca, ręce i kolory są te same", async () => {
    const seats = await match(5, "poprawka");
    const [ala, ola, kuba, iga, jan] = seats;
    const before = view(ala).players;
    // Bieżąca osoba bierze kartę tylko w swojej turze, a gra Ala, więc ręce pozostałych się nie zmieniają.
    const hands = new Map([ola, kuba, jan].map((s) => [view(s).players.find((p) => p.id === s.sessionId)!.nick, handOf(s)]));
    for (const seat of [kuba, ola, jan]) await leave(seat);
    expect(view(ala).seats).toEqual([ala.sessionId, iga.sessionId]);
    const back: Record<string, TestSeat> = {};
    for (const nick of ["Jan", "Kuba", "Ola"]) back[nick] = await joinRoom(ala.roomId, { nick });
    expect(view(ala).seats).toEqual([ala, back.Ola, back.Kuba, iga, back.Jan].map((s) => s.sessionId));
    expect(view(ala).game!.left).toBeUndefined();
    for (const [nick, hand] of hands) {
      expect(handOf(back[nick])).toEqual(hand);
      expect(view(ala).players.find((p) => p.nick === nick)!.color).toBe(before.find((p) => p.nick === nick)!.color);
    }
  });

  test("obcy nick tylko ogląda, a karty dostaje wyłącznie właściciel", async () => {
    const [a, b, c] = await match(3, "poprawka");
    const hand = handOf(b);
    await leave(b);
    const stranger = await joinRoom(a.roomId, { nick: "Obca" });
    expect(view(stranger).seats).toEqual([a.sessionId, c.sessionId]);
    expect(handOf(stranger)).toEqual([]);
    const back = await joinRoom(a.roomId, { nick: " OLA " });
    expect(handOf(back)).toEqual(hand);
    for (const seat of [a, c, stranger]) {
      expect(handOf(seat)).not.toEqual(hand);
      expect((view(seat).game!.view as PoprawkaView).hands).toBeNull();
    }
    expect(handOf(stranger)).toEqual([]);
  });

  test("pełny pokój odmawia, a po zwolnieniu miejsca powrót działa", async () => {
    const [a, b] = await match(3, "poprawka");
    const hand = handOf(b);
    await leave(b);
    const guests: TestSeat[] = [];
    for (const nick of ["Inna", "Jan", "Iga", "Leo"]) guests.push(await joinRoom(a.roomId, { nick }));
    await expect(joinRoom(a.roomId, { nick: "Ola" })).rejects.toThrow();
    await leave(guests[0]);
    const back = await joinRoom(a.roomId, { nick: "Ola" });
    expect(view(back).seats[1]).toBe(back.sessionId);
    expect(handOf(back)).toEqual(hand);
  });

  test("ta sama osoba wraca drugi raz, a gospodarz nie odzyskuje roli", async () => {
    const [ala, ola] = await match(3, "poprawka");
    await leave(ala);
    const hand = handOf(ola);
    let back = await joinRoom(ola.roomId, { nick: "Ala" });
    const mine = handOf(back);
    await leave(back);
    expect(view(ola).game!.left).toHaveLength(1);
    back = await joinRoom(ola.roomId, { nick: "Ala" });
    expect(view(back).seats[0]).toBe(back.sessionId);
    expect(handOf(back)).toEqual(mine);
    expect(handOf(ola)).toEqual(hand);
    expect(view(back).hostId).toBe(ola.sessionId);
    expect(view(back).players.filter((p) => p.nick === "Ala")).toHaveLength(1);
  });

  test("powrót nie odnawia zegara, a kolejka znów dochodzi do tej osoby", async () => {
    const seats = await match(3, "chinczyk");
    const away = seats.slice(1).find((s) => !view(seats[0]).game!.waitingFor.includes(s.sessionId))!;
    const nick = view(seats[0]).players.find((p) => p.id === away.sessionId)!.nick;
    await leave(away);
    await tick(5000);
    const { msLeft, waitingFor } = view(seats[0]).game!;
    const back = await joinRoom(seats[0].roomId, { nick });
    expect(view(back).game!.waitingFor).toEqual(waitingFor);
    expect(view(back).game!.msLeft!).toBeLessThanOrEqual(msLeft!);
    let mine = false;
    for (let i = 0; i < 20 && !mine; i++) {
      await tick(15_000);
      mine = view(back).game!.waitingFor.includes(back.sessionId);
    }
    expect(mine).toBe(true);
  });

  test("kto wrócił, ma miejsce w wynikach, wieczorze i historii", async () => {
    const log = vi.spyOn(stats, "recordMatch");
    const [a, b, c] = await match(3, "kapsle");
    await leave(b);
    const back = await joinRoom(a.roomId, { nick: "Ola" });
    // W tej rundzie serwer już spasował za Olę, więc gra od następnej.
    expect(view(back).game!.waitingFor).toEqual([a.sessionId, c.sessionId]);
    await tick(37_000);
    expect(view(back).game!.waitingFor).toContain(back.sessionId);
    await tick(5 * MINUTE);
    expect(view(back).phase).toBe("over");
    expect(view(back).game!.result!.ranking).toHaveLength(3);
    expect(view(back).game!.places).toHaveProperty(back.sessionId);
    expect(view(back).evening.table.map((p) => p.nick).sort()).toEqual(["Ala", "Kuba", "Ola"]);
    expect(log.mock.calls[0][0].players.map((p) => p.left)).toEqual([false, false, false]);
  });

  test("po restarcie serwera miejsce dalej czeka", async () => {
    const [a, b] = await match(3, "poprawka");
    const hand = handOf(b);
    await leave(b);
    const server = await import("./LobbyRoom.ts");
    const token = a.client.reconnectionToken;
    server.saveRooms();
    (matchMaker.getLocalRoomById(a.roomId) as InstanceType<typeof server.LobbyRoom>).onBeforeShutdown();
    await tick(1500);
    await server.restoreRooms();
    await comeBack(a, token);
    const back = await joinRoom(a.roomId, { nick: "Ola" });
    expect(view(back).seats[1]).toBe(back.sessionId);
    expect(view(back).game!.left).toBeUndefined();
    expect(handOf(back)).toEqual(hand);
  });

  test("po końcu partii wraca się już tylko do pokoju", async () => {
    const [a, b, c] = await match(3, "kapsle");
    await leave(b);
    await tick(6 * MINUTE);
    expect(view(a).phase).toBe("over");
    const { result, places } = view(a).game!;
    const back = await joinRoom(a.roomId, { nick: "Ola" });
    expect(view(back).seats).toEqual([a.sessionId, c.sessionId]);
    expect(view(back).game).toMatchObject({ result, places });
  });

  test("wygrane z wcześniejszych partii w pokoju przechodzą na nową sesję", async () => {
    const [a, b, c] = await match(3, "kapsle");
    const room = matchMaker.getLocalRoomById(a.roomId) as unknown as { scores: Record<string, number> };
    room.scores = { [b.sessionId]: 2, [c.sessionId]: 1 };
    await leave(b);
    const back = await joinRoom(a.roomId, { nick: "Ola" });
    expect(view(back).scores).toEqual({ [back.sessionId]: 2, [c.sessionId]: 1 });
  });

  test("mini-gra: powrót podczas instrukcji pozwala jeszcze zagrać", async () => {
    const [a, b, c] = await match(3, "stoper");
    await leave(b);
    const back = await joinRoom(a.roomId, { nick: "Ola" });
    for (const seat of [a, c]) send(seat, "begin");
    await tick(100);
    expect(view(a).game!.countdown).toBe(false);
    send(back, "begin");
    await tick(4000);
    expect(view(back).game).toMatchObject({ intro: false });
    expect(view(back).game!.waitingFor).toContain(back.sessionId);
  });

  test("błąd rejoin nie psuje partii: osoba ogląda, a reszta gra dalej", async () => {
    const [a, b, c] = await match(3, "piec-sekund");
    await leave(b);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(GAMES["piec-sekund"], "rejoin").mockImplementation(() => {
      throw new Error("zepsute");
    });
    const back = await joinRoom(a.roomId, { nick: "Ola" });
    expect(error).toHaveBeenCalledOnce();
    expect(view(back).phase).toBe("playing");
    expect(view(back).seats).toEqual([a.sessionId, c.sessionId]);
    expect(view(back).game!.left).toMatchObject([{ id: b.sessionId }]);
  });
});

describe.each(["anonimowe-wyznania", "ranking-znajomych", "piec-sekund"])("%s przy zmianie składu", (id) => {
  const phases = id === "piec-sekund" ? [0, 15_000, 17_000, 22_000] : [0, 30_000];
  test.each(phases)("powrót po zerwaniu połączenia i wyjście po %i ms", async (ms) => {
    // Wyznania we dwoje się kończą, więc tam gra czwarta osoba.
    const [a, b, c, ...more] = await match(id === "anonimowe-wyznania" ? 4 : 3, id);
    await tick(ms);
    const observer = await joinRoom(a.roomId, { nick: "Widz" });
    const data = view(observer).game!.view;
    for (const key of ["votes", "predictions", "prompts"]) expect(data).not.toHaveProperty(key);
    if (id !== "piec-sekund") expect(data).toMatchObject({ mine: null });
    const before = view(c).game!.view;
    c.socket.drop();
    await tick(100);
    const back = await comeBack(c);
    await tick(100);
    expect(view(back).game!.view).toEqual(before);
    back.socket.drop(4000);
    await tick(100);
    expect(view(a).phase).toBe("playing");
    expect(view(a).game!.waitingFor).not.toContain(c.sessionId);
    await tick(310_000);
    expect(view(a).phase).toBe("over");
    expect(view(a).game!.result?.ranking?.sort()).toEqual([a, b, ...more].map((seat) => seat.sessionId).sort());
  });
  test.runIf(id !== "anonimowe-wyznania")("po wyjściu przedostatniej osoby walkower", async () => {
    const [a,b,c] = await match(3,id);
    c.socket.drop(4000);
    await tick(100);
    b.socket.drop(4000);
    await tick(100);
    expect(view(a).game!.result?.winner).toBe(a.sessionId);
  });
});

const leaveRoom = async (seat: TestSeat) => {
  seat.socket.drop(4000);
  await tick(100);
};
/** Instrukcja i odliczanie za wszystkich grających. */
async function beginAll(seats: TestSeat[]) {
  for (const seat of seats) send(seat, "begin");
  await tick(3100);
  expect(view(seats[0]).game!.intro).toBe(false);
}

describe.each(SOLO_GAME_IDS)("40-07: %s bez jednej osoby", (id) => {
  test.each(["przed oddaniem wyniku", "po oddaniu wyniku"])("wyjście %s", async (when) => {
    const def = GAMES[id];
    const seats = await match(3, id);
    const [ala, ola, kuba] = seats;
    await beginAll(seats);
    // Wynik zegara bywa pusty (NaN) i nie jest rekordem, więc każdy dostaje tu zwykłą liczbę: widać, kogo platforma zapisuje.
    vi.spyOn(def.record!, "score").mockReturnValue(7);
    const records = vi.spyOn(stats, "recordScores");
    const log = vi.spyOn(stats, "recordMatch");
    const room = matchMaker.getLocalRoomById(ala.roomId) as unknown as { match: { state: unknown } };
    // `completed: false` w Sudoku i Tabeli Schultego wolno wysłać tylko zegarowi.
    const result = (seat: TestSeat) => {
      const { completed: _, ...move } = def.timeoutMove!(room.match.state, seat.sessionId, createRng(1)) as { completed?: boolean };
      return move;
    };
    if (when === "po oddaniu wyniku") {
      send(ola, "move", result(ola));
      await tick(50);
      expect(view(ala).game!.waitingFor).toEqual([ala.sessionId, kuba.sessionId]);
    }
    await leaveRoom(ola);
    expect(view(ala)).toMatchObject({ phase: "playing", seats: [ala.sessionId, kuba.sessionId] });
    expect(view(ala).game!.waitingFor).toEqual([ala.sessionId, kuba.sessionId]);
    // Osoba poza grą miała najlepszy wynik: dalsze miejsca przesuwają się w górę.
    const places = { [ola.sessionId]: 1, [kuba.sessionId]: 2, [ala.sessionId]: 3 };
    vi.spyOn(def, "places").mockReturnValue(places);
    for (const seat of [ala, kuba]) send(seat, "move", result(seat));
    await tick(100);
    const { phase, game: over } = view(ala);
    expect(phase).toBe("over");
    expect([...over!.result!.ranking!].sort()).toEqual([ala.sessionId, kuba.sessionId].sort());
    expect(over!.places).toEqual({ [kuba.sessionId]: 1, [ala.sessionId]: 2 });
    expect(over!.result!.winner).toBe(kuba.sessionId);
    expect(records).toHaveBeenCalledOnce();
    expect(records.mock.calls[0][1].map((row) => row.nick)).toEqual(["Ala", "Kuba"]);
    expect(log.mock.calls[0][0].players.map(({ nick, left, place, score }) => ({ nick, left, place, score }))).toEqual([
      { nick: "Ala", left: false, place: 2, score: 7 }, { nick: "Ola", left: true, place: null, score: null }, { nick: "Kuba", left: false, place: 1, score: 7 },
    ]);
  });
});

describe("40-07: serie", () => {
  interface Inside { tournament: unknown; away: { nick?: string }[]; startTournamentGame(): void; update(): void }
  const inside = (seat: TestSeat) => matchMaker.getLocalRoomById(seat.roomId) as unknown as Inside;
  const OPTIONS = { length: 3, must: [], skip: [] };
  /** Seria ze znaną listą gier, żeby wyniki dało się policzyć. */
  async function series(n: number, games = ["stoper", "stoper", "stoper"], cup = false) {
    const seats = [await createRoom({ nick: NICKS[0] })];
    for (const nick of NICKS.slice(1, n)) seats.push(await joinRoom(seats[0].roomId, { nick }));
    send(seats[0], cup ? "pickCup" : "pickTournament", OPTIONS);
    const room = inside(seats[0]);
    room.tournament = { ...(cup && { cup: true }), config: OPTIONS, games, index: 0, points: [], extra: false };
    room.startTournamentGame();
    room.update();
    await tick(100);
    expect(view(seats[0])).toMatchObject({ phase: "playing", gameId: games[0] });
    return seats;
  }
  /** Stoper z podanymi odchyłkami: mniejsza jest lepsza. */
  async function play(scores: [TestSeat, number][], begin = true) {
    if (begin) await beginAll(scores.map(([seat]) => seat));
    for (const [seat, deviation] of scores) send(seat, "move", { type: "result", deviation });
    await tick(100);
    expect(view(scores[0][0]).phase).toBe("over");
  }
  const next = async (...seats: TestSeat[]) => {
    for (const seat of seats) send(seat, "rematch");
    await tick(100);
    expect(view(seats[0]).phase).toBe("playing");
  };
  const table = (seat: TestSeat) => {
    const { tournament, seats, players } = view(seat);
    return Object.fromEntries(standings(tournament!, seats).map((row) => [players.find((p) => p.id === row.id)!.nick, row.total]));
  };
  const rejoin = (seat: TestSeat, nick = "Ola") => joinRoom(seat.roomId, { nick });

  test("wyjście w pierwszej grze, powrót w drugiej, gra od trzeciej: dobre sumy i zwycięzca", async () => {
    const [ala, ola, kuba] = await series(3);
    await beginAll([ala, ola, kuba]);
    send(ola, "move", { type: "result", deviation: 1 });
    await leaveRoom(ola);
    await play([[ala, 10], [kuba, 20]], false);
    // Za grę bez Oli punkt daje tylko obecny rywal.
    expect(table(ala)).toEqual({ Ala: 1, Kuba: 0 });
    // Nie blokuje „Dalej”.
    await next(ala, kuba);
    const back = await rejoin(ala);
    expect(view(back).seats).toEqual([ala.sessionId, kuba.sessionId]);
    expect(view(back).returning).toEqual([back.sessionId]);
    expect(view(back).game!.waitingFor).not.toContain(back.sessionId);
    await play([[ala, 10], [kuba, 20]]);
    expect(table(ala)).toEqual({ Ala: 2, Kuba: 0, Ola: 0 });
    expect(view(ala).returning).toBeUndefined();
    await next(ala, kuba, back);
    expect(view(back).game!.waitingFor).toContain(back.sessionId);
    await play([[back, 1], [kuba, 5], [ala, 9]]);
    // Po równo punktów, ale Ala wygrała dwie gry, a Ola jedną.
    expect(table(ala)).toEqual({ Ala: 2, Ola: 2, Kuba: 1 });
    expect(view(ala).tournament).toMatchObject({ extra: false, index: 3 });
    expect(view(ala).scores).toEqual({ [ala.sessionId]: 1 });
  });

  test("lider wychodzi i wraca między grami: punkty czekają, a za opuszczoną grę nic nie dostaje", async () => {
    const [ala, ola, kuba] = await series(3);
    await play([[ola, 1], [ala, 10], [kuba, 20]]);
    expect(table(ala)).toEqual({ Ola: 2, Ala: 1, Kuba: 0 });
    await leaveRoom(ola);
    expect(table(ala)).toEqual({ Ala: 1, Kuba: 0 });
    await next(ala, kuba);
    await play([[ala, 10], [kuba, 20]]);
    const back = await rejoin(ala, " OLA ");
    expect(view(back).seats).toContain(back.sessionId);
    // W skończonej grze jej nie było, więc widok tej gry ma jak obserwator, a „Dalej” liczy ją od razu.
    expect(view(back).game!.result!.ranking).toEqual([ala.sessionId, kuba.sessionId]);
    expect(Object.values(table(back)).sort()).toEqual([0, 2, 2]);
    await next(ala, kuba, back);
    await play([[back, 1], [ala, 10], [kuba, 20]]);
    const v = view(ala);
    expect(v.tournament!.index).toBe(3);
    expect(table(ala)).toMatchObject({ Ala: 3, Kuba: 0 });
    expect(Object.values(table(ala)).sort()).toEqual([0, 3, 4]);
    expect(v.scores).toEqual({ [back.sessionId]: 1 });
    expect(inside(ala).away).toEqual([]);
  });

  test("powrót w ostatniej grze, w której nie ma miejsca: wcześniejsze punkty liczą się w tabeli końcowej", async () => {
    const [ala, ola, kuba] = await series(3);
    for (let i = 0; i < 2; i++) {
      await play([[ola, 1], [ala, 10], [kuba, 20]]);
      if (i === 0) await next(ala, ola, kuba);
    }
    await leaveRoom(ola);
    await next(ala, kuba);
    const back = await rejoin(ala);
    await play([[kuba, 1], [ala, 10]]);
    expect(table(ala)).toEqual({ Ola: 4, Ala: 2, Kuba: 1 });
    expect(view(ala).scores).toEqual({ [back.sessionId]: 1 });
  });

  test("lider poza serią: wygrywa najlepsza z obecnych osób, a remis na szczycie obecnych daje dogrywkę", async () => {
    const [ala, ola, kuba] = await series(3, ["stoper", "stoper"]);
    await play([[ola, 1], [ala, 10], [kuba, 10]]);
    await leaveRoom(ola);
    await next(ala, kuba);
    await play([[ala, 10], [kuba, 10]]);
    expect(view(ala).tournament).toMatchObject({ extra: true, games: { length: 3 } });

    const [a, o, k] = await series(3, ["stoper", "stoper"]);
    await play([[o, 1], [a, 10], [k, 20]]);
    await leaveRoom(o);
    await next(a, k);
    await play([[a, 10], [k, 20]]);
    expect(view(a).tournament).toMatchObject({ extra: false, index: 2 });
    expect(view(a).scores).toEqual({ [a.sessionId]: 1 });
  });

  test("z dwóch osób jedna wychodzi: gra przepada, a seria dalej na nią czeka", async () => {
    const [ala, ola, kuba] = await series(3);
    await play([[ola, 1], [ala, 10], [kuba, 20]]);
    await leaveRoom(kuba);
    await next(ala, ola);
    // Ta gra zaczęła się we dwoje, więc nie trzyma w sobie osób, które wyszły.
    await leaveRoom(ola);
    expect(view(ala)).toMatchObject({ phase: "over", seats: [ala.sessionId], tournament: { index: 2 } });
    expect(table(ala)).toEqual({ Ala: 1 });
    const back = await rejoin(ala);
    expect(table(ala)).toEqual({ Ola: 2, Ala: 1 });
    await next(ala, back);
    await play([[ala, 1], [back, 10]]);
    // Remis 2:2 z jedną wygraną po każdej stronie: dogrywka.
    expect(table(ala)).toEqual({ Ola: 2, Ala: 2 });
    expect(view(ala).tournament!.extra).toBe(true);
  });

  test("Igrzyska: jedna osoba zostaje i seria się kończy, a powrót w przerwie ją ratuje", async () => {
    const [ala, ola, kuba] = await series(3, ["kapsle", "minigolf", "wyscig-kurczakow"], true);
    await leaveRoom(kuba);
    await leaveRoom(ola);
    expect(view(ala)).toMatchObject({ phase: "over", tournament: { index: 1 } });
    const back = await rejoin(ala);
    await tick(15_100);
    expect(view(ala)).toMatchObject({ phase: "playing", gameId: "minigolf", seats: [ala.sessionId, back.sessionId] });
    await leaveRoom(back);
    await tick(15_100);
    expect(view(ala)).toMatchObject({ phase: "lobby", tournament: { games: [], points: [] } });
    expect(inside(ala).away).toEqual([]);
  });

  test("Igrzyska: powrót w trakcie tej samej gry oddaje miejsce od razu", async () => {
    const [ala, ola, kuba] = await series(3, ["kapsle", "minigolf", "wyscig-kurczakow"], true);
    await leaveRoom(ola);
    const back = await rejoin(ala);
    expect(view(ala).seats).toEqual([ala.sessionId, back.sessionId, kuba.sessionId]);
    expect(inside(ala).away).toEqual([]);
  });

  test("miejsce w pokoju zajęła nowa osoba: ona ogląda, a powrót czeka na wolne miejsce", async () => {
    const [ala, ola, kuba] = await series(3);
    await play([[ola, 1], [ala, 10], [kuba, 20]]);
    await leaveRoom(ola);
    const guests: TestSeat[] = [];
    for (const nick of ["Inna", "Jan", "Iga", "Leo"]) guests.push(await rejoin(ala, nick));
    expect(view(ala).seats).toEqual([ala.sessionId, kuba.sessionId]);
    await expect(rejoin(ala)).rejects.toThrow();
    await leaveRoom(guests[0]);
    const back = await rejoin(ala);
    expect(view(back).seats).toEqual([ala.sessionId, kuba.sessionId, back.sessionId]);
    expect(table(back)).toEqual({ Ola: 2, Ala: 1, Kuba: 0 });
  });

  test("kto wrócił i czeka, a potem znów wychodzi albo traci token, dalej ma swoje punkty", async () => {
    const [ala, ola, kuba] = await series(3);
    await play([[ola, 1], [ala, 10], [kuba, 20]]);
    await leaveRoom(ola);
    await next(ala, kuba);
    await leaveRoom(await rejoin(ala));
    const waiting = await rejoin(ala);
    waiting.socket.drop();
    await tick(100);
    const back = await rejoin(ala);
    expect(inside(ala).away).toHaveLength(1);
    await play([[ala, 10], [kuba, 20]]);
    expect(view(ala).seats).toEqual([ala.sessionId, kuba.sessionId, back.sessionId]);
    expect(Object.values(table(ala)).sort()).toEqual([0, 2, 2]);
  });

  test("nikt nie wisi po „Do lobby”, „Przerwij grę” i po końcu serii", async () => {
    const [ala, ola, kuba] = await series(3);
    await play([[ola, 1], [ala, 10], [kuba, 20]]);
    await leaveRoom(ola);
    expect(inside(ala).away.map((p) => p.nick)).toEqual(["Ola"]);
    send(ala, "toLobby");
    await tick(100);
    expect(view(ala).phase).toBe("lobby");
    expect(inside(ala).away).toEqual([]);

    const [a, o, k] = await series(3);
    await leaveRoom(o);
    await play([[a, 10], [k, 20]]);
    await next(a, k);
    // Wrócona osoba czeka na kolejną grę, więc po przerwaniu serii siedzi w lobby jak pozostali.
    const back = await rejoin(a);
    send(a, "stopGame");
    await tick(100);
    expect(view(a)).toMatchObject({ phase: "lobby", seats: [a.sessionId, k.sessionId, back.sessionId] });
    expect(inside(a).away).toEqual([]);

    const [x, y, z] = await series(3, ["stoper"]);
    await leaveRoom(y);
    await play([[x, 10], [z, 20]]);
    expect(inside(x).away).toEqual([]);
    const late = await rejoin(x);
    expect(view(late).seats).toEqual([x.sessionId, z.sessionId]);
  });

  test("restart serwera pamięta osobę poza serią, a zapis bez tego pola dalej się odtwarza", async () => {
    const server = await import("./LobbyRoom.ts");
    for (const old of [false, true]) {
      const [ala, ola, kuba] = await series(3);
      await play([[ola, 1], [ala, 10], [kuba, 20]]);
      await leaveRoom(ola);
      const token = ala.client.reconnectionToken;
      server.saveRooms();
      if (old) {
        for (const { code, json } of stats.takeRooms(0)) {
          const { away: _, ...rest } = JSON.parse(json);
          stats.saveRoom(code, JSON.stringify(rest));
        }
      }
      (matchMaker.getLocalRoomById(ala.roomId) as InstanceType<typeof server.LobbyRoom>).onBeforeShutdown();
      await tick(1500);
      await server.restoreRooms();
      const a = await comeBack(ala, token);
      expect(view(a)).toMatchObject({ phase: "over", tournament: { index: 1 } });
      const back = await rejoin(a);
      expect(view(back).seats.includes(back.sessionId)).toBe(!old);
      if (!old) expect(table(back)).toEqual({ Ola: 2, Ala: 1, Kuba: 0 });
    }
  });
});

test("Anonimowe wyznania we dwoje: zwykły koniec z miejscami obecnych, nie walkower", async () => {
  const written = vi.spyOn(stats, "recordMatch");
  const [a, b, c] = await match(3, "anonimowe-wyznania");
  c.socket.drop(4000);
  await tick(100);
  expect(view(a)).toMatchObject({ phase: "over", game: { places: { [a.sessionId]: 1, [b.sessionId]: 1 } } });
  expect(view(a).game!.result!.ranking!.sort()).toEqual([a.sessionId, b.sessionId].sort());
  expect(written.mock.calls.at(-1)![0]).toMatchObject({ outcome: "completed" });
});

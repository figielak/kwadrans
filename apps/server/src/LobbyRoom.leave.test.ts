import { matchMaker } from "@colyseus/core";
import type { CzolkoView } from "@kwadrans/games";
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
async function match(n: number) {
  const seats = [await createRoom({ nick: NICKS[0] })];
  for (const nick of NICKS.slice(1, n)) seats.push(await joinRoom(seats[0].roomId, { nick }));
  send(seats[0], "pickGame", { gameId: "czolko" });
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

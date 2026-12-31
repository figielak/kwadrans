import { CloseCode, matchMaker } from "@colyseus/core";
import { afterEach, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { comeBack, createRoom, joinRoom, send, type TestSeat, view } from "./roomHarness.ts";

// Duży stół imprezy: ludzie siadają raz, a gry zmieniają się przy stole.
let server: typeof import("./LobbyRoom.ts");
beforeAll(async () => {
  vi.stubEnv("DB_PATH", ":memory:");
  try {
    server = await import("./LobbyRoom.ts");
  } finally {
    vi.unstubAllEnvs();
  }
  await matchMaker.setup();
  matchMaker.defineRoomType("lobby", server.LobbyRoom);
});
beforeEach(() => { vi.useFakeTimers(); });
const tick = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
afterEach(async () => {
  for (const closing of matchMaker.disconnectAll()) closing.catch(() => {});
  await tick(2000);
  server.stats.takeRooms(0);
  vi.useRealTimers();
});

let serial = 0;
async function open(n: number) {
  const prefix = "L" + ++serial;
  const nick = (i: number) => prefix + "x" + i;
  const key = (i: number) => "telefon-" + nick(i);
  const api = server.stats.impreza;
  const { party, code } = api.create({ name: "Sylwester", nick: nick(0), key: key(0) }, () => false);
  for (let i = 1; i < 17; i++) api.join(party, nick(i), key(i));
  const options = (i: number) => ({ nick: nick(i), party: code, partyKey: key(i) });
  const host = await createRoom({ ...options(0), large: true, maxClients: 30 });
  const seats = [host];
  for (let i = 1; i < n; i++) seats.push(await joinRoom(host.roomId, options(i)));
  const room = () => matchMaker.getLocalRoomById(host.roomId) as InstanceType<typeof server.LobbyRoom>;
  return { seats, host, options, room, join: (i: number) => joinRoom(host.roomId, options(i)), tables: () => server.partyTables(party) };
}
const ready = (seats: TestSeat[]) => { for (const seat of seats.slice(1)) send(seat, "ready", { ready: true }); };

test("stół czeka bez gry, ma piętnaście miejsc i kolorów i istnieje tylko na imprezie", async () => {
  await expect(createRoom({ nick: "A", large: true })).rejects.toThrow();
  const { host, join, tables } = await open(14);
  expect(view(host)).toMatchObject({ gameId: null, phase: "lobby", party: { large: true } });
  expect(tables()[0]).toMatchObject({ gameId: null, free: 1, large: true });
  await join(14);
  await expect(join(15)).rejects.toThrow();
  expect(new Set(view(host).players.map((p) => p.color)).size).toBe(15);
});

test("gospodarz wybiera tylko gry dużego stołu, a serie i małe gry odpadają", async () => {
  const { host, seats } = await open(5);
  for (const gameId of ["kapsle", "stoper"]) send(host, "pickGame", { gameId });
  send(host, "pickTournament", { length: 5 });
  send(host, "pickCup");
  send(host, "quickSeries");
  expect(view(host)).toMatchObject({ gameId: null, tournament: null, phase: "lobby" });
  send(seats[1], "wish", { id: "mafia" });
  expect(view(host).wishes).toEqual({ [seats[1].sessionId]: "mafia" });
  for (const gameId of ["tajniacy", "mafia", "pod-przykrywka", "czolko"]) {
    send(host, "pickGame", { gameId });
    expect(view(host)).toMatchObject({ gameId });
  }
  send(host, "pickGame", { gameId: null });
  expect(view(host).gameId).toBeNull();
});

test("przy zmianie gry grają wszyscy, dla których jest miejsce", async () => {
  const { host } = await open(12);
  send(host, "pickGame", { gameId: "tajniacy" });
  expect(view(host).seats).toHaveLength(10);
  send(host, "pickGame", { gameId: "mafia" });
  expect(view(host).seats).toHaveLength(12);
});

test("Czółko dla piętnastu osób rusza tylko jako „Kim jestem?” i nikt nie dostaje swojego hasła", async () => {
  const { host, seats } = await open(15);
  send(host, "pickGame", { gameId: "czolko" });
  expect(view(host)).toMatchObject({ gameId: "czolko", mode: "kim" });
  send(host, "pickMode", { mode: "dorosli" });
  expect(view(host).mode).toBe("kim");
  ready(seats);
  send(host, "start");
  expect(view(host)).toMatchObject({ phase: "playing" });
  expect(view(host).seats).toHaveLength(15);
  for (const seat of seats) {
    const { words } = (view(seat).game!.view as { kim: { words: Record<string, string | null> } }).kim;
    expect(Object.entries(words).filter(([, word]) => word === null).map(([id]) => id)).toEqual([seat.sessionId]);
  }
});

test("po partii „Inna gra” gospodarza prowadzi do wyboru z tymi samymi osobami; gość jej nie ma", async () => {
  const { host, seats, room, join } = await open(4);
  send(host, "pickGame", { gameId: "tajniacy" });
  ready(seats);
  send(host, "start");
  // Gospodarz wybiera także wtedy, gdy sam ogląda.
  room()["seats"] = seats.slice(1).map((s) => s.sessionId);
  expect(view(host).phase).toBe("playing");
  const late = await join(4);
  room()["phase"] = "over";
  send(seats[1], "otherGame");
  expect(room()["phase"]).toBe("over");
  send(host, "otherGame");
  expect(view(host)).toMatchObject({ phase: "lobby", gameId: null, vote: null });
  expect(view(host).players).toHaveLength(5);
  send(host, "pickGame", { gameId: "pod-przykrywka" });
  expect(view(host).seats).toContain(late.sessionId);
});

test("dopóki jeden duży stół czeka na ludzi, drugi się nie otwiera; w trakcie jego partii już tak", async () => {
  const { host, seats, options, tables } = await open(4);
  await expect(createRoom({ ...options(9), large: true })).rejects.toThrow("Duży stół już stoi");
  await expect(createRoom(options(9))).resolves.toBeTruthy();
  send(host, "pickGame", { gameId: "tajniacy" });
  ready(seats);
  send(host, "start");
  await createRoom({ ...options(10), large: true });
  expect(tables().filter((t) => t.large)).toHaveLength(2);
});

test("restart zachowuje stół, a zapis sprzed zmiany staje się dużym stołem", async () => {
  const { host, room } = await open(1);
  const restart = async (seat: TestSeat, before?: () => void) => {
    const token = seat.client.reconnectionToken;
    before?.();
    server.saveRooms();
    for (const closing of matchMaker.disconnectAll()) closing.catch(() => {});
    await tick(2000);
    expect(await server.restoreRooms()).toBe(1);
    const back = await comeBack(seat, token);
    await tick();
    return back;
  };
  const back = await restart(host);
  expect(view(back)).toMatchObject({ gameId: null, party: { large: true } });
  const old = await restart(back, () => {
    const { large: _, ...party } = room()["party"]!;
    Object.assign(room(), { party: { ...party, fixedGame: "mafia" }, gameId: "mafia" });
  });
  expect(view(old)).toMatchObject({ gameId: "mafia", party: { large: true } });
  expect(room().maxClients).toBe(15);
  old.socket.drop(CloseCode.CONSENTED);
});

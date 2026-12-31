import { CloseCode, matchMaker } from "@colyseus/core";
import { afterEach, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { comeBack, createRoom, joinRoom, send, type TestSeat, view } from "./roomHarness.ts";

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

async function open(n: number) {
  const host = await createRoom({ nick: "Gracz 0" });
  const join = (i: number) => joinRoom(host.roomId, { nick: `Gracz ${i}` });
  const seats = [host];
  for (let i = 1; i < n; i++) seats.push(await join(i));
  send(host, "pickGame", { gameId: "memory" });
  return { host, seats, join };
}
function start(seats: TestSeat[]) {
  for (const seat of seats.slice(1)) send(seat, "ready", { ready: true });
  send(seats[0], "start");
  expect(view(seats[0]).phase).toBe("playing");
}
const ids = (seats: TestSeat[]) => seats.map((s) => s.sessionId);

test("kto wyszedł i wrócił na ekran wyniku, po powrocie do lobby gra, a nie ogląda", async () => {
  const { host, seats, join } = await open(2);
  start(seats);
  seats[1].socket.drop(CloseCode.CONSENTED);
  await tick();
  expect(view(host).phase).toBe("over");
  const back = await join(1);
  expect(view(host).seats).toEqual(ids([host]));
  send(host, "toLobby");
  expect(view(host).seats).toEqual(ids([host, back]));
  start([host, back]);
});

test("kto dosiadł się w trakcie partii, gra po powrocie do lobby także po restarcie, a posadzony wśród oglądających dalej ogląda", async () => {
  const { host, seats, join } = await open(3);
  const benched = seats.pop()!;
  send(host, "toggleSeat", { id: benched.sessionId });
  start(seats);
  const late = await join(3);
  expect(view(late).seats).not.toContain(late.sessionId);
  const all = [...seats, benched, late];
  const tokens = all.map((s) => s.client.reconnectionToken);
  server.saveRooms();
  for (const closing of matchMaker.disconnectAll()) closing.catch(() => {});
  await tick(2000);
  expect(await server.restoreRooms()).toBe(1);
  const back: TestSeat[] = [];
  for (const [i, s] of all.entries()) back.push(await comeBack(s, tokens[i]));
  await tick();
  send(back[0], "stopGame");
  expect(view(back[0]).phase).toBe("lobby");
  expect(view(back[0]).seats).toEqual(ids([...seats, late]));
});

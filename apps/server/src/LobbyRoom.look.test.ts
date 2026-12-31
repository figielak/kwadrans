import { matchMaker } from "@colyseus/core";
import { defaultLook, type RoomView } from "@kwadrans/games";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { createRoom, joinRoom, send, type TestSeat, view } from "./roomHarness.ts";

// 45-02, 45-03: postać idzie z telefonem jak nick. Pokój ją tylko pokazuje, a impreza pamięta ją dla sali i TV.
let room: typeof import("./LobbyRoom.ts");
beforeAll(async () => {
  vi.stubEnv("DB_PATH", ":memory:");
  try {
    room = await import("./LobbyRoom.ts");
  } finally {
    vi.unstubAllEnvs();
  }
  await matchMaker.setup();
  matchMaker.defineRoomType("lobby", room.LobbyRoom);
});
beforeEach(() => void vi.useFakeTimers());
const tick = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
afterEach(async () => {
  for (const closing of matchMaker.disconnectAll()) closing.catch(() => {});
  await tick(2000);
  room.stats.takeRooms(0);
  vi.useRealTimers();
});

const HAT = "110130200";
const BEARD = "402131000";
const lookOf = (v: RoomView, nick: string) => v.players.find((p) => p.nick === nick)?.look;
const gomoku = (host: TestSeat, guest: TestSeat) => {
  send(host, "pickGame", { gameId: "piec-w-rzedzie" });
  send(guest, "ready", { ready: true });
  send(host, "start");
};

describe("postać w pokoju", () => {
  test("każdy widzi wybrane postacie, a kto nie wybrał albo przysłał śmieci, ma domyślną", async () => {
    const ala = await createRoom({ nick: "Ala", look: HAT });
    await joinRoom(ala.roomId, { nick: "Ola" });
    const ela = await joinRoom(ala.roomId, { nick: "Ela", look: { hat: "x".repeat(9000) } });
    for (const seat of [ala, ela]) {
      expect(lookOf(view(seat), "Ala")).toBe(HAT);
      expect(lookOf(view(seat), "Ola")).toBe(defaultLook("Ola"));
      expect(lookOf(view(seat), "Ela")).toBe(defaultLook("Ela"));
    }
  });
  test("zmienia się tylko własna i tylko poza partią", async () => {
    const ala = await createRoom({ nick: "Ala", look: HAT });
    const ola = await joinRoom(ala.roomId, { nick: "Ola", look: HAT });
    send(ola, "pickLook", { look: BEARD });
    expect([lookOf(view(ala), "Ala"), lookOf(view(ala), "Ola")]).toEqual([HAT, BEARD]);
    send(ola, "pickLook", { look: "zły" });
    expect(lookOf(view(ala), "Ola")).toBe(BEARD);
    gomoku(ala, ola);
    expect(view(ala).phase).toBe("playing");
    send(ola, "pickLook", { look: HAT });
    await tick(1100);
    expect(lookOf(view(ala), "Ola")).toBe(BEARD);
  });
  test("powrót kodem: nowa sesja przynosi swoją postać, a bez wyboru zostaje poprzednia", async () => {
    const ala = await createRoom({ nick: "Ala" });
    let ola = await joinRoom(ala.roomId, { nick: "Ola", look: HAT });
    ola.socket.drop();
    await tick(100);
    ola = await joinRoom(ala.roomId, { nick: "Ola" });
    expect(lookOf(view(ola), "Ola")).toBe(HAT);
    ola.socket.drop();
    await tick(100);
    ola = await joinRoom(ala.roomId, { nick: "Ola", look: BEARD });
    expect(lookOf(view(ola), "Ola")).toBe(BEARD);
    expect(view(ola).players).toHaveLength(2);
  });
  test("restart zachowuje postać, a pokój zapisany przed fazą 45 dostaje domyślne", async () => {
    const rooms = [await createRoom({ nick: "Ala", look: HAT }), await createRoom({ nick: "Ela", look: HAT })];
    room.saveRooms();
    const rows = room.stats.takeRooms(0).map(({ code, json }) => {
      const saved = JSON.parse(json);
      if (code === rooms[1].roomId) for (const p of saved.players) delete p.look;
      return { code, json: JSON.stringify(saved) };
    });
    for (const seat of rooms) matchMaker.getLocalRoomById(seat.roomId).onBeforeShutdown();
    await tick(1500);
    for (const { code, json } of rows) room.stats.saveRoom(code, json);
    await room.restoreRooms();
    for (const [seat, nick, look] of [[rooms[0], "Ala", HAT], [rooms[1], "Ela", defaultLook("Ela")]] as const) {
      const back = await joinRoom(seat.roomId, { nick });
      expect(lookOf(view(back), nick)).toBe(look);
    }
  });
});

describe("postać przy stole imprezy", () => {
  test("stół bierze postać z imprezy, a zmiana przy stole trafia na salę", async () => {
    const { impreza } = room.stats;
    const { party, code } = impreza.create({ nick: "Ala", name: "", key: "klucz-Ala" }, () => false);
    const id = impreza.member(party, "klucz-Ala")!.id;
    impreza.setLook(party, id, HAT);
    const ala = await createRoom({ nick: "Ala", party: code, partyKey: "klucz-Ala", look: BEARD });
    expect(lookOf(view(ala), "Ala")).toBe(HAT);
    send(ala, "pickLook", { look: BEARD });
    expect(lookOf(view(ala), "Ala")).toBe(BEARD);
    expect(impreza.looks(party)[id]).toBe(BEARD);
  });
});

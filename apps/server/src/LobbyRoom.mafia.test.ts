import { CloseCode, matchMaker } from "@colyseus/core";
import { GAMES, mafia, type MafiaView, PLAYER_COLORS } from "@kwadrans/games";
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
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const fixedGame = "mafia";
let serial = 0;
async function open(n: number) {
  const prefix = "M" + ++serial;
  const nick = (i: number) => prefix + "x" + i;
  const key = (i: number) => "telefon-" + nick(i);
  const api = server.stats.impreza;
  const { party, code } = api.create({ name: "Urodziny", nick: nick(0), key: key(0) }, () => false);
  for (let i = 1; i < 17; i++) api.join(party, nick(i), key(i));
  const options = (i: number) => ({ nick: nick(i), party: code, partyKey: key(i) });
  const host = await createRoom({ ...options(0), fixedGame, maxClients: 30 });
  const join = (i: number) => joinRoom(host.roomId, options(i));
  const seats = [host];
  for (let i = 1; i < n; i++) seats.push(await join(i));
  const room = () => matchMaker.getLocalRoomById(host.roomId) as InstanceType<typeof server.LobbyRoom>;
  return { seats, host, join, options, nick, key, party, room, tables: () => server.partyTables(party), standings: () => api.standings(party) };
}
async function restart(seats: TestSeat[]) {
  const tokens = seats.map((s) => s.client.reconnectionToken);
  server.saveRooms();
  for (const closing of matchMaker.disconnectAll()) closing.catch(() => {});
  await tick(2000);
  expect(await server.restoreRooms()).toBe(1);
  const back: TestSeat[] = [];
  for (const [i, s] of seats.entries()) back.push(await comeBack(s, tokens[i]));
  await tick();
  return back;
}
const state = (s: TestSeat) => view(s).game!.view as MafiaView;
const move = (s: TestSeat, data: object) => send(s, "move", { nonce: state(s).nonce, rev: state(s).rev, ...data });
function start(seats: TestSeat[]) {
  for (const seat of seats.slice(1)) send(seat, "ready", { ready: true });
  send(seats[0], "start");
}
const waiting = (seats: TestSeat[]) => seats.filter((s) => view(s).game!.waitingFor.includes(s.sessionId));
const everyone = (seats: TestSeat[], data: (s: TestSeat) => object) => { for (const s of waiting(seats)) move(s, data(s)); };
const ready = () => ({ type: "ready" });
const seatOf = (seats: TestSeat[], id: string) => seats.find((s) => s.sessionId === id)!;
const by = (seats: TestSeat[], role: string) => seats.filter((s) => state(s).role === role);
/** Kogo wolno wskazać w nocy każdej roli, a przy okazji nikt nie odpada: lekarz chroni wspólny cel mafii. */
function quietNight(seats: TestSeat[], victim: string) {
  everyone(seats, (s) => {
    const { alive, role } = state(s);
    return { type: "pick", target: role === "mafia" || role === "doctor" ? victim : alive.find((id) => id !== s.sessionId)! };
  });
}
function lynch(seats: TestSeat[], target: string) {
  everyone(seats, ready);
  everyone(seats, (s) => ({ type: "pick", target: s.sessionId === target ? state(s).alive.find((id) => id !== target)! : target }));
}

test("stół Mafii ma piętnaście miejsc i kolorów, wymaga imprezy, siedmiu osób i nie zmienia gry", async () => {
  await expect(createRoom({ nick: "A", fixedGame })).rejects.toThrow();
  const { host, seats, join, tables, options } = await open(6);
  for (const wrong of ["kapsle", "nie-ma", 7, null]) await expect(createRoom({ ...options(16), fixedGame: wrong })).rejects.toThrow();
  start(seats);
  expect(view(host).phase).toBe("lobby");
  for (let i = 6; i < 14; i++) seats.push(await join(i));
  expect(tables()[0]).toMatchObject({ gameId: fixedGame, free: 1 });
  const last = await Promise.allSettled([join(14), join(15)]);
  expect(last.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  expect(new Set(view(host).players.map((p) => p.color)).size).toBe(15);
  for (const [type, data] of [["pickGame", { gameId: "tajniacy" }], ["pickGame", { gameId: null }], ["pickTournament", { length: 5 }], ["pickCup"], ["quickSeries"]] as const) send(host, type, data);
  expect(view(host)).toMatchObject({ gameId: fixedGame, tournament: null, phase: "lobby" });
  expect(view(host).seats).toHaveLength(15);
});

test("Mafii nie da się wybrać ani życzyć w zwykłym pokoju, przy zwykłym stole i przy stole Tajniaków", async () => {
  const { options } = await open(1);
  const room = await createRoom({ nick: "Zwykły" });
  const guest = await joinRoom(room.roomId, { nick: "Gość" });
  const table = await createRoom(options(1));
  const large = await createRoom({ ...options(2), fixedGame: "tajniacy" });
  for (const s of [room, table, large]) send(s, "pickGame", { gameId: fixedGame });
  send(guest, "wish", { id: fixedGame });
  expect([view(room).gameId, view(table).gameId, view(large).gameId]).toEqual([null, null, "tajniacy"]);
  expect(view(guest).wishes).toEqual({});
  expect(view(room).players.every((p) => (PLAYER_COLORS as readonly string[]).includes(p.color))).toBe(true);
  await expect(createRoom({ nick: "Sam", solo: fixedGame }).then((s) => view(s).solo)).resolves.toBe(false);
});

const PUBLIC = ["alive", "day", "done", "gone", "log", "nonce", "phase", "players", "plays", "rev", "tied", "won"];

test("każdy telefon dostaje tylko własną rolę, widz żadnej, a cudze role niczego u niego nie zmieniają", async () => {
  const { seats, host, join, room, tables } = await open(9);
  start(seats);
  const watcher = await join(9);
  const hidden = () => {
    const match = room()["match"]!;
    const real = match.state as { roles: Record<string, string> };
    const me = by(seats, "citizen")[0];
    const before = [me, watcher].map((s) => JSON.stringify({ ...room()["viewFor"](s.sessionId).game, msLeft: 0 }));
    const others = Object.keys(real.roles).filter((id) => id !== me.sessionId);
    match.state = { ...real, roles: { ...real.roles, ...Object.fromEntries(others.map((id, i) => [id, real.roles[others[(i + 1) % others.length]]])) } };
    expect([me, watcher].map((s) => JSON.stringify({ ...room()["viewFor"](s.sessionId).game, msLeft: 0 }))).toEqual(before);
    match.state = real;
  };
  hidden();
  everyone(seats, ready);
  hidden();
  const roles = Object.fromEntries(seats.map((s) => [s.sessionId, state(s).role!]));
  quietNight(seats, by(seats, "doctor")[0].sessionId);
  expect(state(host).log.at(-1)).toEqual({ type: "night", day: 1, out: null });
  await tick(1100);
  for (const boss of by(seats, "mafia")) {
    lynch(seats, boss.sessionId);
    if (view(host).phase === "over") break;
    hidden();
    await tick(1100);
    everyone(seats, ready);
    everyone(seats, (s) => ({ type: "pick", target: state(s).alive.find((id) => GAMES.mafia.validateMove(room()["match"]!.state, s.sessionId, { type: "pick", target: id, nonce: state(s).nonce, rev: state(s).rev }))! }));
    await tick(1100);
  }
  expect(view(host).phase).toBe("over");
  expect(JSON.stringify(tables())).not.toMatch(/roles|detective|doctor/);
  for (const seat of seats) {
    for (const { game } of seat.views) {
      if (!game) continue;
      const seen = game.view as MafiaView;
      expect(seen.role).toBe(roles[seat.sessionId]);
      if (seen.phase !== "over") expect(seen).not.toHaveProperty("roles");
      if (seen.role === "citizen" && seen.phase !== "over") expect(Object.keys(seen).sort()).toEqual([...PUBLIC, "card", "known", "role"].sort());
    }
    expect(state(seat).roles).toEqual(roles);
  }
  for (const { game } of watcher.views) if (game) expect(Object.keys(game.view as object).sort()).toEqual(PUBLIC);
});

test("restart w połowie nocy oddaje role, zachowuje wybory i czas, a wygaśnięcie kończy jedną fazę", async () => {
  const { seats, host } = await open(8);
  start(seats);
  everyone(seats, ready);
  const roles = seats.map((s) => state(s).role);
  const victim = by(seats, "citizen")[0].sessionId;
  for (const s of by(seats, "mafia")) move(s, { type: "pick", target: victim });
  expect(view(host).game!.waitingFor).toHaveLength(6);
  await tick(10_000);
  const back = await restart(seats);
  expect(back.map((s) => state(s).role)).toEqual(roles);
  expect(view(back[0]).game!.waitingFor).toHaveLength(6);
  const left = view(back[0]).game!.msLeft!;
  expect(left).toBeLessThanOrEqual(20_000);
  await tick(left + 100);
  expect(state(back[0])).toMatchObject({ phase: "day", day: 1, log: [{ type: "night", day: 1, out: victim }] });
  expect(view(back[0]).game!.msLeft!).toBeGreaterThan(120_000);
  const dead = seatOf(back, victim);
  move(dead, { type: "ready" });
  expect(state(dead).done).toEqual([]);
});

test("wygrana miasta liczy się raz każdemu z miasta, a rewanż rozdaje role od nowa", async () => {
  const { seats, host, standings, nick } = await open(7);
  const record = vi.spyOn(server.stats, "recordMatch");
  start(seats);
  everyone(seats, ready);
  const town = seats.filter((s) => state(s).role !== "mafia");
  for (const boss of by(seats, "mafia")) {
    // Nikt nie wskazuje w nocy, mija sam czas.
    await tick(30_100);
    lynch(seats, boss.sessionId);
    await tick(1100);
    if (view(host).phase === "playing") everyone(seats, ready);
  }
  expect(view(host).phase).toBe("over");
  expect(view(host).game!.result!.winners!.sort()).toEqual(town.map((s) => s.sessionId).sort());
  expect(record).toHaveBeenCalledTimes(1);
  for (const [i, seat] of seats.entries()) {
    const won = town.includes(seat);
    expect(view(seat).game!.places![seat.sessionId]).toBe(won ? 1 : 6);
    expect(view(seat).party?.mine?.gained).toBe(won ? 4 : 1);
    expect(server.stats.history(nick(i).toLowerCase())[0].won).toBe(won);
  }
  const table = standings();
  const back = await restart(seats);
  expect(standings()).toEqual(table);
  const nonce = state(back[0]).nonce;
  await tick(1100);
  for (const s of back) send(s, "rematch");
  expect(state(back[0]).nonce).not.toBe(nonce);
  for (const s of back) {
    expect(state(s)).toMatchObject({ phase: "deal", log: [] });
    expect(state(s)).not.toHaveProperty("roles");
  }
});

test("po wyjściu wraca się do tej samej roli, ale nie z telefonu, który przejął zwolniony nick", async () => {
  const { seats, join, nick, party, room, options } = await open(8);
  start(seats);
  everyone(seats, ready);
  const role = state(seats[3]).role;
  seats[3].socket.drop(CloseCode.CONSENTED);
  await tick();
  expect(state(seats[0]).gone).toEqual([seats[3].sessionId]);
  const back = await join(3);
  expect(state(back)).toMatchObject({ role, gone: [] });

  const api = server.stats.impreza;
  const member = api.members(party).find((m) => m.nick === nick(3))!.id;
  const admin = api.members(party).find((m) => m.nick === nick(0))!.id;
  expect(api.admin(party, admin, { type: "release", member }, Date.now())).toBeFalsy();
  server.unseatMember(party, member);
  await tick();
  api.join(party, nick(3), "inny-telefon-xxxx");
  const thief = await joinRoom(seats[0].roomId, { ...options(3), partyKey: "inny-telefon-xxxx" });
  expect(view(thief).seats).not.toContain(thief.sessionId);
  expect(Object.keys(state(thief)).sort()).toEqual(PUBLIC);
  expect(room()["match"]!.state).toMatchObject({ alive: expect.any(Array) });
});

test("limity są z zasad gry", () => expect([mafia.minPlayers, mafia.maxPlayers]).toEqual([7, 15]));

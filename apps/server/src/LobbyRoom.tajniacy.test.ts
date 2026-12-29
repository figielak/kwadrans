import { CloseCode, matchMaker } from "@colyseus/core";
import { type TajniacyView } from "@kwadrans/games";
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

const fixedGame = "tajniacy";
let serial = 0;
async function open(n: number, kind: "room" | "party" | "large" = "room") {
  const prefix = "G" + ++serial;
  const nick = (i: number) => prefix + "x" + i;
  const key = (i: number) => "telefon-" + nick(i);
  const api = server.stats.impreza;
  const { party, code } = api.create({ name: "Urodziny", nick: nick(0), key: key(0) }, () => false);
  for (let i = 1; i < 12; i++) api.join(party, nick(i), key(i));
  const options = (i: number) => kind === "room" ? { nick: nick(i) } : { nick: nick(i), party: code, partyKey: key(i) };
  const host = await createRoom({ ...options(0), ...(kind === "large" && { fixedGame }), maxClients: 30 });
  const join = (i: number) => joinRoom(host.roomId, options(i));
  const seats = [host];
  for (let i = 1; i < n; i++) seats.push(await join(i));
  if (kind !== "large") send(host, "pickGame", { gameId: fixedGame });
  return { seats, host, join, options, nick, party, tables: () => server.partyTables(party), standings: () => api.standings(party) };
}
async function restart(seats: TestSeat[]) {
  const tokens = seats.map(s => s.client.reconnectionToken);
  server.saveRooms();
  for (const closing of matchMaker.disconnectAll()) closing.catch(() => {});
  await tick(2000);
  expect(await server.restoreRooms()).toBe(1);
  const back = [];
  for (const [i, s] of seats.entries()) back.push(await comeBack(s, tokens[i]));
  await tick();
  return back;
}
const state = (s: TestSeat) => view(s).game!.view as TajniacyView;
const move = (s: TestSeat, type: string, extra = {}) => send(s, "move", { nonce: state(s).nonce, rev: state(s).rev, type, ...extra });
function start(seats: TestSeat[]) {
  for (const seat of seats.slice(1)) send(seat, "ready", { ready: true });
  send(seats[0], "start");
  expect(view(seats[0]).phase).toBe("playing");
}
async function deal(seats: TestSeat[]) {
  await tick(1050);
  move(seats[0], "captain");
  move(seats[1], "captain");
  for (const seat of seats) move(seat, "ready");
  expect(state(seats[0]).phase).toBe("clue");
}
// Przy rewanżu pokój przesuwa miejsca. Telefon wybieramy po aktualnej roli.
const acting = (seats: TestSeat[]) => seats.find(s => view(s).game!.waitingFor.includes(s.sessionId))!;
const clue = (seats: TestSeat[]) => move(acting(seats), "clue", { word: "skojarzenie", count: 1 });

test.each(["room", "party"] as const)("%s zachowuje sześć miejsc przed i po restarcie", async kind => {
  const { host, seats, join } = await open(6, kind);
  expect(view(host).seats).toHaveLength(6);
  await expect(join(6)).rejects.toThrow();
  await restart(seats);
  await expect(join(6)).rejects.toThrow();
});
test("duży stół wymaga imprezy, obsługuje dziesięć kolorów, blokuje zmianę gry i serie", async () => {
  await expect(createRoom({ nick: "A", fixedGame })).rejects.toThrow();
  const { host, join, tables, options } = await open(9, "large");
  await expect(createRoom({ ...options(10), fixedGame: "kapsle" })).rejects.toThrow();
  await expect(joinRoom(host.roomId, { nick: "X" })).rejects.toThrow();
  expect(tables()[0].free).toBe(1);
  const joins = await Promise.allSettled([join(9), join(10)]);
  expect(joins.filter(r => r.status === "fulfilled")).toHaveLength(1);
  expect(view(host).party?.fixedGame).toBe(fixedGame);
  const colors = view(host).players.map(p => p.color);
  expect(new Set(colors).size).toBe(10);
  expect(colors.every(Boolean)).toBe(true);
  send(host, "pickColor", { color: colors[8] });
  expect(view(host).players[0].color).toBe(colors[0]);
  send(host, "pickGame", { gameId: null });
  send(host, "pickGame", { gameId: "stoper" });
  send(host, "pickTournament", { length: 5 });
  send(host, "pickCup");
  send(host, "quickSeries");
  expect(view(host)).toMatchObject({ gameId: fixedGame, tournament: null, phase: "lobby" });
  expect(view(host).seats).toHaveLength(10);
  expect(tables()[0].free).toBe(0);
});
test("tylko szefowie widzą klucz, strzał rozstrzyga raz, po restarcie trwa ta sama decyzja", async () => {
  const { seats, host, join, tables } = await open(6);
  send(host, "toggleSeat", { id: seats[5].sessionId });
  start(seats.slice(0, 5));
  await deal(seats.slice(0, 5));
  const key = state(host).key!;
  expect(state(seats[1]).key).toEqual(key);
  for (const seat of seats.slice(2)) {
    expect(state(seat)).not.toHaveProperty("key");
    expect(state(seat).words).toEqual(state(host).words);
  }
  expect(tables()).toEqual([]);
  clue(seats);
  const g = state(host);
  const stale = { nonce: g.nonce, rev: g.rev, type: "guess", index: key.indexOf("assassin") };
  move(acting(seats), "guess", { index: key.indexOf(g.active) });
  send(acting(seats), "move", stale);
  expect(state(host).guessesLeft).toBe(1);
  const back = await restart(seats);
  expect(state(back[0]).key).toEqual(key);
  expect(state(back[2])).not.toHaveProperty("key");
  expect(state(back[5])).toEqual(state(back[2]));
  expect(state(back[2]).guessesLeft).toBe(1);
  await expect(join(6)).rejects.toThrow();
  move(acting(back), "pass");
  expect(state(back[0]).active).not.toBe(g.active);
});
test("brak składu i cztery puste tury nie zapisują wyniku, jedno wygaśnięcie nie zużywa następnej tury", async () => {
  const { seats, host, standings, nick } = await open(6,"party");
  start(seats);
  await tick(121000);
  expect(view(host).phase).toBe("lobby");
  start(seats);
  await deal(seats);
  clue(seats);
  await tick(61000);
  expect(state(host).idle).toBe(1);
  await tick(271000);
  expect(view(host).phase).toBe("lobby");
  expect(standings().every(p => !p.points)).toBe(true);
  expect(server.stats.history(nick(0).toLowerCase()).map(m => m.outcome)).toEqual(["stopped","stopped"]);
});
test("5 na 5: pięć wygranych w jednej partii, limit powtórek i brak duplikatu po restarcie", async () => {
  const { seats, host, standings, tables, join, nick } = await open(10, "large");
  const record = vi.spyOn(server.stats, "recordMatch");
  start(seats);
  for (let round = 0; round < 3; round++) {
    if (round) for (const seat of seats) send(seat, "rematch");
    await deal(seats);
    const s = state(host);
    expect(JSON.stringify(tables())).not.toContain(s.words[0]);
    clue(seats);
    move(acting(seats), "guess", { index: s.key!.indexOf("assassin") });
    expect(view(host).phase).toBe("over");
    expect(record).toHaveBeenCalledTimes(round+1);
    expect(record.mock.calls[round][0].players.filter(p => p.won)).toHaveLength(5);
    const winners = view(host).game!.result!.winners!;
    expect(winners).toHaveLength(5);
    for (const [i, seat] of seats.entries()) {
      const won = winners.includes(seat.sessionId);
      expect(view(seat).party?.mine?.gained).toBe(won && round < 2 ? 4 : 1);
      expect(server.stats.history(nick(i).toLowerCase())[0].won).toBe(won);
      expect(view(seat).game!.places![seat.sessionId]).toBe(won ? 1 : 6);
      if (!round) {
        expect(view(seat).scores[seat.sessionId] ?? 0).toBe(Number(won));
        expect(view(seat).evening.table.find(row => row.nick === nick(i))?.points).toBe(won ? 5 : 0);
        expect(server.stats.ranking().tajniacy.find(row => row.nick === nick(i))).toMatchObject({ played: 1, wins: Number(won) });
      }
    }
    send(host,"otherGame");
    expect(view(host).vote).toBeNull();
  }
  const scores = standings();
  const back = await restart(seats);
  expect(standings()).toEqual(scores);
  expect(view(back[0]).players).toHaveLength(10);
  await expect(join(10)).rejects.toThrow();
  back[0].socket.drop(CloseCode.CONSENTED);
  await tick();
  expect(tables()[0].free).toBe(1);
  expect(view(await join(10)).players).toHaveLength(10);
  expect(view(back[1]).hostId).toBe(back[1].sessionId);
});
test.each(["room","party"] as const)("wyjście szefa i powrót na to samo miejsce w %s", async kind => {
  const { seats, host, join } = await open(4,kind);
  start(seats);
  await deal(seats);
  const key = state(host).key!;
  seats[1].socket.drop(CloseCode.CONSENTED);
  await tick();
  expect(state(await join(5))).not.toHaveProperty("key");
  const back = await join(1);
  expect(view(back).seats[1]).toBe(back.sessionId);
  expect(state(back).key).toEqual(key);
  expect(state(back).captains.blue).toBe(back.sessionId);
});

test("pełny stół i późny widz nie dostają klucza, role w rewanżu są nadawane od nowa", async () => {
  const { host, seats, join } = await open(4, "large");
  start(seats);
  await deal(seats);
  const spectator = await join(4);
  expect(state(spectator)).toEqual(state(seats[2]));
  const room = matchMaker.getLocalRoomById(host.roomId) as InstanceType<typeof server.LobbyRoom>;
  const publicState = () => room["viewFor"]("kibic").game!.view;
  for (let i = 5; i < 10; i++) await join(i);
  expect(publicState()).toEqual(state(spectator));
  move(acting(seats), "timeout");
  expect(state(host).phase).toBe("clue");
  clue(seats);
  expect(publicState()).toEqual(state(spectator));
  const key = state(host).key!;
  move(acting(seats), "guess", { index: key.indexOf("assassin") });
  expect(state(spectator)).not.toHaveProperty("key");
  await tick(1200);
  for (const s of seats) send(s, "rematch");
  for (const s of seats) expect(state(s)).not.toHaveProperty("key");
  for (const s of seats.slice(2)) move(s, "captain");
  for (const s of seats) move(s, "ready");
  expect(state(seats[2]).key).toHaveLength(25);
  for (const s of [host, seats[1], spectator]) expect(state(s)).not.toHaveProperty("key");
  send(host, "stopGame");
  expect(view(host).game).toBeNull();
});

test("przywrócenie po wyjściu, restarcie i zajęciu koloru nie rozdaje klucza na nowo", async () => {
  const { seats, join } = await open(4, "party");
  start(seats);
  await deal(seats);
  const key = state(seats[1]).key;
  seats[1].socket.drop(CloseCode.CONSENTED);
  await tick();
  const watcher = await join(5);
  const back = await restart([seats[0], seats[2], seats[3], watcher]);
  const returned = await join(1);
  expect(state(returned).key).toEqual(key);
  expect(state(back[3])).not.toHaveProperty("key");
  expect(new Set(view(returned).players.map(p => p.color)).size).toBe(5);
  expect(view(returned).seats[1]).toBe(returned.sessionId);
});

/** Wszystko, co wolno wiedzieć agentowi i widzowi. Nowe pole stanu ma najpierw trafić na tę listę. */
const PUBLIC = ["active", "captains", "first", "gone", "guessesLeft", "history", "idle", "nonce", "phase", "players", "ready", "remaining", "rev", "revealed", "teams", "won", "words"];

test("w całej partii agent i widz dostają tylko pola z listy, a ukryty układ nic u nich nie zmienia", async () => {
  const { seats, host, join } = await open(5, "large");
  start(seats);
  const spectator = await join(5);
  await deal(seats);
  const room = matchMaker.getLocalRoomById(host.roomId) as InstanceType<typeof server.LobbyRoom>;
  const blind = [...seats.slice(2), spectator];
  const samePublicView = () => {
    const match = room["match"]!;
    const real = match.state as { key: string[]; revealed: unknown[] };
    const before = blind.map(s => room["viewFor"](s.sessionId));
    const hidden = real.key.filter((_, i) => !real.revealed[i]).reverse();
    match.state = { ...real, key: real.key.map((card, i) => real.revealed[i] ? card : hidden.shift()!) };
    expect(room["viewFor"](host.sessionId).game!.view).not.toEqual(state(host));
    expect(blind.map(s => room["viewFor"](s.sessionId))).toEqual(before);
    match.state = real;
  };
  samePublicView();
  clue(seats);
  samePublicView();
  const { key, active } = state(host);
  move(acting(seats), "guess", { index: key!.indexOf(active) });
  samePublicView();
  move(acting(seats), "guess", { index: key!.indexOf("assassin") });
  expect(view(host).phase).toBe("over");
  samePublicView();
  const phases = new Set<string>();
  for (const seat of blind) for (const message of seat.views) {
    if (!message.game) continue;
    const seen = message.game.view as TajniacyView;
    phases.add(seen.phase);
    expect(Object.keys(seen).sort()).toEqual(PUBLIC);
  }
  expect([...phases].sort()).toEqual(["clue", "guess", "over", "teams"]);
});

test("dwa telefony strzelają naraz: liczy się pierwszy, a zegar po restarcie idzie od tego samego miejsca", async () => {
  const { seats, host } = await open(6);
  start(seats);
  await deal(seats);
  move(acting(seats), "clue", { word: "skojarzenie", count: 3 });
  const { key, active, nonce, rev } = state(host);
  const own = key!.flatMap((card, i) => card === active ? [i] : []);
  const agents = seats.filter(s => view(s).game!.waitingFor.includes(s.sessionId));
  expect(agents).toHaveLength(2);
  for (const [i, agent] of agents.entries()) send(agent, "move", { nonce, rev, type: "guess", index: own[i] });
  expect(state(host).history.at(-1)!.picks).toEqual([own[0]]);
  expect(state(host).guessesLeft).toBe(3);
  const rival = seats.find(s => state(s).teams[s.sessionId] !== active)!;
  move(rival, "guess", { index: own[1] });
  move(agents[0], "timeout");
  expect(state(host).guessesLeft).toBe(3);

  await tick(20_000);
  const back = await restart(seats);
  const left = view(back[0]).game!.msLeft!;
  expect(left).toBeGreaterThan(30_000);
  expect(left).toBeLessThanOrEqual(40_000);
  expect(state(back[0])).toMatchObject({ phase: "guess", active, guessesLeft: 3 });
  await tick(left + 1000);
  expect(state(back[0])).toMatchObject({ phase: "clue", idle: 0 });
  expect(state(back[0]).active).not.toBe(active);
});

import { CloseCode, matchMaker } from "@colyseus/core";
import { type PodPrzykrywkaView } from "@kwadrans/games";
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

const gameId = "pod-przykrywka";
type Secret = { roles: Record<string, string>; words: { majority: string; agent: string } };
let serial = 0;
async function open(n: number, mode?: string) {
  const prefix = "P" + ++serial;
  const nick = (i: number) => prefix + "x" + i;
  const key = (i: number) => "telefon-" + nick(i);
  const api = server.stats.impreza;
  const { party, code } = api.create({ name: "Urodziny", nick: nick(0), key: key(0) }, () => false);
  for (let i = 1; i < 17; i++) api.join(party, nick(i), key(i));
  const options = (i: number) => ({ nick: nick(i), party: code, partyKey: key(i) });
  const host = await createRoom({ ...options(0), large: true, maxClients: 30 });
  send(host, "pickGame", { gameId });
  const join = (i: number) => joinRoom(host.roomId, options(i));
  const seats = [host];
  for (let i = 1; i < n; i++) seats.push(await join(i));
  if (mode) send(host, "pickMode", { mode });
  const room = () => matchMaker.getLocalRoomById(host.roomId) as InstanceType<typeof server.LobbyRoom>;
  const secret = () => room()["match"]!.state as Secret;
  return { seats, host, join, options, nick, room, secret, tables: () => server.partyTables(party), standings: () => api.standings(party) };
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
const state = (s: TestSeat) => view(s).game!.view as PodPrzykrywkaView;
const move = (s: TestSeat, data: object) => send(s, "move", { nonce: state(s).nonce, rev: state(s).rev, ...data });
function start(seats: TestSeat[]) {
  for (const seat of seats.slice(1)) send(seat, "ready", { ready: true });
  send(seats[0], "start");
}
const waiting = (seats: TestSeat[]) => seats.filter((s) => view(s).game!.waitingFor.includes(s.sessionId));
const everyone = (seats: TestSeat[], data: (s: TestSeat) => object) => { for (const s of waiting(seats)) move(s, data(s)); };
const ready = () => ({ type: "ready" });
/** Od początku partii albo werdyktu do głosowania. Pauzy mieszczą się w limicie 10 wiadomości na sekundę. */
async function toVote(seats: TestSeat[]) {
  if (state(seats[0]).phase !== "clues") everyone(seats, ready);
  while (state(seats[0]).phase === "clues") everyone(seats, ready);
  expect(state(seats[0]).phase).toBe("talk");
  everyone(seats, ready);
  await tick(1100);
}
async function voteOut(seats: TestSeat[], target: string) {
  await toVote(seats);
  everyone(seats, (s) => ({ type: "pick", target: s.sessionId === target ? state(s).alive.find((id) => id !== target)! : target }));
  await tick(1100);
}

test("przy dużym stole gra piętnaście osób, każda w swoim kolorze, a minimum to cztery", async () => {
  const { host, seats, join, tables } = await open(3);
  start(seats);
  expect(view(host).phase).toBe("lobby");
  for (let i = 3; i < 15; i++) seats.push(await join(i));
  await expect(join(15)).rejects.toThrow();
  expect(new Set(view(host).players.map((p) => p.color)).size).toBe(15);
  expect(tables()[0]).toMatchObject({ gameId, free: 0 });
  expect(view(host)).toMatchObject({ gameId, tournament: null, phase: "lobby", mode: "klasyczny" });
});

test("nie da się jej wybrać ani życzyć w zwykłym pokoju ani przy zwykłym stole", async () => {
  const { options } = await open(1);
  const room = await createRoom({ nick: "Zwykły" });
  const guest = await joinRoom(room.roomId, { nick: "Gość" });
  const table = await createRoom(options(1));
  for (const s of [room, table]) send(s, "pickGame", { gameId });
  send(guest, "wish", { id: gameId });
  expect([view(room).gameId, view(table).gameId]).toEqual([null, null]);
  expect(view(guest).wishes).toEqual({});
});

const PUBLIC = ["agents", "alive", "at", "aware", "blank", "done", "gone", "log", "nonce", "order", "phase", "players", "rev", "round", "tied", "won"];

test.each([["pusty", "blank"], ["swiadomy", "agent"]])("tryb %s: przez całą partię żaden telefon, widz ani sala nie dostają cudzych słów, ról i strzałów", async (mode, shooter) => {
  const { seats, host, join, secret, tables } = await open(9, mode);
  start(seats);
  const watcher = await join(9);
  const { roles, words } = secret();
  const by = (role: string) => seats.filter((s) => roles[s.sessionId] === role);
  expect([by("agent").length, by("blank").length, state(host).blank, state(host).aware]).toEqual(mode === "pusty" ? [1, 1, true, false] : [2, 0, false, true]);
  const [first, last] = [by(shooter)[0], by("agent").at(-1)!];
  await voteOut(seats, by("majority")[0].sessionId);
  await voteOut(seats, first.sessionId);
  expect(state(host).phase).toBe("guess");
  move(first, { type: "guess", word: words.agent });
  expect(state(host).phase).toBe("verdict");
  await tick(1100);
  expect(JSON.stringify(tables())).not.toMatch(new RegExp(`roles|word|${words.majority}|${words.agent}`));
  await voteOut(seats, last.sessionId);
  if (mode === "swiadomy") move(last, { type: "guess", word: "Hipopotam" });
  expect(view(host).phase).toBe("over");
  expect(state(host).won).toBe("majority");
  for (const seat of seats) {
    const role = roles[seat.sessionId];
    const mine = role === "blank" ? null : words[role as "majority" | "agent"];
    for (const { phase, game } of seat.views) {
      if (!game) continue;
      const seen = game.view as PodPrzykrywkaView;
      expect(seen).toMatchObject({ word: mine, ...(mode === "swiadomy" && { role }) });
      if (phase === "over") continue;
      expect(Object.keys(seen).sort()).toEqual([...PUBLIC, ...(mode === "swiadomy" ? ["role"] : []), "word"].sort());
      for (const word of Object.values(words)) if (word !== mine) expect(JSON.stringify(game)).not.toContain(word);
    }
    expect(state(seat)).toMatchObject({ roles, words, guesses: { [first.sessionId]: words.agent, ...(mode === "swiadomy" && { [last.sessionId]: "Hipopotam" }) } });
  }
  for (const { game } of watcher.views) if (game) expect(Object.keys(game.view as object).sort()).toEqual(PUBLIC);
  expect(JSON.stringify(tables())).not.toMatch(new RegExp(`roles|word|${words.majority}|${words.agent}`));
});

test.each([["pusty", "blank"], ["swiadomy", "agent"]])("tryb %s: trafienie po odpadnięciu (%s) daje premię tylko tej osobie, a rewanż losuje od nowa w tym samym trybie", async (mode, shooter) => {
  const { seats, host, secret, nick } = await open(7, mode);
  const record = vi.spyOn(server.stats, "recordMatch");
  start(seats);
  const { roles, words } = secret();
  const blank = seats.find((s) => roles[s.sessionId] === shooter)!;
  await voteOut(seats, blank.sessionId);
  move(blank, { type: "guess", word: words.majority.toLowerCase() });
  expect(view(host).phase).toBe("over");
  expect(view(host).game!.result!.winners).toEqual([blank.sessionId]);
  expect(record).toHaveBeenCalledTimes(1);
  expect(record.mock.calls[0][0]).toMatchObject({ gameId, mode, outcome: "completed" });
  for (const [i, seat] of seats.entries()) {
    expect(view(seat).game!.places![seat.sessionId]).toBe(seat === blank ? 1 : 2);
    expect(view(seat).party?.mine?.gained).toBe(seat === blank ? 4 : 1);
    expect(server.stats.history(nick(i).toLowerCase())[0].won).toBe(seat === blank);
  }
  const { nonce } = state(host);
  await tick(1100);
  for (const s of seats) send(s, "rematch");
  expect(state(host).nonce).not.toBe(nonce);
  expect(state(host)).toMatchObject({ phase: "deal", round: 0, log: [], blank: mode === "pusty", aware: mode === "swiadomy", won: null });
  expect(state(host)).not.toHaveProperty("roles");
});

test("restart w skojarzeniach i w głosowaniu zachowuje słowa, kolejkę, głosy i czas", async () => {
  const { seats, secret } = await open(5);
  start(seats);
  everyone(seats, ready);
  everyone(seats, ready);
  const words = seats.map((s) => state(s).word);
  const speaker = view(seats[0]).game!.waitingFor;
  await tick(12_000);
  let back = await restart(seats);
  expect(back.map((s) => state(s).word)).toEqual(words);
  expect(view(back[0]).game!.waitingFor).toEqual(speaker);
  const left = view(back[0]).game!.msLeft!;
  expect(left).toBeLessThanOrEqual(18_000);
  await tick(left + 100);
  expect(state(back[0])).toMatchObject({ phase: "clues", at: 2 });
  await toVote(back);
  const majority = back.filter((s) => secret().roles[s.sessionId] === "majority");
  const target = majority[0].sessionId;
  for (const s of majority.slice(1)) move(s, { type: "pick", target });
  back = await restart(back);
  expect(view(back[0]).game!.waitingFor).toHaveLength(2);
  await tick(view(back[0]).game!.msLeft! + 100);
  expect(state(back[0])).toMatchObject({ phase: "verdict", log: [{ round: 1, out: target, side: "majority", tally: { [target]: 3 } }] });
});

test("po wyjściu wraca się do tego samego słowa, a w międzyczasie reszta zna tylko nick i kolor", async () => {
  const { seats, join, nick } = await open(6);
  start(seats);
  everyone(seats, ready);
  const { order } = state(seats[0]);
  const index = seats.findIndex((s) => s.sessionId === order[0]);
  const stay = seats.filter((_, i) => i !== index);
  const word = state(seats[index]).word;
  // Wychodzi mówiący: kolejka idzie dalej od razu.
  seats[index].socket.drop(CloseCode.CONSENTED);
  await tick();
  expect(state(stay[0]).gone).toEqual([order[0]]);
  expect(view(stay[0]).game!.waitingFor).toEqual([order[1]]);
  expect(view(stay[0]).game!.left).toEqual([{ id: order[0], nick: nick(index), color: expect.any(String) }]);
  const back = await join(index);
  expect(state(back)).toMatchObject({ word, gone: [] });
  expect(state(back).order[0]).toBe(back.sessionId);
  await voteOut([...stay, back], back.sessionId);
  expect(state(stay[0]).log[0].out).toBe(back.sessionId);
});

test("nowy telefon po zwolnieniu nicku nie dostaje cudzego słowa", async () => {
  const { seats, nick, options, standings } = await open(6);
  start(seats);
  everyone(seats, ready);
  seats[3].socket.drop(CloseCode.CONSENTED);
  await tick();
  const api = server.stats.impreza;
  const party = api.find(options(0).party)!.id;
  const id = (i: number) => api.members(party).find((m) => m.nick === nick(i))!.id;
  const member = id(3);
  expect(api.admin(party, id(0), { type: "release", member }, Date.now())).toBeFalsy();
  server.unseatMember(party, member);
  await tick();
  api.join(party, nick(3), "inny-telefon-xxxx");
  const thief = await joinRoom(seats[0].roomId, { ...options(3), partyKey: "inny-telefon-xxxx" });
  expect(view(thief).seats).not.toContain(thief.sessionId);
  expect(Object.keys(state(thief)).sort()).toEqual(PUBLIC);
  expect(standings().every((row) => row.points === 0)).toBe(true);
});

test("dwie rundy bez głosów przerywają partię bez punktów", async () => {
  const { seats, host, standings } = await open(4);
  start(seats);
  for (let round = 1; round <= 2; round++) {
    await toVote(seats);
    await tick(30_100);
  }
  expect(view(host).phase).toBe("lobby");
  expect(standings().every((row) => row.points === 0)).toBe(true);
});

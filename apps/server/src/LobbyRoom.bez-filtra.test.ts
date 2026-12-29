import { matchMaker } from "@colyseus/core";
import { BEZ_FILTRA_ANSWERS, type BezFiltraView } from "@kwadrans/games";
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

beforeEach(() => vi.useFakeTimers());
const tick = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
async function disconnectRooms() {
  for (const closing of matchMaker.disconnectAll()) closing.catch(() => {});
  await tick(2000);
}

afterEach(async () => {
  await disconnectRooms();
  server.stats.takeRooms(0);
  vi.useRealTimers();
});

const state = (seat: TestSeat) => view(seat).game!.view as BezFiltraView;
const gameId = "bez-filtra";

test.each([["pokój", 3], ["impreza", 6]] as const)(
  "%s: prywatne ręce, anonimowe zgłoszenia i ta sama kolejność po restarcie",
  async (kind, count) => {
    const nick = (i: number) => `${kind}-gracz-${i}`;
    const key = (i: number) => `klucz-telefonu-${nick(i)}`;
    const api = server.stats.impreza;
    const party = kind === "impreza"
      ? api.create({ name: "Urodziny", nick: nick(0), key: key(0) }, () => false)
      : null;
    const options = (i: number) => ({ nick: nick(i), ...(party && { party: party.code, partyKey: key(i) }) });
    if (party) for (let i = 1; i <= count; i++) api.join(party.party, nick(i), key(i));

    const host = await createRoom(options(0));
    const join = (i: number) => joinRoom(host.roomId, options(i));
    const seats = [host, await join(1)];
    send(host, "pickGame", { gameId });
    send(seats[1], "ready", { ready: true });
    send(host, "start");
    expect(view(host)).toMatchObject({ gameId, phase: "lobby" });
    for (let i = 2; i < count; i++) {
      const seat = await join(i);
      send(seat, "ready", { ready: true });
      seats.push(seat);
    }
    send(host, "start");
    expect(view(host).phase).toBe("playing");
    const spectator = party ? null : await join(count);
    if (party) await expect(join(count)).rejects.toThrow();

    const judge = seats.find(seat => seat.sessionId === state(host).judge)!;
    const submitters = seats.filter(seat => seat !== judge);
    const room = matchMaker.getLocalRoomById(host.roomId) as InstanceType<typeof server.LobbyRoom>;
    const publicGame = () => room["viewFor"]("kibic").game!;
    const hands = new Map(seats.map(seat => [seat, state(seat).hand]));
    const allCards = [...hands.values()].flat();
    expect(new Set(allCards).size).toBe(6 * count);
    expect(publicGame().waitingFor).toEqual([]);

    const first = submitters[0];
    await tick(1000);
    send(first, "move", { type: "submit", round: 1, cardId: hands.get(first)![0] });
    expect(state(judge)).toMatchObject({ phase: "submit", count: 1, answers: [] });
    expect(view(judge).game!.waitingFor).toEqual([]);
    expect(view(first).game!.waitingFor).toEqual([]);
    expect(view(submitters[1]).game!.waitingFor).toEqual([submitters[1].sessionId]);
    expect(view(judge).game!.msLeft).toBe(39_000);
    if (spectator) expect(view(spectator).game).toEqual(publicGame());

    for (const seat of submitters.slice(1)) {
      send(seat, "move", { type: "submit", round: 1, cardId: hands.get(seat)![0] });
    }
    // Czytanie: teksty dostaje tylko sędzia i tylko odkryte, reszta zna sam numer karty.
    const texts = submitters.map(seat => BEZ_FILTRA_ANSWERS[hands.get(seat)![0]]);
    expect(state(judge)).toMatchObject({ phase: "read", opened: 0, answers: [] });
    expect(view(judge).game!.msLeft).toBe(20_000);
    for (let step = 0; step <= submitters.length; step++) {
      send(judge, "move", { type: "next", round: 1, step });
      // Podwójne dotknięcie nie odkrywa kolejnej karty.
      send(judge, "move", { type: "next", round: 1, step });
      const opened = Math.min(step + 1, submitters.length);
      expect(state(judge)).toMatchObject({ phase: step < submitters.length ? "read" : "pick", opened });
      expect(state(judge).answers).toHaveLength(opened);
      await tick(250);
    }
    const ballot = state(judge).answers;
    expect([...ballot].sort()).toEqual([...texts].sort());
    expect(view(judge).game!.waitingFor).toEqual([judge.sessionId]);
    expect(publicGame().view).toEqual({ ...state(judge), hand: [], answers: [] });

    for (const seat of [...seats, ...(spectator ? [spectator] : [])]) {
      const own = hands.get(seat) ?? [];
      for (const message of seat.views) {
        if (!message.game) continue;
        const game = message.game.view as BezFiltraView;
        const wire = JSON.stringify(message);
        for (const cardId of allCards) {
          if (!own.includes(cardId)) expect(wire).not.toContain(JSON.stringify(cardId));
        }
        expect(game).toMatchObject({ winner: null, slot: null });
        if (game.phase === "submit") {
          expect(message.game.waitingFor.every(player => player === seat.sessionId)).toBe(true);
        } else {
          expect(game.answers).toEqual(seat === judge ? ballot.slice(0, game.opened) : []);
        }
        if (seat !== judge) for (const text of texts) expect(wire).not.toContain(JSON.stringify(text));
      }
    }

    if (party) {
      expect(server.partyTables(party.party)).toEqual([{
        code: host.roomId, gameId, phase: "playing", free: 0, elapsedMs: 1000 + count * 250,
        players: view(host).players.map(({ nick, color, connected }) => ({ nick, color, connected })),
        members: view(host).players.map(player => api.members(party.party).find(member => member.nick === player.nick)!.id),
      }]);
    }

    const beforeRestart = seats.map(state);
    const tokens = seats.map(seat => seat.client.reconnectionToken);
    await tick(2000);
    server.saveRooms();
    await disconnectRooms();
    expect(await server.restoreRooms()).toBe(1);
    const returned = [];
    for (const [i, seat] of seats.entries()) returned.push(await comeBack(seat, tokens[i]));
    await tick();
    expect(returned.map(state)).toEqual(beforeRestart);
    const returnedJudge = returned[seats.indexOf(judge)];
    expect(view(returnedJudge).game!.msLeft).toBe(27_750);
    send(returnedJudge, "move", { type: "miss", round: 1, source: "timeout" });
    expect(state(returnedJudge).phase).toBe("pick");
    send(returnedJudge, "move", { type: "pick", round: 1, slot: 1 });
    const winningSeat = submitters.find(seat => BEZ_FILTRA_ANSWERS[hands.get(seat)![0]] === ballot[0])!;
    for (const seat of returned) {
      expect(state(seat)).toMatchObject({ phase: "reveal", answers: [ballot[0]], winner: winningSeat.sessionId, slot: 1 });
      expect(state(seat).scores[winningSeat.sessionId]).toBe(1);
    }
  },
);

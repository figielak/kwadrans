import { CloseCode, matchMaker } from "@colyseus/core";
import { KICKED_CLOSE_CODE, MINI_GAME_IDS, PARTY_ENDED_CLOSE_CODE, PARTY_GAME_IDS, PARTY_MAX_TABLES, type RoomView, type TajniacyView } from "@kwadrans/games";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { comeBack, createRoom, fromIp, joinRoom, send, type TestSeat, view } from "./roomHarness.ts";

// 35-05: stół imprezy to zwykły pokój z kodem imprezy. Wpuszcza tylko jej uczestników, a ukończona partia daje jej punkty dokładnie raz.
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
beforeEach(() => {
  vi.useFakeTimers();
});
const tick = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
afterEach(async () => {
  for (const closing of matchMaker.disconnectAll()) closing.catch(() => {});
  await tick(2000);
  room.stats.takeRooms(0);
  vi.restoreAllMocks();
  vi.useRealTimers();
});

/** Impreza z osobami o podanych nickach; klucz to „klucz-<nick>”. */
function party(...nicks: string[]) {
  const { impreza } = room.stats;
  const { party: id, code } = impreza.create({ nick: nicks[0], name: "Sylwester", key: `klucz-${nicks[0]}` }, () => false);
  for (const nick of nicks.slice(1)) impreza.join(id, nick, `klucz-${nick}`);
  const member = (nick: string) => impreza.member(id, `klucz-${nick}`)!.id;
  const as = (nick: string) => ({ nick, party: code, partyKey: `klucz-${nick}` });
  const points = () => Object.fromEntries(impreza.standings(id).map((r) => [r.nick, r.points]));
  return { id, code, member, as, points };
}
const nicks = (v: RoomView) => v.players.map((p) => p.nick);

/** Stół z dwiema osobami albo więcej; pierwsza osoba jest gospodarzem. */
async function table(p: ReturnType<typeof party>, ...people: string[]) {
  const host = await createRoom(p.as(people[0]));
  const seats = [host];
  for (const nick of people.slice(1)) seats.push(await joinRoom(host.roomId, p.as(nick)));
  return seats;
}
/** Stoper: każdy oddaje jeden wynik, mniejsza odchyłka wygrywa. Wygrywa pierwsza osoba. */
async function stoper(seats: TestSeat[], leave = 0) {
  send(seats[0], "pickGame", { gameId: "stoper" });
  for (const seat of seats.slice(1)) send(seat, "ready", { ready: true });
  send(seats[0], "start");
  await playMini(seats, leave);
}
/** Od instrukcji do wyniku; `leave` zostawia partię w toku. */
async function playMini(seats: TestSeat[], leave = 0) {
  await tick(1000);
  for (const seat of seats) send(seat, "begin");
  await tick(4000);
  expect(view(seats[0]).phase).toBe("playing");
  if (leave) return;
  // Limit czasu daje każdemu ten sam najgorszy wynik, więc pierwszy musi zagrać sam.
  if (view(seats[0]).gameId === "stoper") send(seats[0], "move", { type: "result", deviation: 100 });
  await untilOver(seats[0]);
}

describe("wejście do stołu imprezy", () => {
  test("uczestnik zakłada stół, drugi siada, a widok niesie kod i nazwę imprezy", async () => {
    const p = party("Ala", "Ola");
    const [ala, ola] = await table(p, "Ala", "Ola");
    expect(view(ala).party).toEqual({ code: p.code, name: "Sylwester", mine: { points: 0, place: 1, gained: null, was: null } });
    expect(nicks(view(ola))).toEqual(["Ala", "Ola"]);
    expect(ala.roomId).not.toBe(p.code);
  });
  test("nick przy stole pochodzi z imprezy, nie od klienta", async () => {
    const p = party("Ala");
    const seat = await createRoom({ ...p.as("Ala"), nick: "Ktoś inny" });
    expect(nicks(view(seat))).toEqual(["Ala"]);
  });
  test("bez klucza, z obcym kluczem i po końcu nie da się wejść ani założyć stołu", async () => {
    const p = party("Ala");
    const [ala] = await table(p, "Ala");
    await expect(joinRoom(ala.roomId, { nick: "Obcy" })).rejects.toThrow("To stół imprezy. Wpisz kod imprezy.");
    await expect(joinRoom(ala.roomId, { nick: "Obcy", party: p.code, partyKey: "zły" })).rejects.toThrow("To stół imprezy");
    await expect(createRoom({ nick: "Obcy", party: p.code, partyKey: "zły" })).rejects.toThrow();
    await expect(createRoom({ nick: "Ala", party: "????", partyKey: "klucz-Ala" })).rejects.toThrow();
    room.stats.impreza.end(p.id);
    await expect(createRoom(p.as("Ala"))).rejects.toThrow();
  });
  test("zwykły pokój nie zna imprezy", async () => {
    expect(view(await createRoom({ nick: "Ala" })).party).toBeNull();
  });
  test("stoły nie wchodzą do limitu pokoi na IP, a zwykłe pokoje dalej tak", async () => {
    const p = party("A", "B", "C", "D");
    const ip = fromIp("10.9.9.9");
    for (const nick of ["A", "B", "C", "D"]) await createRoom(p.as(nick), ip);
    for (let i = 0; i < 6; i++) await createRoom({ nick: `Z${i}` }, ip);
    await expect(createRoom({ nick: "Z6" }, ip)).rejects.toThrow("Masz już otwarte za dużo pokoi.");
  });
  test("81. pokój dostaje odmowę: liczą się zwykłe, solo i stoły, a do otwartych dalej można dołączać", async () => {
    const p = party("Ala", "Ola");
    const [ala] = await table(p, "Ala");
    const solo = await createRoom({ nick: "Solo", solo: "stoper" }, fromIp("10.8.0.1"));
    const rooms = [];
    for (let i = 0; i < 78; i++) rooms.push(await createRoom({ nick: `Gracz ${i}` }, fromIp(`10.7.0.${i}`)));
    const full = "Serwer jest teraz pełny. Spróbuj za kilka minut.";
    const stranger = fromIp("10.8.0.2");
    await expect(createRoom({ nick: "Nowy" }, stranger)).rejects.toThrow(full);
    await expect(createRoom({ nick: "Nowy", solo: "stoper" }, stranger)).rejects.toThrow(full);
    await expect(createRoom(p.as("Ola"))).rejects.toThrow(full);
    expect(nicks(view(await joinRoom(rooms[0].roomId, { nick: "Gość" }, stranger)))).toEqual(["Gracz 0", "Gość"]);
    expect(nicks(view(await joinRoom(ala.roomId, p.as("Ola"))))).toEqual(["Ala", "Ola"]);
    // Zamknięty pokój zwalnia miejsce, a odmowy niczego nie zajęły, także w limicie na IP.
    solo.socket.drop(CloseCode.CONSENTED);
    await tick(1000);
    expect(view(await createRoom({ nick: "Nowy" }, stranger)).players).toHaveLength(1);
  });
  test("trzynasty stół dostaje odmowę", async () => {
    const people = Array.from({ length: PARTY_MAX_TABLES + 1 }, (_, i) => `Osoba ${i}`);
    const p = party(...people);
    for (const nick of people.slice(0, -1)) await createRoom(p.as(nick));
    await expect(createRoom(p.as(people.at(-1)!))).rejects.toThrow("stołów");
    expect(room.partyTables(p.id)).toHaveLength(PARTY_MAX_TABLES);
  });
  test("jedna osoba siedzi w jednym miejscu: rozłączone miejsce się zwalnia, połączone odmawia", async () => {
    const p = party("Ala", "Ola", "Kuba");
    const [ala, ola] = await table(p, "Ala", "Ola");
    await expect(createRoom(p.as("Ola"))).rejects.toThrow("Siedzisz już przy innym stole.");
    ola.socket.drop();
    await tick();
    const moved = await createRoom(p.as("Ola"));
    await tick();
    expect(nicks(view(ala))).toEqual(["Ala"]);
    expect(nicks(view(moved))).toEqual(["Ola"]);
  });
});

describe("gry przy stole", () => {
  test("gospodarz wybiera tylko gry imprezy, w zwykłym pokoju wszystkie", async () => {
    const p = party("Ala");
    const [ala] = await table(p, "Ala");
    send(ala, "pickGame", { gameId: "kampus-tour" });
    expect(view(ala).gameId).toBeNull();
    send(ala, "pickGame", { gameId: "kapsle" });
    expect(view(ala).gameId).toBe("kapsle");
    const plain = await createRoom({ nick: "Ola" });
    send(plain, "pickGame", { gameId: "kampus-tour" });
    expect(view(plain).gameId).toBe("kampus-tour");
  });
  test("głosowanie podsuwa tylko gry imprezy", async () => {
    const p = party("Ala", "Ola");
    const seats = await table(p, "Ala", "Ola");
    await stoper(seats);
    for (let i = 0; i < 12; i++) {
      send(seats[0], "otherGame");
      const { vote } = view(seats[0]);
      expect(vote!.options.length).toBeGreaterThan(0);
      for (const id of vote!.options) expect(PARTY_GAME_IDS).toContain(id);
      send(seats[0], "toLobby");
      await tick(1100);
      await stoper(seats);
    }
  }, 20_000);
});

describe("punkty", () => {
  test("ukończona partia daje punkty raz, a powtórki mają limit", async () => {
    const p = party("Ala", "Ola");
    const seats = await table(p, "Ala", "Ola");
    await stoper(seats);
    expect(view(seats[0]).phase).toBe("over");
    expect(p.points()).toEqual({ Ala: 4, Ola: 1 });
    for (let i = 0; i < 2; i++) {
      for (const seat of seats) send(seat, "rematch");
      await playMini(seats);
    }
    expect(p.points()).toEqual({ Ala: 9, Ola: 3 });
  });
  test("widok mówi każdemu, ile dostał za tę partię i ile ma razem; następna partia to czyści", async () => {
    const p = party("Ala", "Ola", "Kuba");
    const seats = await table(p, "Ala", "Ola");
    const kuba = await joinRoom(seats[0].roomId, p.as("Kuba"));
    send(seats[0], "pickGame", { gameId: "stoper" });
    send(seats[0], "toggleSeat", { id: kuba.sessionId });
    send(seats[1], "ready", { ready: true });
    send(seats[0], "start");
    await playMini(seats);
    expect([...seats, kuba].map((s) => view(s).party!.mine)).toEqual([{ points: 4, place: 1, gained: 4, was: 1 }, { points: 1, place: 2, gained: 1, was: 1 }, { points: 0, place: 3, gained: null, was: null }]);
    for (const seat of seats) send(seat, "rematch");
    await tick();
    expect(view(seats[0]).phase).toBe("playing");
    expect(view(seats[0]).party!.mine).toEqual({ points: 4, place: 1, gained: null, was: null });
  });
  test("przerwana, walkower i gra w pojedynkę nie dają nic", async () => {
    const p = party("Ala", "Ola");
    const seats = await table(p, "Ala", "Ola");
    await stoper([seats[0], seats[1]], 1);
    send(seats[0], "stopGame");
    await tick(1100);
    await stoper(seats, 1);
    seats[1].socket.drop(4000);
    await tick(1100);
    expect(view(seats[0]).phase).toBe("over");
    send(seats[0], "toLobby");
    await tick(1100);
    await stoper([seats[0]]);
    expect(view(seats[0]).phase).toBe("over");
    expect(p.points()).toEqual({ Ala: 0, Ola: 0 });
  });
  // Tajniacy wymagają wyboru szefów i strzału. W pozostałych grach wystarczy zegar.
  test.each(PARTY_GAME_IDS.filter((id) => !MINI_GAME_IDS.includes(id)))("%s rozegrane do końca przy stole daje punkty", async (gameId) => {
    const people = ["Ala", "Ola", "Kuba", "Igor"].slice(0, gameId === "statki" ? 2 : gameId === "tajniacy" ? 4 : 3);
    const p = party(...people);
    const seats = await table(p, ...people);
    send(seats[0], "pickGame", { gameId });
    for (const seat of seats.slice(1)) send(seat, "ready", { ready: true });
    send(seats[0], "start");
    expect(view(seats[0]).phase).toBe("playing");
    if (gameId === "tajniacy") {
      const current = () => view(seats[0]).game!.view as TajniacyView;
      const act = (seat: TestSeat, type: string, extra = {}) => send(seat, "move", { type, nonce: current().nonce, rev: current().rev, ...extra });
      act(seats[0], "captain");
      act(seats[1], "captain");
      for (const seat of seats) act(seat, "ready");
      const red = current().active === "red";
      act(seats[red ? 0 : 1], "clue", { count: 1 });
      act(seats[red ? 2 : 3], "guess", { index: current().key!.indexOf("assassin") });
    }
    for (let i = 0; i < 400 && view(seats[0]).phase !== "over"; i++) await tick(60_000);
    expect(view(seats[0]).phase).toBe("over");
    expect(Object.values(p.points()).every((n) => n === 1 || n === 4)).toBe(true);
    expect(room.stats.impreza.last(p.id, 1)[0].gameId).toBe(gameId);
  }, 20_000);
  test("Szybka seria to jedna partia na końcu", async () => {
    const p = party("Ala", "Ola");
    const seats = await table(p, "Ala", "Ola");
    send(seats[0], "quickSeries");
    for (let i = 0; i < 6 && !(view(seats[0]).phase === "over" && done(view(seats[0]))); i++) {
      if (i) expect(room.stats.impreza.matches(p.id)).toBe(0);
      if (view(seats[0]).phase === "over") for (const seat of seats) send(seat, "rematch");
      await playMini(seats, 1);
      await untilOver(seats[0]);
    }
    expect(room.stats.impreza.matches(p.id)).toBe(1);
    expect(room.stats.impreza.last(p.id, 1)[0].gameId).toBe("turniej");
    expect(Math.min(...Object.values(p.points()))).toBeGreaterThanOrEqual(1);
  }, 20_000);
  test("błąd bazy imprezy nie zmienia końca partii", async () => {
    const p = party("Ala", "Ola");
    const seats = await table(p, "Ala", "Ola");
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(room.stats.impreza, "record").mockImplementation(() => {
      throw new Error("pełny dysk");
    });
    await stoper(seats);
    expect(view(seats[0]).phase).toBe("over");
    expect(view(seats[0]).evening.games).toBe(1);
  });
});
const done = (v: RoomView) => v.tournament!.index >= v.tournament!.games.length;
/** Przesuwa czas po sekundzie, żeby zatrzymać się między grami serii, zanim ruszy następna. */
async function untilOver(seat: TestSeat) {
  for (let s = 0; s < 400 && view(seat).phase !== "over"; s++) await tick(1000);
}

describe("restart, koniec i lista stołów", () => {
  test("po restarcie stół dalej należy do imprezy, a skończona partia nie liczy się drugi raz", async () => {
    const p = party("Ala", "Ola");
    const seats = await table(p, "Ala", "Ola");
    await stoper(seats);
    const tokens = seats.map((s) => s.client.reconnectionToken);
    room.saveRooms();
    for (const closing of matchMaker.disconnectAll()) closing.catch(() => {});
    await tick(2000);
    expect(await room.restoreRooms()).toBe(1);
    const back = [await comeBack(seats[0], tokens[0]), await comeBack(seats[1], tokens[1])];
    await tick();
    expect(view(back[0]).party?.code).toBe(p.code);
    expect(p.points()).toEqual({ Ala: 4, Ola: 1 });
    for (const seat of back) send(seat, "rematch");
    await playMini(back);
    expect(p.points()).toEqual({ Ala: 8, Ola: 2 });
  });
  test("wynik jest w zapisie pokoju od razu, nie po punkcie kontrolnym", async () => {
    const p = party("Ala", "Ola");
    const seats = await table(p, "Ala", "Ola");
    const saved = vi.spyOn(room.stats, "saveRoom");
    const recorded = vi.spyOn(room.stats.impreza, "record");
    await stoper(seats, 1);
    await untilOver(seats[0]);
    expect(recorded).toHaveBeenCalledTimes(1);
    const [, json] = saved.mock.calls.findLast(([code]) => code === seats[0].roomId)!;
    expect(JSON.parse(json).phase).toBe("over");
  });
  test("stołu zakończonej imprezy restart nie przywraca", async () => {
    const p = party("Ala");
    await table(p, "Ala");
    room.saveRooms();
    for (const closing of matchMaker.disconnectAll()) closing.catch(() => {});
    await tick(2000);
    room.stats.impreza.end(p.id);
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await room.restoreRooms()).toBe(0);
  });
  test("lista stołów mówi, kto gra i w co, bez stanu gry", async () => {
    const p = party("Ala", "Ola", "Kuba");
    const seats = await table(p, "Ala", "Ola");
    await createRoom({ nick: "Obcy" });
    await stoper(seats, 1);
    seats[1].socket.drop();
    await tick(1000);
    const [only, ...rest] = room.partyTables(p.id);
    expect(rest).toEqual([]);
    expect(only).toEqual({
      code: seats[0].roomId, gameId: "stoper", phase: "playing", free: 4, elapsedMs: expect.any(Number),
      players: [{ nick: "Ala", color: "#3b9eff", connected: true }, { nick: "Ola", color: "#ffc53d", connected: false }],
      members: [p.member("Ala"), p.member("Ola")],
    });
    expect(only.elapsedMs).toBeGreaterThan(0);
  });
  test("koniec imprezy zamyka jej stoły własnym kodem i nie rusza zwykłych pokoi", async () => {
    const p = party("Ala", "Ola");
    const seats = await table(p, "Ala", "Ola");
    const plain = await createRoom({ nick: "Obcy" });
    await stoper(seats, 1);
    room.closePartyTables(p.id);
    await tick(1000);
    expect(seats.map((s) => s.socket.closedWith)).toEqual([PARTY_ENDED_CLOSE_CODE, PARTY_ENDED_CLOSE_CODE]);
    expect(plain.socket.closedWith).toBeUndefined();
    expect(room.partyTables(p.id)).toEqual([]);
    expect(p.points()).toEqual({ Ala: 0, Ola: 0 });
  });
  test("osoba usunięta z imprezy traci miejsce przy stole", async () => {
    const p = party("Ala", "Ola");
    const [ala, ola] = await table(p, "Ala", "Ola");
    room.unseatMember(p.id, p.member("Ola"));
    await tick();
    expect(ola.socket.closedWith).toBe(KICKED_CLOSE_CODE);
    expect(nicks(view(ala))).toEqual(["Ala"]);
  });
});

test("Kapsle po wyjściu: punkty Imprezy dostają tylko osoby, które zostały", async () => {
  const p = party("Ala", "Ola", "Kuba");
  const [a, b, c] = await table(p, "Ala", "Ola", "Kuba");
  send(a, "pickGame", { gameId: "kapsle" });
  for (const guest of [b, c]) send(guest, "ready", { ready: true });
  send(a, "start");
  c.socket.drop(CloseCode.CONSENTED);
  await tick(300_000);
  expect(p.points()).toEqual({ Ala: 1, Ola: 1, Kuba: 0 });
});

test.each(["wyszła", "zerwała połączenie"])("powrót do partii po siedzeniu przy innym stole, który osoba potem %s", async (how) => {
  const p = party("Ala", "Ola", "Kuba", "Iga");
  const seats = await table(p, "Ala", "Ola", "Kuba");
  const [a, b, c] = seats;
  send(a, "pickGame", { gameId: "kapsle" });
  for (const guest of [b, c]) send(guest, "ready", { ready: true });
  send(a, "start");
  await tick(100);
  // Bez wyjścia: samo zajęcie innego stołu zwalnia miejsce tutaj, ale nie w partii.
  b.socket.drop();
  await tick();
  const [other] = await table(p, "Ola", "Iga");
  await tick(100);
  expect(view(a).game!.left).toMatchObject([{ id: b.sessionId, nick: "Ola" }]);
  // Dopóki siedzi tam, nie może grać tu; inna osoba z imprezy nie zajmuje jej miejsca.
  await expect(joinRoom(a.roomId, p.as("Ola"))).rejects.toThrow("Siedzisz już przy innym stole.");
  other.socket.drop(how === "wyszła" ? CloseCode.CONSENTED : undefined);
  await tick(100);
  const back = await joinRoom(a.roomId, p.as("Ola"));
  expect(view(back).seats).toEqual([a.sessionId, back.sessionId, c.sessionId]);
  expect(view(back).game!.left).toBeUndefined();
  expect(room.partyTables(p.id).filter((t) => t.members.includes(p.member("Ola"))).map((t) => t.code)).toEqual([a.roomId]);
  await tick(300_000);
  // Nikt nie strzelał, więc jest remis: po punkcie za udział, także dla osoby, która wróciła.
  expect(p.points()).toEqual({ Ala: 1, Ola: 1, Kuba: 1, Iga: 0 });
});

test("kto przejął zwolniony nick, tylko ogląda partię poprzedniej osoby", async () => {
  const p = party("Ala", "Ola", "Kuba");
  const [a, b, c] = await table(p, "Ala", "Ola", "Kuba");
  send(a, "pickGame", { gameId: "kapsle" });
  for (const guest of [b, c]) send(guest, "ready", { ready: true });
  send(a, "start");
  await tick(100);
  room.unseatMember(p.id, p.member("Ola"));
  await tick(100);
  const thief = await joinRoom(a.roomId, p.as("Ola"));
  expect(view(thief).phase).toBe("playing");
  expect(view(thief).seats).toEqual([a.sessionId, c.sessionId]);
});

describe.each(["anonimowe-wyznania", "ranking-znajomych", "piec-sekund"])("%s na Imprezie", (gameId) => {
  test.each([gameId === "piec-sekund" ? 2 : 3, 6])("pełna partia dla %i osób, rewanż i powrót do lobby", async (n) => {
    const people = ["Ala", "Ola", "Kuba", "Igor", "Iga", "Jan"].slice(0, n);
    const p = party(...people);
    const seats = await table(p, ...people);
    const host = seats[0];
    send(host, "pickGame", { gameId });
    for (const seat of seats.slice(1)) send(seat, "ready", { ready: true });
    send(host, "start");
    for (let i = 0; i < 80 && view(host).phase === "playing"; i++) {
      const game = view(host).game!;
      const { phase, round } = game.view as { phase: string; round: number };
      if (phase === "read" || phase === "play") {
        await tick(phase === "read" ? 2000 : 5000);
        continue;
      }
      for (const seat of seats.filter(s => game.waitingFor.includes(s.sessionId))) {
        const move = phase === "vote"
          ? gameId === "anonimowe-wyznania"
            ? { type: "vote", round, yes: seat === host, guess: seat === host ? 1 : n }
            : { type: "vote", round, order: seats.slice(0, 3).map(s => s.sessionId) }
          : phase === "ready" ? { type: "start", round }
          : phase === "check" ? { type: "mark", round, ok: true }
          : { type: "next", round };
        send(seat, "move", move);
      }
      await tick(1100);
    }
    expect(view(host).phase).toBe("over");
    expect(view(host).game!.result?.ranking).toHaveLength(n);
    const expected = gameId === "anonimowe-wyznania" ? 12 : gameId === "ranking-znajomych" ? 18 : 3;
    expect((view(host).game!.view as { scores: Record<string, number> }).scores[host.sessionId]).toBe(expected);
    expect(p.points().Ala).toBe(gameId === "anonimowe-wyznania" ? 4 : 1);
    for (const seat of seats) send(seat, "rematch");
    await tick(100);
    expect(view(host).game!.view).toMatchObject({ round: 1, scores: { [host.sessionId]: 0 } });
    send(host, "stopGame");
    await tick(100);
    expect(view(host).phase).toBe("lobby");
  });
});

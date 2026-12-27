import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { matchMaker } from "@colyseus/core";
import { MINI_GAME_IDS, PARTY_MAX_MEMBERS, type RoomView, type StatkiView } from "@kwadrans/games";
import { afterAll, afterEach, beforeEach, expect, test, vi } from "vitest";
import { comeBack, createRoom, joinRoom, send, type TestSeat, view } from "./roomHarness.ts";

// 35-14: cała impreza naraz. 30 osób, sześć stołów z różnymi grami, przesiadki, nieobecny administrator i restart w trakcie partii.
// Restart jest pełny: moduły serwera ładują się od nowa, więc po nim wiadomo tylko to, co stoi w pliku bazy.
const dir = mkdtempSync(join(tmpdir(), "kwadrans-impreza-"));
let server: typeof import("./LobbyRoom.ts");
async function boot() {
  vi.resetModules();
  vi.stubEnv("DB_PATH", join(dir, "games.db"));
  try {
    server = await import("./LobbyRoom.ts");
  } finally {
    vi.unstubAllEnvs();
  }
  matchMaker.defineRoomType("lobby", server.LobbyRoom);
}
const tick = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
async function closeAll() {
  for (const closing of matchMaker.disconnectAll()) closing.catch(() => {});
  await tick(2000);
}
beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(async () => {
  await closeAll();
  vi.useRealTimers();
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const ADMIN = "Szef";
const GUESTS = Array.from({ length: PARTY_MAX_MEMBERS - 1 }, (_, i) => `Osoba ${i + 1}`);
const TABLES = 6;
const keyOf = (nick: string) => `klucz-${nick}`;

interface Sum {
  points: number;
  wins: number;
  matches: number;
}
/** Druga, niezależna księgowość: liczy z tego, co widać na ekranach stołów, i nie używa niczego z `impreza.ts`. */
function ledger() {
  const sums = new Map<string, Sum>([ADMIN, ...GUESTS].map((nick) => [nick, { points: 0, wins: 0, matches: 0 }]));
  const repeats = new Map<string, number>();
  let matches = 0;
  /** Kto wygrał według końcowego widoku stołu; null, gdy partia nie ma wyniku. */
  const winnersOf = ({ seats, game, tournament }: RoomView): string[] | null => {
    if (tournament) {
      const score = (id: string) => {
        const total = tournament.points.reduce((sum, row) => sum + (row[id] ?? 0), 0);
        const won = tournament.points.filter((row) => Object.keys(row).length > 1 && row[id] === Object.keys(row).length - 1).length;
        return total * 1000 + won;
      };
      const best = Math.max(...seats.map(score));
      return seats.filter((id) => score(id) === best);
    }
    const { result, places } = game!;
    if (places) return seats.filter((id) => places[id] === 1);
    if (result?.ranking) return [result.ranking[0]];
    return result?.winner ? [result.winner] : null;
  };
  return {
    sums,
    matches: () => matches,
    add(v: RoomView) {
      const first = winnersOf(v);
      expect(first, `wynik ${v.gameId}`).not.toBeNull();
      const nick = (id: string) => v.players.find((p) => p.id === id)!.nick;
      const game = v.tournament ? (v.tournament.cup ? "igrzyska" : "turniej") : MINI_GAME_IDS.includes(v.gameId!) ? "mini" : v.gameId!;
      const line = `${game}|${v.seats.map(nick).sort().join("|")}`;
      const before = repeats.get(line) ?? 0;
      repeats.set(line, before + 1);
      matches++;
      const shared = first!.length === v.seats.length;
      for (const id of v.seats) {
        const sum = sums.get(nick(id))!;
        const won = !shared && first!.includes(id);
        sum.matches += 1;
        sum.wins += won ? 1 : 0;
        sum.points += won && before < 2 ? 4 : 1;
      }
    },
  };
}

type Pick = "seria" | "turniej" | "igrzyska" | (string & {});
const seriesOver = ({ tournament }: RoomView) => !tournament || tournament.index >= tournament.games.length;

test("30 osób, sześć stołów, przesiadki i restart: każdy ma dokładnie tyle punktów, ile wychodzi z ekranów", async () => {
  await boot();
  await matchMaker.setup();
  const book = ledger();
  const created = server.stats.impreza.create({ nick: ADMIN, name: "Sylwester", key: keyOf(ADMIN) }, () => false);
  for (const nick of GUESTS) expect(server.stats.impreza.join(created.party, nick, keyOf(nick))).toHaveProperty("member");
  expect(server.stats.impreza.join(created.party, "Trzydziesta pierwsza", keyOf("31"))).toEqual({ refusal: "full" });

  /** Żywe połączenie każdej osoby; administrator nie siada ani razu. */
  const seats = new Map<string, TestSeat>();
  const as = (nick: string) => ({ nick, party: created.code, partyKey: keyOf(nick) });
  const codes: string[] = [];
  const at = (code: string) => [...seats].filter(([, seat]) => seat.roomId === code);

  /** Wszyscy są dokładnie przy jednym stole, a tabela serwera zgadza się z księgą. */
  const check = () => {
    const tables = server.partyTables(created.party);
    expect(tables).toHaveLength(TABLES);
    expect(tables.flatMap((t) => t.players.filter((p) => p.connected).map((p) => p.nick)).sort()).toEqual([...GUESTS].sort());
    expect(new Set(tables.flatMap((t) => t.members)).size).toBe(GUESTS.length);
    const standings = server.stats.impreza.standings(created.party);
    expect(Object.fromEntries(standings.map(({ nick, points, wins, matches }) => [nick, { points, wins, matches }]))).toEqual(Object.fromEntries(book.sums));
    expect(server.stats.impreza.matches(created.party)).toBe(book.matches());
  };

  const hostOf = (code: string) => {
    const [, any] = at(code)[0];
    return [...seats.values()].find((seat) => seat.sessionId === view(any).hostId)!;
  };
  const start = (code: string, pick: Pick) => {
    const host = hostOf(code);
    if (view(host).phase === "over") send(host, "toLobby");
    if (pick === "seria") return send(host, "quickSeries");
    if (pick === "igrzyska") send(host, "pickCup");
    else if (pick === "turniej") {
      send(host, "pickTournament", { length: 3 });
      // Stoper w zestawie: jedyna gra, w której ten test sam oddaje wynik, więc turniej ma zwycięzcę.
      send(host, "markGame", { id: "stoper", mark: "must" });
    } else send(host, "pickGame", { gameId: pick });
    for (const [, seat] of at(code)) if (seat !== host) send(seat, "ready", { ready: true });
    send(host, "start");
  };

  const strikes = new Set<string>();
  /** Jeden krok osób przy stole: wychodzą z instrukcji, idą dalej w serii, strzelają w Statkach; resztę robi zegar. */
  const act = (code: string) => {
    const people = at(code).map(([, seat]) => seat);
    const v = view(people[0]);
    const playing = people.filter((seat) => v.seats.includes(seat.sessionId));
    if (v.phase === "over") {
      for (const seat of playing) send(seat, "rematch");
      return;
    }
    if (v.game!.intro) {
      if (!v.game!.countdown) for (const seat of playing) send(seat, "begin");
    } else if (v.gameId === "stoper") {
      const match = `${code}:${v.tournament?.index ?? "-"}:${book.matches()}`;
      if (!strikes.has(match)) send(playing.at(-1)!, "move", { type: "result", deviation: 100 });
      strikes.add(match);
    } else if (v.gameId === "statki") {
      const game = v.game!.view as StatkiView;
      if (game.phase === "placing") for (const seat of playing) send(seat, "move", { type: "ready" });
      const shooter = playing.find((seat) => seat.sessionId === game.shooter);
      if (!shooter) return;
      const { shots } = game.boards[game.players.find((id) => id !== game.shooter)!];
      const cell = Array.from({ length: game.size ** 2 }, (_, i) => ({ x: i % game.size, y: Math.floor(i / game.size) }))
        .find(({ x, y }) => !shots.some((s) => s.x === x && s.y === y))!;
      send(shooter, "move", { type: "shoot", ...cell });
    }
  };

  /** Gra, aż każdy stół skończy; `midway` wchodzi po podanej liczbie sekund. */
  const play = async (picks: Pick[], midway?: { after: number; run: () => Promise<void> }) => {
    picks.forEach((pick, i) => start(codes[i], pick));
    for (const code of codes) expect(view(at(code)[0][1]).phase, `start ${code}`).toBe("playing");
    const open = new Set(codes);
    for (let second = 0; open.size && second < 3000; second++) {
      if (second === midway?.after) await midway.run();
      for (const code of open) {
        const v = view(at(code)[0][1]);
        if (v.phase === "over" && seriesOver(v)) {
          book.add(v);
          open.delete(code);
        } else act(code);
      }
      await tick(1000);
    }
    expect(open.size, "każdy stół doszedł do końca").toBe(0);
    check();
  };

  /** Przesiadka: `lost` to telefon, który zgubił zasięg, zamiast wyjść przyciskiem. */
  const move = async (nick: string, code: string, lost: boolean) => {
    seats.get(nick)!.socket.drop(lost ? 1006 : 4000);
    await tick(10);
    seats.set(nick, await joinRoom(code, as(nick)));
    await tick(10);
  };
  /** Dwie fale po jednej osobie z każdego stołu do następnego: przy stole jest miejsce tylko na jedną dosiadającą się osobę naraz. */
  const shuffleTables = async () => {
    for (const lost of [true, false]) {
      const leaving = codes.map((code) => at(code).find(([, seat]) => seat.sessionId !== view(seat).hostId)![0]);
      for (const [i, nick] of leaving.entries()) await move(nick, codes[(i + 1) % TABLES], lost);
    }
  };

  for (const [i, nick] of GUESTS.entries()) {
    const seat = i < TABLES ? await createRoom(as(nick)) : await joinRoom(codes[i % TABLES], as(nick));
    if (i < TABLES) codes.push(seat.roomId);
    seats.set(nick, seat);
  }
  await tick();
  check();

  await play(["kapsle", "minigolf", "statki", "podrobka", "stoper", "turniej"]);
  await shuffleTables();
  await play(["wyscig-kurczakow", "kalambury", "panstwa-miasta", "igrzyska", "seria", "statki"]);
  await shuffleTables();

  const restart = async () => {
    const before = [...seats].map(([nick, seat]) => ({ nick, seat, token: seat.client.reconnectionToken, phase: view(seat).phase }));
    expect(new Set(before.map(({ phase }) => phase))).toEqual(new Set(["playing"]));
    server.saveRooms();
    await closeAll();
    const old = server;
    await boot();
    expect(server.stats).not.toBe(old.stats);
    expect(await server.restoreRooms()).toBe(TABLES);
    expect(server.stats.impreza.members(created.party)).toHaveLength(PARTY_MAX_MEMBERS);
    // Większość telefonów wraca tokenem, a co dziesiąty go zgubił i siada przy swoim stole jeszcze raz z sali.
    for (const [i, { nick, seat, token }] of before.entries()) {
      seats.set(nick, i % 10 === 9 ? await joinRoom(seat.roomId, as(nick)) : await comeBack(seat, token));
    }
    await tick();
    check();
    for (const seat of seats.values()) expect(view(seat).phase).toBe("playing");
  };
  await play(["stoper", "turniej", "kapsle", "minigolf", "statki", "podrobka"], { after: 6, run: restart });

  // Ten sam skład trzy razy przy tym samym stole: trzecia wygrana jest już bez premii.
  await play(["stoper", "kapsle", "kapsle", "wyscig-kurczakow", "igrzyska", "stoper"]);
  await play(["stoper", "kapsle", "kapsle", "minigolf", "seria", "stoper"]);
  await play(["stoper", "kapsle", "kapsle", "minigolf", "turniej", "stoper"]);

  expect(book.matches()).toBe(36);
  const total = [...book.sums.values()];
  expect(total.filter((sum) => sum.wins > 0).length).toBeGreaterThan(6);
  // Premia obcięta choć raz: wygrane warte 4 dałyby więcej, niż jest w tabeli.
  expect(total.some((sum) => sum.points < sum.matches + 3 * sum.wins)).toBe(true);
  expect(book.sums.get(ADMIN)).toEqual({ points: 0, wins: 0, matches: 0 });

  // Koniec z ręki kogokolwiek innego odpada, a nieobecny administrator dalej może zamknąć imprezę.
  const { impreza } = server.stats;
  expect(impreza.admin(created.party, impreza.member(created.party, keyOf(GUESTS[0]))!.id, { type: "end" })).toBe("forbidden");
  expect(impreza.admin(created.party, impreza.member(created.party, keyOf(ADMIN))!.id, { type: "end" })).toBeNull();
  expect(impreza.summary(created.party, null).standings.reduce((sum, row) => sum + row.points, 0)).toBe(total.reduce((sum, row) => sum + row.points, 0));
}, 120_000);

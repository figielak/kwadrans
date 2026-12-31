import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import type { AddressInfo, Server } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ktoZNas, PARTY_IDLE_HOURS } from "@kwadrans/games";
import express from "express";
import { afterEach, beforeEach, expect, it } from "vitest";
import { imprezaRouter } from "./imprezaApi.ts";
import type { PartyTable } from "./LobbyRoom.ts";
import { openStats } from "./stats.ts";

// „Kto z nas?” podpięte pod prawdziwe API imprezy. Zasady i tajność ma `ktoZNas.test.ts`, tu jest to, co widać z sali, z TV i ze stołów.
const { QUESTION_SECONDS, REVEAL_SECONDS, ROUNDS } = ktoZNas;
const HOUR = 3_600_000;
const GUESTS = ["Ola", "Kuba", "Iga", "Jan"];

let dir: string;
let server: Server;
let base: string;
let now: number;
let live: PartyTable[];
let stats: ReturnType<typeof openStats>;
let api: ReturnType<typeof imprezaRouter>;

/** Start serwera na tym samym pliku bazy; drugi raz to restart, po którym wiadomo tylko to, co w nim stoi. */
function boot() {
  stats = openStats(join(dir, "games.db"));
  const tables = { list: () => live, withTables: () => new Set<number>(), isRoomCode: () => false, close: () => {}, unseat: () => {} };
  api = imprezaRouter(stats.impreza, stats.ktoZNas, tables, { now: () => now });
}
beforeEach(async () => {
  now = Date.UTC(2026, 11, 31, 20);
  live = [];
  dir = mkdtempSync(join(tmpdir(), "kwadrans-kto-z-nas-"));
  boot();
  const app = express();
  app.use("/api/impreza", (req, res, next) => api.router(req, res, next));
  server = app.listen(0);
  await once(server, "listening");
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/impreza`;
});
afterEach(() => {
  server.close();
  rmSync(dir, { recursive: true, force: true });
});

/** Telefon z własnym kluczem; bez nicku nie wysyła klucza, jak TV. */
function phone(nick: string | null) {
  const call = async (method: string, path: string, body?: unknown) => {
    const res = await fetch(base + path, {
      method,
      headers: { ...(nick && { "x-impreza-key": `klucz-urzadzenia-${nick}` }), ...(body !== undefined && { "content-type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, text, json: /^[{[]/.test(text) ? JSON.parse(text) : null };
  };
  return { get: (path: string) => call("GET", path), post: (path: string, body: unknown) => call("POST", path, body) };
}
type Phone = ReturnType<typeof phone>;
const tv = phone(null);

async function party(...nicks: string[]) {
  const ala = phone("Ala");
  const code: string = (await ala.post("", { nick: "Ala", name: "Sylwester" })).json.code;
  const others = nicks.map(phone);
  for (const [i, by] of others.entries()) expect((await by.post(`/${code}/join`, { nick: nicks[i] })).status).toBe(200);
  return { code, ala, others, id: stats.impreza.find(code)!.id };
}
const hall = async (code: string, by: Phone) => (await by.get(`/${code}/hall`)).json;
const look = async (code: string, by: Phone): Promise<ktoZNas.View> => (await by.get(`/${code}/kto-z-nas`)).json.game;
const act = async (code: string, by: Phone, body: object) => by.post(`/${code}/kto-z-nas`, { id: (await look(code, by))?.id, ...body });
const table = (nick: string, member: number, phase: PartyTable["phase"]): PartyTable => ({
  code: "STOL", gameId: "kapsle", phase, free: 5, elapsedMs: null, players: [{ nick, color: "#3b9eff", connected: true }], members: [member],
});

/** Zbiórka Ali i czworga gości (id 1-5); Zoe (6) jest na imprezie, ale nie dołącza. */
async function gather() {
  const p = await party(...GUESTS, "Zoe");
  const players = [p.ala, ...p.others.slice(0, 4)];
  expect((await act(p.code, p.ala, { type: "open", category: "rozgrzewka" })).status).toBe(200);
  for (const by of players.slice(1)) expect((await act(p.code, by, { type: "join" })).status).toBe(200);
  return { ...p, players, zoe: p.others[4] };
}
async function playing() {
  const p = await gather();
  expect((await act(p.code, p.ala, { type: "start" })).status).toBe(200);
  return p;
}

it("sala widzi kafel i kto jest w grze, a pytania ani głosu nie niosą ani sala, ani TV", async () => {
  const { code, ala, players, zoe } = await playing();
  await act(code, players[1], { type: "vote", round: 0, vote: 3, guess: 4 });
  const { question } = await look(code, ala);
  const seen = await zoe.get(`/${code}/hall`);
  expect(seen.json.ktoZNas).toEqual({ id: expect.any(String), phase: "question", host: "Ala", players: 5, round: 0, rounds: ROUNDS, joined: false });
  expect((await hall(code, ala)).ktoZNas.joined).toBe(true);
  expect(seen.json.people.map((p: { status: string }) => p.status)).toEqual(["game", "game", "game", "game", "game", "hall"]);
  const board = await tv.get(`/${code}/tv`);
  for (const { status, text } of [seen, board, await zoe.get(`/${code}/kto-z-nas`)]) {
    expect(status).toBe(200);
    expect(text).not.toContain(question);
    expect(text).not.toMatch(/ballots|guess|"vote"|hits|klucz/);
  }
  // TV nie mówi nawet, że gra trwa: pokazuje wyłącznie wyniki.
  expect(board.text).not.toMatch(/kto-?z-?nas/i);
  expect((await tv.get(`/${code}/kto-z-nas/tv`)).json).toEqual({ show: null });
});

it("bez gry kafel jest pusty, a po przerwaniu osoby wracają na salę", async () => {
  const { code, ala, others: [ola] } = await party("Ola");
  expect((await hall(code, ala)).ktoZNas).toBeNull();
  await act(code, ola, { type: "open", category: "mieszane" });
  await hall(code, ola);
  expect((await hall(code, ala)).people[1].status).toBe("game");
  await act(code, ola, { type: "stop" });
  expect((await hall(code, ala)).people[1].status).toBe("hall");
});

it("kto jest w grze, tego nie da się zaprosić do stołu ani wziąć do Czółka", async () => {
  const { code, ala, players: [, ola], zoe } = await gather();
  live = [table("Zoe", 6, "lobby")];
  await hall(code, ola);
  expect(await zoe.post(`/${code}/invite`, { member: 2, table: "STOL" })).toMatchObject({ status: 409, json: { refusal: "playing" } });
  live = [];
  expect(await ala.post(`/${code}/local`, { game: "czolko", people: [1, 2, 6] })).toMatchObject({ status: 409, json: { refusal: "playing" } });
});

it("zaproszenie sprzed dołączenia do gry nie wyskakuje w jej trakcie", async () => {
  const { code, others: [ola, kuba] } = await party("Ola", "Kuba");
  live = [table("Kuba", 3, "lobby")];
  await hall(code, ola);
  expect((await kuba.post(`/${code}/invite`, { member: 2, table: "STOL" })).status).toBe(204);
  expect((await hall(code, ola)).invites).toHaveLength(1);
  await act(code, ola, { type: "open", category: "rozgrzewka" });
  expect((await hall(code, ola)).invites).toEqual([]);
});

it("kto gra przy stole albo w Czółko, nie zakłada gry ani do niej nie dołącza; przed partią przy stole może", async () => {
  const { code, ala, others: [ola, kuba, iga] } = await party(...GUESTS);
  live = [table("Ola", 2, "playing")];
  expect(await act(code, ola, { type: "open", category: "rozgrzewka" })).toMatchObject({ status: 409, json: { refusal: "playing" } });
  await act(code, ala, { type: "open", category: "rozgrzewka" });
  expect(await act(code, ola, { type: "join" })).toMatchObject({ status: 409, json: { refusal: "playing" } });
  live = [table("Ola", 2, "lobby")];
  expect((await act(code, ola, { type: "join" })).status).toBe(200);
  live = [];
  expect((await kuba.post(`/${code}/local`, { game: "czolko", people: [3, 4, 5] })).status).toBe(200);
  expect(await act(code, iga, { type: "join" })).toMatchObject({ status: 409, json: { refusal: "playing" } });
});

it("usunięcie i zwolnienie nicku zabierają też miejsce w grze", async () => {
  const { code, ala, id } = await gather();
  expect((await ala.post(`/${code}/admin`, { type: "remove", member: 5 })).status).toBe(204);
  expect((await ala.post(`/${code}/admin`, { type: "release", member: 4 })).status).toBe(204);
  expect((await look(code, ala)).players.map((p) => p.nick)).toEqual(["Ala", "Ola", "Kuba"]);
  // Nowy telefon z tym nickiem przejmuje punkty, ale do gry dołącza sam.
  expect((await phone("nowy").post(`/${code}/join`, { nick: "Iga" })).json).toEqual({ member: 4 });
  expect(stats.ktoZNas.tile(id, 4, now)!.joined).toBe(false);
});

it("koniec imprezy kasuje grę bez punktów", async () => {
  const { code, ala, id } = await playing();
  expect((await ala.post(`/${code}/admin`, { type: "end" })).status).toBe(204);
  expect((await ala.get(`/${code}/kto-z-nas`)).status).toBe(410);
  expect((await tv.get(`/${code}/kto-z-nas/tv`)).status).toBe(410);
  expect(stats.ktoZNas.tile(id, 1, now)).toBeNull();
  expect((await ala.get(`/${code}/summary`)).json.matches).toBe(0);
});

it("sprzątanie nie kończy imprezy w trakcie gry, także po restarcie, a porzuconą już tak", async () => {
  const { code, ala } = await party(...GUESTS);
  now += PARTY_IDLE_HOURS * HOUR;
  await act(code, ala, { type: "open", category: "rozgrzewka" });
  boot();
  api.sweep();
  expect(stats.impreza.find(code)!.ended).toBe(false);
  now += HOUR;
  api.sweep();
  expect(stats.impreza.find(code)!.ended).toBe(true);
});

it("partia toczy się dalej po restarcie, a wynik trafia do tabeli i historii raz", async () => {
  const { code, ala, players, id } = await playing();
  for (let round = 0; round < ROUNDS; round++) {
    // Wszyscy wskazują Alę, a trafia tylko Ola.
    for (const [i, by] of players.entries()) {
      expect((await act(code, by, { type: "vote", round, vote: 1, guess: i === 1 ? 1 : 2 })).status).toBe(200);
      if (round !== 3 || i !== 2) continue;
      boot();
      expect(await look(code, ala)).toMatchObject({ phase: "question", round: 3, answered: 3, mine: { vote: 1, guess: 2 } });
    }
    expect((await tv.get(`/${code}/kto-z-nas/tv`)).json.show).toMatchObject({ kind: "reveal", round, reveal: { leaders: [{ nick: "Ala" }], count: 5, votes: 5 } });
    now += REVEAL_SECONDS * 1000;
    await hall(code, ala);
  }
  expect((await tv.get(`/${code}/kto-z-nas/tv`)).json.show).toMatchObject({ kind: "final", rows: [{ nick: "Ola", score: 8, points: 4 }, {}, {}, {}, {}] });
  boot();
  const { standings, matches } = await hall(code, ala);
  expect(matches).toBe(1);
  expect(standings[0]).toMatchObject({ nick: "Ola", points: 4, wins: 1 });
  expect(standings.at(-1)).toMatchObject({ nick: "Zoe", points: 0, matches: 0 });
  const board = (await tv.get(`/${code}/tv`)).json;
  expect(board).toMatchObject({ matches: 1, last: [{ gameId: "kto-z-nas" }] });
  expect(board.last[0].players).toHaveLength(5);
  expect(stats.impreza.matches(id)).toBe(1);
});

it("trzydzieści osób z jednego adresu odpowiada naraz", async () => {
  const { code, ala, others } = await party(...Array.from({ length: 29 }, (_, i) => `Gosc${i + 1}`));
  await act(code, ala, { type: "open", category: "mieszane" });
  for (const by of others) expect((await act(code, by, { type: "join" })).status).toBe(200);
  await act(code, ala, { type: "start" });
  const answers = await Promise.all([ala, ...others].map((by) => act(code, by, { type: "vote", round: 0, vote: 7, guess: 7 })));
  expect(answers.every(({ status }) => status === 200)).toBe(true);
  expect(await look(code, ala)).toMatchObject({ phase: "reveal", hit: true, reveal: { leaders: [{ id: 7 }], count: 30, votes: 30 } });
  now += REVEAL_SECONDS * 1000;
  expect(await look(code, ala)).toMatchObject({ phase: "question", round: 1, score: 1, msLeft: QUESTION_SECONDS * 1000 });
});

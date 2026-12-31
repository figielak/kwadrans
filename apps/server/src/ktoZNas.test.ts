import { once } from "node:events";
import type { AddressInfo, Server } from "node:net";
import { DatabaseSync } from "node:sqlite";
import { ktoZNas } from "@kwadrans/games";
import express from "express";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mountKtoZNas, openKtoZNas } from "./ktoZNas.ts";
import { openStats } from "./stats.ts";

const { QUESTION_SECONDS, REVEAL_SECONDS, ROUNDS, TV_FINAL_MS } = ktoZNas;
type View = ktoZNas.View;

// „Kto z nas?” przez prawdziwe HTTP: osobę rozpoznaje klucz urządzenia, a głosy nie wychodzą w żadnej odpowiedzi.
const NICKS = ["Ala", "Bartek", "Celina", "Darek", "Ela"];
let server: Server;
let base: string;
let now: number;
let db: DatabaseSync;
let impreza: ReturnType<typeof openStats>["impreza"];
let game: ReturnType<typeof openKtoZNas>;
let party: number;
let code: string;
let busy: number[];

const keyOf = (nick: string) => `klucz-urzadzenia-${nick}`;
const call = async (nick: string | null, path = "", body?: unknown) => {
  const res = await fetch(`${base}/${code}/kto-z-nas${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { ...(nick && { "x-impreza-key": keyOf(nick) }), ...(body !== undefined && { "content-type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, text, json: text.startsWith("{") ? JSON.parse(text) : null };
};
const look = async (nick: string): Promise<View> => (await call(nick)).json.game;
const act = async (nick: string, body: object) => call(nick, "", { id: (await look(nick))?.id, ...body });
const start = async (people = NICKS) => {
  await act(people[0], { type: "open", category: "rozgrzewka" });
  for (const nick of people.slice(1)) expect((await act(nick, { type: "join" })).status).toBe(200);
  expect((await act(people[0], { type: "start" })).status).toBe(200);
};
const answer = async (nick: string, vote: number, guess: number) => act(nick, { type: "vote", round: (await look(nick)).round, vote, guess });
/** Dogrywa partię: Ala dostaje wszystkie głosy, a trafia tylko Bartek (id 2). */
async function playOut(people = NICKS) {
  for (let round = 0; round < ROUNDS; round++) {
    for (const nick of people) await answer(nick, 1, nick === "Bartek" ? 1 : 3);
    now += REVEAL_SECONDS * 1000;
    await look("Ala");
  }
}

beforeEach(async () => {
  now = Date.UTC(2026, 11, 31, 20);
  busy = [];
  db = new DatabaseSync(":memory:");
  impreza = openStats(":memory:").impreza;
  game = openKtoZNas(db, impreza);
  ({ party, code } = impreza.create({ nick: "Ala", name: "Sylwester", key: keyOf("Ala") }, () => false, now));
  for (const nick of NICKS.slice(1)) impreza.join(party, nick, keyOf(nick), now);
  const app = express();
  app.use(express.json());
  const router = express.Router();
  // W `imprezaApi.ts` te dwie funkcje już są; tu ich najprostszy odpowiednik.
  mountKtoZNas(router, () => game, {
    now: () => now,
    busy: (_party, nick) => busy.includes(NICKS.indexOf(nick) + 1),
    partyOf: (req, res) => impreza.find(String(req.params.code)) ?? (res.sendStatus(404), null),
    memberOf: (req, res, p) => impreza.member(p.id, req.get("x-impreza-key") ?? "") ?? (res.sendStatus(401), null),
  });
  app.use("/api/impreza", router);
  server = app.listen(0);
  await once(server, "listening");
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/impreza`;
});
afterEach(() => void server.close());

describe("wejście", () => {
  it("bez gry widok jest pusty, a obcy dostaje 401", async () => {
    expect(await call("Ala")).toMatchObject({ status: 200, json: { game: null } });
    expect((await call("Obcy")).status).toBe(401);
    expect((await call(null, "", { type: "open", category: "rozgrzewka" })).status).toBe(401);
  });
  it("odrzuca zepsutą treść", async () => {
    for (const body of [{}, { type: "open", category: "inna" }, { type: "vote", id: "x" }]) expect((await call("Ala", "", body)).status).toBe(400);
  });
  it("zakłada ją dowolna osoba, reszta dołącza sama, a drugiej naraz nie ma", async () => {
    expect((await act("Bartek", { type: "open", category: "absurdalne" })).json.game).toMatchObject({ phase: "lobby", host: 2, joined: true });
    expect(await look("Ala")).toMatchObject({ joined: false, players: [{ id: 2, nick: "Bartek" }] });
    expect(await act("Ala", { type: "open", category: "rozgrzewka" })).toMatchObject({ status: 409, json: { refusal: "phase" } });
    expect((await act("Ala", { type: "join" })).json.game).toMatchObject({ joined: true });
  });
  it("kto gra teraz przy stole, nie dołączy", async () => {
    await act("Ala", { type: "open", category: "rozgrzewka" });
    busy = [2];
    expect(await act("Bartek", { type: "join" })).toMatchObject({ status: 409, json: { refusal: "playing" } });
  });
  it("ruch z poprzedniej gry nie trafia w następną", async () => {
    await act("Ala", { type: "open", category: "rozgrzewka" });
    const { id } = await look("Ala");
    await act("Ala", { type: "stop" });
    await act("Ala", { type: "open", category: "rozgrzewka" });
    expect(await call("Ala", "", { type: "stop", id })).toMatchObject({ status: 409, json: { refusal: "phase" } });
  });
  it("po końcu imprezy odmawia, a zamknięcie kasuje grę", async () => {
    await start();
    impreza.end(party, now);
    game.close(party);
    expect((await call("Ala")).status).toBe(410);
    expect((await call("Ala", "", { type: "open", category: "rozgrzewka" })).status).toBe(410);
    expect((await call(null, "/tv")).status).toBe(410);
    expect(game.tile(party, 1, now)).toBeNull();
  });
});

describe("tajność w odpowiedziach", () => {
  it("cudzy głos nie pojawia się nikomu: ani w trakcie, ani w odsłonie, ani na TV", async () => {
    await start();
    await answer("Bartek", 3, 1);
    await answer("Celina", 4, 5);
    for (const nick of ["Ala", "Darek"]) {
      const { text, json } = await call(nick);
      expect(json.game).toMatchObject({ answered: 2, mine: null, reveal: null });
      expect(text).not.toMatch(/ballots|hits|scores|active|questions/);
    }
    expect((await call(null, "/tv")).json).toEqual({ show: null });
    await answer("Darek", 3, 3);
    now += QUESTION_SECONDS * 1000;
    const ala = await call("Ala");
    expect(ala.json.game).toMatchObject({ phase: "reveal", hit: null, reveal: { leaders: [{ id: 3, nick: "Celina" }], count: 2, votes: 3 } });
    const tv = await call(null, "/tv");
    expect(tv.json.show).toEqual({ kind: "reveal", id: ala.json.game.id, round: 0, rounds: ROUNDS, reveal: ala.json.game.reveal });
    // W bazie po odsłonie też nie ma już, kto jak głosował.
    const saved = JSON.parse((db.prepare("SELECT state FROM party_kto_z_nas").get() as { state: string }).state);
    expect(saved.state).toMatchObject({ phase: "reveal", ballots: {} });
  });
  it("kafel na sali mówi tylko, co trwa i kto prowadzi", async () => {
    await start();
    expect(game.tile(party, 1, now)).toEqual({ id: expect.any(String), phase: "question", host: "Ala", players: 5, round: 0, rounds: ROUNDS, joined: true });
  });
});

describe("przebieg", () => {
  it("cała partia zapisuje się na imprezie raz, z punktami za grę i za wygraną", async () => {
    await start();
    await playOut();
    const { phase, rows } = await look("Celina");
    expect(phase).toBe("over");
    expect(rows.map(({ nick, score, place, points }) => [nick, score, place, points])).toEqual([["Bartek", 8, 1, 4], ["Ala", 0, 2, 1], ["Celina", 0, 2, 1], ["Darek", 0, 2, 1], ["Ela", 0, 2, 1]]);
    await look("Ala");
    expect(impreza.matches(party)).toBe(1);
    expect(impreza.last(party, 1, now)[0]).toMatchObject({ gameId: "kto-z-nas", players: [{ nick: "Bartek", place: 1, points: 4 }, {}, {}, {}, {}] });
  });
  it("telewizor pokazuje tabelę przez chwilę i oddaje ekran", async () => {
    await start();
    await playOut();
    expect((await call(null, "/tv")).json.show).toMatchObject({ kind: "final", rows: [{ nick: "Bartek" }, {}, {}, {}, {}] });
    now += TV_FINAL_MS + 1;
    expect((await call(null, "/tv")).json.show).toBeNull();
  });
  it("przerwana gra nie daje punktów; przerwać może prowadzący i administrator", async () => {
    await act("Bartek", { type: "open", category: "rozgrzewka" });
    expect((await act("Celina", { type: "stop" })).json).toEqual({ refusal: "forbidden" });
    expect((await act("Ala", { type: "stop" })).json.game).toMatchObject({ phase: "over", stopped: "host" });
    expect(impreza.matches(party)).toBe(0);
  });
  it("druga gra ma inne pytania i nie bierze nikogo automatycznie", async () => {
    const seen = async () => {
      await start();
      const asked: string[] = [];
      for (let i = 0; i < ROUNDS; i++) {
        asked.push((await look("Ala")).question!);
        for (const nick of NICKS) await answer(nick, 1, 1);
        now += REVEAL_SECONDS * 1000;
        await look("Ala");
      }
      return asked;
    };
    const first = await seen();
    const second = await seen();
    expect(new Set([...first, ...second]).size).toBe(2 * ROUNDS);
    await act("Ala", { type: "open", category: "rozgrzewka" });
    expect((await look("Bartek")).joined).toBe(false);
  });
  it("usunięta z imprezy osoba znika z gry sama, a zwolniony nick przez `forget`", async () => {
    await start();
    impreza.admin(party, 1, { type: "remove", member: 5 }, now);
    expect((await look("Ala")).players.map((p) => p.nick)).toEqual(["Ala", "Bartek", "Celina", "Darek"]);
    game.forget(party, 4, now);
    expect(await look("Ala")).toMatchObject({ phase: "over", stopped: "few" });
  });
});

describe("restart serwera", () => {
  it("gra wraca z odpowiedziami, punktami i pytaniami", async () => {
    await start();
    await answer("Ala", 2, 3);
    const before = await look("Ala");
    game = openKtoZNas(db, impreza);
    expect(await look("Ala")).toEqual(before);
    await playOut();
    expect(impreza.matches(party)).toBe(1);
  });
  it("wynik zapisany tuż przed awarią nie liczy się drugi raz", async () => {
    await start();
    for (let round = 0; round < ROUNDS - 1; round++) {
      for (const nick of NICKS) await answer(nick, 1, 1);
      now += REVEAL_SECONDS * 1000;
      await look("Ala");
    }
    for (const nick of NICKS) await answer(nick, 1, 1);
    const saved = db.prepare("SELECT state FROM party_kto_z_nas").get() as { state: string };
    now += REVEAL_SECONDS * 1000;
    await look("Ala");
    db.prepare("UPDATE party_kto_z_nas SET state = ?").run(saved.state);
    game = openKtoZNas(db, impreza);
    expect(await look("Ala")).toMatchObject({ phase: "over", rows: [{ points: 1 }, {}, {}, {}, {}] });
    expect(impreza.matches(party)).toBe(1);
  });
  it("zepsuty zapis i zapis starszej wersji znikają bez błędu", async () => {
    for (const state of ["{zepsute", JSON.stringify({ version: 0, state: {} })]) {
      await start();
      db.prepare("UPDATE party_kto_z_nas SET state = ?").run(state);
      game = openKtoZNas(db, impreza);
      expect(await call("Ala")).toMatchObject({ status: 200, json: { game: null } });
    }
  });
});

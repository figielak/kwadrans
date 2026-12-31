import { once } from "node:events";
import type { AddressInfo, Server } from "node:net";
import { defaultLook, PARTY_IDLE_HOURS } from "@kwadrans/games";
import express from "express";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { imprezaRouter, type PartyTables } from "./imprezaApi.ts";
import type { PartyTable } from "./LobbyRoom.ts";
import { openStats } from "./stats.ts";

// 35-06: impreza przez prawdziwe HTTP. Osobę rozpoznaje klucz w nagłówku, a odpowiedzi sali i TV nigdy go nie niosą.
const HOUR = 3_600_000;

let server: Server;
let base: string;
let now: number;
let stats: ReturnType<typeof openStats>;
let api: ReturnType<typeof imprezaRouter>;
let live: PartyTable[];
let closed: number[];
let unseated: number[];
let rooms: string[];

beforeEach(async () => {
  now = new Date(2026, 11, 31, 20, 0).getTime();
  stats = openStats(":memory:");
  live = [];
  closed = [];
  unseated = [];
  rooms = [];
  const tables: PartyTables = {
    list: () => live,
    withTables: () => new Set(live.length ? [1] : []),
    isRoomCode: (code) => rooms.includes(code),
    close: (party) => void closed.push(party),
    unseat: (_party, member) => void unseated.push(member),
  };
  api = imprezaRouter(stats.impreza, stats.ktoZNas, tables, { now: () => now });
  const app = express();
  app.use("/api/impreza", api.router);
  server = app.listen(0);
  await once(server, "listening");
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/impreza`;
});
afterEach(() => void server.close());

const keyFor = (nick: string) => `klucz-urzadzenia-${nick}`;
/** Telefon z własnym kluczem; bez nicku nie wysyła klucza, jak TV. */
function phone(nick: string | null, ip = "10.0.0.1") {
  const call = async (method: string, path: string, body?: unknown) => {
    const res = await fetch(base + path, {
      method,
      headers: { "cf-connecting-ip": ip, ...(nick && { "x-impreza-key": keyFor(nick) }), ...(body !== undefined && { "content-type": "application/json" }) },
      body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    });
    const text = await res.text();
    let json: any = null;
    try {
      json = JSON.parse(text);
    } catch {}
    return { status: res.status, json, text, headers: res.headers };
  };
  return { get: (path = "") => call("GET", path), post: (path: string, body?: unknown) => call("POST", path, body) };
}
/** Impreza Ali; reszta dołącza kodem. */
async function party(...nicks: string[]) {
  const ala = phone("Ala");
  const { json } = await ala.post("", { nick: "Ala", name: "Sylwester" });
  const code: string = json.code;
  const others = [];
  for (const nick of nicks) {
    const other = phone(nick);
    expect((await other.post(`/${code}/join`, { nick })).status).toBe(200);
    others.push(other);
  }
  return { code, ala, others, id: stats.impreza.find(code)!.id };
}
const table = (over: Partial<PartyTable> = {}): PartyTable => ({
  code: "STOL", gameId: "kapsle", phase: "playing", free: 4, elapsedMs: 5000,
  players: [{ nick: "Ala", color: "#3b9eff", connected: true }, { nick: "Ola", color: "#ffc53d", connected: false }], members: [1, 2], ...over,
});

describe("założenie i dołączanie", () => {
  it("zakłada imprezę, a kod mówi, że istnieje", async () => {
    const { code } = await party();
    expect(await phone(null).get(`/${code.toLowerCase()}`)).toMatchObject({ status: 200, json: { code, name: "Sylwester", ended: false } });
    expect((await phone(null).get("/ZZZZ")).status).toBe(404);
  });
  it("odrzuca zły klucz, nick i treść", async () => {
    expect((await phone(null).post("", { nick: "Ala" })).status).toBe(400);
    expect((await phone("Ala").post("", { nick: " " })).status).toBe(400);
    expect((await phone("Ala").post("", { nick: "Ala", name: "x".repeat(99) })).status).toBe(400);
    expect((await phone("Ala").post("", "{zepsute")).status).toBe(400);
    const { code } = await party();
    expect((await phone("Ola").post(`/${code}/join`, { nick: 3 })).status).toBe(400);
    expect((await phone(null).post(`/${code}/join`, { nick: "Ola" })).status).toBe(400);
  });
  it("zajęty nick i koniec imprezy to odmowa z powodem", async () => {
    const { code, ala } = await party("Ola");
    expect(await phone("X").post(`/${code}/join`, { nick: "ola" })).toMatchObject({ status: 409, json: { refusal: "nick" } });
    await ala.post(`/${code}/admin`, { type: "end" });
    expect(await phone("X").post(`/${code}/join`, { nick: "Kuba" })).toMatchObject({ status: 409, json: { refusal: "ended" } });
  });
  it("trzy nowe imprezy na godzinę z jednego adresu", async () => {
    for (let i = 0; i < 3; i++) expect((await phone("Ala").post("", { nick: "Ala" })).status).toBe(200);
    expect((await phone("Ala").post("", { nick: "Ala" })).status).toBe(429);
    expect((await phone("Ala", "10.0.0.2").post("", { nick: "Ala" })).status).toBe(200);
    now += HOUR + 1;
    expect((await phone("Ala").post("", { nick: "Ala" })).status).toBe(200);
  });
  it("dwadzieścia złych kodów na minutę, a uczestnicy z tego samego adresu dalej widzą salę", async () => {
    const { code, ala } = await party();
    for (let i = 0; i < 20; i++) expect((await phone(null).get("/ZZZZ")).status).toBe(404);
    for (const path of ["/ZZZZ", "/ZZZZ/tv", `/${code}`]) expect((await phone(null).get(path)).status).toBe(429);
    expect((await phone("Y").post("/ZZZZ/join", { nick: "Y" })).status).toBe(429);
    expect((await ala.get(`/${code}/hall`)).status).toBe(200);
    now += 60_001;
    expect((await phone(null).get(`/${code}`)).status).toBe(200);
  });
});

describe("kod zwykłego pokoju", () => {
  it("nie zużywa limitu złych kodów: ekran główny pyta tak o każdy wpisany kod", async () => {
    const { code } = await party();
    rooms = ["POKJ"];
    for (let i = 0; i < 25; i++) expect((await phone(null).get("/pokj")).status).toBe(404);
    expect((await phone(null).get(`/${code}`)).status).toBe(200);
  });
});

describe("sala", () => {
  it.each([
    ["mafia", 7, { roles: { Ala: "mafia" }, picks: { Ala: "Ola" }, cards: { Ola: "peek" }, partners: ["Kuba"] }],
    ["pod-przykrywka", 7, { roles: { Ala: "agent" }, words: { majority: "Kawa", agent: "Herbata" }, word: "Kawa", picks: { Ala: "Ola" } }],
    ["tajniacy", 8, { key: ["assassin"], words: ["sekret"], history: [] }],
    ["bez-filtra", 4, { hands: { Ala: ["a001"] }, submitted: { Ala: "a002" }, ballot: [{ player: "Ala", cardId: "a002" }] }],
  ] as const)("sala i telewizor pokazują tylko publiczne dane stołu: %s", async (gameId, free, secrets) => {
    const { code, ala } = await party("Ola");
    live = [{ ...table({ gameId, free }), ...secrets }];
    for (const response of [await ala.get(`/${code}/hall`), await phone(null).get(`/${code}/tv`)]) {
      expect(response.status).toBe(200);
      expect(response.json.tables).toEqual([{ code: "STOL", gameId, phase: "playing", free, players: table().players, elapsedMs: 5000 }]);
    }
  });
  it("pokazuje osoby, stoły i tabelę; obcy dostaje 401", async () => {
    const { code, ala, others: [ola] } = await party("Ola", "Kuba");
    live = [table()];
    await ola.get(`/${code}/hall`);
    const { json } = await ala.get(`/${code}/hall`);
    expect(json).toMatchObject({ code, name: "Sylwester", me: 1, admin: true, matches: 0, invites: [] });
    expect(json.people).toEqual([
      { id: 1, nick: "Ala", look: defaultLook("Ala"), admin: true, status: "table", table: "STOL" },
      { id: 2, nick: "Ola", look: defaultLook("Ola"), admin: false, status: "hall", table: null },
      { id: 3, nick: "Kuba", look: defaultLook("Kuba"), admin: false, status: "away", table: null },
    ]);
    expect(json.tables).toEqual([{ code: "STOL", gameId: "kapsle", phase: "playing", free: 4, elapsedMs: 5000, players: table().players }]);
    expect(json.standings).toHaveLength(3);
    expect((await phone("Obcy").get(`/${code}/hall`)).status).toBe(401);
    expect((await phone(null).get(`/${code}/hall`)).status).toBe(401);
  });
  it("kto nie pytał od 15 s, jest poza salą", async () => {
    const { code, ala, others: [ola] } = await party("Ola");
    await ola.get(`/${code}/hall`);
    now += 14_000;
    expect((await ala.get(`/${code}/hall`)).json.people[1].status).toBe("hall");
    now += 2000;
    expect((await ala.get(`/${code}/hall`)).json.people[1].status).toBe("away");
  });
  it("stołu, przy którym nikt nie ma połączenia, nie widać", async () => {
    const { code, ala } = await party();
    live = [table({ players: [{ nick: "Ola", color: "#ffc53d", connected: false }] })];
    expect((await ala.get(`/${code}/hall`)).json.tables).toEqual([]);
    expect((await phone(null).get(`/${code}/tv`)).json.tables).toEqual([]);
  });
  it("sala, TV i podsumowanie nie niosą klucza, skrótu, IP ani id uczestników stołu", async () => {
    const { code, ala, id } = await party("Ola");
    live = [table()];
    stats.impreza.record(id, { gameId: "kapsle", rows: [{ id: 1, place: 1 }, { id: 2, place: 2 }], seconds: 60 }, now);
    const answers = [await ala.get(`/${code}/hall`), await phone(null).get(`/${code}/tv`)];
    await ala.post(`/${code}/admin`, { type: "end" });
    answers.push(await ala.get(`/${code}/summary`), await phone(null).get(`/${code}/summary`));
    for (const { status, text, headers } of answers) {
      expect(status).toBe(200);
      expect(text).not.toMatch(/klucz|hash|10\.0\.0|members|session/i);
      expect(text).not.toMatch(/[0-9a-f]{32}/);
      expect(headers.get("cache-control")).toBe("no-store");
    }
  });
});

describe("zaproszenia", () => {
  /** Ala siedzi przy stole, Ola jest na sali. */
  async function invited() {
    const p = await party("Ola", "Kuba");
    live = [table({ phase: "lobby", players: [{ nick: "Ala", color: "#3b9eff", connected: true }], members: [1], free: 5 })];
    await p.others[0].get(`/${p.code}/hall`);
    const invite = (from = p.ala, body: unknown = { member: 2, table: "STOL" }) => from.post(`/${p.code}/invite`, body);
    const seen = async () => (await p.others[0].get(`/${p.code}/hall`)).json.invites;
    return { ...p, invite, seen };
  }
  it("zaproszona osoba widzi kto, dokąd i w co, przez dwie minuty", async () => {
    const { invite, seen } = await invited();
    expect((await invite()).status).toBe(204);
    expect(await seen()).toEqual([{ id: expect.any(Number), from: "Ala", table: "STOL", gameId: "kapsle", msLeft: 120_000 }]);
    now += 119_000;
    expect((await seen())[0].msLeft).toBe(1000);
    now += 1001;
    expect(await seen()).toEqual([]);
  });
  it("powtórka od tej samej osoby to dalej jedno zaproszenie z tym samym numerem", async () => {
    const { invite, seen } = await invited();
    await invite();
    const [first] = await seen();
    now += 60_000;
    await seen();
    expect((await invite()).status).toBe(204);
    expect(await seen()).toEqual([{ ...first, msLeft: 120_000 }]);
  });
  it("znika, gdy stół się zamknie, zapełni albo zapraszający od niego odejdzie, i gdy zaproszona osoba usiądzie", async () => {
    const { invite, seen } = await invited();
    await invite();
    const [open] = live;
    for (const now of [[], [{ ...open, free: 0 }], [{ ...open, players: [{ nick: "Kuba", color: "#46a758", connected: true }], members: [3] }], [{ ...open, players: [...open.players, { nick: "Ola", color: "#ffc53d", connected: true }], members: [1, 2] }]]) {
      live = now;
      expect(await seen()).toEqual([]);
    }
  });
  it("odmawia z powodem: poza salą, przy stole, pełny stół, nie mój stół", async () => {
    const { invite, others: [ola] } = await invited();
    expect(await invite(undefined, { member: 3, table: "STOL" })).toMatchObject({ status: 409, json: { refusal: "away" } });
    expect(await invite(ola, { member: 3, table: "STOL" })).toMatchObject({ status: 409, json: { refusal: "closed" } });
    expect(await invite(undefined, { member: 2, table: "BRAK" })).toMatchObject({ status: 409, json: { refusal: "closed" } });
    expect(await invite(undefined, { member: 99, table: "STOL" })).toMatchObject({ status: 409, json: { refusal: "unknown" } });
    live = [{ ...live[0], free: 0 }];
    expect(await invite()).toMatchObject({ status: 409, json: { refusal: "fullTable" } });
    live = [{ ...live[0], free: 3 }, table({ code: "DRUG", players: [{ nick: "Ola", color: "#ffc53d", connected: true }], members: [2] })];
    expect(await invite()).toMatchObject({ status: 409, json: { refusal: "playing" } });
    expect((await invite(phone("Obcy"))).status).toBe(401);
    expect((await invite(undefined, { member: "2" })).status).toBe(400);
  });
});

describe("TV i podsumowanie", () => {
  it("TV bez klucza widzi całą tabelę, wyniki, pary i liczby", async () => {
    const { code, id } = await party(...Array.from({ length: 11 }, (_, i) => `Gosc${i}`));
    stats.impreza.record(id, { gameId: "kapsle", rows: [{ id: 2, place: 1 }, { id: 1, place: 2 }], seconds: 60 }, now);
    const { json } = await phone(null).get(`/${code}/tv`);
    expect(json).toMatchObject({ code, name: "Sylwester", people: 12, matches: 1, last: [{ gameId: "kapsle", agoMs: 0, players: [{ nick: "Gosc0", points: 4 }, { nick: "Ala", points: 1 }] }], duels: [{ nicks: ["Gosc0", "Ala"], wins: [1, 0], matches: 1 }] });
    expect(json.standings).toHaveLength(12);
    expect(json.standings[0]).toMatchObject({ nick: "Gosc0", points: 4, place: 1 });
  });
  it("podsumowanie jest dopiero po końcu, a sala i TV odsyłają do niego przez 410", async () => {
    const { code, ala, others: [ola] } = await party("Ola");
    expect((await ala.get(`/${code}/summary`)).status).toBe(409);
    await ala.post(`/${code}/admin`, { type: "end" });
    expect((await ola.get(`/${code}/hall`)).status).toBe(410);
    expect((await phone(null).get(`/${code}/tv`)).status).toBe(410);
    expect((await ola.get(`/${code}/summary`)).json).toMatchObject({ name: "Sylwester", me: 2, matches: 0 });
    expect((await phone(null).get(`/${code}/summary`)).json.me).toBeNull();
  });
});

describe("administrator", () => {
  it("gość dostaje 403, obcy 401, a zła akcja 400", async () => {
    const { code, ala, others: [ola] } = await party("Ola");
    expect((await ola.post(`/${code}/admin`, { type: "end" })).status).toBe(403);
    expect((await phone("Obcy").post(`/${code}/admin`, { type: "end" })).status).toBe(401);
    expect((await ala.post(`/${code}/admin`, { type: "points", member: 2 })).status).toBe(400);
    expect(await ala.post(`/${code}/admin`, { type: "remove", member: 1 })).toMatchObject({ status: 409, json: { refusal: "lastAdmin" } });
    expect([closed, unseated]).toEqual([[], []]);
  });
  it("usunięcie i zwolnienie nicku zabiera też miejsce przy stole, a koniec zamyka stoły", async () => {
    const { code, ala, id, others: [ola] } = await party("Ola", "Kuba");
    expect((await ala.post(`/${code}/admin`, { type: "remove", member: 2 })).status).toBe(204);
    expect((await ala.post(`/${code}/admin`, { type: "release", member: 3 })).status).toBe(204);
    expect(unseated).toEqual([2, 3]);
    expect((await ola.get(`/${code}/hall`)).status).toBe(401);
    expect((await ala.post(`/${code}/admin`, { type: "end" })).status).toBe(204);
    expect(closed).toEqual([id]);
  });
});

describe("sprzątanie", () => {
  it("kończy bezczynną imprezę, ale nie taką z działającym stołem", async () => {
    const { code, id } = await party();
    now += PARTY_IDLE_HOURS * HOUR;
    live = [table()];
    api.sweep();
    expect(stats.impreza.find(code)!.ended).toBe(false);
    live = [];
    api.sweep();
    expect(stats.impreza.find(code)!.ended).toBe(true);
    expect(closed).toEqual([id]);
  });
});

// 36-10: partia Czółka na jednym telefonie. Punkty liczy serwer z liczb tur, a wynik przeżywa jego restart.
describe("jeden telefon", () => {
  const people = [1, 2, 3];
  const turns = (ids = people, count = 2) => Array.from({ length: 2 * ids.length }, (_, i) => ({ guesser: ids[i % ids.length], count: i === 0 ? count + 2 : count, best: ids[(i + 1) % ids.length] }));
  const begin = async (code: string, by: ReturnType<typeof phone>, ids = people) => by.post(`/${code}/local`, { game: "czolko", people: ids });
  const points = (id: number) => Object.fromEntries(stats.impreza.standings(id).map((row) => [row.nick, row.points]));

  it("trwająca partia stoi jako stół na sali i na TV, a wynik dodaje punkty raz", async () => {
    const { code, ala, id } = await party("Ola", "Kuba", "Iga");
    const { status, json } = await begin(code, ala);
    expect(status).toBe(200);
    now += 60_000;
    const hall = (await ala.get(`/${code}/hall`)).json;
    expect(hall.tables).toMatchObject([{ gameId: "czolko", phase: "playing", free: 0, elapsedMs: 60_000, phone: true, players: [{ nick: "Ala" }, { nick: "Ola" }, { nick: "Kuba" }] }]);
    expect(hall.people.map((p: any) => p.status)).toEqual(["table", "table", "table", "away"]);
    const tv = await phone(null).get(`/${code}/tv`);
    expect(tv.json.tables).toHaveLength(1);
    // Numer partii pozwala wysłać wynik, więc zna go tylko telefon, który ją zaczął.
    expect(tv.text + JSON.stringify(hall)).not.toContain(json.id);
    const first = await ala.post(`/${code}/local/${json.id}`, { turns: turns(), seconds: 600 });
    expect(first).toMatchObject({ status: 200, json: { rows: [{ id: 1, place: 1, points: 4 }, { points: 1 }, { points: 1 }] } });
    const again = await ala.post(`/${code}/local/${json.id}`, { turns: turns(), seconds: 600 });
    expect(again).toMatchObject({ status: 200, json: first.json });
    expect(points(id)).toEqual({ Ala: 4, Ola: 1, Kuba: 1, Iga: 0 });
    expect(stats.impreza.matches(id)).toBe(1);
    expect(stats.impreza.last(id, 1)[0].gameId).toBe("czolko");
    expect((await ala.get(`/${code}/hall`)).json.tables).toEqual([]);
  });
  it("obcy, zła kolejność, inny skład i zła treść nie dają punktów", async () => {
    const { code, ala, id } = await party("Ola", "Kuba", "Iga");
    const { json } = await begin(code, ala);
    const send = (by: ReturnType<typeof phone>, body: unknown, local = json.id) => by.post(`/${code}/local/${local}`, body);
    expect((await send(phone("Obcy"), { turns: turns(), seconds: 1 })).status).toBe(401);
    expect((await begin(code, phone("Obcy"))).status).toBe(401);
    expect(await begin(code, ala, [2, 3, 99])).toMatchObject({ status: 409, json: { refusal: "unknown" } });
    expect((await begin(code, ala, [1, 2])).status).toBe(400);
    expect((await send(ala, { turns: [...turns()].reverse(), seconds: 1 })).status).toBe(400);
    expect((await send(ala, { turns: turns([1, 2, 4]), seconds: 1 })).status).toBe(400);
    expect((await send(ala, { turns: turns(people, 60), seconds: 1 })).status).toBe(400);
    expect((await send(ala, { turns: turns(), seconds: 1 }, "x")).status).toBe(400);
    expect(stats.impreza.matches(id)).toBe(0);
  });
  it("po restarcie serwera i po godzinie wynik dalej się liczy, ale obcy skład nie", async () => {
    const { code, ala, id } = await party("Ola", "Kuba");
    const first = (await begin(code, ala)).json.id;
    now += HOUR + 1;
    expect((await ala.get(`/${code}/hall`)).json.tables).toEqual([]);
    expect((await ala.post(`/${code}/local/${first}`, { turns: turns(), seconds: 600 })).status).toBe(200);
    // Numer, którego ta pamięć nie zna: jak po restarcie.
    const old = "a".repeat(first.length);
    expect((await ala.post(`/${code}/local/${old}`, { turns: turns([1, 2, 99]), seconds: 600 })).status).toBe(409);
    expect((await ala.post(`/${code}/local/${old}`, { turns: turns(), seconds: 600 })).status).toBe(200);
    expect((await ala.post(`/${code}/local/${old}`, { turns: turns(), seconds: 600 })).status).toBe(200);
    expect(stats.impreza.matches(id)).toBe(2);
  });
  it("kto gra przy stole albo na drugim telefonie, tego nie da się wybrać; przerwana partia zwalnia ludzi", async () => {
    const { code, ala, id } = await party("Ola", "Kuba", "Iga", "Jan");
    live = [table({ players: [{ nick: "Ola", color: "#ffc53d", connected: true }], members: [2] })];
    expect(await begin(code, ala)).toMatchObject({ status: 409, json: { refusal: "playing" } });
    live = [table({ phase: "lobby", players: [{ nick: "Ola", color: "#ffc53d", connected: true }], members: [2] })];
    const { json } = await begin(code, ala);
    expect(await begin(code, ala, [3, 4, 5])).toMatchObject({ status: 409, json: { refusal: "playing" } });
    expect((await ala.post(`/${code}/local/${json.id}`, { stop: true })).status).toBe(204);
    expect((await begin(code, ala, [3, 4, 5])).status).toBe(200);
    expect(stats.impreza.matches(id)).toBe(0);
  });
  it("numer nadany przez telefon: powtórzony start to ta sama partia, a przerwać ją można bez odpowiedzi serwera", async () => {
    const { code, ala } = await party("Ola", "Kuba");
    const id = "ab".repeat(12);
    const start = () => ala.post(`/${code}/local`, { game: "czolko", id, people });
    expect(await start()).toMatchObject({ status: 200, json: { id } });
    expect(await start()).toMatchObject({ status: 200, json: { id } });
    expect((await ala.get(`/${code}/hall`)).json.tables).toHaveLength(1);
    expect((await ala.post(`/${code}/local`, { game: "czolko", id: "x", people })).status).toBe(400);
    expect((await ala.post(`/${code}/local/${id}`, { stop: true })).status).toBe(204);
    expect((await begin(code, ala)).status).toBe(200);
  });
  it("po końcu imprezy nie ma startu ani wyniku", async () => {
    const { code, ala, id } = await party("Ola", "Kuba");
    const { json } = await begin(code, ala);
    await ala.post(`/${code}/admin`, { type: "end" });
    expect((await ala.post(`/${code}/local/${json.id}`, { turns: turns(), seconds: 600 })).status).toBe(410);
    expect((await begin(code, ala)).status).toBe(410);
    expect(stats.impreza.matches(id)).toBe(0);
  });
});

describe("Tajna misja", () => {
  async function startMissions() {
    const { code, ala, others, id: partyId } = await party("Ola", "Kuba", "Jan", "Iga", "Ewa");
    const path = `/${code}/tajna-misja`;
    const { id } = (await ala.post(path, { type: "open" })).json.game;
    for (const guest of others.slice(0, 4)) expect((await guest.post(path, { type: "join", id })).status).toBe(200);
    const game = (await ala.post(path, { type: "start", id })).json.game;
    return { code, path, id, ala, others, partyId, game };
  }

  it("gra działa przy stole, świadek dostaje prośbę, a sala i TV nie znają zadania", async () => {
    live = [table()];
    const { code, path, id, ala, others: [ola, kuba], game } = await startMissions();
    expect((await phone(null).get(path)).status).toBe(401);
    expect((await ola.post(path, { type: "end", id })).status).toBe(409);
    expect((await ala.post(path, { type: "report", id, mission: 9, witness: 2 })).status).toBe(400);
    const text = game.mission.text;
    await ala.post(path, { type: "report", id, mission: 0, witness: game.players[1].id });
    expect((await ola.get(path)).json.game.asks[0].text).toBe(text);
    expect((await kuba.get(path)).text).not.toContain(text);
    const hall = await ola.get(`/${code}/hall`);
    expect(hall.json.tajnaMisja.asks).toBe(1);
    expect(hall.text).not.toContain(text);
    expect((await phone(null).get(`/${code}/tv`)).text).not.toContain(text);
    await ola.post(path, { type: "answer", id, player: game.me, mission: 0, ok: true });
    expect((await ala.get(path)).json.game.score).toBe(2);
  });

  it("wynik zapisuje się raz, zadania poznają tylko uczestnicy, TV dostaje tabelę", async () => {
    const { code, path, id, ala, others: [ola, , , , ewa], game, partyId } = await startMissions();
    await ala.post(path, { type: "report", id, mission: 0, witness: game.players[1].id });
    await ola.post(path, { type: "report", id, mission: 0, witness: game.me });
    const final = (await ala.post(path, { type: "end", id })).json.game;
    expect(final.rows[0].points).toBe(1);
    expect(final.reveal[0].missions[0].text).toBe(game.mission.text);
    expect((await ewa.get(path)).json.game.reveal).toBeNull();
    expect((await ala.post(path, { type: "end", id })).status).toBe(409);
    expect(stats.impreza.matches(partyId)).toBe(1);
    const tv = await phone(null).get(`/${code}/tv`);
    expect(tv.json.tajnaMisja.rows).toHaveLength(2);
    expect(tv.text).not.toContain(game.mission.text);
    now += 21_000;
    expect((await phone(null).get(`/${code}/tv`)).json.tajnaMisja).toBeFalsy();
  });

  it("koniec imprezy rozlicza misje zanim zamknie tabelę", async () => {
    const { code, path, id, ala, others: [ola], game, partyId } = await startMissions();
    await ala.post(path, { type: "report", id, mission: 0, witness: game.players[1].id });
    await ola.post(path, { type: "report", id, mission: 0, witness: game.me });
    await ala.post(`/${code}/admin`, { type: "end" });
    expect(stats.impreza.matches(partyId)).toBe(1);
    expect((await ala.get(path)).status).toBe(410);
  });
});

import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import type { AddressInfo, Server } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { defaultLook } from "@kwadrans/games";
import express from "express";
import { afterEach, expect, it } from "vitest";
import { imprezaRouter } from "./imprezaApi.ts";
import { openStats } from "./stats.ts";

// 45-03: impreza pamięta postać, bo sala i TV rysują osoby także wtedy, gdy nie siedzą przy stole.
const HAT = "110130200";
const BEARD = "402131000";
let server: Server | undefined;
let dir: string | undefined;
afterEach(() => {
  server?.close();
  if (dir) rmSync(dir, { recursive: true, force: true });
  server = dir = undefined;
});

async function start(path = ":memory:") {
  const stats = openStats(path);
  const api = imprezaRouter(stats.impreza, stats.ktoZNas, { list: () => [], withTables: () => new Set(), isRoomCode: () => false, close: () => {}, unseat: () => {} });
  const app = express();
  app.use("/", api.router);
  server = app.listen(0);
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const ask = async (nick: string | null, path: string, body?: unknown) => {
    const res = await fetch(base + path, {
      method: body ? "POST" : "GET",
      headers: { "content-type": "application/json", ...(nick && { "x-impreza-key": `klucz-urzadzenia-${nick}` }) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    return { status: res.status, json: text.startsWith("{") ? JSON.parse(text) : null };
  };
  return { stats, ask };
}
const looks = (rows: { nick: string; look: string }[]) => Object.fromEntries(rows.map((r) => [r.nick, r.look]));

it("postać z wejścia widzi sala, TV i podsumowanie, a zepsuta nie zatrzymuje wejścia", async () => {
  const { stats, ask } = await start();
  const { code } = (await ask("Ala", "/", { nick: "Ala", look: HAT })).json;
  expect((await ask("Ola", `/${code}/join`, { nick: "Ola", look: 7 })).status).toBe(200);
  const seen = { Ala: HAT, Ola: defaultLook("Ola") };
  expect(looks((await ask("Ola", `/${code}/hall`)).json.people)).toEqual(seen);
  expect(looks((await ask(null, `/${code}/tv`)).json.standings)).toEqual(seen);
  stats.impreza.end(stats.impreza.find(code)!.id);
  expect(looks((await ask(null, `/${code}/summary`)).json.standings)).toEqual(seen);
});

it("zmienia tylko własną postać i tylko z kluczem", async () => {
  const { stats, ask } = await start();
  const { code } = (await ask("Ala", "/", { nick: "Ala", look: HAT })).json;
  await ask("Ola", `/${code}/join`, { nick: "Ola", look: HAT });
  expect((await ask("Ola", `/${code}/look`, { look: BEARD })).status).toBe(204);
  expect((await ask("Ola", `/${code}/look`, { look: "zły" })).status).toBe(400);
  expect((await ask(null, `/${code}/look`, { look: HAT })).status).toBe(401);
  expect((await ask("Obcy", `/${code}/look`, { look: HAT })).status).toBe(401);
  expect(looks((await ask(null, `/${code}/tv`)).json.standings)).toEqual({ Ala: HAT, Ola: BEARD });
  stats.impreza.end(stats.impreza.find(code)!.id);
  expect((await ask("Ola", `/${code}/look`, { look: HAT })).status).toBe(410);
});

it("Tajna misja dostaje postacie obok gry", async () => {
  const { stats, ask } = await start();
  const { code } = (await ask("Ala", "/", { nick: "Ala", look: HAT })).json;
  expect((await ask("Ala", `/${code}/tajna-misja`)).json).toEqual({ game: null, looks: {} });
  const id = stats.impreza.find(code)!.id;
  const { json } = await ask("Ala", `/${code}/tajna-misja`, { type: "open" });
  expect(json.looks).toEqual({ [stats.impreza.members(id)[0].id]: HAT });
  expect(JSON.stringify(json.game)).not.toContain(HAT);
});

it("baza sprzed fazy 45 dostaje kolumnę, a osoby domyślne postacie", async () => {
  dir = mkdtempSync(join(tmpdir(), "look-"));
  const path = join(dir, "stats.db");
  openStats(path).impreza.create({ nick: "Ala", name: "", key: "k" }, () => false);
  const db = new DatabaseSync(path);
  db.exec("ALTER TABLE party_members DROP COLUMN look");
  db.close();
  const { impreza } = openStats(path);
  expect(Object.values(impreza.looks(1))).toEqual([defaultLook("Ala")]);
});

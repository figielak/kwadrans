import { once } from "node:events";
import type { AddressInfo, Server } from "node:net";
import express from "express";
import { afterEach, beforeEach, expect, it } from "vitest";
import { countVisits } from "./entries.ts";

// 39-06: anonimowy licznik wejść na strony gier. Strony nie mają JavaScriptu, więc liczy serwer, gdy wysyła stronę.
const CHROME = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36";
let server: Server;
let base: string;
let seen: string[];

beforeEach(async () => {
  seen = [];
  const app = express();
  app.use(countVisits((page) => seen.push(page)));
  app.get(["/", "/gry", "/gry/statki", "/gry/statki-1.webp"], (_req, res) => void res.send("strona"));
  server = app.listen(0);
  await once(server, "listening");
  base = `http://localhost:${(server.address() as AddressInfo).port}`;
});
afterEach(() => void server.close());

const visit = async (path: string, headers: Record<string, string> = {}, method = "GET") => {
  const answer = await fetch(base + path, { method, headers: { "user-agent": CHROME, ...headers } });
  await answer.text();
  return answer;
};

it("liczy listę i stronę gry, także z dopiskiem w adresie i niezmienioną od ostatniego razu", async () => {
  await visit("/gry");
  const { headers } = await visit("/gry/statki?utm_source=x");
  // `no-cache` od fetch wymusiłoby pełną odpowiedź zamiast 304.
  expect((await visit("/gry/statki", { "if-none-match": headers.get("etag")!, "cache-control": "max-age=0" })).status).toBe(304);
  expect(seen).toEqual(["gry", "statki", "statki"]);
});

it("nie liczy innych adresów, obrazków, brakujących stron ani zapytań HEAD", async () => {
  for (const path of ["/", "/gry/statki-1.webp", "/gry/szachy", "/gry/memory", "/gry/constructor"]) await visit(path);
  await visit("/gry/statki", {}, "HEAD");
  expect(seen).toEqual([]);
});

it("nie liczy robotów, podglądów linku i stron ładowanych na zapas", async () => {
  for (const agent of [
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", "Mozilla/5.0 (compatible; bingbot/2.0)", "WhatsApp/2.23.20.0", "TelegramBot (like TwitterBot)",
    "facebookexternalhit/1.1", "Mozilla/5.0 (compatible; Google-InspectionTool/1.0;)", "curl/8.9.1", "",
  ]) await visit("/gry/statki", { "user-agent": agent });
  await visit("/gry/statki", { "sec-purpose": "prefetch;prerender" });
  expect(seen).toEqual([]);
  // Telefon marki Cubot to nie robot.
  await visit("/gry/statki", { "user-agent": CHROME.replace("; K)", "; CUBOT X30)") });
  expect(seen).toEqual(["statki"]);
});

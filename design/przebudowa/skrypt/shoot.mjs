// Zrzuty ekranów poza grami, 360×640. Każdy scenariusz ma własny serwer i kopię bazy testowej, wszystkie idą naraz (około 40 s).
// Najpierw: pnpm --filter web build. Potem: node shoot.mjs <folder na zrzuty> [scenariusz,scenariusz]
// Zmienne: PLAYWRIGHT (folder playwright-core), CHROME (plik przeglądarki).
import { execFileSync, spawn } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { resolve } from "node:path";
import { createRequire } from "node:module";
import { GAMES, createRng } from "../../../packages/games/src/index.ts";
import { Client } from "../../../apps/web/node_modules/@colyseus/sdk/build/index.mjs";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? "/usr/local/lib/node_modules/@playwright/cli/node_modules/playwright-core");
const R = resolve(import.meta.dirname, "../../.."), HERE = mkdtempSync(`${tmpdir()}/kwadrans-zrzuty-`);
const main = process.argv[1] === import.meta.filename;
const OUT = main ? resolve(process.argv[2]) : HERE, only = main ? process.argv[3]?.split(",") : undefined;
execFileSync("node", [`${import.meta.dirname}/seed.ts`, `${HERE}/seed.db`], { stdio: "ignore" });
mkdirSync(OUT, { recursive: true });
const cache = `${homedir()}/.cache/ms-playwright`;
const CHROME = process.env.CHROME ?? `${cache}/${readdirSync(cache).filter((d) => d.startsWith("chromium_headless_shell-")).sort().at(-1)}/chrome-headless-shell-linux64/chrome-headless-shell`;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const until = async (f, what, ms = 8000) => { const t = Date.now(); for (;;) { let v; try { v = await f(); } catch {} if (v) return v; if (Date.now() - t > ms) throw new Error("nie doczekano: " + what); await sleep(40); } };
const rng = createRng(3);
const pack = (v) => {
  if (v === null || v === undefined) return [0xc0];
  if (typeof v === "boolean") return [v ? 0xc3 : 0xc2];
  if (typeof v === "number") { if (Number.isInteger(v) && v >= 0 && v < 128) return [v]; const b = Buffer.alloc(9); b[0] = 0xcb; b.writeDoubleBE(v, 1); return [...b]; }
  if (typeof v === "string") { const b = Buffer.from(v); return [0xd9, b.length, ...b]; }
  if (Array.isArray(v)) return [0xdc, v.length >> 8, v.length & 255, ...v.flatMap(pack)];
  const e = Object.entries(v).filter(([, x]) => x !== undefined); return [0x80 | e.length, ...e.flatMap(([k, x]) => [...pack(k), ...pack(x)])];
};
const list = [];
/** Scenariusze przerwane błędem; skrypty kończą się wtedy kodem 1. */
export const failed = [];
// PORT0: inny zakres portów, gdy dwa skrypty idą naraz.
let browser, nextPort = Number(process.env.PORT0 ?? 2610);

export async function world(name, fn) {
  if (only && !only.includes(name)) return;
  const port = nextPort++, db = `${HERE}/${name}.db`;
  copyFileSync(`${HERE}/seed.db`, db);
  const run = () => spawn("node", ["src/index.ts"], { cwd: `${R}/apps/server`, env: { ...process.env, PORT: String(port), DB_PATH: db }, stdio: "ignore" });
  let srv = run();
  const url = `http://localhost:${port}`, bots = [], ctxs = [];
  let ip = 1;
  const w = {
    async phone(nick, store = {}) {
      const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "pl-PL", extraHTTPHeaders: { "cf-connecting-ip": `10.0.0.${ip++}` } });
      ctxs.push(ctx);
      await ctx.addInitScript(([n, s]) => {
        const send = WebSocket.prototype.send;
        WebSocket.prototype.send = function (d) { window.__ws = this; return send.call(this, d); };
        if (!localStorage.getItem("seeded")) { localStorage.setItem("seeded", "1"); if (n) { localStorage.setItem("mg.nick", n); localStorage.setItem("mg.hint.nick", "1"); } for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }
      }, [nick, store]);
      const page = await ctx.newPage();
      page.setDefaultTimeout(6000);
      page.open = async (path = "/") => { await page.goto(url + path); await page.waitForLoadState("networkidle"); };
      page.tap2 = (name, exact = false) => page.getByRole("button", { name, exact }).first().click();
      // Wiadomość do pokoju połączeniem tej strony (protokół Colyseusa: 13, typ, treść).
      page.msg = async (type, payload) => { await until(() => page.evaluate(() => window.__ws?.readyState === 1), "ws"); await page.evaluate((b) => window.__ws.send(new Uint8Array(b)), [13, 0xa0 | type.length, ...Buffer.from(type), ...(payload === undefined ? [] : pack(payload))]); };
      page.code = () => until(async () => (await page.evaluate(() => localStorage.getItem("mg.token")))?.split(":")[0], "kod");
      return page;
    },
    async bot(nick, code) {
      const c = new Client(url, { headers: { "cf-connecting-ip": `10.0.1.${ip++}` } });
      const room = code ? await c.joinById(code, { nick }) : await c.create("lobby", { nick });
      const b = { room, view: null, send: (t, p) => room.send(t, p), id: room.sessionId, code: room.roomId };
      room.onMessage("room", (v) => (b.view = v)); room.onMessage("live", () => {}); room.onMessage("react", () => {});
      bots.push(b); await until(() => b.view, "widok bota"); return b;
    },
    /** Bot przy stole imprezy: nowym albo o podanym kodzie. */
    async table(party, nick, partyKey, code) {
      const c = new Client(url, { headers: { "cf-connecting-ip": "10.0.2.1" } }), options = { nick, party, partyKey };
      const room = await (code ? c.joinById(code, options) : c.create("lobby", options));
      for (const type of ["room", "live", "react"]) room.onMessage(type, () => {});
      bots.push({ room }); return room;
    },
    async shot(page, file, screen, state, wait = 700) {
      await sleep(wait);
      await page.screenshot({ path: `${OUT}/${file}.png` });
      const h = await page.evaluate(() => document.documentElement.scrollHeight);
      let full = "";
      if (h > 648) { await page.setViewportSize({ width: 360, height: Math.min(h, 6000) }); await sleep(250); full = `${file}-cale`; await page.screenshot({ path: `${OUT}/${full}.png` }); await page.setViewportSize({ width: 360, height: 640 }); }
      const wide = await page.evaluate(() => document.documentElement.scrollWidth);
      list.push({ file, full, screen, state, h, wide });
    },
    url,
    /** Restart serwera jak przy wdrożeniu: ta sama baza, zapis pokoi przy SIGTERM. */
    restart: async () => { const gone = new Promise((done) => srv.once("exit", done)); srv.kill("SIGTERM"); await gone; srv = run(); await until(async () => (await fetch(`${url}/health`)).ok, "serwer po restarcie", 15000); },
    step: async (label, f) => { try { await f(); } catch (e) { failed.push(`${name}/${label}: ${String(e.message).split("\n")[0]}`); } },
  };
  try { await until(async () => (await fetch(`${url}/health`)).ok, "serwer", 15000); await fn(w); }
  catch (e) { if (!main) console.log(`${name}: ${e.message}`); failed.push(`${name}: ${String(e.message).split("\n").slice(0, 3).join(" ")}`); for (const [i, c] of ctxs.entries()) await c.pages()[0]?.screenshot({ path: `${HERE}/blad-${name}-${i}.png` }).catch(() => {}); }
  for (const b of bots) b.room.leave().catch(() => {});
  for (const c of ctxs) await c.close().catch(() => {});
  srv.kill("SIGTERM");
}

/** Gra do końca: ruchy zegara za każdego, na kogo czekamy; stronę obsługuje jej własne połączenie. */
async function playOut(bots, page, meId, pick, ms = 60000) {
  const t = Date.now(), one = bots[0]; let last = null;
  while (one.view.phase === "playing") {
    if (Date.now() - t > ms) throw new Error(`partia za długa: ${one.view.gameId}, czeka na ${one.view.game?.waitingFor}`);
    if (one.view.game.intro) { await sleep(60); continue; }
    if (one.view === last) { await sleep(20); if (Date.now() - t > ms) break; if ((one.stale = (one.stale ?? 0) + 1) < 40) continue; }
    one.stale = 0; last = one.view;
    const def = GAMES[one.view.gameId];
    for (const id of one.view.game.waitingFor) {
      const b = bots.find((x) => x.id === id), v = (b ?? one).view.game.view;
      let move; try { move = (pick ?? ((s, p) => def.timeoutMove(s, p, rng)))(v, id); } catch { continue; }
      if (!move) continue;
      if (b) b.send("move", move); else await page.msg("move", move);
    }
    await sleep(110);
  }
}
export const meIn = (bot, nick) => until(() => bot.view.players.find((p) => p.nick === nick)?.id, "id gracza");
const join = async (page, code) => { await page.open(`/?kod=${code}`); await page.getByRole("button", { name: "Dołącz" }).click(); };
export const readyAll = (bots) => { for (const b of bots) b.send("ready", { ready: true }); };
export const NICKS = ["Ola", "Zuza", "Kuba", "Maja", "Igor"];
const T = (deviation) => ({ type: "result", deviation, stopped: 10000 + deviation });

const worlds = {
  async start(w) {
    let p = await w.phone("");
    await p.open(); await w.shot(p, "home-01-nowy", "Strona główna", "nowy gracz, bez nicku");
    await p.fill("#nick", "Tomek"); await p.tap2("Zapisz"); await w.shot(p, "home-02-po-nicku", "Strona główna", "zaraz po zapisaniu nicku, objaśnienie kółka");
    p = await w.phone("Bartek");
    await p.open(); await w.shot(p, "home-03-staly", "Strona główna", "stały gracz: wyzwanie dnia, seria, cele");
    await p.tap2("Wszystkie mini-gry"); await w.shot(p, "home-04-wszystkie", "Wszystkie mini-gry", "lista solo");
    await p.tap2("Wróć"); await p.open("/?kod=ABCD"); await w.shot(p, "home-05-pelny-kod", "Strona główna", "pełny kod z linku, „Dołącz”");
    await p.tap2("Dołącz"); await w.shot(p, "home-06-blad", "Strona główna", "nie ma takiego pokoju");
    const o = await w.bot("Ola"), z = await w.bot("Zuza", o.code);
    p = await w.phone("Bartek", { "mg.rooms": JSON.stringify([{ code: o.code, gameId: "kapsle", players: 3, at: Date.now() - 720000 }]) });
    await p.open(); await w.shot(p, "home-07-zywy-pokoj", "Strona główna", "żywy pokój, „Wróć do …”");
    p = await w.phone("Maja"); await p.open(); await w.shot(p, "home-08-po-wyzwaniu", "Strona główna", "wyzwanie dnia już zagrane");
  },
  async rekordy(w) {
    const p = await w.phone("Bartek");
    await p.open(); await p.tap2("Rekordy i rankingi"); await w.shot(p, "rekordy-01-lista", "Rekordy", "wszystko zwinięte");
    await w.step("karta", async () => { await p.locator("summary, [aria-expanded=false]").filter({ hasText: "Stoper" }).first().click(); await p.locator("summary, [aria-expanded]").filter({ hasText: "Stoper" }).first().scrollIntoViewIfNeeded(); await p.locator("details[open]").getByRole("button", { name: "Pokaż rekordową partię" }).click(); await w.shot(p, "rekordy-02-otwarta", "Rekordy", "otwarta karta z rekordową partią", 1200); });
    await p.open(); await p.tap2("Rekordy i rankingi");
    await w.step("profil rywala", async () => { await p.getByRole("tab", { name: "Wygrane partie" }).click(); await p.locator("summary").filter({ hasText: "Memory" }).click(); await p.locator("details[open]").getByRole("button", { name: "Profil: Ola" }).click(); await w.shot(p, "profil-02-rywal", "Profil", "cudzy, z rankingu", 1000); });
    await p.open(); await p.tap2("Twój profil"); await w.shot(p, "profil-01-wlasny", "Profil", "własny", 1000);
    await p.getByRole("button", { name: /Co nowego|Wersja/ }).click(); await w.shot(p, "nowosci-01", "Co nowego", "lista wersji");
    const n = await w.phone("Tomek"); await n.open(); await n.tap2("Twój profil"); await w.shot(n, "profil-03-pusty", "Profil", "własny, bez partii", 1000);
    await n.tap2("Wróć"); await n.tap2("Rekordy i rankingi"); await w.shot(n, "rekordy-03-bez-wynikow", "Rekordy", "gracz bez wyników");
  },
  async gospodarz(w) {
    const p = await w.phone("Bartek");
    await p.open(); await p.tap2("Utwórz pokój"); const code = await p.code();
    await w.shot(p, "lobby-01-sam", "Lobby", "gospodarz sam, duży kod");
    const bots = [await w.bot("Ola", code)];
    await w.shot(p, "lobby-02-dwie", "Lobby", "gospodarz, 2 osoby, pojedynek", 1200);
    await p.tap2("Mini-gry"); await w.shot(p, "mini-01-nic", "Lista mini-gier", "gospodarz, nic niewybrane, „Dla was teraz”", 1200);
    await p.tap2("Losuj grę"); await sleep(450); await p.screenshot({ path: `${OUT}/mini-07-losowanie.png` }); await sleep(1600); await p.evaluate(() => scrollTo(0, 0)); await sleep(200);
    await p.locator('[data-game="refleks"]').click(); await w.shot(p, "mini-02-wybrana", "Lista mini-gier", "gospodarz, wybrana gra w tacy, gość niegotowy", 1200);
    readyAll(bots); await w.shot(p, "mini-03-zagraj", "Lista mini-gier", "gospodarz, gość gotowy, „Zagraj”");
    await p.tap2("Rekordy wszystkich"); await w.shot(p, "rekordy-04-z-pokoju", "Rekordy", "otwarte z pokoju przez gospodarza");
    await p.tap2("Wróć"); await p.tap2("Gry", true); await sleep(400);
    for (const n of NICKS.slice(1)) bots.push(await w.bot(n, code));
    ["kapsle", "kapsle", "licytacja", "memory", "refleks"].forEach((id, i) => bots[i].send("wish", { id }));
    await w.shot(p, "lobby-03-szesc", "Lobby", "gospodarz, 6 osób, życzenia gości", 1200);
    await p.getByRole("button", { name: /zmień kolor/ }).click(); await w.shot(p, "lobby-04-kolor", "Lobby", "wybór koloru otwarty");
    await p.getByRole("button", { name: /Igor, wyrzuć/ }).click(); await w.shot(p, "lobby-05-wyrzucenie", "Lobby", "potwierdzenie wyrzucenia gościa");
    await p.tap2("Anuluj");
    await p.msg("pickGame", { gameId: "licytacja" }); await sleep(300); readyAll(bots.slice(0, 3));
    await w.shot(p, "setup-01-bez-trybow", "Ekran gry głównej", "gospodarz, 6 osób, gra bez trybów, część gotowa", 900);
    await p.msg("pickGame", { gameId: "kropki-i-kreski" }); await w.shot(p, "setup-02-tryby-szesc", "Ekran gry głównej", "gospodarz, tryby, 6 osób przy grze dla 4", 900);
    await p.msg("pickTournament", { length: 10 }); await sleep(200); bots[0].send("markGame", { id: "refleks", mark: "must" }); bots[1].send("markGame", { id: "sudoku", mark: "skip" });
    await p.msg("markGame", { id: "wieza", mark: "must" }); await w.shot(p, "setup-03-turniej", "Turniej", "gospodarz, 6 osób, zaznaczone gry", 900);
    await p.locator("summary").filter({ hasText: "Zestaw gier" }).click(); await w.shot(p, "setup-08-turniej-zestaw", "Turniej", "gospodarz, rozwinięty zestaw", 1200);
    await p.msg("pickCup"); await sleep(200); readyAll(bots); await w.shot(p, "setup-04-igrzyska", "Igrzyska", "gospodarz, 6 osób, wszyscy gotowi", 900);
    await p.msg("pickGame", { gameId: null }); for (const b of bots.splice(1)) b.room.leave(); await sleep(500);
    await p.msg("pickGame", { gameId: "statki" }); await w.shot(p, "setup-05-cztery-tryby", "Ekran gry głównej", "gospodarz, 2 osoby, cztery tryby, pojedynek", 1200);
  },
  async gosc(w) {
    const h = await w.bot("Ola"), z = await w.bot("Zuza", h.code), p = await w.phone("Bartek");
    await join(p, h.code); await w.shot(p, "lobby-06-gosc", "Lobby", "gość, 3 osoby", 1200);
    await p.msg("wish", { id: "kapsle" }); z.send("wish", { id: "kapsle" }); await w.shot(p, "lobby-07-gosc-zyczenie", "Lobby", "gość z własnym życzeniem");
    await p.tap2("Mini-gry"); await w.shot(p, "mini-04-gosc-przeglada", "Lista mini-gier", "gość przegląda, bez wyboru gospodarza", 1200);
    h.send("pickGame", { gameId: "refleks" }); await w.shot(p, "mini-05-gosc-wybrana", "Lista mini-gier", "gość, gospodarz wybrał grę", 1200);
    await p.tap2("Zgłaszam gotowość"); await w.shot(p, "mini-06-gosc-gotowy", "Lista mini-gier", "gość gotowy");
    h.send("pickGame", { gameId: "memory" }); await w.shot(p, "setup-06-gosc", "Ekran gry głównej", "gość, tryby tylko do odczytu", 1000);
    h.send("pickTournament", { length: 5 }); await w.shot(p, "setup-07-turniej-gosc", "Turniej", "gość", 900);
    await p.tap2("Zgłaszam gotowość"); await sleep(400); h.send("pickTournament", { length: 6 }); await w.shot(p, "setup-09-potwierdz", "Turniej", "gość był gotowy, gospodarz zmienił zestaw", 700);
    h.send("pickGame", { gameId: null }); await sleep(300);
    const me = await meIn(h, "Bartek"); h.send("kick", { id: me }); await w.shot(p, "home-09-wyrzucony", "Strona główna", "komunikat po wyrzuceniu z pokoju", 1200);
  },
  async solo(w) {
    const p = await w.phone("Bartek");
    const go = async (id, name) => { await p.open(); await p.tap2("Wszystkie mini-gry"); await p.locator(`[data-game="${id}"]`).click(); await until(() => p.evaluate(() => localStorage.getItem("mg.token")), "pokój solo"); };
    await go("stoper"); await w.shot(p, "intro-01-solo", "Instrukcja mini-gry", "solo, bez limitu", 1200);
    await p.tap2("Start"); await sleep(400); await p.msg("move", T(431)); await w.shot(p, "wynik-01-solo-gorszy", "Wynik mini-gry", "solo, gorzej niż własny rekord", 1500);
    await p.tap2("Jeszcze raz"); await sleep(900); await p.msg("move", T(9)); await w.shot(p, "wynik-02-solo-rekord", "Wynik mini-gry", "solo, nowy rekord gry", 1800);
    await p.tap2("Wyjdź"); await sleep(400);
    const n = await w.phone("Tomek"); await n.open(); await n.tap2("Wszystkie mini-gry"); await n.locator('[data-game="refleks"]').click(); await n.tap2("Start"); await sleep(400);
    await n.msg("move", { type: "result", times: Array(12).fill(290) }); await w.shot(n, "wynik-03-solo-pierwszy", "Wynik mini-gry", "solo, pierwszy wynik gracza", 1800);
  },
  async pokoj(w) {
    const p = await w.phone("Bartek"); await p.open(); await p.tap2("Utwórz pokój"); const code = await p.code();
    const o = await w.bot("Ola", code), me = await meIn(o, "Bartek");
    const mini = async (file, dev, other, state, page = p) => {
      await until(() => o.view.phase === "playing", "start"); if (file.includes("intro")) await w.shot(p, "intro-02-pokoj", "Instrukcja mini-gry", "pokój, 15 s, nikt niegotowy", 900);
      await p.msg("begin"); await sleep(200); if (file.includes("intro")) await w.shot(p, "intro-03-czekam", "Instrukcja mini-gry", "pokój, ja gotowy, czekam na resztę", 300);
      o.send("begin"); await until(() => !o.view.game.intro, "koniec odliczania", 8000); await p.msg("move", T(dev)); o.send("move", T(other)); await until(() => o.view.phase === "over", "koniec");
      await w.shot(p, file.replace("intro-", ""), "Wynik mini-gry", state, 3200);
    };
    await p.msg("pickGame", { gameId: "stoper" }); await sleep(200); o.send("ready", { ready: true }); await sleep(200); await p.msg("start");
    await mini("intro-wynik-04-pokoj-rekord", 12, 260, "pokój 2 os., wygrana i nowy rekord");
    o.send("rematch"); await w.shot(p, "wynik-05-chce-rewanzu", "Wynik mini-gry", "rywal chce rewanżu"); await p.msg("rematch");
    await mini("wynik-06-pokoj-przegrana", 640, 90, "pokój 2 os., przegrana, tabela wieczoru");
    await p.msg("otherGame"); await until(() => o.view.vote, "głosowanie"); await w.shot(p, "glosowanie-01-start", "Głosowanie „Inna gra”", "nikt nie zagłosował", 600);
    o.send("vote", { id: o.view.vote.options[1] }); await sleep(900); await w.shot(p, "glosowanie-02-glos", "Głosowanie „Inna gra”", "głos rywala", 400);
    await p.msg("toLobby"); await until(() => o.view.phase === "lobby", "lobby"); await p.msg("pickGame", { gameId: null }); await w.shot(p, "lobby-08-po-partiach", "Lobby", "gospodarz, po dwóch partiach", 900);
    await p.msg("pickGame", { gameId: "kropki-i-kreski" }); await sleep(150); await p.msg("pickMode", { mode: "mala" }); o.send("ready", { ready: true }); await sleep(300); await p.msg("start"); await until(() => o.view.phase === "playing", "start kropek");
    await playOut([o], p, me); await w.shot(p, "wynik-07-glowna-dwie", "Wynik gry głównej", "2 osoby, Kropki i kreski", 3500);
    await p.msg("toLobby"); await sleep(300); await p.msg("pickGame", { gameId: null }); await sleep(300); await p.tap2("Wyjdź");
    await w.shot(p, "wieczor-01-dwie", "Podsumowanie wieczoru", "2 osoby, 3 partie", 1500);
  },
  async szesc(w) {
    const p = await w.phone("Bartek"); await p.open(); await p.tap2("Utwórz pokój"); const code = await p.code(); const bots = []; for (const n of NICKS) bots.push(await w.bot(n, code));
    const o = bots[0], me = await meIn(o, "Bartek");
    const res = [70, 140, 45, 300, 900];
    const stop = async () => { await until(() => o.view.phase === "playing", "start"); await p.msg("begin"); for (const b of bots) b.send("begin"); await until(() => !o.view.game.intro, "odliczanie"); };
    await p.msg("pickGame", { gameId: "stoper" }); await sleep(300); readyAll(bots); await sleep(300); await p.msg("start"); await stop();
    await p.msg("move", T(120)); bots.forEach((b, i) => b.send("move", T(res[i]))); await until(() => o.view.phase === "over", "koniec"); await w.shot(p, "wynik-08-szesc-odslona", "Wynik mini-gry", "6 osób, w trakcie odsłony", 500); await w.shot(p, "wynik-09-szesc", "Wynik mini-gry", "6 osób, po odsłonie", 3500);
    await p.msg("toLobby"); await sleep(300);
    await p.msg("pickGame", { gameId: "licytacja" }); await sleep(300); readyAll(bots); await sleep(300); await p.msg("start"); await until(() => o.view.phase === "playing", "start licytacji");
    await playOut(bots, p, me, (v, id) => v.phase === "choose" ? { type: "play", card: v.hands[id][Math.floor(rng() * v.hands[id].length)], nonce: v.nonce, round: v.round } : { type: "next", nonce: v.nonce, round: v.round });
    await w.shot(p, "wynik-10-glowna-szesc", "Wynik gry głównej", "6 osób, Licytacja, linia wieczoru", 3500);
    bots[2].send("otherGame"); await until(() => o.view.vote, "głosowanie"); const op = o.view.vote.options; bots.slice(0, 4).forEach((b, i) => b.send("vote", { id: op[i % op.length] })); await p.msg("vote", { id: op[0] }); await w.shot(p, "glosowanie-03-szesc", "Głosowanie „Inna gra”", "6 osób, mój głos oddany", 600);
    await p.msg("toLobby"); await sleep(300); await p.msg("pickGame", { gameId: null }); await sleep(300); await p.tap2("Wyjdź");
    await w.shot(p, "wieczor-02-szesc", "Podsumowanie wieczoru", "6 osób, 2 partie", 1500);
  },
  async turniej(w) {
    const p = await w.phone("Bartek"); await p.open(); await p.tap2("Utwórz pokój"); const code = await p.code(); const bots = [await w.bot("Ola", code), await w.bot("Zuza", code)]; const o = bots[0], me = await meIn(o, "Bartek");
    await p.msg("pickTournament", { length: 3 }); await sleep(200); for (const id of ["stoper", "refleks"]) await p.msg("markGame", { id, mark: "must" });
    // Te dwie przyjmują niedokończony wynik tylko od zegara serwera, więc wylosowane jako trzecie zatrzymałyby scenariusz.
    for (const id of ["schulte", "sudoku"]) await p.msg("markGame", { id, mark: "skip" });
    const skill = { [me]: 1, [o.id]: 2, [bots[1].id]: 3 };
    // Dwie gry z prawdziwymi wynikami, trzecia (losowa) ruchem zegara, czyli remisem.
    const play = (v, id) => ({ stoper: T(40 * skill[id]), refleks: { type: "result", times: Array(12).fill(270 + 30 * (skill[id] % 3)) } })[o.view.gameId] ?? GAMES[o.view.gameId].timeoutMove(v, id, rng); readyAll(bots); await sleep(300); await p.msg("start"); await until(() => o.view.phase === "playing", "start turnieju");
    for (let g = 0; g < 6; g++) {
      await until(() => o.view.phase === "playing", "gra turnieju", 20000); await sleep(150); if (g === 1) await w.shot(p, "intro-04-turniej", "Instrukcja mini-gry", "kolejna gra turnieju, 3 osoby", 700);
      await p.msg("begin"); for (const b of bots) b.send("begin"); await until(() => !o.view.game.intro, "odliczanie"); await playOut(bots, p, me, play, 15000); await until(() => o.view.phase === "over", "koniec gry");
      const t = o.view.tournament; if (g === 0) await w.shot(p, "wynik-11-miedzy-grami", "Wynik w turnieju", "między grami, 3 osoby", 3000);
      if (t.index >= t.games.length || !(await p.getByRole("button", { name: "Dalej" }).count())) break;
      await p.msg("rematch"); for (const b of bots) b.send("rematch"); await sleep(300);
    }
    await w.shot(p, "wynik-12-turniej-koniec", "Wynik w turnieju", "koniec turnieju, 3 osoby", 3500);
  },
  async kampus(w) {
    const p = await w.phone("Bartek"); await p.open(); await p.tap2("Utwórz pokój"); const code = await p.code(); const o = await w.bot("Ola", code), me = await meIn(o, "Bartek");
    await p.msg("pickGame", { gameId: "kampus-tour" }); await sleep(200); o.send("ready", { ready: true }); await sleep(300); await p.msg("start"); await until(() => o.view.phase === "playing", "start kampusu");
    await playOut([o], p, me, undefined, 100000); await w.shot(p, "wynik-13-kampus", "Podsumowanie Kampus Tour", "2 osoby", 3500);
  },
};
export const launch = async () => { browser = await chromium.launch({ executablePath: CHROME }); };
if (main) {
await launch();
await Promise.all(Object.entries(worlds).map(([n, f]) => world(n, f)));
await browser.close();
list.sort((a, b) => a.file.localeCompare(b.file));
if (!only) writeFileSync(`${OUT}/spis.json`, JSON.stringify(list, null, 1));
console.log(list.length, "zrzutów"); for (const l of list) if (l.wide > 360) console.log("SZERSZY NIŻ 360:", l.file, l.wide);
console.log("BŁĘDY:", failed.length ? "\n" + failed.join("\n") : "brak");
process.exit(failed.length ? 1 : 0);
}

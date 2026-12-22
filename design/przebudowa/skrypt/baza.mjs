// Zachowanie wspólnej bazy (31-06, 31-07): powroty, fokus, taca, strzałki, reakcje, udostępnianie, życzenia. Najpierw: pnpm --filter web build.
// Kończy się kodem 1, gdy któraś próba da „ŹLE” albo scenariusz się przerwie.
import { GAMES } from "../../../packages/games/src/index.ts";
import { world, launch, readyAll, until, sleep, failed, NICKS } from "./shoot.mjs";
let wrong = 0;
const ok = (what, pass, more = "") => { if (!pass) wrong++; console.log(`${pass ? "ok " : "ŹLE"} ${what} ${more}`); };
/** Element z fokusem: jego `data-spot` i czy widać go w całości nad tacą. */
const spot = (p) => p.evaluate(() => { const e = document.activeElement, b = e.getBoundingClientRect(), t = document.querySelector(".tray")?.getBoundingClientRect().top ?? innerHeight; return { tag: e.tagName, id: e.id, spot: e.dataset.spot, seen: b.top >= -1 && b.bottom <= t + 1 && e !== document.body, y: Math.round(b.top) }; });
const show = (o) => JSON.stringify(o);
const y = (p) => p.evaluate(() => Math.round(scrollY));
const focus = (p) => p.evaluate(() => { const e = document.activeElement; return `${e.tagName}:${(e.getAttribute("aria-label") ?? e.innerText ?? "").slice(0, 24)}`; });
await launch();
await Promise.all([
  world("powroty", async (w) => {
    const p = await w.phone("Bartek"); await p.open(); ok("start bez kradzieży fokusu", (await focus(p)).startsWith("BODY"));
    await p.tap2("Rekordy i rankingi"); await sleep(500); ok("Rekordy od góry, fokus na tytule", (await y(p)) === 0 && (await focus(p)) === "H1:Rekordy", await focus(p));
    const card = p.locator("details").filter({ hasText: "Stoper" }).first(); await card.locator("summary").click(); await sleep(900);
    const row = card.locator("[data-spot]", { hasText: "Kuba" }); await row.scrollIntoViewIfNeeded(); await row.focus(); await sleep(200); const before = await y(p);
    await p.keyboard.press("Enter"); await sleep(500); ok("profil od góry", (await y(p)) === 0);
    await p.tap2("Wróć"); await sleep(900); const at = await spot(p); ok("powrót: to samo miejsce, otwarta karta, fokus na wierszu (B-06)", Math.abs((await y(p)) - before) < 3 && (await card.getAttribute("open")) !== null && at.spot === "stoper:kuba" && at.seen, `${before} → ${await y(p)} ${show(at)}`);
    await p.evaluate(() => { const d = [...document.querySelectorAll("details summary")][1]; d.click(); }); await sleep(300); ok("naraz otwarta jedna karta", (await p.locator("details[open]").count()) === 1);
    const narrow = await p.evaluate(() => { for (const d of document.querySelectorAll("details")) { d.removeAttribute("name"); d.open = true; } return [...document.querySelectorAll("details button[data-spot]")].filter((b) => b.getBoundingClientRect().width < 47.5 || b.getBoundingClientRect().height < 47.5).map((b) => `${b.dataset.spot} ${Math.round(b.getBoundingClientRect().width)}`); }); ok("nicki w rankingach mają co najmniej 48 px (B-21)", narrow.length === 0, narrow.join(", "));
    await p.tap2("Wróć"); await sleep(400); await p.tap2("Rekordy i rankingi"); await sleep(400); ok("ponowne wejście znowu od góry", (await y(p)) === 0);
    await p.tap2("Wróć"); await p.tap2("Twój profil"); await sleep(500); await p.evaluate(() => scrollTo(0, 9999)); await sleep(100); await p.getByRole("button", { name: /Co nowego/ }).click(); await sleep(400);
    ok("Co nowego od góry", (await y(p)) === 0 && (await focus(p)) === "H1:Co nowego", await focus(p)); await p.tap2("Wróć"); await sleep(700); ok("powrót do stopki profilu", (await y(p)) > 800, String(await y(p)));
  }),
  world("profil", async (w) => {
    const p = await w.phone("Bartek"); await p.open(); await p.tap2("Twój profil"); await sleep(600);
    const rival = (nick) => p.locator(`[data-spot="${nick}"]`); await rival("ola").scrollIntoViewIfNeeded(); await rival("ola").click(); await sleep(500);
    await rival("bartek").scrollIntoViewIfNeeded(); await sleep(150); const ola = await y(p); await rival("bartek").click(); await sleep(500); ok("drugi raz ten sam profil od góry (B-10)", (await y(p)) === 0, String(await y(p)));
    await p.tap2("Wróć"); await sleep(900); ok("powrót do profilu pośrodku (B-10)", Math.abs((await y(p)) - ola) < 3 && (await spot(p)).spot === "bartek", `${ola} → ${await y(p)} ${show(await spot(p))}`);
    await p.tap2("Wróć"); await sleep(600); const older = p.getByRole("button", { name: "Pokaż starsze" }); await older.click(); await sleep(500); await p.evaluate(() => scrollTo(0, 99999)); await sleep(150); const end = await y(p);
    await p.getByRole("button", { name: /Co nowego/ }).click(); await sleep(300); await p.tap2("Wróć"); await sleep(400); ok("starsze partie i stopka zostają po „Co nowego” (B-11)", Math.abs((await y(p)) - end) < 3 && (await spot(p)).spot === "wersja", `${end} → ${await y(p)} ${show(await spot(p))}`);
    // Wolne API: klawisz w trakcie czekania kończy przywracanie.
    await p.evaluate(() => scrollTo(0, 0)); await rival("ola").click(); await sleep(500); await p.route("**/api/**", async (r) => { await sleep(850); await r.continue(); }); await p.tap2("Wróć"); await sleep(100); await p.keyboard.press("Tab"); await sleep(1500);
    ok("Tab przed danymi: ekran już nie skacze (B-07)", (await y(p)) === 0 && (await spot(p)).seen, `${await y(p)} ${show(await spot(p))}`);
  }),
  world("klawiatura", async (w) => {
    const p = await w.phone(""); await p.open(); await p.locator("#room-code").click(); await p.setViewportSize({ width: 360, height: 330 }); await sleep(400);
    const at = await p.evaluate(() => { const b = document.querySelector("#room-code").getBoundingClientRect(); return { bottom: Math.round(b.bottom), top: Math.round(b.top), tray: Math.round(document.querySelector(".tray").getBoundingClientRect().top), hit: document.elementFromPoint(130, b.top + b.height / 2)?.id }; });
    ok("pole kodu nad tacą po zmniejszeniu ekranu (B-02)", at.bottom <= at.tray && at.top >= 0 && at.hit === "room-code", show(at));
  }),
  world("krawedz", async (w) => {
    const p = await w.phone("Bartek"); await p.open(); const b = await p.getByRole("button", { name: "Utwórz pokój" }).boundingBox();
    await p.mouse.move(b.x + 2, b.y + b.height / 2); await p.mouse.down(); await sleep(250); await p.mouse.up(); await sleep(800);
    ok("puszczenie przy krawędzi ugiętego przycisku działa (B-03)", (await p.evaluate(() => !!localStorage.getItem("mg.token"))));
  }),
  world("zyczenia", async (w) => {
    const p = await w.phone("Bartek"); await p.open(); await p.tap2("Utwórz pokój"); const code = await p.code(); const bots = [];
    for (const nick of ["Ala", "Ania", ...NICKS.slice(1, 4)]) bots.push(await w.bot(nick, code));
    const over = () => p.evaluate(() => { const bad = []; for (const t of document.querySelectorAll("button[data-spot]")) { t.scrollIntoView({ block: "center" }); const b = t.getBoundingClientRect(); for (const m of t.querySelectorAll("[aria-hidden] > .rounded-full")) { const q = m.getBoundingClientRect(); if (q.left < b.left || q.right > b.right) bad.push(t.dataset.spot); } for (const x of [b.left + 1, b.right - 1]) for (const dy of [16, 40]) if (!t.contains(document.elementFromPoint(x, b.top + dy))) bad.push(`${t.dataset.spot}@${Math.round(x)}`); } return [...new Set(bad)]; });
    for (const b of bots) b.send("wish", { id: "minigolf" }); await sleep(500); ok("pięć życzeń nie wychodzi poza kafel w lobby (B-01)", (await over()).length === 0, (await over()).join(", "));
    ok("dwa inicjały i licznik (B-01, B-04)", /AlAn\+3/.test(await p.locator('[data-spot="minigolf"]').evaluate((e) => e.textContent)), await p.locator('[data-spot="minigolf"]').evaluate((e) => e.textContent));
    for (const b of bots) b.send("wish", { id: "refleks" }); await p.locator('[data-spot="mini"]').click(); await sleep(700); ok("to samo na liście mini-gier (B-01)", (await over()).length === 0, (await over()).join(", "));
    // Powrót po przerwanej grze: na liście i w lobby fokus stoi na widocznym elemencie (B-08).
    await p.locator('[data-game="balon"]').scrollIntoViewIfNeeded(); await p.locator('[data-game="balon"]').click(); await sleep(900); const list = await y(p); readyAll(bots); await sleep(300); await p.msg("start"); await until(() => bots[0].view.phase === "playing", "start"); await sleep(400);
    await p.msg("stopGame"); await until(() => bots[0].view.phase === "lobby", "lobby"); await sleep(1900); const at = await spot(p); ok("lista po przerwanej grze (B-08)", Math.abs((await y(p)) - list) < 3 && at.seen, `${list} → ${await y(p)} ${show(at)}`);
    await p.tap2("Gry"); await sleep(700); const chinese = p.locator('[data-spot="panstwa-miasta"]'); await chinese.scrollIntoViewIfNeeded(); await sleep(200); const lobby = await y(p); await chinese.click(); await sleep(500); await p.tap2("Gry"); await sleep(700); const back = await spot(p);
    ok("lobby po „Gry” (B-08)", Math.abs((await y(p)) - lobby) < 3 && back.spot === "panstwa-miasta" && back.seen, `${lobby} → ${await y(p)} ${show(back)}`);
  }),
  world("lista", async (w) => {
    const p = await w.phone("Bartek"); await p.open(); await p.tap2("Utwórz pokój"); const o = await w.bot("Ola", await p.code()); await p.locator('[data-spot="mini"]').click(); await p.locator("[data-for-you]").first().waitFor(); await sleep(300);
    const trio = () => p.evaluate(() => [...document.querySelectorAll("[data-for-you]")].map((t) => t.dataset.forYou).join());
    const high = await p.evaluate(() => Math.round(document.querySelector("#for-you").parentElement.getBoundingClientRect().height)); ok("„Dla was teraz” do jednej trzeciej ekranu (L-13)", high <= 214, `${high} px`);
    const before = await trio(), third = p.locator("[data-for-you]").nth(1); const id = await third.getAttribute("data-for-you"); await third.click(); await sleep(60); const ghost = await p.evaluate(() => [...document.body.children].some((e) => e.style.zIndex === "30")); await sleep(700);
    ok("dotknięta karta zostaje, zaznaczona (L-12)", (await trio()) === before && (await third.getAttribute("aria-pressed")) === "true" && o.view.gameId === id); ok("miniatura leci do tacy", ghost);
    await p.getByRole("button", { name: "Uwaga i ryzyko" }).click(); await sleep(900); ok("skrót prowadzi do kategorii", await p.evaluate(() => { const b = document.querySelector('[data-game="balon"]').getBoundingClientRect(); return b.top > 60 && b.bottom < 640 && document.querySelector("[aria-current]").textContent === "Uwaga"; }));
    const cut = await p.evaluate(() => { const t = document.querySelector(".tray").getBoundingClientRect().top, e = document.querySelector('[data-game="sudoku"]'); scrollBy(0, e.getBoundingClientRect().top - t + 40); return e.dataset.game; }); await sleep(200);
    { const b = await p.locator(`[data-game="${cut}"]`).boundingBox(); await p.touchscreen.tap(b.x + 40, b.y + 10); await sleep(1000); ok("przykryty kafel wysuwa się nad tacę", await p.evaluate((g) => document.querySelector(`[data-game="${g}"]`).getBoundingClientRect().bottom <= document.querySelector(".tray").getBoundingClientRect().top, cut), cut); }
    const old = o.view.gameId; await p.getByRole("button", { name: "Losuj inną grę" }).click(); await sleep(250); const mid = await p.evaluate(() => ({ hop: !!document.querySelector("[data-game][style*='3px']"), tray: document.querySelector(".tray").innerText })); const won = o.view.gameId;
    ok("losowanie: serwer ma wynik od razu, taca go nie zdradza (L-14)", mid.hop && won !== old && mid.tray.includes("Losuję…"), show(mid));
    const other = await p.evaluate((w) => { const e = [...document.querySelectorAll("[data-game]")].find((t) => t.dataset.game !== w && t.getBoundingClientRect().top > 70 && t.getBoundingClientRect().bottom < 480); const b = e.getBoundingClientRect(); return [b.x + 30, b.y + 30]; }, won);
    await p.touchscreen.tap(...other); await sleep(600); ok("dotknięcie kończy losowanie i nie wybiera gry spod palca", o.view.gameId === won && (await p.locator(`[data-game="${won}"]`).getAttribute("aria-pressed")) === "true" && !(await p.locator(".tray").innerText()).includes("Losuję"));
    await p.getByRole("button", { name: "Losuj inną grę" }).click(); await sleep(1700); ok("losowanie samo dochodzi do wyniku", (await p.locator(`[data-game="${o.view.gameId}"]`).getAttribute("aria-pressed")) === "true");
    await p.emulateMedia({ reducedMotion: "reduce" }); await p.getByRole("button", { name: "Losuj inną grę" }).click(); await sleep(250); ok("ograniczony ruch: wynik od razu", (await p.locator(`[data-game="${o.view.gameId}"]`).getAttribute("aria-pressed")) === "true");
    const wide = await p.evaluate(() => [...document.querySelectorAll(".tray p.truncate")].filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent)); ok("taca bez ucięć (L-15)", wide.length === 0, wide.join(" | "));
    const cuts = []; for (const g of await p.evaluate(() => [...document.querySelectorAll("[data-game]")].map((e) => e.dataset.game))) { await p.msg("pickGame", { gameId: g }); await until(() => o.view.gameId === g, g); await sleep(120); cuts.push(...(await p.evaluate(() => [...document.querySelectorAll(".tray p.truncate, .tray .btn .truncate")].filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent)))); } ok("30 gier w tacy bez ucięć", cuts.length === 0, cuts.join(" | "));
  }),
  world("ustawienia", async (w) => {
    const p = await w.phone("Bartek"); await p.open(); await p.tap2("Utwórz pokój"); const code = await p.code(); const o = await w.bot("Ola", code), q = await w.phone("Zuza"); 
    const fits = (page) => page.evaluate(() => { const t = document.querySelector(".tray").getBoundingClientRect().top, m = [...document.querySelectorAll("[role=radio]")].map((e) => e.getBoundingClientRect().bottom); return [Math.round(Math.max(0, ...m)), Math.round(t)]; });
    for (const id of ["statki", "chinczyk"]) { await p.msg("pickGame", { gameId: id }); await sleep(700); const [m, t] = await fits(p); ok(`${id}, gospodarz: tryby nad tacą (L-19)`, m <= t && m > 0, `${m} ≤ ${t}`); }
    await q.open(`/?kod=${code}`); await q.getByRole("button", { name: "Dołącz" }).click(); await until(() => o.view.players.length === 3, "Zuza"); for (const id of ["statki", "memory"]) { await p.msg("pickGame", { gameId: id }); await sleep(800); const [m, t] = await fits(q); ok(`${id}, gość: tryby nad tacą (L-19)`, m <= t && m > 0, `${m} ≤ ${t}`); }
    const more = []; for (const n of NICKS.slice(2)) more.push(await w.bot(n, code)); for (const id of ["kropki-i-kreski", "memory", "labirynt"]) { await p.msg("pickGame", { gameId: id }); await sleep(700); const [m, t] = await fits(p); ok(`${id}, 6 osób: tryby nad tacą (L-19)`, m <= t && m > 0, `${m} ≤ ${t}`); }
    await p.msg("pickGame", { gameId: "memory" }); await sleep(300); await q.getByRole("button", { name: "Zgłaszam gotowość" }).click(); await sleep(400); await p.msg("pickMode", { mode: "duza" }); await sleep(400); ok("gość wie, czemu stracił gotowość (L-21)", await q.getByText("Wybór się zmienił").isVisible());
    await q.getByRole("button", { name: "Zgłaszam gotowość" }).click(); await sleep(300); await q.getByRole("button", { name: "Cofnij" }).click(); await sleep(400); ok("po własnym „Cofnij” bez tej uwagi", (await q.getByText("Wybór się zmienił").count()) === 0);
    await p.getByRole("button", { name: "Jak grać" }).click(); await sleep(300); ok("„Jak grać” otwiera okno bez zdania o czasie", (await p.locator("dialog[open]").innerText()).includes("Cel") && !(await p.locator("dialog[open]").innerText()).includes("Czas tury")); await p.keyboard.press("Escape");
    await p.msg("pickTournament", { length: 10 }); await sleep(400); await p.locator("summary").click(); await sleep(900); ok("zestaw otwiera się od góry ekranu", await p.evaluate(() => Math.abs(document.querySelector("summary").getBoundingClientRect().top) < 80));
    await p.locator('[data-game="stoper"]').click(); await until(() => o.view.tournament.config.must.includes("stoper"), "stoper na pewno"); await sleep(300); ok("autor przy grze (D-14)", (await p.locator('[data-game="stoper"]').innerText()).includes("Bartek"));
    await p.getByRole("button", { name: "Stoper: z powrotem losowo" }).click(); await sleep(400); ok("X zdejmuje grę z listy", !o.view.tournament.config.must.includes("stoper"));
  }),
  world("lobby", async (w) => {
    const p = await w.phone("Bartek"); await p.open(); await p.tap2("Utwórz pokój"); const code = await p.code(); await sleep(400);
    ok("sam: wypełnione „Zaproś znajomych” (S-4)", (await p.locator(".tray > .btn-primary").innerText()).includes("Zaproś") && (await p.locator(".tray > .btn-primary").evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e.lastChild); return r.getClientRects().length; })) === 1); const bots = []; for (const n of NICKS) bots.push(await w.bot(n, code)); await sleep(900);
    const seen = await p.evaluate(() => { const t = document.querySelector(".tray").getBoundingClientRect().top; return [...document.querySelectorAll("[data-scene]")].filter((e) => e.parentElement.getBoundingClientRect().bottom <= t).length; }); ok("6 osób: pierwszy rząd gier cały nad tacą (L-28)", seen >= 3, `${seen}`);
    const at = () => p.evaluate(() => document.querySelector('[data-spot="kapsle"]').getBoundingClientRect().top); const before = await at(); bots[0].send("wish", { id: "memory" }); bots[1].send("wish", { id: "kapsle" }); bots[2].send("wish", { id: "kapsle" }); bots[3].send("wish", { id: "stoper" }); await sleep(600);
    ok("życzenia w tacy nie przesuwają kafli (L-31)", (await at()) === before && (await p.locator(".tray").innerText()).replace(/\s+/g, " ").startsWith("Goście chcą zagrać Kapsle")); const wide = await p.evaluate(() => document.documentElement.scrollWidth); ok("pasek życzeń nie rozpycha strony", wide === 360, `${wide}`);
    await p.getByRole("button", { name: /zmień kolor/ }).click(); await sleep(200); ok("paleta mówi, że kolory zajęte (L-35)", await p.getByText("Wszystkie kolory zajęte").isVisible()); await p.getByRole("button", { name: /zmień kolor/ }).click();
    await p.locator('[data-spot="minigolf"]').click(); await sleep(130); ok("scenka leci z kafla na ekran gry", await p.evaluate(() => [...document.body.children].some((e) => e.style.zIndex === "30"))); await sleep(700); ok("po locie nic nie zostaje", await p.evaluate(() => ![...document.body.children].some((e) => e.style.zIndex === "30")));
    await p.tap2("Gry"); await sleep(500); ok("powrót na kafel", (await spot(p)).spot === "minigolf"); await bots[1].send("wish", { id: "kapsle" }); await sleep(300); await p.getByRole("button", { name: /^Kapsle, chcą/ }).last().click(); await sleep(500); ok("dotknięcie życzenia wybiera grę", bots[0].view.gameId === "kapsle");
  }),
  world("gosc-zyczenie", async (w) => {
    const h = await w.bot("Ola"), p = await w.phone("Bartek"); await p.open(`/?kod=${h.code}`); await p.getByRole("button", { name: "Dołącz" }).click(); await p.locator('[data-spot="podrobka"]').click(); await sleep(400);
    ok("gość widzi swoje życzenie (L-31)", (await p.locator(".tray").innerText()).includes("Chcesz zagrać: Podróbka")); await p.tap2("Cofnij"); await sleep(400); ok("„Cofnij” zdejmuje życzenie", Object.keys(h.view.wishes).length === 0);
  }),
  ...[1, 2, 3, 4].map((k) => world(`glosowanie-${k}`, async (w) => {
    const p = await w.phone("Bartek"); let broken = ""; p.on("pageerror", (e) => (broken = e.message)); await p.open(); await p.tap2("Utwórz pokój"); const o = await w.bot("Ola", await p.code());
    const match = async () => { await until(() => o.view.phase === "playing", "start"); await p.msg("begin"); o.send("begin"); await until(() => !o.view.game.intro, "3-2-1"); };
    await p.msg("pickGame", { gameId: "stoper" }); await sleep(200); readyAll([o]); await sleep(200); await p.msg("start"); await match(); await p.msg("move", { type: "result", deviation: 50, stopped: 10050 }); o.send("move", { type: "result", deviation: 90, stopped: 10090 }); await until(() => o.view.phase === "over", "koniec"); await sleep(900);
    await p.tap2("Inna gra"); await sleep(500); const fit = await p.evaluate(() => { const c = [...document.querySelectorAll("[data-vote]")].map((e) => e.getBoundingClientRect()); return { n: c.length, down: Math.round(Math.max(...c.map((b) => b.bottom))), tray: Math.round(document.querySelector(".tray").getBoundingClientRect().top), old: document.body.innerText.includes("Wygrywa") }; });
    ok("głosowanie na środku, bez starego wyniku (L-30)", fit.n === 3 && fit.down <= fit.tray && !fit.old, show(fit)); const opts = o.view.vote.options, second = opts.find((id) => GAMES[id].minPlayers > 1) ?? opts[1], first = opts.find((id) => id !== second);
    await p.locator(`[data-vote="${first}"]`).click(); await sleep(400); ok("mój głos nazwany (L-32)", (await p.getByText("Możesz zmienić głos").isVisible()) && (await p.locator(`[data-vote="${first}"]`).getAttribute("aria-pressed")) === "true"); await p.locator(`[data-vote="${second}"]`).click(); await sleep(300); ok("głos można zmienić", Object.values(o.view.vote.votes).join() === second);
    o.send("vote", { id: second }); await until(() => o.view.phase === "playing", "nowa gra"); await sleep(200); const card = await p.evaluate(() => [...document.body.children].filter((e) => e.dataset?.vote).map((e) => e.dataset.vote).join()); ok("zwycięska karta przechodzi na nowy ekran (L-33)", card === second, card); await sleep(1100); ok("i znika, a nowa gra się nie wywala", !broken && (await p.evaluate(() => ![...document.body.children].some((e) => e.dataset?.vote) && document.body.innerText.length > 20)), `${second} ${broken}`);
  })),
  world("wyjscie", async (w) => {
    const o = await w.bot("Ola"); const p = await w.phone("Bartek"); await p.open(); await p.locator("#room-code").click(); await p.keyboard.type(o.code); await until(() => o.view.players.length === 2, "dołączenie"); await sleep(500);
    await p.tap2("Wyjdź"); await sleep(700); ok("po wyjściu z pokoju kursor nie wraca do kodu (B-09)", (await spot(p)).id !== "room-code", show(await spot(p)));
    const q = await w.phone("Bartek"); await q.open("/?kod=ABCD"); ok("link z kodem ustawia kursor", (await spot(q)).id === "room-code");
  }),
  world("fokus", async (w) => {
    const p = await w.phone(""); await p.open(); const hidden = [];
    for (let i = 0; i < 16; i++) { await p.keyboard.press("Tab"); await sleep(60); const r = await p.evaluate(() => { const e = document.activeElement, t = document.querySelector(".tray"); if (e === document.body || t.contains(e)) return null; const b = e.getBoundingClientRect(); return b.bottom > t.getBoundingClientRect().top + 1 ? (e.innerText || e.id) : null; }); if (r) hidden.push(r); }
    ok("Tab nie wchodzi pod tacę", hidden.length === 0, hidden.join(" | "));
  }),
  world("pokoj", async (w) => {
    const p = await w.phone("Bartek"); await p.addInitScript(() => { Object.defineProperty(navigator, "share", { value: undefined }); Object.defineProperty(navigator, "clipboard", { value: undefined }); });
    await p.open(); await p.tap2("Utwórz pokój"); const code = await p.code(); await sleep(400);
    await p.tap2("Udostępnij link do pokoju"); await sleep(400); ok("nieudane kopiowanie pokazuje link", await p.getByText(`/?kod=${code}`).isVisible()); await p.tap2("Zamknij"); await sleep(200);
    await p.getByRole("button", { name: /zmień kolor/ }).click(); await p.locator('[role=radio][aria-checked=true]').focus(); await p.keyboard.press("ArrowRight"); ok("strzałka w palecie", (await focus(p)).includes("żółty"), await focus(p));
    await p.keyboard.press("Enter"); await sleep(300); ok("po wyborze koloru fokus na własnym awatarze (B-12)", (await focus(p)).startsWith("BUTTON:Bartek (ty)"), await focus(p)); await p.keyboard.press("Enter"); await sleep(200); await p.locator('[role=radio]').first().click(); await sleep(200); await p.getByRole("button", { name: /zmień kolor/ }).click();
    const o = await w.bot("Ola", code); await sleep(300); await p.locator("[role=radio][aria-checked=true]").focus(); await p.keyboard.press("ArrowRight"); ok("strzałka omija zajęty kolor", (await focus(p)).includes("zielony"), await focus(p));
    await p.msg("pickGame", { gameId: "memory" }); await sleep(300); readyAll([o]); await sleep(200); await p.msg("start"); await until(() => o.view.phase === "playing", "start"); await sleep(700);
    await p.getByRole("button", { name: "Zakończ grę" }).focus(); await p.keyboard.press("Enter"); await sleep(400); ok("okno wyjścia: fokus na „Graj dalej”", (await focus(p)) === "BUTTON:Graj dalej", await focus(p));
    await p.keyboard.press("Enter"); await sleep(300); ok("drugi Enter nie kończy gry", o.view.phase === "playing"); await p.getByRole("button", { name: "Zakończ grę" }).focus(); await p.keyboard.press("Enter"); await sleep(300); await p.keyboard.press("Escape"); await sleep(200); ok("Escape oddaje fokus", (await focus(p)) === "BUTTON:Zakończ grę", await focus(p));
    await p.getByRole("button", { name: "Pokaż reakcje" }).focus(); await p.keyboard.press("Enter"); await p.keyboard.press("Tab"); await sleep(4600); ok("reakcje nie znikają spod fokusu", (await focus(p)) === "BUTTON:Śmiech", await focus(p)); await p.keyboard.press("Escape"); await sleep(100); ok("Escape zamyka reakcje", (await focus(p)).includes("reakcje"), await focus(p));
    await p.tap2("Pokaż reakcje"); await sleep(4700); ok("po dotyku pasek zamyka się sam", (await p.getByRole("button", { name: "Pokaż reakcje" }).count()) === 1);
  }),
  world("mini", async (w) => {
    const p = await w.phone("Bartek"); await p.open(); await p.tap2("Utwórz pokój"); const code = await p.code(); const o = await w.bot("Ola", code);
    await p.msg("pickGame", { gameId: "stoper" }); await sleep(200); readyAll([o]); await sleep(200); await p.msg("start"); await until(() => o.view.phase === "playing", "start"); await p.msg("begin"); o.send("begin"); await until(() => !o.view.game.intro, "3-2-1");
    await p.msg("move", { type: "result", deviation: 50, stopped: 10050 }); o.send("move", { type: "result", deviation: 90, stopped: 10090 }); await until(() => o.view.phase === "over", "koniec"); await sleep(1500);
    ok("po mini-grze kropki nie udają przycisku", (await p.getByRole("button", { name: /graczy$/ }).count()) === 0);
    await p.tap2("Pokaż reakcje"); await sleep(200); const bar = await p.evaluate(() => [...document.querySelectorAll('[aria-label="Reakcje"] button')].map((b) => { const q = b.getBoundingClientRect(); return [Math.round(q.left), Math.round(q.right)]; })); ok("wszystkie emotki na ekranie po partii (B-20)", bar.length === 6 && bar.every(([l, r]) => l >= 0 && r <= 360), show(bar));
  }),
]);
if (failed.length) console.log(`PRZERWANE: ${failed.join("; ")}`);
process.exit(wrong || failed.length ? 1 : 0);

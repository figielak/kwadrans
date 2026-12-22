// Sześć chwil nagrody (32): kod, gotowość, odliczanie, odsłona zwycięzcy, finał serii, mistrz wieczoru; ze zwykłym i z ograniczonym ruchem.
// Najpierw: pnpm --filter web build. Potem: node satysfakcja.mjs [folder na zrzuty]. Kończy się kodem 1, gdy któraś próba da „ŹLE” albo scenariusz się przerwie.
import { world, launch, readyAll, until, sleep, failed } from "./shoot.mjs";
const out = process.argv[2];
let wrong = 0;
const text = (p) => p.evaluate(() => document.body.innerText);
const T = (deviation) => ({ type: "result", deviation, stopped: 10000 + deviation });
/** Zapis wibracji i nazw animacji, które ruszyły (dłuższych niż skrócone do 0,01 ms). */
const watch = (p) => p.addInitScript(() => {
  window.__buzz = []; window.__anim = [];
  Object.defineProperty(navigator, "vibrate", { value: (v) => (window.__buzz.push(JSON.stringify(v)), true), configurable: true });
  addEventListener("animationstart", (e) => parseFloat(getComputedStyle(e.target).animationDuration) > 0.01 && window.__anim.push(e.animationName), true);
});
const take = (p) => p.evaluate(() => { const r = { buzz: window.__buzz, anim: [...new Set(window.__anim)], confetti: document.querySelectorAll("[data-confetti]").length, wide: document.documentElement.scrollWidth }; window.__buzz = []; window.__anim = []; return r; });
await launch();
await Promise.all([false, true].map((calm) => world(calm ? "chwile-spokojne" : "chwile", async (w) => {
  const ok = (what, pass, more) => { if (!pass) wrong++; console.log(`${pass ? "ok " : "ŹLE"} ${calm ? "ograniczony ruch" : "zwykły ruch"}: ${what} ${JSON.stringify(more ?? "")}`); };
  const has = (r, name) => r.anim.includes(name) === !calm;
  const snap = (p, name) => out && !calm && p.screenshot({ path: `${out}/${name}.png` });
  const p = await w.phone("Bartek"); await watch(p); if (calm) await p.emulateMedia({ reducedMotion: "reduce" });
  await p.open("/?kod=AB"); await sleep(300); let r = await take(p); ok("kod z linku stoi od razu", !r.anim.includes("stone-pop"), r);
  await p.locator("#room-code").pressSequentially("CD"); await until(async () => (await text(p)).includes("Nie ma pokoju"), "błąd kodu"); await sleep(100); r = await take(p);
  ok("znak wskakuje, zły kod potrząsa", has(r, "stone-pop") && has(r, "shake"), r);
  // Gość: gotowość w tacy i na awatarze.
  const host = await w.bot("Ola"), z = await w.bot("Zuza", host.code); await p.open(`/?kod=${host.code}`); await until(async () => host.view.players.length === 3 || (await p.getByRole("button", { name: "Dołącz" }).click({ timeout: 300 }).catch(() => {})), "dołączenie");
  host.send("pickGame", { gameId: "kropki-i-kreski" }); await p.getByRole("button", { name: "Zgłaszam gotowość" }).waitFor(); await take(p); await p.tap2("Zgłaszam gotowość"); await until(async () => (await text(p)).includes("Zgłoszone"), "gotowość"); await sleep(450); r = await take(p);
  ok("gotowość gościa: wibracja, ptaszek, awatar", r.buzz.includes("20") && has(r, "stone-pop") && has(r, "dot-hop"), r);
  await p.goto("about:blank"); host.room.leave(); z.room.leave();
  // Gospodarz: komplet gotowych, odliczanie, odsłona, finał serii, wieczór.
  const h = await w.phone("Bartek"); await watch(h); if (calm) await h.emulateMedia({ reducedMotion: "reduce" });
  await h.open(); await h.tap2("Utwórz pokój"); const code = await h.code(), bots = [await w.bot("Ola", code), await w.bot("Zuza", code)], o = bots[0];
  await h.msg("pickTournament", { length: 3 }); await sleep(200); for (const id of ["stoper", "refleks", "przytrzymaj"]) await h.msg("markGame", { id, mark: "must" }); await sleep(200); await take(h); readyAll(bots); await h.getByRole("button", { name: /^Zagraj/ }).waitFor(); await sleep(100); r = await take(h);
  ok("komplet gotowych wibruje u gospodarza", r.buzz.join() === "20", r); await h.msg("start");
  const moves = { stoper: (k) => T(40 * k), refleks: (k) => ({ type: "result", times: Array(12).fill(240 + 30 * k) }) };
  for (let g = 0; g < 3; g++) {
    await until(() => o.view.phase === "playing" && o.view.tournament.index === g, "gra", 9000); await h.getByRole("button", { name: "Gotowy" }).waitFor(); await take(h); await h.tap2("Gotowy"); for (const b of bots) b.send("begin");
    await until(() => !o.view.game.intro, "odliczanie", 8000); await sleep(150); r = await take(h); if (g === 0) ok("odliczanie: 3, 2, 1 i start", r.buzz.join() === "20,10,10,10,40", r.buzz);
    const id = o.view.gameId, v = o.view.game.view, one = moves[id] ?? ((k) => ({ type: "result", holds: v.targets.map((t) => t + 20 * k) }));
    await h.msg("move", one(1)); bots.forEach((b, i) => b.send("move", one(i + 2))); await until(() => o.view.phase === "over", `koniec ${id}`); const t0 = Date.now();
    await until(async () => /Wygrywasz/.test(await h.locator("section h1:not(.invisible)").first().innerText({ timeout: 100 })), "zwycięzca", 4000); const ms = Date.now() - t0; await sleep(150); if (g === 2) await snap(h, "wynik-19-final-konfetti");
    await sleep(500); r = await take(h); ok(`${id}: zwycięzca po ${calm ? "chwili" : "ciszy"}`, has(r, "winner-in") && (calm ? ms < 700 : ms > 1300 && ms < 2300) && r.wide === 360, { ms, ...r });
    ok(g === 2 ? "finał serii ma konfetti" : "zwykła gra bez konfetti", r.confetti === (g === 2 && !calm ? 1 : 0), r.confetti);
    if (g < 2) { await h.msg("rematch"); for (const b of bots) b.send("rematch"); }
  }
  await h.reload(); await sleep(1500); r = await take(h); ok("odświeżenie nie powtarza finału", !r.confetti && !r.anim.includes("winner-in") && !r.buzz.length, r);
  await h.msg("toLobby"); await until(() => o.view.phase === "lobby", "lobby"); await sleep(300); await take(h); await h.getByRole("button", { name: /^(Wyjdź|Gry)/ }).first().click(); await sleep(200);
  if (!(await text(h)).includes("Mistrz wieczoru")) await h.getByRole("button", { name: /^Wyjdź/ }).first().click();
  await until(async () => (await text(h)).includes("Mistrz wieczoru"), "wieczór"); await sleep(calm ? 200 : 1000); await snap(h, "wieczor-05-konfetti"); await sleep(calm ? 0 : 500); r = await take(h);
  ok("mistrz wieczoru: medal, słupek, konfetti, wibracja", has(r, "medal-slam") && has(r, "bar-crown") && r.confetti === (calm ? 0 : 1) && r.buzz.join() === "[30,50,30]" && r.wide === 360, r);
})));
if (failed.length) console.log("BŁĘDY:\n" + failed.join("\n"));
process.exit(wrong || failed.length ? 1 : 0);

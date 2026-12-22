// Zachowanie profilu, podsumowania wieczoru i „Co nowego” (31-14). Najpierw: pnpm --filter web build.
// node wieczor.mjs [folder na zrzuty]. Kończy się kodem 1, gdy któraś próba da „ŹLE” albo scenariusz się przerwie.
import { world, launch, until, sleep, failed, readyAll, NICKS } from "./shoot.mjs";
const out = process.argv[2];
let wrong = 0;
const ok = (what, pass, more = "") => { if (!pass) wrong++; console.log(`${pass ? "ok " : "ŹLE"} ${what} ${more}`); };
const text = (p) => p.evaluate(() => document.body.innerText);
const snap = (p, name) => out && p.screenshot({ path: `${out}/${name}.png` });
const fit = (p) => p.evaluate(() => ({ h: document.documentElement.scrollHeight, wide: document.documentElement.scrollWidth, small: [...document.querySelectorAll("button, summary")].filter((e) => e.offsetWidth && Math.min(e.offsetWidth, e.offsetHeight) < 48).map((e) => `${e.textContent} ${e.offsetWidth}`) }));
const good = (f) => f.wide === 360 && !f.small.length;
const LONG = "WWWWWWWWWWWWWWW1";
/** Stoper: gospodarz na stronie `p` prowadzi, reszta oddaje coraz gorsze wyniki. */
async function stoper(p, bots, mine = 20) {
  const o = bots[0], T = (d) => ({ type: "result", deviation: d, stopped: 10000 + d });
  await p.msg("pickGame", { gameId: "stoper" }); await until(() => o.view.gameId === "stoper", "wybór"); readyAll(bots); await sleep(250); await p.msg("start"); await until(() => o.view.phase === "playing", "start");
  await p.msg("begin"); for (const b of bots) b.send("begin"); await until(() => !o.view.game.intro, "odliczanie");
  await p.msg("move", T(mine)); bots.forEach((b, i) => b.send("move", T(60 + i * 50))); await until(() => o.view.phase === "over", "koniec"); await p.msg("toLobby"); await until(() => o.view.phase === "lobby", "lobby"); await p.msg("pickGame", { gameId: null }); await until(() => !o.view.gameId, "lista");
}
await launch();
await Promise.all([
  world("profil-stany", async (w) => {
    const p = await w.phone("Bartek"); await p.open(); await p.tap2("Twój profil"); await until(async () => (await text(p)).includes("Prowadzisz w 7 grach"), "osiągnięcie"); await sleep(200);
    const rows = () => p.locator("#profile-records-list li").count(); ok("rekordy: najpierw pięć", (await rows()) === 5);
    const all = p.getByRole("button", { name: /(Pokaż wszystkie|Zwiń) ?: rekordy/ }); await all.click(); await sleep(150); ok("„Pokaż wszystkie” także przy rekordach", (await rows()) === 25); let f = await fit(p); ok("profil: 360 px, 48 px", good(f), JSON.stringify(f));
    await p.getByRole("button", { name: /Co nowego/ }).click(); await sleep(300); f = await fit(p); ok("Co nowego: układ i starsze zwinięte", good(f) && (await p.locator("details[open]").count()) === 0, JSON.stringify(f));
    await p.locator("summary").filter({ hasText: "Minigolf" }).click(); await sleep(200); ok("starsza wersja się rozwija", (await text(p)).includes("jak w procy")); await snap(p, "nowosci-02-otwarta");
    const n = await w.phone(LONG); await n.open(); await n.tap2("Twój profil"); await until(async () => (await text(n)).includes("Wróć do wyboru gry"), "pusty profil"); f = await fit(n); ok("pusty profil z długim nickiem mieści się", good(f) && f.h === 640, JSON.stringify(f)); await snap(n, "profil-04-dlugi-nick");
    await n.tap2("Wróć do wyboru gry"); await sleep(300); ok("pusty profil prowadzi do wyboru gry", (await text(n)).includes("Wyzwanie dnia"));
  }),
  world("wieczor-dlugi", async (w) => {
    const p = await w.phone(LONG); await p.open(); await p.tap2("Utwórz pokój"); const bots = [await w.bot("Ola", await p.code())];
    await stoper(p, bots); await stoper(p, bots); await p.tap2("Wyjdź"); await until(async () => (await text(p)).includes("Mistrz wieczoru"), "podsumowanie");
    const start = p.getByRole("button", { name: "Na start" }); await sleep(1500); const f = await fit(p); ok("długi nick mistrza nie rozpycha strony", good(f), JSON.stringify(f)); await snap(p, "wieczor-03-dlugi-nick");
    await p.getByRole("button", { name: /^Profil: Ola/ }).click(); await sleep(400); await p.tap2("Wróć"); await sleep(100); ok("po powrocie z profilu odsłona się nie powtarza", (await p.evaluate(() => document.getAnimations().length)) === 0);
    await start.click(); await sleep(300); ok("„Na start” kończy wieczór", (await text(p)).includes("Ze znajomymi"));
  }),
  world("wieczor-siedem", async (w) => {
    const p = await w.phone("Bartek"); await p.open(); await p.tap2("Utwórz pokój"); const code = await p.code(); let bots = []; for (const n of NICKS) bots.push(await w.bot(n, code));
    await stoper(p, bots); const gone = bots.pop(); await gone.room.leave(); await until(() => bots[0].view.players.length === 5, "wyjście"); bots.push(await w.bot("Tomek", code)); await stoper(p, bots);
    await p.emulateMedia({ reducedMotion: "reduce" }); await p.tap2("Wyjdź"); await until(async () => (await text(p)).includes("Mistrz wieczoru"), "podsumowanie"); await sleep(60); ok("ograniczony ruch: wszystko stoi od razu", (await p.evaluate(() => document.getAnimations().length)) === 0);
    const f = await fit(p); ok("siedem osób: lista zamiast podium", good(f) && (await p.getByRole("button", { name: /^Profil: / }).count()) === 7, JSON.stringify(f)); await snap(p, "wieczor-04-siedem");
  }),
]);
if (failed.length) console.log("BŁĘDY:\n" + failed.join("\n"));
process.exit(wrong || failed.length ? 1 : 0);

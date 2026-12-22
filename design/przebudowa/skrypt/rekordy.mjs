// Zachowanie ekranu „Rekordy” (31-13): zakładki, karty w zasięgu, gęsta lista, start gry, błędy. Najpierw: pnpm --filter web build.
// node rekordy.mjs [folder na zrzuty]. Kończy się kodem 1, gdy któraś próba da „ŹLE” albo scenariusz się przerwie.
import { world, launch, until, sleep, failed } from "./shoot.mjs";
const out = process.argv[2];
let wrong = 0;
const ok = (what, pass, more = "") => { if (!pass) wrong++; console.log(`${pass ? "ok " : "ŹLE"} ${what} ${more}`); };
const text = (p) => p.evaluate(() => document.body.innerText);
const token = (p) => p.evaluate(() => localStorage.getItem("mg.token"));
const snap = (p, name) => out && p.screenshot({ path: `${out}/${name}.png` });
const fit = (p) => p.evaluate(() => ({ h: document.documentElement.scrollHeight, wide: document.documentElement.scrollWidth, small: [...document.querySelectorAll("button, summary")].filter((e) => e.offsetWidth && Math.min(e.offsetWidth, e.offsetHeight) < 48).map((e) => e.textContent), cut: [...document.querySelectorAll("main .truncate")].filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent) }));
const good = (f) => f.wide === 360 && !f.small.length && !f.cut.length;
const open = async (p) => { await p.open(); await p.tap2("Rekordy i rankingi"); await until(() => p.locator("#tab-panel h2").count(), "rekordy"); await sleep(200); };
await launch();
await Promise.all([
  world("rekordy-lista", async (w) => {
    const p = await w.phone("Bartek"); await open(p); let f = await fit(p); ok("wyniki: 360 px, 48 px, bez uciętych tekstów", good(f), JSON.stringify(f));
    ok("trzy karty w zasięgu, każda ze „Zagraj solo”", (await p.getByRole("button", { name: /^Zagraj solo/ }).count()) === 3);
    const rank = p.getByRole("button", { name: /^Ranking/ }).first(); await rank.click(); await sleep(200); ok("ranking w karcie", (await rank.getAttribute("aria-expanded")) === "true"); await snap(p, "rekordy-05-karta");
    const card = p.locator("details").filter({ hasText: "Stoper" }); await card.locator("summary").click(); await sleep(300); ok("otwarta jedna gra naraz, także z kartą", (await rank.getAttribute("aria-expanded")) === "false" && (await p.locator("details[open]").count()) === 1);
    ok("rozwinięcie zaczyna się od gry, partia na żądanie", (await card.locator("button").first().innerText()).startsWith("Zagraj solo") && !(await text(p)).includes("Rekordowa partia ·"));
    const top = card.getByRole("button", { name: /rekordową partię/ }); await top.click(); await until(async () => (await text(p)).includes("Rekordowa partia · Kuba"), "partia"); ok("fokus zostaje na przełączniku partii", (await top.getAttribute("aria-expanded")) === "true" && (await top.innerText()).startsWith("Ukryj"));
    const wins = p.getByRole("tab", { name: "Wygrane partie" }); await p.getByRole("tab", { name: "Najlepsze wyniki" }).focus(); await p.keyboard.press("ArrowRight"); await sleep(300); ok("strzałka zmienia zakładkę i fokus", (await wins.getAttribute("aria-selected")) === "true" && (await p.evaluate(() => document.activeElement.id)) === "tab-wins");
    await p.evaluate(() => scrollTo(0, 0)); f = await fit(p); ok("wygrane: 360 px, 48 px, bez uciętych tekstów", good(f), JSON.stringify(f)); await snap(p, "rekordy-06-wygrane");
    await p.locator("details").filter({ hasText: "Memory" }).locator("summary").click(); await sleep(300); await snap(p, "rekordy-07-wygrane-otwarte");
    await p.locator("details[open] button[data-spot]").first().click(); await sleep(500); await p.tap2("Wróć"); await sleep(900); ok("powrót z profilu: ta sama zakładka i otwarta gra", (await p.locator("details[open]").count()) === 1 && (await wins.getAttribute("aria-selected")) === "true");
  }),
  world("rekordy-start", async (w) => {
    const p = await w.phone("Bartek"); await open(p); await p.getByRole("button", { name: /^Zagraj solo/ }).first().click(); await until(() => token(p), "pokój solo"); ok("„Zagraj solo” startuje grę", true);
    const q = await w.phone("Ola"); await q.route("**/api/{stats,records}", (r) => r.abort()); await q.open(); await q.tap2("Rekordy i rankingi"); await until(async () => (await text(q)).includes("Nie udało się wczytać rekordów"), "błąd rekordów"); await q.getByRole("tab", { name: "Wygrane partie" }).click(); await sleep(200); ok("oba błędy mają zdanie", (await text(q)).includes("Nie udało się wczytać rankingu"));
    const n = await w.phone(""); await open(n); const f = await fit(n); ok("bez nicku: bez kart w zasięgu, układ cały", good(f) && (await text(n)).includes("Wszystkie rekordy") && !(await text(n)).includes("W zasięgu"), JSON.stringify(f));
  }),
  world("rekordy-pokoj", async (w) => {
    const p = await w.phone("Bartek"); await p.open(); await p.tap2("Utwórz pokój"); const o = await w.bot("Ola", await p.code()), g = await w.phone("Zuza"); await g.open(`/?kod=${o.code}`); await g.tap2("Dołącz", true);
    for (const x of [g, p]) { await x.tap2("Mini-gry"); await x.tap2("Rekordy wszystkich"); await until(() => x.locator("#tab-panel h2").count(), "rekordy"); }
    ok("gość ogląda bez startu gry", (await g.getByRole("button", { name: /Wybierz dla pokoju|Zagraj solo/ }).count()) === 0 && (await g.getByRole("button", { name: /^Ranking/ }).count()) === 3); await snap(g, "rekordy-08-gosc");
    const f = await fit(p); ok("gospodarz: układ cały", good(f), JSON.stringify(f)); await p.getByRole("button", { name: /^Wybierz dla pokoju/ }).first().click(); await until(() => o.view.gameId, "wybór"); ok("„Wybierz dla pokoju” tylko wybiera", o.view.phase === "lobby");
  }),
]);
if (failed.length) console.log("BŁĘDY:\n" + failed.join("\n"));
process.exit(wrong || failed.length ? 1 : 0);

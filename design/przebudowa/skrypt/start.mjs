// Zachowanie ekranu głównego (31-12): start bez nicku, kod pokoju, powrót, układ. Najpierw: pnpm --filter web build.
// node start.mjs [folder na zrzuty]. Kończy się kodem 1, gdy któraś próba da „ŹLE” albo scenariusz się przerwie.
import { world, launch, until, sleep, failed } from "./shoot.mjs";
const out = process.argv[2];
let wrong = 0;
const ok = (what, pass, more = "") => { if (!pass) wrong++; console.log(`${pass ? "ok " : "ŹLE"} ${what} ${more}`); };
const text = (p) => p.evaluate(() => document.body.innerText);
const at = (p) => p.evaluate(() => document.activeElement.id);
const code = (p) => p.locator("#room-code").inputValue();
const token = (p) => p.evaluate(() => localStorage.getItem("mg.token"));
const snap = (p, name) => out && p.screenshot({ path: `${out}/${name}.png` });
await launch();
await Promise.all([
  world("bez-nicku", async (w) => {
    const p = await w.phone(""); await p.open(); await p.tap2("Wszystkie mini-gry"); await sleep(300); await p.locator('[data-game="stoper"]').click(); await sleep(400);
    ok("gra bez nicku: pole nicku z jej nazwą i fokusem", (await text(p)).includes("Wpisz nick, żeby zagrać: Stoper") && (await at(p)) === "nick"); await snap(p, "home-10-bez-nicku");
    await p.tap2("Zagraj", true); await sleep(200); ok("pusty nick: powód", (await text(p)).includes("Wpisz nick (do")); await p.locator("#nick").pressSequentially("To"); ok("błąd nicku znika przy pisaniu", !(await text(p)).includes("Wpisz nick (do"));
    await p.locator("#nick").pressSequentially("mek"); await p.keyboard.press("Enter"); await until(() => token(p), "pokój solo"); await sleep(600); ok("po nicku od razu wybrana gra", (await text(p)).includes("Dotknij, gdy uznasz") && (await p.evaluate(() => localStorage.getItem("mg.nick"))) === "Tomek");
    const q = await w.phone(""); await q.open(); await q.tap2("Rekordy i rankingi"); await sleep(500); await q.tap2("Wróć"); await sleep(300); await q.tap2("Utwórz pokój"); await sleep(300); ok("pokój bez nicku", (await text(q)).includes("Wpisz nick, żeby utworzyć pokój"));
    await q.fill("#nick", "Ala"); await q.keyboard.press("Enter"); await until(() => token(q), "pokój"); await sleep(500); ok("po nicku od razu pokój", (await text(q)).includes("Zaproś"));
    const o = await w.bot("Ola"), r = await w.phone(""); await r.open(`/?kod=${o.code}`); await r.tap2("Dołącz", true); await sleep(300); ok("dołączenie bez nicku", (await text(r)).includes(`Wpisz nick, żeby dołączyć do ${o.code}`));
    await r.fill("#nick", "Ewa"); await r.keyboard.press("Enter"); await until(() => o.view.players.length === 2, "dołączenie"); ok("po nicku w pokoju", o.view.players[1].nick === "Ewa");
  }),
  world("kod", async (w) => {
    const o = await w.bot("Ola"), p = await w.phone("Bartek"); await p.open("/?kod=ABCD"); await p.tap2("Dołącz", true); await until(async () => (await text(p)).includes("Nie ma pokoju"), "błąd"); await snap(p, "home-11-blad-kodu");
    await p.locator("#room-code").focus(); await p.keyboard.press("Control+a"); await sleep(150); ok("kod da się zaznaczyć", (await p.evaluate(() => { const e = document.querySelector("#room-code"); return e.selectionEnd - e.selectionStart; })) === 4);
    await p.keyboard.type("R"); await sleep(150); ok("znak zastępuje zaznaczony kod, błąd znika", (await code(p)) === "R" && !(await text(p)).includes("Nie ma pokoju") && (await p.locator("#room-code").getAttribute("aria-invalid")) !== "true");
    await p.keyboard.type("TYU"); await until(async () => (await text(p)).includes("Nie ma pokoju"), "drugi błąd"); await p.tap2("Wyczyść"); await sleep(150); ok("„Wyczyść” opróżnia i zostawia kursor", (await code(p)) === "" && (await at(p)) === "room-code");
    await p.keyboard.type("AB"); await p.locator("#room-code").evaluate((e) => e.setSelectionRange(0, 0)); await sleep(100); await p.keyboard.type("C"); ok("sam kursor zostaje na końcu", (await code(p)) === "ABC"); await p.keyboard.type("D"); await until(async () => (await text(p)).includes("Nie ma pokoju"), "trzeci błąd");
    await p.locator("#room-code").evaluate((e, link) => { const d = new DataTransfer(); d.setData("text", link); e.dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true })); }, `http://x/?kod=${o.code}`);
    await until(() => o.view.players.length === 2, "wklejony link"); ok("wklejony link zastępuje zły kod i dołącza", true);
  }),
  world("uklad", async (w) => {
    const o = await w.bot("Ola"); await w.bot("Zuza", o.code);
    const fit = async (p) => p.evaluate(() => { const t = document.querySelector(".tray").getBoundingClientRect().top, b = [...document.querySelectorAll("button")].find((e) => e.textContent.includes("Klocki")).getBoundingClientRect(); return { over: Math.round(b.bottom - t), wide: document.documentElement.scrollWidth, small: [...document.querySelectorAll("button")].filter((e) => e.offsetWidth && Math.min(e.offsetWidth, e.offsetHeight) < 48).map((e) => e.textContent), cut: [...document.querySelectorAll("main button .truncate")].filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent) }; });
    for (const nick of ["Bartek", "Maja", "Tomek"]) { const p = await w.phone(nick); await p.open(); await sleep(300); const f = await fit(p); await snap(p, `home-15-${nick}`); ok(`${nick}: 360 px, 48 px, bez uciętych tekstów, dłuższe gry nad tacą`, f.wide === 360 && !f.small.length && !f.cut.length && f.over <= 0, JSON.stringify(f)); }
    const p = await w.phone("Bartek", { "mg.rooms": JSON.stringify([{ code: o.code, gameId: "wyscig-kurczakow", players: 3, at: Date.now() - 720000 }]) }); await p.open(); await sleep(400); await snap(p, "home-12-powrot-dlugi"); const f = await fit(p); ok("powrót do pokoju bez uciętego tekstu", !f.cut.length && (await text(p)).includes("2 osoby w pokoju"), JSON.stringify(f.cut));
  }),
  world("ryby-kafel", async (w) => {
    const states = [["gosc", null, "album 24 ryb"], ["rekord", { beaten: true, fresh: true, place: 2, album: 7 }, "Pobity rekord"], ["polow", { beaten: false, fresh: true, place: null, album: 7 }, "Nowy połów"], ["miejsce", { beaten: false, fresh: false, place: 12, album: 7 }, "12. miejsce"], ["album", { beaten: false, fresh: false, place: null, album: 24 }, "album 24/24"]];
    const look = (p) => p.evaluate(() => { const b = document.querySelector('[data-spot="ryby"]'), t = document.querySelector(".tray").getBoundingClientRect().top, k = [...document.querySelectorAll("button")].find((e) => e.textContent.includes("Klocki")).getBoundingClientRect(), r = b.getBoundingClientRect(); return { text: b.innerText.replace(/\n+/g, " | "), out: [...b.querySelectorAll("span")].some((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > r.right), high: Math.round(r.height), over: Math.round(k.bottom - t) }; });
    for (const [name, tile, line] of states) { const p = await w.phone("Bartek"); await p.route("**/api/ryby/tile", (r) => r.fulfill({ json: tile })); await p.open(); await sleep(400); const f = await look(p); await snap(p, `home-16-ryby-${name}`); ok(`kafel „Na ryby”: ${name}`, f.text.includes(line) && !f.out && f.over <= 0, JSON.stringify(f)); }
    const p = await w.phone("Bartek"); await p.open(); await p.route("**/api/ryby/tile", () => {}); await p.reload({ waitUntil: "load" }); await sleep(800); ok("bez odpowiedzi kafla ekran główny stoi", (await look(p)).text.includes("album 24 ryb") && (await text(p)).includes("Wyzwanie dnia"));
  }),
  world("ryby", async (w) => {
    const spot = (p) => p.evaluate(() => document.activeElement.dataset.spot), hash = (p) => p.evaluate(() => location.hash);
    const p = await w.phone(""); await p.open(); await p.tap2("Na ryby"); await sleep(300); ok("ryby bez nicku: pole nicku z nazwą gry", (await text(p)).includes("Wpisz nick, żeby zagrać: Na ryby"));
    await p.fill("#nick", "Rybak"); await p.keyboard.press("Enter"); await p.getByRole("button", { name: "Zacznij łowić" }).waitFor(); await sleep(700); ok("po nicku od razu gra, bez pokoju", !(await token(p)) && (await hash(p)) === "#ryby"); await snap(p, "home-13-ryby-start");
    await p.tap2("Wróć", true); await sleep(400); ok("„Wróć” z karty oddaje fokus kaflowi", (await spot(p)) === "ryby" && !(await hash(p)));
    await p.tap2("Na ryby"); await p.tap2("Zacznij łowić"); await p.getByRole("button", { name: "Wypłyń" }).waitFor(); await sleep(700); await snap(p, "home-14-ryby-port"); await p.tap2("Wypłyń"); await p.getByRole("button", { name: "Zarzuć" }).waitFor(); await sleep(500);
    await p.reload(); await p.getByRole("button", { name: "Kontynuuj" }).waitFor(); await sleep(500); ok("odświeżenie wraca do gry i trwającej wyprawy", (await text(p)).includes("Wyprawa trwa")); await p.tap2("Kontynuuj"); await p.tap2("Do portu"); await p.getByRole("button", { name: "Wypłyń" }).waitFor(); await sleep(400);
    ok("port mieści się na 360×640", await p.evaluate(() => document.documentElement.scrollWidth === 360 && document.documentElement.scrollHeight <= 640)); await p.tap2("Wróć", true); await sleep(400); ok("„Wróć” z portu na ekran główny", (await text(p)).includes("Ze znajomymi"));
    const q = await w.phone("Ala"); await q.route("**/assets/Ryby-*.js", (r) => r.abort()); await q.open(); await q.tap2("Na ryby"); await sleep(500); ok("gra się nie pobrała: komunikat na ekranie głównym", (await text(q)).includes("Nie udało się wczytać gry"));
    await q.open("/dev/ryby"); ok("dawnego adresu nie ma", !(await text(q)).includes("Na ryby"));
  }),
]);
if (failed.length) console.log("BŁĘDY:\n" + failed.join("\n"));
process.exit(wrong || failed.length ? 1 : 0);
// Zachowanie wspólnej bazy (31-06): powroty, fokus, taca, strzałki, reakcje, udostępnianie. Najpierw: pnpm --filter web build.
import { world, launch, readyAll, until, sleep } from "./shoot.mjs";
const ok = (what, pass, more = "") => console.log(`${pass ? "ok " : "ŹLE"} ${what} ${more}`);
const y = (p) => p.evaluate(() => Math.round(scrollY));
const focus = (p) => p.evaluate(() => { const e = document.activeElement; return `${e.tagName}:${(e.getAttribute("aria-label") ?? e.innerText ?? "").slice(0, 24)}`; });
await launch();
await Promise.all([
  world("powroty", async (w) => {
    const p = await w.phone("Bartek"); await p.open(); ok("start bez kradzieży fokusu", (await focus(p)).startsWith("BODY"));
    await p.tap2("Rekordy i rankingi"); await sleep(500); ok("Rekordy od góry, fokus na tytule", (await y(p)) === 0 && (await focus(p)) === "H1:Rekordy", await focus(p));
    await p.evaluate(() => scrollTo(0, 5200)); await sleep(200); const before = await y(p);
    await p.getByRole("button", { name: /Ola/ }).last().click(); await sleep(500); ok("profil od góry", (await y(p)) === 0);
    const left = await p.evaluate(() => 0); await p.tap2("Wróć"); await sleep(700); const back = await y(p); ok("powrót do Rekordów w to samo miejsce", Math.abs(back - before) < 700 && back > 3000, `${before} → ${back}`);
    await p.tap2("Wróć"); await sleep(400); await p.tap2("Rekordy i rankingi"); await sleep(400); ok("ponowne wejście znowu od góry", (await y(p)) === 0);
    await p.tap2("Wróć"); await p.tap2("Twój profil"); await sleep(500); await p.evaluate(() => scrollTo(0, 9999)); await sleep(100); await p.getByRole("button", { name: /Co nowego/ }).click(); await sleep(400);
    ok("Co nowego od góry", (await y(p)) === 0 && (await focus(p)) === "H1:Co nowego", await focus(p)); await p.tap2("Wróć"); await sleep(700); ok("powrót do stopki profilu", (await y(p)) > 800, String(await y(p)));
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
  }),
]);
process.exit(0);

// Zachowanie instrukcji i wyników (31-11): odsłona, finał serii, okno zakończenia, prośba o rewanż, Kampus Tour. Najpierw: pnpm --filter web build.
// node wyniki.mjs [folder na zrzuty]. Kończy się kodem 1, gdy któraś próba da „ŹLE” albo scenariusz się przerwie.
import { world, launch, readyAll, until, sleep, failed, meIn } from "./shoot.mjs";
const out = process.argv[2];
let wrong = 0;
const ok = (what, pass, more = "") => { if (!pass) wrong++; console.log(`${pass ? "ok " : "ŹLE"} ${what} ${more}`); };
const T = (deviation) => ({ type: "result", deviation, stopped: 10000 + deviation });
const text = (p) => p.evaluate(() => document.body.innerText);
const snap = (p, name) => out && p.screenshot({ path: `${out}/${name}.png` });
const LONG = ["Aleksandra Nowak", "Zuzanna Wielka", "Kubuś Puchatek", "Maja Pszczółka1", "Igor"];
const room = async (w, nicks) => {
  const p = await w.phone("Bartek"); await p.open(); await p.tap2("Utwórz pokój"); const code = await p.code(), bots = [];
  for (const n of nicks) bots.push(await w.bot(n, code));
  return { p, bots, o: bots[0], me: await meIn(bots[0], "Bartek") };
};
/** Stoper: wszyscy gotowi, potem wyniki; `mine` to odchyłka strony, `res` botów. */
const stoper = async (p, bots, mine, res) => {
  const o = bots[0]; await until(() => o.view.phase === "playing", "start"); await p.msg("begin"); for (const b of bots) b.send("begin");
  await until(() => !o.view.game.intro, "odliczanie", 8000); await p.msg("move", T(mine)); bots.forEach((b, i) => b.send("move", T(res[i]))); await until(() => o.view.phase === "over", "koniec");
};
const start = async (p, bots) => { await sleep(250); readyAll(bots); await sleep(250); await p.msg("start"); };
const fits = (p) => p.evaluate(() => { const t = document.querySelector(".tray").getBoundingClientRect().top, l = [...document.querySelectorAll("section")].at(-1).getBoundingClientRect().bottom; return { gap: Math.round(t - l), wide: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight }; });
await launch();
await Promise.all([
  world("odslona", async (w) => {
    const { p, bots, o } = await room(w, LONG);
    await p.msg("pickGame", { gameId: "stoper" }); await start(p, bots); await until(() => o.view.phase === "playing", "start"); await sleep(600);
    const f = await fits(p); ok("instrukcja, 6 osób z długimi nickami, nad tacą", f.gap >= 0 && f.wide === 360, JSON.stringify(f)); await snap(p, "intro-05-szesc");
    const top = () => p.evaluate(() => [".tray", "section", "section > ul", "section > ul ~ p"].map((s) => Math.round(document.querySelector(s).getBoundingClientRect().top)).join());
    const y = await top(); await p.tap2("Gotowy"); await sleep(400); const y2 = await top(); ok("„Gotowy” nie przesuwa układu, termin zostaje", y2 === y && (await text(p)).includes("Start najpóźniej za"), `${y} → ${y2}`);
    await stoper(p, bots, 120, [70, 140, 45, 300, 900]); await sleep(500);
    const seen = await text(p); ok("odsłona: podpis i brak zwycięzcy", /Wyniki · \d z 6/.test(seen) && !seen.includes("Wygrywa Kubuś"));
    await p.mouse.click(180, 330); await sleep(150); const all = await text(p); ok("dotknięcie kończy odsłonę", all.includes("Wygrywa Kubuś Puchatek") && all.includes("Aleksandra"));
    await sleep(900); ok("własny rekord przy moim wierszu, bez „Rekord gry!”", (await text(p)).includes("Twój rekord") && !(await text(p)).includes("Rekord gry!"));
    await p.reload(); await sleep(1800); const again = await p.evaluate(() => ({ t: document.body.innerText, pop: !!document.querySelector('[class*="record-pop"]') }));
    ok("odświeżenie: całość od razu, bez nagrody", again.t.includes("Wygrywa Kubuś") && !again.t.includes("Wyniki ·") && !again.pop);
    for (const b of bots.slice(0, 2)) b.send("rematch"); await sleep(400); const h = await p.evaluate(() => document.querySelector(".tray").offsetHeight);
    ok("prośba rywali w „Rewanżu”", (await text(p)).includes("2 osoby chcą"), `taca ${h}`); await snap(p, "wynik-14-dwie-prosby");
    await p.tap2("Rewanż"); await sleep(400); ok("po mojej prośbie notka tej samej wysokości", (await text(p)).includes("Czekasz na 3 osoby") && (await p.evaluate(() => document.querySelector(".tray").offsetHeight)) === h);
    await p.getByRole("button", { name: "Szczegóły" }).click(); await sleep(500); ok("pojedynki przy 6 osobach w szczegółach", (await text(p)).includes("Pojedynki w tej grze"));
  }),
  world("final", async (w) => {
    const { p, bots, o } = await room(w, ["Ola", "Zuza"]);
    const moves = { stoper: (k) => T(40 * k), refleks: (k) => ({ type: "result", times: Array(12).fill(240 + 30 * k) }) };
    await p.msg("pickTournament", { length: 3 }); await sleep(200); for (const id of ["stoper", "refleks", "przytrzymaj"]) await p.msg("markGame", { id, mark: "must" }); await start(p, bots);
    for (let g = 0; g < 3; g++) {
      await until(() => o.view.phase === "playing" && o.view.tournament.index === g, "gra", 9000); await sleep(200); await p.msg("begin"); for (const b of bots) b.send("begin"); await until(() => !o.view.game.intro, "odliczanie", 8000);
      const id = o.view.gameId, v = o.view.game.view, one = moves[id] ?? ((k) => ({ type: "result", holds: v.targets.map((t) => t + 20 * k) }));
      await p.msg("move", one(1)); bots.forEach((b, i) => b.send("move", one(i + 2))); await until(() => o.view.phase === "over", `koniec ${id}`); await sleep(2600);
      if (g === 0) {
        ok("między grami linia o turnieju", (await text(p)).includes("Turniej: +2 pkt, 1. miejsce"));
        await p.tap2("Zakończ turniej"); await sleep(400); ok("okno zakończenia z fokusem na „Gramy dalej”", (await p.evaluate(() => document.activeElement.textContent)) === "Gramy dalej"); await snap(p, "wynik-15-zakoncz-turniej");
        await p.tap2("Gramy dalej"); await sleep(200); ok("turniej trwa", o.view.phase === "over");
      }
      if (g < 2) { await p.tap2("Zakończ turniej"); await p.msg("rematch"); for (const b of bots) b.send("rematch"); await until(() => o.view.phase === "playing", "dalej"); await sleep(400); ok("nowa gra zamyka okno", await p.evaluate(() => !document.querySelector("dialog[open]"))); }
    }
    const t = await text(p); ok("finał: mistrz, punkty i wygrane", t.includes("Wygrywasz turniej!") && t.includes("6 pkt") && t.includes("3 wygrane") && t.includes("Ostatnia gra:")); await snap(p, "wynik-16-final-rekord");
    await p.getByRole("button", { name: /Ostatnia gra/ }).click(); await sleep(400); ok("szczegóły ostatniej gry", (await p.evaluate(() => document.documentElement.scrollWidth)) === 360); await p.evaluate(() => scrollTo(0, 420)); await sleep(200); await snap(p, "wynik-17-final-szczegoly");
  }),
  world("spokojnie", async (w) => {
    const { p, bots } = await room(w, ["Ola", "Zuza"]); await p.emulateMedia({ reducedMotion: "reduce" }); await p.reload(); await sleep(1200);
    await p.msg("pickGame", { gameId: "stoper" }); await start(p, bots); await stoper(p, bots, 12, [70, 140]); await sleep(250);
    const t = await text(p); ok("ograniczony ruch: wynik od razu", t.includes("Wygrywasz!") && !t.includes("Wyniki ·")); await sleep(900); ok("rekord gry u zwycięzcy", (await text(p)).includes("Rekord gry!"));
  }),
  world("kampus-okno", async (w) => {
    const { p, bots, o } = await room(w, ["Ola"]);
    await p.msg("pickGame", { gameId: "kampus-tour" }); await start(p, bots); await until(() => o.view.phase === "playing", "start"); await sleep(800); await w.bot("Zuza", o.code); bots[0].room.leave(); await sleep(1500);
    const m = await p.evaluate(() => { const box = (e) => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; }; const d = box(document.querySelector('[role=dialog][aria-label="Podsumowanie partii"]')); const bs = [...document.querySelectorAll('[role=dialog][aria-label="Podsumowanie partii"] button')].map((e) => ({ n: e.textContent.trim(), ...box(e) })); const r = [...document.querySelectorAll("button")].find((e) => /eakcj|emotk/i.test(e.getAttribute("aria-label") ?? "") && e.offsetWidth); return { d, bs, r: r && box(r) }; });
    ok("Kampus: okno mieści się na ekranie", m.d.t >= 0 && m.d.b <= 641 && m.d.l >= 0 && m.d.r <= 361, JSON.stringify(m.d));
    ok("Kampus: akcje co najmniej 48 px", m.bs.every((b) => Math.min(b.w, b.h) >= 47.5), m.bs.map((b) => `${b.n} ${Math.round(b.h)}x${Math.round(b.w)}`).join(", "));
    ok("Kampus: reakcje nie zasłaniają akcji", !!m.r && m.bs.every((b) => m.r.t >= b.b || m.r.b <= b.t || m.r.l >= b.r || m.r.r <= b.l)); await snap(p, "wynik-18-kampus-walkower");
  }),
]);
if (failed.length) console.log("BŁĘDY:\n" + failed.join("\n"));
process.exit(wrong || failed.length ? 1 : 0);

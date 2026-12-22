// Cała ścieżka wieczoru dotykiem (31-15): start → pokój → wybór → partia → wynik → rewanż → głosowanie → podsumowanie, ze zwykłym i z ograniczonym ruchem.
// Najpierw: pnpm --filter web build. Potem: node sciezka.mjs. Kończy się kodem 1, gdy któraś próba da „ŹLE” albo scenariusz się przerwie.
import { world, launch, readyAll, until, sleep, failed } from "./shoot.mjs";
let wrong = 0;
const text = (p) => p.evaluate(() => document.body.innerText);
const T = (deviation) => ({ type: "result", deviation, stopped: 10000 + deviation });
await launch();
await Promise.all([false, true].map((calm) => world(calm ? "sciezka-spokojna" : "sciezka", async (w) => {
  const ok = (what, pass, more = "") => { if (!pass) wrong++; console.log(`${pass ? "ok " : "ŹLE"} ${calm ? "ograniczony ruch" : "zwykły ruch"}: ${what} ${more}`); };
  const p = await w.phone("Bartek"), errors = [];
  p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  if (calm) await p.emulateMedia({ reducedMotion: "reduce" });
  const sees = (what, s, ms = 6000) => until(async () => (typeof s === "string" ? (await text(p)).includes(s) : s.test(await text(p))), what, ms);
  /** Każdy krok: szerokość 360 px, a przy ograniczonym ruchu żadnego przesuwania ani skalowania (globalna reguła skraca je do 0,01 ms). */
  const step = async (what) => {
    const r = await p.evaluate(() => ({ wide: document.documentElement.scrollWidth, moves: document.getAnimations().filter((a) => a.playState === "running" && a.effect?.getTiming().duration > 1 && a.effect?.getKeyframes().some((k) => (k.transform && k.transform !== "none") || k.translate || k.scale)).map((a) => a.animationName ?? a.transitionProperty ?? "waapi") }));
    ok(what, r.wide === 360 && (!calm || !r.moves.length), JSON.stringify(r));
  };
  await p.open(); await step("start"); await p.tap2("Utwórz pokój"); const code = await p.code(); const bots = [await w.bot("Ola", code), await w.bot("Zuza", code)], o = bots[0];
  await sees("goście w lobby", "Zuza"); await step("lobby");
  await p.getByRole("button", { name: /^Mini-gry/ }).click(); await sees("lista", "Dla was teraz"); await step("lista mini-gier");
  await p.locator('[data-game="stoper"]').last().click(); await until(() => o.view.gameId === "stoper", "wybór"); await step("wybrana gra"); readyAll(bots);
  await p.getByRole("button", { name: /^Zagraj: Stoper/ }).click();
  const match = async (mine) => {
    await until(() => o.view.phase === "playing" && o.view.game.intro, "instrukcja"); await sees("instrukcja", "Gotowy"); await step("instrukcja"); await p.tap2("Gotowy"); for (const b of bots) b.send("begin");
    await until(() => !o.view.game.intro, "odliczanie"); await p.msg("move", T(mine)); bots.forEach((b, i) => b.send("move", T(60 + 50 * i))); await until(() => o.view.phase === "over", "koniec"); await sees("wynik", "Wygrywasz!"); await step("wynik");
  };
  await match(20); await p.getByRole("button", { name: /^Rewanż/ }).click(); for (const b of bots) b.send("rematch"); await match(25);
  await p.getByRole("button", { name: /^Inna gra/ }).click(); await sees("głosowanie", "Głosuj na grę"); await step("głosowanie");
  const id = o.view.vote.options[0]; await p.msg("vote", { id }); for (const b of bots) b.send("vote", { id }); await until(() => o.view.phase === "playing" && o.view.gameId === id, "wygrana gra"); await sleep(300); await step(`po głosowaniu: ${id}`);
  await p.getByRole("button", { name: /^(Wyjdź|Zakończ|Przerwij|Opuść)/ }).first().click(); await sleep(200); await p.getByRole("button", { name: /^Wyjdź z pokoju/ }).click();
  await sees("podsumowanie", "Mistrz wieczoru"); await step("podsumowanie wieczoru"); await p.tap2("Na start"); await sees("start", "Ze znajomymi"); ok("bez błędów w konsoli", !errors.length, errors.join(" | ").slice(0, 300));
})));
if (failed.length) console.log("BŁĘDY:\n" + failed.join("\n"));
process.exit(wrong || failed.length ? 1 : 0);

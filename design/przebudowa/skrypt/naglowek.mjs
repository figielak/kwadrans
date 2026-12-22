// Pomiar nagłówka partii na 360×640: czy każdy przycisk ma 48 px i czy trafienie w jego pole trafia w niego (31-06, D-01).
// Liczy tylko widoczne przyciski; tło zaokrąglonego rogu to nie strata. Kod 1, gdy coś jest za małe, zasłonięte albo próba się przerwie.
// Najpierw: pnpm --filter web build. Potem: node naglowek.mjs [folder na zrzuty]
import { world, launch, NICKS, readyAll, until, sleep, failed } from "./shoot.mjs";
const out = process.argv[2];
let wrong = 0;
const CASES = [["memory", 6], ["memory", 2], ["kropki-i-kreski", 4], ["licytacja", 6], ["kapsle", 6], ["minigolf", 6], ["wyscig-kurczakow", 6], ["poprawka", 6], ["chinczyk", 4], ["statki", 2], ["labirynt", 2]];
await launch();
await Promise.all(CASES.map(([id, n]) => world(`${id}-${n}`, async (w) => {
  const p = await w.phone("Bartek"); await p.open(); await p.tap2("Utwórz pokój"); const code = await p.code(); const bots = [];
  for (const nick of NICKS.slice(0, n - 1)) bots.push(await w.bot(nick, code));
  await p.msg("pickGame", { gameId: id }); await sleep(300); readyAll(bots); await sleep(300); await p.msg("start"); await until(() => bots[0].view.phase === "playing", "start"); await sleep(1200);
  const r = await p.evaluate(() => {
    const header = document.querySelector("main header"); const bad = [];
    for (const b of header.querySelectorAll("button")) { if (!b.checkVisibility()) continue; const q = b.getBoundingClientRect(); const name = b.getAttribute("aria-label") ?? b.innerText;
      if (q.width < 47.5 || q.height < 47.5) bad.push(`${name} ${Math.round(q.width)}×${Math.round(q.height)}`);
      const by = new Set(); let lost = 0, all = 0; for (let x = q.left + 1; x < q.right; x += 3) for (let y = q.top + 1; y < q.bottom; y += 3) { all++; const hit = document.elementFromPoint(x, y)?.closest("button, a, summary, input"); if (hit && hit !== b) { lost++; by.add(hit.getAttribute("aria-label") ?? hit.innerText); } }
      if (lost) bad.push(`${name} oddaje ${Math.round((lost / all) * 100)}% pola: ${[...by].join(", ")}`); }
    const h = header.getBoundingClientRect(); return { dol: Math.round(h.bottom), strona: document.documentElement.scrollHeight, bad };
  });
  wrong += r.bad.length;
  if (out) await p.screenshot({ path: `${out}/${id}-${n}.png` });
  console.log(`${id} ${n} os.: nagłówek do ${r.dol} px, strona ${r.strona} px, ${r.bad.length ? r.bad.join("; ") : "pola ok"}`);
})));
if (failed.length) console.log(`PRZERWANE: ${failed.join("; ")}`);
process.exit(wrong || failed.length ? 1 : 0);

// Impreza w telefonie (35-07): sala, stół, odświeżenie, wyjście, restart i koniec. Najpierw: pnpm --filter web build.
// node impreza.mjs [folder na zrzuty]. Kończy się kodem 1, gdy któraś próba da „ŹLE” albo scenariusz się przerwie.
import { world, launch, until, sleep, failed } from "./shoot.mjs";
const out = process.argv[2];
let wrong = 0;
const ok = (what, pass, more = "") => { if (!pass) wrong++; console.log(`${pass ? "ok " : "ŹLE"} ${what} ${more}`); };
const text = (p) => p.evaluate(() => document.body.innerText);
const sees = (p, what, ms = 8000) => until(async () => (await text(p)).includes(what), `„${what}”`, ms).then(() => true, () => false);
const snap = async (p, name) => { if (out) { await sleep(500); await p.screenshot({ path: `${out}/${name}.png` }); } };

/** Impreza przez API; każdy telefon dostaje swój zapis, jakby dołączył z ekranu głównego. */
async function party(w, ...nicks) {
  const ask = (path, nick, body) => fetch(`${w.url}/api/impreza${path}`, { method: "POST", headers: { "content-type": "application/json", "x-impreza-key": `klucz-urzadzenia-${nick}` }, body: JSON.stringify(body) });
  const { code } = await (await ask("", nicks[0], { nick: nicks[0], name: "Sylwester" })).json();
  for (const nick of nicks.slice(1)) await ask(`/${code}/join`, nick, { nick });
  const phone = async (nick) => { const p = await w.phone(nick, { "mg.impreza": JSON.stringify([{ code, key: `klucz-urzadzenia-${nick}`, name: "", nick, at: Date.now(), inside: true }]) }); p.on("pageerror", (e) => failed.push(`${nick}: ${e.message}`)); await p.goto(w.url); return p; };
  return { code, phone, admin: (body) => ask(`/${code}/admin`, nicks[0], body) };
}

await launch();
await Promise.all([
  world("stol", async (w) => {
    const i = await party(w, "Ala", "Ola"), a = await i.phone("Ala"), o = await i.phone("Ola");
    ok("start strony pokazuje salę z kodem", (await sees(a, "Sylwester")) && (await text(a)).includes(i.code)); await snap(a, "impreza-01-sala");
    await a.tap2("Nowy stół"); ok("nowy stół otwiera lobby", await sees(a, "Zaproś"));
    ok("drugi telefon widzi stół najpóźniej po kolejnym pytaniu", await sees(o, "Wybierają grę", 4500)); await snap(o, "impreza-02-stol-na-sali");
    await o.tap2("Dosiądź się"); ok("dosiada się do tego samego stołu", (await sees(o, "Ala")) && (await o.code()) === (await a.code()));
    await o.reload(); await sleep(600); ok("odświeżenie wraca do stołu, nie na salę", !(await text(o)).includes("Nowy stół") && (await sees(o, "Ala")));
    await o.tap2("Wyjdź"); ok("wyjście od stołu prowadzi na salę, bez podsumowania wieczoru", (await sees(o, "Nowy stół")) && !(await text(o)).includes("Mistrz wieczoru"));
    ok("stół nie trafia do „Wróć do …”", !(await o.evaluate(() => localStorage.getItem("mg.rooms"))));
    await o.route("**/api/impreza/**", (r) => r.abort()); ok("milczący serwer: ostatni widok zostaje", (await sees(o, "Łączenie ponownie")) && (await text(o)).includes("Wybierają grę")); await snap(o, "impreza-03-cisza");
    await o.unroute("**/api/impreza/**"); await sleep(3600); ok("po powrocie serwera komunikat znika", !(await text(o)).includes("Łączenie ponownie"));
  }),
  world("koniec", async (w) => {
    const i = await party(w, "Ala", "Ola", "Kuba"), a = await i.phone("Ala"), o = await i.phone("Ola"), k = await i.phone("Kuba");
    await sees(a, "Nowy stół"); await a.tap2("Nowy stół"); await sees(a, "Zaproś");
    await sees(k, "Nowy stół"); await i.admin({ type: "remove", member: 3 }); ok("usunięta osoba ląduje na ekranie głównym z powodem", await sees(k, "Nie jesteś już na tej imprezie"));
    await i.admin({ type: "end" });
    ok("koniec imprezy przy stole otwiera podsumowanie", await sees(a, "Impreza się skończyła")); ok("koniec imprezy na sali też", await sees(o, "Impreza się skończyła", 5000)); await snap(o, "impreza-04-podsumowanie");
    await o.tap2("Na start"); ok("„Na start” wraca na ekran główny", await sees(o, "Ze znajomymi")); await o.reload(); ok("i po odświeżeniu tam zostaje", await sees(o, "Ze znajomymi"));
  }),
  world("wyjscie", async (w) => {
    const i = await party(w, "Ala"), a = await i.phone("Ala"); await sees(a, "Nowy stół");
    await a.goto(`${w.url}/?kod=ZZZZ`); ok("link do innego miejsca wygrywa z salą", await sees(a, "Ze znajomymi"));
    await a.goto(`${w.url}/?kod=${i.code}`); ok("link do mojej imprezy otwiera salę", await sees(a, "Nowy stół"));
    await a.goto(w.url); await sees(a, "Nowy stół"); await a.tap2("Wyjdź z imprezy"); ok("wyjście z imprezy prowadzi na ekran główny", await sees(a, "Ze znajomymi"));
    await a.reload(); ok("odświeżenie nie wraca na salę", (await sees(a, "Ze znajomymi")) && !(await text(a)).includes("Nowy stół"));
    const [kept] = await a.evaluate(() => JSON.parse(localStorage.getItem("mg.impreza"))); ok("klucz zostaje do powrotu", kept.key === "klucz-urzadzenia-Ala" && !kept.inside);
  }),
  world("start", async (w) => {
    const a = await w.phone("Ala"), o = await w.phone("ala"), k = await w.phone(""), kod = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("mg.impreza") ?? "[]")[0]?.code);
    await a.open(); await sleep(300); await snap(a, "impreza-05-start");
    ok("taca z trzema przyciskami bez uciętych tekstów", await a.evaluate(() => document.documentElement.scrollWidth === 360 && [...document.querySelectorAll(".tray button")].every((b) => b.scrollWidth <= b.clientWidth && b.offsetHeight >= 48 && [...b.querySelectorAll("span")].every((t) => t.offsetHeight < 30))));
    await a.tap2("Zrób imprezę"); await sleep(300); ok("okno nie otwiera klawiatury", (await a.evaluate(() => document.activeElement.tagName)) === "BUTTON"); await snap(a, "impreza-06-okno");
    await a.fill("#party-name", "Sylwester u Kuby"); await a.tap2("Zacznij imprezę"); ok("nowa impreza otwiera salę z nazwą", await sees(a, "Sylwester u Kuby")); const code = await kod(a);
    await o.open(); await o.fill("#room-code", code); ok("zajęty nick: prośba o inny, kod zostaje", (await sees(o, "Ten nick jest już na imprezie")) && (await o.locator("#room-code").inputValue()) === code && (await o.evaluate(() => document.activeElement.id)) === "nick"); await snap(o, "impreza-07-zajety-nick");
    await o.fill("#nick", "Ola"); await o.keyboard.press("Enter"); ok("po nowym nicku od razu sala", await sees(o, "Nowy stół"));
    await k.open(`/?kod=${code}`); await k.tap2("Dołącz", true); await k.fill("#nick", "Kuba"); await k.keyboard.press("Enter"); ok("link i brak nicku: nick, potem sala", (await sees(k, "Nowy stół")) && !k.url().includes("kod="));
    await o.tap2("Wyjdź z imprezy"); ok("po wyjściu jest wiersz powrotu", await sees(o, "Wróć do imprezy")); await snap(o, "impreza-08-powrot"); await o.getByRole("button", { name: /Wróć do imprezy/ }).click(); ok("powrót jako ta sama osoba", (await sees(o, "Nowy stół")) && (await text(o)).split("Ola").length === 2);
    await o.tap2("Wyjdź z imprezy"); await sees(o, "Ze znajomymi");
    const key = await a.evaluate(() => JSON.parse(localStorage.getItem("mg.impreza"))[0].key); await fetch(`${w.url}/api/impreza/${code}/admin`, { method: "POST", headers: { "content-type": "application/json", "x-impreza-key": key }, body: JSON.stringify({ type: "end" }) });
    await o.reload(); ok("po końcu wiersz prowadzi do wyników", await sees(o, "Wyniki imprezy")); await o.getByRole("button", { name: /Wyniki imprezy/ }).click(); ok("i otwiera podsumowanie", await sees(o, "Impreza się skończyła"));
    const z = await w.phone("Zuza"); await z.open(); await z.fill("#room-code", code); ok("obcy dostaje powód, że impreza się skończyła", await sees(z, "Ta impreza już się skończyła"));
  }),
  world("kody", async (w) => {
    const b = await w.bot("Ola"), p = await w.phone("Bartek"); await p.open(); await p.fill("#room-code", b.code); await until(() => b.view.players.length === 2, "pokój"); ok("kod pokoju dalej prowadzi do pokoju", true);
    const q = await w.phone("Maja"); await q.open(); await q.fill("#room-code", "ZZZZ"); ok("zły kod: dotychczasowy komunikat", await sees(q, "Nie ma pokoju o tym kodzie"));
    const i = await party(w, "Ala"), a = await i.phone("Ala"); await sees(a, "Nowy stół"); await a.tap2("Nowy stół"); await sees(a, "Zaproś"); await q.tap2("Wyczyść"); await q.fill("#room-code", await a.code()); ok("kod stołu odsyła do kodu imprezy", await sees(q, "To stół imprezy. Wpisz kod imprezy."));
    await q.route("**/api/impreza/**", (r) => r.abort()); await q.tap2("Wyczyść"); await q.fill("#room-code", b.code); ok("brak odpowiedzi: komunikat o połączeniu", await sees(q, "Brak połączenia z serwerem"));
  }),
  world("restart", async (w) => {
    const i = await party(w, "Ala", "Ola"), a = await i.phone("Ala"), o = await i.phone("Ola"); await sees(a, "Nowy stół"); await a.tap2("Nowy stół"); await sees(a, "Zaproś"); const table = await a.code(); await sees(o, "Wybierają grę");
    // SDK nie wznawia połączenia młodszego niż 5 s (`minUptime`), tak samo w zwykłym pokoju.
    await sleep(5500); await w.restart();
    ok("po restarcie sala dalej pokazuje stół i osoby", await until(async () => { const t = await text(o); return !t.includes("Łączenie") && t.includes("Wybierają grę"); }, "sala", 15000).then(() => true, () => false));
    ok("a stół sam wraca", (await until(async () => !(await text(a)).includes("Łączenie"), "stół", 15000).then(() => true, () => false)) && (await a.code()) === table && (await text(a)).includes("Ala"));
  }),
]);
if (failed.length) console.log("BŁĘDY:\n" + failed.join("\n"));
process.exit(wrong || failed.length ? 1 : 0);

// Impreza w telefonie (35-07): sala, stół, odświeżenie, wyjście, restart i koniec. Najpierw: pnpm --filter web build.
// node impreza.mjs [folder na zrzuty]. Kończy się kodem 1, gdy któraś próba da „ŹLE” albo scenariusz się przerwie.
import { world, launch, until, sleep, failed } from "./shoot.mjs";
const out = process.argv[2];
let wrong = 0;
const ok = (what, pass, more = "") => { if (!pass) wrong++; console.log(`${pass ? "ok " : "ŹLE"} ${what} ${more}`); };
const text = (p) => p.evaluate(() => document.body.innerText);
const sees = (p, what, ms = 8000) => until(async () => (await text(p)).includes(what), `„${what}”`, ms).then(() => true, () => false);
const snap = async (p, name) => { if (out) { await sleep(500); await p.screenshot({ path: `${out}/${name}.png` }); } };

/** Klucz idzie w nagłówku, więc bez polskich znaków i spacji. */
const keyOf = (nick) => `klucz-urzadzenia-${nick.replace(/\W/g, "-")}`;
/** Impreza przez API; każdy telefon dostaje swój zapis, jakby dołączył z ekranu głównego. */
async function party(w, ...nicks) {
  const ask = (path, nick, body) => fetch(`${w.url}/api/impreza${path}`, { method: "POST", headers: { "content-type": "application/json", "x-impreza-key": keyOf(nick) }, body: JSON.stringify(body) });
  const { code } = await (await ask("", nicks[0], { nick: nicks[0], name: "Sylwester" })).json();
  for (const nick of nicks.slice(1)) await ask(`/${code}/join`, nick, { nick });
  const phone = async (nick) => { const p = await w.phone(nick, { "mg.impreza": JSON.stringify([{ code, key: keyOf(nick), name: "", nick, at: Date.now(), inside: true }]) }); p.on("pageerror", (e) => failed.push(`${nick}: ${e.message}`)); await p.goto(w.url); return p; };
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
    await o.tap2("Na salę"); ok("wyjście od stołu prowadzi na salę, bez podsumowania wieczoru", (await sees(o, "Nowy stół")) && !(await text(o)).includes("Mistrz wieczoru"));
    ok("stół nie trafia do „Wróć do …”", !(await o.evaluate(() => localStorage.getItem("mg.rooms"))));
    await o.route("**/api/impreza/**", (r) => r.abort()); ok("milczący serwer: ostatni widok zostaje", (await sees(o, "Łączenie ponownie")) && (await text(o)).includes("Wybierają grę")); await snap(o, "impreza-03-cisza");
    await o.unroute("**/api/impreza/**"); await sleep(3600); ok("po powrocie serwera komunikat znika", !(await text(o)).includes("Łączenie ponownie"));
  }),
  world("koniec", async (w) => {
    const i = await party(w, "Ala", "Ola", "Kuba"), a = await i.phone("Ala"), o = await i.phone("Ola"), k = await i.phone("Kuba");
    await sees(a, "Wszyscy"); await a.tap2("Nowy stół"); await sees(a, "Zaproś");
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
    await o.tap2("Wyjdź z imprezy"); ok("po wyjściu jest wiersz powrotu", await sees(o, "Wróć do imprezy")); await snap(o, "impreza-08-powrot"); await o.getByRole("button", { name: /Wróć do imprezy/ }).click(); ok("powrót jako ta sama osoba", (await sees(o, "Wszyscy")) && await o.locator("details li").filter({ hasText: "Ola" }).count() === 1);
    await o.tap2("Wyjdź z imprezy"); await sees(o, "Ze znajomymi");
    const key = await a.evaluate(() => JSON.parse(localStorage.getItem("mg.impreza"))[0].key); await fetch(`${w.url}/api/impreza/${code}/admin`, { method: "POST", headers: { "content-type": "application/json", "x-impreza-key": key }, body: JSON.stringify({ type: "end" }) });
    await o.reload(); ok("po końcu wiersz prowadzi do wyników", await sees(o, "Wyniki imprezy")); await o.getByRole("button", { name: /Wyniki imprezy/ }).click(); ok("i otwiera podsumowanie", await sees(o, "Impreza się skończyła"));
    const z = await w.phone("Zuza"); await z.open(); await z.fill("#room-code", code); ok("obcy dostaje powód, że impreza się skończyła", await sees(z, "Ta impreza już się skończyła"));
  }),
  world("sala", async (w) => {
    // 30 osób i 12 stołów przez API i połączenia botów; wyniki dopisuje prawdziwa seria partii w 35-14, tu liczy się układ.
    const nicks = ["Ala", ...Array.from({ length: 29 }, (_, n) => (n % 7 ? `Gość ${n + 1}` : `Długinickgościa${String(n).slice(-1)}`))];
    const i = await party(w, ...nicks), a = await i.phone("Ala"), look = async (p, name) => { await sleep(500); await snap(p, name); const f = await p.evaluate(() => ({ wide: document.documentElement.scrollWidth, small: [...document.querySelectorAll("button")].filter((e) => e.offsetWidth && Math.min(e.offsetWidth, e.offsetHeight) < 48).map((e) => e.textContent) })); ok(`${name}: bez przewijania w bok, pola 48 px`, f.wide === 360 && !f.small.length, JSON.stringify(f)); };
    await sees(a, "Wszyscy"); await look(a, "impreza-09-30-osob");
    for (const n of nicks.slice(1, 13)) await w.table(i.code, n, keyOf(n));
    ok("12 stołów i blokada kolejnego", (await sees(a, "Jest już 12 stołów")) && await a.getByRole("button", { name: "Nowy stół" }).isDisabled()); await look(a, "impreza-10-12-stolow");
    await a.setViewportSize({ width: 360, height: 2600 }); await snap(a, "impreza-11-cala"); await a.setViewportSize({ width: 360, height: 640 });
    const gosc = nicks[20]; await a.locator("summary").click(); await a.locator('[data-spot="osoba-21"]').click(); await sleep(300); await look(a, "impreza-12-osoba"); await a.tap2("Nadaj rolę administratora"); await until(async () => !(await a.getByRole("button", { name: "Nadaj rolę administratora" }).count()), "rola"); ok("nadanie roli znika z okna po zmianie", (await text(a)).includes("Administrator · "));
    await a.tap2("Zwolnij nick"); await snap(a, "impreza-13-zwolnij"); await a.tap2("Zwolnij nick"); await until(() => a.evaluate(() => !document.querySelector("dialog[open]")), "okno zamknięte"); const nowy = await w.phone(gosc); await nowy.open(); await nowy.fill("#room-code", i.code); ok("nowy telefon przejmuje zwolniony nick", await sees(nowy, "Wszyscy"));
    await a.locator('[data-spot="osoba-22"]').click(); await a.tap2("Usuń z imprezy"); await a.tap2("Usuń z imprezy"); await until(async () => !(await a.locator('[data-spot="osoba-22"]').count()), "usunięcie"); ok("usunięta osoba znika od razu, nie po 3 s", true);
    ok("gość nie ma akcji administratora", !(await text(nowy)).includes("Zakończ imprezę")); await nowy.locator("summary").click(); await nowy.locator('[data-spot="osoba-2"]').click(); await nowy.locator("dialog[open]").getByRole("button", { name: "Dosiądź się" }).click(); ok("z okna osoby można usiąść do jej stołu", await until(() => nowy.evaluate(() => localStorage.getItem("mg.token")), "stół").then(() => true, () => false));
    await a.tap2("Zakończ imprezę"); await sleep(300); await snap(a, "impreza-14-koniec"); await a.locator("dialog[open]").getByRole("button", { name: "Zakończ imprezę" }).click(); ok("koniec z sali otwiera podsumowanie", await sees(a, "Impreza się skończyła"));
  }),
  world("osiem", async (w) => {
    const nicks = ["Ala", "Ola", "Kuba", "Zuza", "Igor", "Maja", "Bartek", "Ewa"], i = await party(w, ...nicks);
    const b = await w.table(i.code, "Ola", "klucz-urzadzenia-Ola"), c = await w.table(i.code, "Kuba", "klucz-urzadzenia-Kuba", b.roomId); await w.table(i.code, "Zuza", "klucz-urzadzenia-Zuza");
    let v; b.onMessage("room", (x) => (v = x)); b.send("pickGame", { gameId: "stoper" }); await sleep(200); c.send("ready", { ready: true }); await sleep(200); b.send("start"); await until(() => v?.phase === "playing", "start"); b.send("begin"); c.send("begin"); await until(() => !v.game.intro, "odliczanie");
    const a = await i.phone("Ala"); ok("trwająca partia do oglądania", await sees(a, "Oglądaj")); await sleep(400); await snap(a, "impreza-26-gra-trwa"); const tele = await w.phone(""); await tele.setViewportSize({ width: 1280, height: 720 }); await tele.goto(`${w.url}/impreza/${i.code}`); await sees(tele, "Stoper"); await snap(tele, "impreza-27-tv-male"); b.send("move", { type: "result", deviation: 50 }); c.send("move", { type: "result", deviation: 90 });
    ok("punkty na sali najpóźniej po kolejnym pytaniu", await sees(a, "Punkty", 4500)); const t = await text(a); ok("zwycięzca prowadzi z 4 punktami", /Kuba\s+1\s+2\. miejsce\s+Ola\s+4\s+1\. miejsce/.test(t), JSON.stringify(t.slice(t.indexOf("Punkty"), t.indexOf("Wszyscy")))); await snap(a, "impreza-15-osiem");
  }),
  world("stol-gra", async (w) => {
    const i = await party(w, "Ala", "Ola", "Kuba"), a = await i.phone("Ala"), o = await i.phone("Ola"), k = await i.phone("Kuba"); await sees(o, "Wszyscy"); await sees(k, "Wszyscy"); await sees(a, "Wszyscy");
    await until(() => a.locator('[data-spot="wolna-2"]').count(), "Ola na sali"); await sleep(400); await a.locator('[data-spot="wolna-2"]').click(); await sleep(300); await a.tap2("Zagraj razem");
    ok("zaproszona osoba widzi pasek", (await sees(o, "zaprasza cię do stołu", 5000)) && (await text(o)).includes("Ala")); await snap(o, "impreza-16-zaproszenie"); await o.locator("section").filter({ hasText: "zaprasza cię" }).getByRole("button", { name: "Dosiądź się" }).click();
    await sees(o, "Ala"); ok("oboje przy tym samym stole", (await o.code()) === (await a.code()));
    const t = await text(a); ok("w lobby kod imprezy, wyjście na salę i tylko gry imprezy", t.includes(i.code) && !t.includes(await a.code()) && t.includes("Na salę") && t.includes("Kapsle") && !t.includes("Kampus Tour") && !t.includes("Klocki")); await snap(a, "impreza-17-lobby");
    await a.tap2("Zaproś"); await sleep(500); await snap(a, "impreza-18-zapros"); await a.tap2("Zaproś: Kuba"); ok("potwierdzenie przy osobie", await sees(a, "Zaproszono")); await a.locator("dialog[open]").getByRole("button", { name: "Zamknij" }).click();
    await sees(k, "zaprasza cię", 5000); await k.tap2("Nie teraz"); await sleep(3600); ok("„Nie teraz” chowa zaproszenie na dobre", !(await text(k)).includes("zaprasza cię"));
    await a.msg("pickGame", { gameId: "stoper" }); await sleep(300); await o.msg("ready", { ready: true }); await sleep(300); await a.msg("start"); await sees(a, "Start"); await a.msg("begin"); await o.msg("begin"); await sleep(3600); await a.msg("move", { type: "result", deviation: 40 }); await o.msg("move", { type: "result", deviation: 90 });
    ok("po partii linia imprezy zamiast wieczoru", (await sees(a, "Razem 4 pkt")) && /\+4\s+Razem 4 pkt\s+1\. miejsce/.test(await text(a)) && /\+1\s+Razem 1 pkt\s+2\. miejsce/.test(await text(o))); await sleep(2500); await snap(a, "impreza-19-wynik");
    ok("wynik w pokoju bez uciętych pól", await a.evaluate(() => document.documentElement.scrollWidth === 360)); await o.tap2("Na salę"); ok("z wyniku prosto na salę", await sees(o, "Punkty"));
    ok("gość spoza stołu widzi punkty", await sees(k, "Punkty", 4500));
  }),
  world("tv", async (w) => {
    // Osiem stołów po dwie osoby i jedna partia: pełny ekran TV z 30 osobami; osobno mała impreza.
    const nicks = Array.from({ length: 30 }, (_, n) => (n % 9 ? `Gość ${n}` : `Długinickgościa${n % 8}`)), i = await party(w, ...nicks), rooms = [];
    for (let n = 0; n < 16; n += 2) { const b = await w.table(i.code, nicks[n], keyOf(nicks[n])); rooms.push([b, await w.table(i.code, nicks[n + 1], keyOf(nicks[n + 1]), b.roomId)]); }
    const t = await w.phone(""), fits = async (p, name) => { for (const [width, height] of [[1280, 720], [1920, 1080]]) { await p.setViewportSize({ width, height }); await sleep(400); await snap(p, `${name}-${height}`); const f = await p.evaluate(() => ({ w: document.documentElement.scrollWidth - innerWidth, h: document.documentElement.scrollHeight - innerHeight, cut: [...document.querySelectorAll("main ol, main ul, main section")].filter((e) => e.getBoundingClientRect().bottom > innerHeight + 1).length + [...document.querySelectorAll("main li")].filter((e) => e.scrollHeight > e.clientHeight + 1).length, small: Math.min(...[...document.querySelectorAll("main p, main span, main li")].filter((e) => e.childElementCount === 0 && e.textContent.trim()).map((e) => parseFloat(getComputedStyle(e).fontSize))) / innerHeight })); ok(`${name} ${width}×${height}: bez przewijania, tekst od 1/40 wysokości`, f.w <= 0 && f.h <= 0 && !f.cut && f.small >= 0.0249, JSON.stringify(f)); } };
    t.on("pageerror", (e) => failed.push(`tv: ${e.message}`)); await t.goto(`${w.url}/impreza/${i.code.toLowerCase()}`); ok("TV z kodem i adresem", (await sees(t, i.code)) && (await text(t)).includes("Zeskanuj") && (await t.locator('[aria-labelledby="tv-tables"] li').count()) === 8); await fits(t, "impreza-20-tv-30");
    ok("TV: przy ośmiu stołach widać nicki obu osób", await t.evaluate(() => { const nicks = [...document.querySelectorAll('[aria-labelledby="tv-tables"] li .whitespace-nowrap')]; return nicks.length === 16 && nicks.every((e) => { const a = e.getBoundingClientRect(), b = e.parentElement.getBoundingClientRect(); return a.right <= b.right + 1 && a.bottom <= b.bottom + 1; }); }));
    ok("strona TV nie jest indeksowana", (await fetch(`${w.url}/impreza/${i.code}`)).headers.get("x-robots-tag") === "noindex");
    const [b, c] = rooms[0]; let v; b.onMessage("room", (x) => (v = x)); b.send("pickGame", { gameId: "stoper" }); await sleep(200); c.send("ready", { ready: true }); await sleep(200); b.send("start"); await until(() => v?.phase === "playing", "start"); b.send("begin"); c.send("begin"); await until(() => !v.game.intro, "odliczanie"); b.send("move", { type: "result", deviation: 50 }); c.send("move", { type: "result", deviation: 90 });
    ok("nowy wynik i lider dostają ogłoszenie", (await sees(t, "wygrywa", 5000)) && (await text(t)).includes("Na prowadzeniu")); await snap(t, "impreza-21-tv-wynik"); await sleep(5000); ok("ogłoszenie znika samo", !(await text(t)).includes("wygrywa")); await fits(t, "impreza-22-tv-po-wyniku");
    await t.route("**/api/impreza/**", (r) => r.abort()); ok("cisza serwera: ostatnie dane zostają", (await sees(t, "Łączenie ponownie", 5000)) && (await text(t)).includes("Stoper")); await t.unroute("**/api/impreza/**");
    const o = await i.phone(nicks[1]); await sleep(300); await i.admin({ type: "end" }); ok("po końcu TV pokazuje podsumowanie", await sees(t, "Mistrz imprezy", 6000)); await sleep(900); await fits(t, "impreza-23-tv-koniec");
    ok("telefon: mój wynik i cała tabela", (await sees(o, "Twój wynik", 6000)) && (await text(o)).includes("Tabela")); await sleep(1500); await snap(o, "impreza-24-koniec-30"); ok("podsumowanie nie przewija się w bok", await o.evaluate(() => document.documentElement.scrollWidth === 360));
    const m = await party(w, "Ala", "Ola", "Kuba", "Zuza"); await t.goto(`${w.url}/impreza/${m.code}`); await sees(t, m.code); await fits(t, "impreza-25-tv-4"); for (const n of ["Ala", "Ola", "Kuba", "Zuza"]) { const r = await w.table(m.code, n, keyOf(n)); r.send("pickGame", { gameId: "kapsle" }); await sees(t, n === "Ala" ? "Kapsle" : n); await sleep(3300); if (n !== "Kuba") await fits(t, `impreza-28-tv-${n}`); } await t.goto(`${w.url}/impreza/ZZZZ`); ok("zły kod na TV", await sees(t, "Nie ma imprezy o kodzie ZZZZ"));
  }),
  world("tv-pelne", async (w) => {
    // Najgorsze układy z podstawionej odpowiedzi: długie nicki, komplety przy stołach i pełna historia.
    const nick = (n) => `Długinickgościa${n % 10}`, six = Array.from({ length: 6 }, (_, n) => ({ nick: nick(n), color: "#3b9eff", connected: true })), t = await w.phone(""); let count = 0;
    await t.route("**/api/impreza/*/tv", (r) => r.fulfill({ json: { code: "WWWW", name: "Bardzo długa nazwa imprezy 2026", people: 30, matches: 120, tables: Array.from({ length: count }, (_, n) => ({ code: `ST${n}`, gameId: "wyscig-kurczakow", phase: "playing", players: six, free: 0, elapsedMs: 3_600_000 })), standings: Array.from({ length: 30 }, (_, n) => ({ id: n, nick: nick(n), points: 128 - n, wins: 9, matches: 40, place: n + 1, was: n + 3 })), duels: Array.from({ length: 5 }, (_, n) => ({ nicks: [nick(n), nick(n + 1)], wins: [12, 10], matches: 24 })), last: Array.from({ length: 5 }, (_, n) => ({ id: 9 - n, gameId: "wyscig-kurczakow", agoMs: 3_900_000, players: six.map((p, k) => ({ nick: p.nick, place: k + 1, points: k ? 1 : 4 })) })) } }));
    for (count of [0, 1, 2, 3, 4, 6, 9, 12]) for (const [width, height] of [[1280, 720], [1920, 1080]]) {
      await t.setViewportSize({ width, height }); await t.goto(`${w.url}/impreza/WWWW`); await sees(t, "WWWW"); await sleep(300); if (height === 720) await snap(t, `impreza-29-tv-pelne-${count}`);
      const f = await t.evaluate(() => { const box = (e) => e.getBoundingClientRect(), blocks = [...document.querySelectorAll("main ul, main ol, main section")]; return { page: document.documentElement.scrollHeight - innerHeight, low: blocks.filter((e) => box(e).bottom > innerHeight + 1).length, cut: [...document.querySelectorAll("main li")].filter((e) => e.scrollHeight > e.clientHeight + 1 || [...e.children].some((c) => box(c).bottom > box(e).bottom + 1)).length, names: [...document.querySelectorAll("main ul li span.font-bold")].filter((e) => e.scrollWidth > e.clientWidth).length }; });
      ok(`TV: ${count} stołów, ${height}p, wszystko w kadrze, nazwy gier całe`, f.page <= 0 && !f.low && !f.cut && !f.names, JSON.stringify(f));
    }
    // Koniec prawdziwej imprezy ma pięć tytułów; po jednej partii nie ma żadnego, więc sprawdzamy je z podstawionej odpowiedzi.
    const titles = [["wins", [nick(0)]], ["matches", [nick(1)]], ["rivals", [nick(2)]], ["pair", [nick(3), nick(4)]], ["game", []]].map(([kind, nicks]) => ({ kind, nicks, gameId: kind === "game" ? "wyscig-kurczakow" : null, count: 24 }));
    await t.route("**/api/impreza/*/tv", (r) => r.fulfill({ status: 410 })); await t.route("**/api/impreza/*/summary", (r) => r.fulfill({ json: { code: "WWWW", name: "Bardzo długa nazwa imprezy 2026", me: null, matches: 120, seconds: 18_000, buddy: null, titles, standings: Array.from({ length: 30 }, (_, n) => ({ id: n + 1, nick: nick(n), points: 128 - n, wins: 9, matches: 40, place: n + 1 })) } }));
    for (const [width, height] of [[1280, 720], [1920, 1080]]) {
      await t.setViewportSize({ width, height }); await t.goto(`${w.url}/impreza/WWWW`); await sees(t, "Gra imprezy"); await sleep(3500); await snap(t, `impreza-30-tv-koniec-tytuly-${height}`);
      const f = await t.evaluate(() => { const items = [...document.querySelectorAll("main ol, main ul, main li")]; return { n: document.querySelectorAll("main ul li").length, low: items.filter((e) => e.getBoundingClientRect().bottom > innerHeight + 1).length, wide: [...document.querySelectorAll("main ul li, main ul li span")].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth).length }; });
      ok(`TV: koniec z pięcioma tytułami, ${height}p, wszystko w kadrze`, f.n === 5 && !f.low && !f.wide, JSON.stringify(f));
    }
  }),
  world("kody", async (w) => {
    const b = await w.bot("Ola"), p = await w.phone("Bartek"); await p.open(); await p.fill("#room-code", b.code); await until(() => b.view.players.length === 2, "pokój"); ok("kod pokoju dalej prowadzi do pokoju", true);
    const q = await w.phone("Maja"); await q.open(); await q.fill("#room-code", "ZZZZ"); ok("zły kod: dotychczasowy komunikat", await sees(q, "Nie ma pokoju o tym kodzie"));
    const i = await party(w, "Ala"), a = await i.phone("Ala"); await sees(a, "Zajmij pierwsze miejsce"); await a.tap2("Nowy stół"); await sees(a, "Zaproś"); await q.tap2("Wyczyść"); await q.fill("#room-code", await a.code()); ok("kod stołu odsyła do kodu imprezy", await sees(q, "To stół imprezy. Wpisz kod imprezy."));
    await q.route("**/api/impreza/**", (r) => r.abort()); await q.tap2("Wyczyść"); await q.fill("#room-code", b.code); ok("brak odpowiedzi: komunikat o połączeniu", await sees(q, "Brak połączenia z serwerem"));
  }),
  world("restart", async (w) => {
    const i = await party(w, "Ala", "Ola"), a = await i.phone("Ala"), o = await i.phone("Ola"); await sees(a, "Wszyscy"); await a.tap2("Nowy stół"); await sees(a, "Zaproś"); const table = await a.code(); await sees(o, "Wybierają grę");
    // SDK nie wznawia połączenia młodszego niż 5 s (`minUptime`), tak samo w zwykłym pokoju.
    await sleep(5500); await w.restart();
    ok("po restarcie sala dalej pokazuje stół i osoby", await until(async () => { const t = await text(o); return !t.includes("Łączenie") && t.includes("Wybierają grę"); }, "sala", 15000).then(() => true, () => false));
    ok("a stół sam wraca", (await until(async () => !(await text(a)).includes("Łączenie"), "stół", 15000).then(() => true, () => false)) && (await a.code()) === table && (await text(a)).includes("Ala"));
  }),
]);
if (failed.length) console.log("BŁĘDY:\n" + failed.join("\n"));
process.exit(wrong || failed.length ? 1 : 0);

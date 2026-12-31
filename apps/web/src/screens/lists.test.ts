import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createCup, GAMES, isMainGame, MINI_GAME_IDS, nickKey, PLAYER_COLORS, type RoomView, ZAWODY_IDS } from "@kwadrans/games";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { BLURBS, TASKS } from "./blurbs.ts";
import { ICONS, Lobby, Players, wishDots } from "./Lobby.tsx";
import { MiniGameGrid, SECTIONS } from "./MiniGames.tsx";
import { SCENES } from "./scenes.tsx";
import { CupSetup, Setup, TournamentSetup } from "./Setup.tsx";

// Setup przez MiniGames i net.ts czyta `location` już przy imporcie; testy idą w node.
vi.hoisted(() => {
  Object.assign(globalThis, { location: { hostname: "localhost", origin: "http://localhost", search: "" } });
});

// P4-034: lista mini-gier z rejestru, Sudoku montuje się po nonce, Turniej ma jeden przyklejony pasek.
const src = new URL(".", import.meta.url).pathname;
const read = (file: string) => readFileSync(join(src, file), "utf8");

const lobby = (n: number, me = "p1") => {
  const view: RoomView = {
    code: "ABCD", hostId: "p1", phase: "lobby", solo: false, party: null, gameId: null, mode: null,
    players: Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, nick: `Gracz ${i + 1}`, color: PLAYER_COLORS[i], connected: true, ready: false })),
    seats: [], tournament: null, markedBy: {}, scores: {}, game: null, wishes: {}, vote: null,
    evening: { games: 0, played: [], table: [], titles: [] },
  };
  return renderToStaticMarkup(createElement(Lobby, { view, me, dropped: false, send: () => {}, onLeave: () => {}, onMini: () => {} }));
};

test("lobby sześciu osób pokazuje dostępne gry przed zablokowanymi", () => {
  const html = lobby(6);
  for (const name of ["Memory", "Państwa-miasta", "Kalambury"]) expect(html.indexOf(name)).toBeLessThan(html.indexOf("Gomoku"));
  expect(html).toContain("Gomoku");
  expect(html).toContain("tylko 2 os.");
});

test("lobby: gry za małe na pokój to jedna linia tekstu, nie kafle", () => {
  const html = lobby(3);
  expect(html).toContain("Nie dla 3 osób: Gomoku, Statki (tylko 2 os.)");
  expect(html).not.toMatch(/<button[^>]*disabled[^>]*>(?:(?!<\/button>).)*Gomoku/);
  expect(lobby(2)).not.toContain("Nie dla");
});

test("lobby: gry stoją w dwóch grupach, a w każdej te, do których brakuje osób, na końcu", () => {
  const html = lobby(2);
  expect(html.indexOf("Planszowe")).toBeLessThan(html.indexOf("Memory"));
  expect(html.indexOf("Memory")).toBeLessThan(html.indexOf("Towarzyskie"));
  expect(html.indexOf("Towarzyskie")).toBeLessThan(html.indexOf("Kalambury"));
  expect(html.indexOf("Kalambury")).toBeLessThan(html.indexOf("Podróbka"));
});

test("lobby: główna akcja gospodarza to seria w dolnym pasku, sam w pokoju zaproszenie, a gość ma tam podpowiedź", () => {
  const host = lobby(2);
  expect(host).toContain(`class="tray `);
  expect(host).toMatch(/btn-primary[^>]*>.*Rozpocznij serię · 5 gier.*Wszyscy od razu/);
  // 31-10, S-4: sam w pokoju wypełniony jest „Zaproś znajomych”, seria ma obrys.
  expect(lobby(1)).toMatch(/btn-ghost[^>]*><span[^>]*>Rozpocznij serię/);
  expect(lobby(1)).toMatch(/btn-primary[^>]*>(?:(?!<button).)*Zaproś znajomych/);
  const guest = lobby(2, "p2");
  expect(guest).not.toContain("Rozpocznij serię");
  expect(guest).not.toContain("Turniej");
  expect(guest).toContain("<b>Gracz 1</b> wybiera grę. Dotknij tej, w którą chcesz zagrać.");
});

test("lobby od dwóch osób: gracze to awatary, kolory są zwinięte pod własnym", () => {
  const html = lobby(3);
  expect(html).toContain('aria-expanded="false"');
  expect(html).not.toContain('role="radiogroup"');
  expect(html).toContain('aria-label="Gospodarz"');
});

test("lobby: gospodarz może dotknąć cudzego awatara, żeby wyrzucić, gość nie", () => {
  expect(lobby(3)).toContain('aria-label="Gracz 2, wyrzuć z pokoju"');
  expect(lobby(3)).not.toContain('aria-label="Gracz 1, wyrzuć z pokoju"');
  expect(lobby(3, "p2")).not.toContain("wyrzuć z pokoju");
});

test("lobby: „Zaproś” jest tylko przy wolnym miejscu, sam w pokoju duży kod i ten sam rząd awatarów ze zwiniętymi kolorami", () => {
  expect(lobby(5)).toContain("Zaproś");
  expect(lobby(6)).not.toContain("Zaproś");
  const alone = lobby(1);
  expect(alone).toContain("Zaproś");
  expect(alone).not.toContain('role="radiogroup"');
  expect(alone).toContain("Podaj kod znajomym");
});

test("lobby: sam w pokoju jedno zdanie zamiast „brakuje” na każdym kaflu; od dwóch osób podpis wraca przy grach na więcej", () => {
  const alone = lobby(1);
  expect(alone).toContain("Przygaszone gry ruszą, gdy ktoś dołączy.");
  expect(alone).not.toContain("brakuje");
  expect(alone).toContain("3-6 os.");
  expect(lobby(2)).not.toContain("Te gry ruszą");
  expect(lobby(2)).toContain("brakuje 1 gracza");
});

test("11-06: status, kolor i etykieta limitu korzystają z jednej informacji o równoczesności", () => {
  const game = read("Game.tsx");
  expect(game).not.toContain("SIMULTANEOUS.has(def.id)");
  expect(game.match(/\bsimultaneous\b/g)!.length).toBeGreaterThanOrEqual(4);
});

test("Zawody: Kapsle, Minigolf i Wyścig kurczaków stoją razem na początku listy dla 2-6 osób", () => {
  for (const n of [2, 6]) {
    const html = lobby(n);
    for (const name of ["Kapsle", "Minigolf", "Wyścig kurczaków"]) {
      expect(html.indexOf(name)).toBeGreaterThan(html.indexOf(">Zawody<"));
      expect(html.indexOf(name)).toBeLessThan(html.indexOf("Planszowe"));
    }
  }
  expect(ICONS.kapsle).toBeDefined();
  expect(setupHtml("kapsle")).toContain(BLURBS.kapsle);
  expect(setupHtml("kapsle")).toContain("Jak grać");
});

test("Igrzyska: kafel tylko u gospodarza, a ekran przed startem podaje skrócone gry", () => {
  expect(lobby(2)).toContain("Igrzyska");
  expect(lobby(2, "p2")).not.toContain("Igrzyska");
  const base = { code: "ABCD", hostId: "p1", phase: "lobby", solo: false, gameId: null, mode: null, seats: [], markedBy: {}, scores: {}, game: null, wishes: {}, vote: null, evening: { games: 0, played: [], table: [], titles: [] } };
  const view = {
    ...base,
    players: ["p1", "p2"].map((id, i) => ({ id, nick: `Gracz ${i + 1}`, color: PLAYER_COLORS[i], connected: true, ready: true })),
    tournament: createCup(ZAWODY_IDS),
  } as unknown as RoomView;
  const html = renderToStaticMarkup(createElement(CupSetup, { view, me: "p1", dropped: false, send: () => {}, onLeave: () => {} }));
  for (const id of ZAWODY_IDS) expect(html).toContain(GAMES[id].name);
  expect(html).toMatch(/4 rundy.*3 dołki.*3 gonitwy/);
});

test("18-05: Licytacja w lobby ma nazwę, ikonę, opis i limit 2-6, a nie jest mini-grą ani grą z rekordem", () => {
  const html = lobby(2);
  expect(html).toContain("Licytacja na ślepo");
  expect(ICONS.licytacja).toBeDefined();
  expect(BLURBS.licytacja).toMatch(/znoszą/);
  expect(BLURBS.licytacja).not.toMatch(/kwadrans|Geier|—/i);
  expect(MINI_GAME_IDS).not.toContain("licytacja");
  expect(GAMES.licytacja.record).toBeUndefined();
});

test("18-05: Game montuje Licytację po nonce z ruchem, miejscami i oczekującymi", () => {
  const game = read("Game.tsx");
  expect(game).toMatch(/<Licytacja\s+key=\{\(game\.view as LicytacjaView\)\.nonce\}/);
  const mount = game.slice(game.indexOf("<Licytacja"), game.indexOf("/>", game.indexOf("<Licytacja")));
  for (const prop of ["me={me}", "players={people}", "waitingFor={game.waitingFor}", "places={game.places}", 'send("move", move)']) expect(mount).toContain(prop);
});

test("F4-017: Game.tsx i Lobby.tsx biorą mini-gry z MINI_GAME_IDS, bez ręcznej listy id", () => {
  const game = read("Game.tsx");
  expect(game).toContain("SOLO_GAME_IDS");
  expect(game).not.toMatch(/new Set\(\["tort"/);
  // Listę miejsc pod grą zastąpił bohater wyników (07-04).
  expect(game).not.toContain("OWN_RANKING");
  expect(read("Lobby.tsx")).toMatch(/MINI_GAMES = MINI_GAME_IDS\.map\(\(id\) => GAMES\[id\]\)/);
});

test("F4-048: Sudoku montuje się od nowa po nonce, stara partia bez nonce po planszy", () => {
  expect(read("../games/MiniGame.tsx")).toMatch(/key=\{\(view as SudokuView\)\.nonce \?\? \(view as SudokuView\)\.puzzle\.join\(\)\}/);
});

const tournament = (must: string[] = [], skip: string[] = []) => {
  const view: RoomView = {
    code: "ABCD", hostId: "p1", phase: "lobby", solo: false, party: null, gameId: null, mode: null,
    players: [{ id: "p1", nick: "Ola", color: PLAYER_COLORS[0], connected: true, ready: false }],
    seats: ["p1"], tournament: { config: { length: 8, must, skip }, games: [], index: 0, points: [], extra: false },
    markedBy: Object.fromEntries(must.map((id) => [id, "p1"])), scores: {}, game: null, wishes: {}, vote: null,
    evening: { games: 0, played: [], table: [], titles: [] },
  };
  return renderToStaticMarkup(createElement(TournamentSetup, { view, me: "p1", dropped: false, send: () => {}, onLeave: () => {} }));
};

test("mini-gry: każda gra stoi w dokładnie jednej grupie", () => {
  const ids = SECTIONS.flatMap(([, list]) => list);
  expect([...ids].sort()).toEqual([...MINI_GAME_IDS].sort());
});

test("31-08: kafel mówi „Bez wyniku” dopiero, gdy znamy nick i rekordy, a pierwsze miejsce ma koronę", () => {
  const grid = (props: object) => renderToStaticMarkup(createElement(MiniGameGrid, { records: {}, nick: "Ola", onPick: () => {}, ...props }));
  expect(grid({}).match(/Bez wyniku/g)).toHaveLength(MINI_GAME_IDS.length);
  expect(grid({ nick: null })).not.toContain("Bez wyniku");
  expect(grid({ records: undefined })).not.toContain("Bez wyniku");
  expect(grid({})).not.toContain("text-gold");
  expect(grid({ records: { stoper: [{ nick: "Ola", best: 5, tie: null, played: 1 }] } }).match(/text-gold/g)).toHaveLength(1);
});

test("31-08: każda mini-gra ma krótkie zadanie do tacy", () => {
  expect(Object.keys(TASKS).sort()).toEqual([...MINI_GAME_IDS].sort());
  for (const [id, task] of Object.entries(TASKS)) expect(task.length, id).toBeLessThanOrEqual(28);
});

test("turniej: dotknięcie gry ustawia przełącznik zamiast liczenia dotknięć", () => {
  const html = tournament();
  expect(html).toContain("Na pewno");
  expect(html).toContain("Wyklucz");
  expect(html).not.toContain("trzeci raz");
});

test("turniej: czas pada raz, przy przycisku", () => {
  expect(tournament().match(/ok\. 12 min/g)).toHaveLength(1);
});

test("turniej: stan gry opisuje czytnikowi kafel, a sam kolor go nie niesie", () => {
  const html = tournament(["refleks"], ["balon"]);
  expect(html).toContain("Refleks: na pewno, zaznaczył(a) Ola");
  expect(html).toContain("Balon: bez");
});

test("F4-156: Turniej nie owija StartBar drugim przyklejonym paskiem", () => {
  const setup = read("Setup.tsx");
  expect(setup).not.toContain('className="sticky bottom-0');
  expect(setup).toMatch(/<StartBar[^>]*note=/);
});

test("07-21: wishDots przypisuje kropki do gier, gracz, który wyszedł, znika", () => {
  const players = [
    { id: "a", nick: "Ala", color: "#f00", connected: true, ready: false },
    { id: "b", nick: "Bob", color: "#0f0", connected: true, ready: false },
    { id: "c", nick: "Cyd", color: "#00f", connected: true, ready: false },
  ];
  const view = (wishes: Record<string, string>, who = players) => ({ players: who, wishes }) as unknown as RoomView;
  expect(wishDots(view({}))).toEqual({});
  const dots = wishDots(view({ b: "stoper", c: "stoper", a: "memory" }));
  expect(dots.stoper).toEqual([
    { id: "b", nick: "Bob", label: "B", color: "#0f0" },
    { id: "c", nick: "Cyd", label: "C", color: "#00f" },
  ]);
  expect(dots.memory).toEqual([{ id: "a", nick: "Ala", label: "A", color: "#f00" }]);
  // Życzenie nieobecnego (wyszedł, serwer jeszcze go nie skasował) nie daje kropki.
  const left = wishDots(view({ b: "stoper", c: "stoper" }, players.filter((p) => p.id !== "c")));
  expect(left.stoper).toEqual([{ id: "b", nick: "Bob", label: "B", color: "#0f0" }]);
  expect(wishDots(view({ c: "stoper" }, players.filter((p) => p.id !== "c")))).toEqual({});
  // 31-07, B-04: inicjały jak na awatarach, liczone dla całego pokoju.
  const twins = players.map((p) => (p.id === "b" ? { ...p, nick: "Ania" } : p));
  expect(wishDots(view({ a: "memory", b: "memory" }, twins)).memory.map((w) => w.label)).toEqual(["Al", "An"]);
});

test("08-08: Podróbka w lobby ma nazwę, ikonę, opis i limit 3-6, a nie jest mini-grą ani grą z rekordem", () => {
  const html = lobby(3);
  expect(html).toContain("Podróbka");
  expect(html).toContain("3-6 os.");
  expect(ICONS.podrobka).toBeDefined();
  expect(BLURBS.podrobka).toMatch(/pytani/);
  expect(BLURBS.podrobka).not.toMatch(/kwadrans|Skull|Uno|Quoridor|—/i);
  expect(MINI_GAME_IDS).not.toContain("podrobka");
  expect(GAMES.podrobka.record).toBeUndefined();
});

test("08-08: opis Podróbki nie zdradza kierunku pary ani roli poza zasadą gry", () => {
  expect(BLURBS.podrobka).toMatch(/jedna osoba/);
  expect(BLURBS.podrobka).not.toMatch(/większość dostaje|Podróbką jest|ty jesteś|losowan/i);
});

test("08-08: Game montuje Podróbkę po nonce z ruchem, miejscami i oczekującymi, w ResultDetails", () => {
  const game = read("Game.tsx");
  expect(game).toMatch(/<Podrobka\s+key=\{\(game\.view as PodrobkaView\)\.nonce\}/);
  const mount = game.slice(game.indexOf("<Podrobka"), game.indexOf("/>", game.indexOf("<Podrobka")));
  for (const prop of ["me={me}", "players={people}", "waitingFor={game.waitingFor}", "places={game.places}", 'send("move", move)']) expect(mount).toContain(prop);
  expect(game.indexOf("<ResultDetails")).toBeLessThan(game.indexOf("<Podrobka"));
  expect(game.indexOf("<Podrobka")).toBeLessThan(game.indexOf("</ResultDetails>"));
  expect(game).not.toContain("OWN_RANKING");
});

test("08-08: kolor poświaty w Podróbce to własny kolor czekającego, a nie jedynego gracza, na którego czekamy", () => {
  const game = read("Game.tsx");
  const focus = game.slice(game.indexOf("const focus ="), game.indexOf("const turnColor"));
  expect(focus).toMatch(/"podrobka"[\s\S]*game\.waitingFor\.includes\(me\)\s*\?\s*me/);
  expect(game).toMatch(/const SIMULTANEOUS = new Set\(\[[^\]]*"podrobka"/);
});

// 15-03: „Jak grać” w kafelku ekranu gry i jako ikona w nagłówku partii.
const setupHtml = (gameId: string, { me = "p1", ready = [] as string[], seats = ["p1", "p2", "p3"] } = {}) => {
  const view: RoomView = {
    code: "ABCD", hostId: "p1", phase: "lobby", solo: false, party: null, gameId, mode: null,
    players: Array.from({ length: 3 }, (_, i) => ({ id: `p${i + 1}`, nick: `Gracz ${i + 1}`, color: PLAYER_COLORS[i], connected: true, ready: ready.includes(`p${i + 1}`) })),
    seats, tournament: null, markedBy: {}, scores: {}, game: null, wishes: {}, vote: null,
    evening: { games: 0, played: [], table: [], titles: [] },
  };
  return renderToStaticMarkup(createElement(Setup, { view, me, dropped: false, send: () => {}, onLeave: () => {} }));
};

test("15-03, 31-09: Setup gry z kartą ma „Jak grać” za opisem", () => {
  const html = setupHtml("podrobka");
  expect(html).toContain("Jak grać");
  expect(html.indexOf(BLURBS.podrobka!)).toBeGreaterThan(-1);
  expect(html.indexOf(BLURBS.podrobka!)).toBeLessThan(html.indexOf("Jak grać"));
});

test("ekran gry: nagłówek listy liczy gotowość gości, oglądający mają podpis „ogląda” pod awatarem", () => {
  const html = setupHtml("podrobka", { ready: ["p2"] });
  expect(html).toMatch(/Gotowi goście <span[^>]*>1\/2</);
  expect(html).not.toContain("W pokoju");
  expect(html).not.toContain("ogląda");
  const split = setupHtml("podrobka", { seats: ["p1", "p2"] });
  expect(split.match(/>ogląda</g)).toHaveLength(1);
  expect(split).toMatch(/Gotowi goście <span[^>]*>0\/1</);
  expect(setupHtml("podrobka", { seats: ["p1"] })).not.toContain("Gotowi goście");
});

test("ekran gry: gotowość to znak ✓ bez słowa, „czeka” zostaje słowem, gospodarz nie ma statusu", () => {
  const html = setupHtml("podrobka", { ready: ["p2"] });
  expect(html.match(/aria-label="gotowe"/g)).toHaveLength(1);
  expect(html).not.toContain(">gotowe<");
  expect(html.match(/>czeka</g)).toHaveLength(1);
});

test("W09: gracze to rząd awatarów (jak w lobby) nad trybami", () => {
  const html = setupHtml("chinczyk");
  const row = html.indexOf('aria-label="Gracze przy grze"');
  expect(row).toBeGreaterThan(-1);
  expect(html.slice(row - 200, row)).toMatch(/grid-template-columns:repeat\(5/);
  expect(row).toBeLessThan(html.indexOf('aria-label="Tryb"'));
  expect(html).not.toContain("min-h-13 items-center gap-3 rounded-chip");
});

test("W09: gospodarz przenosi gracza dotknięciem awatara, gość nie", () => {
  const host = setupHtml("podrobka");
  expect(host.match(/aria-pressed="true"/g)).toHaveLength(2);
  expect(setupHtml("podrobka", { me: "p2" })).not.toContain("aria-pressed");
});

test("22-12: na ekranie gry bilans pojedynku stoi pod awatarem rywala, bez osobnej pigułki pod trybami", () => {
  const view: RoomView = {
    code: "ABCD", hostId: "p1", phase: "lobby", solo: false, party: null, gameId: "kropki-i-kreski", mode: null,
    players: Array.from({ length: 4 }, (_, i) => ({ id: `p${i + 1}`, nick: `Gracz ${i + 1}`, color: PLAYER_COLORS[i], connected: true, ready: false })),
    seats: ["p1", "p2", "p3", "p4"], tournament: null, markedBy: {}, scores: {}, game: null, wishes: {}, vote: null,
    evening: { games: 0, played: [], table: [], titles: [] },
  };
  const duels = { [nickKey("Gracz 2")]: { mine: 5, theirs: 1 }, [nickKey("Gracz 3")]: { mine: 4, theirs: 1 } };
  const html = renderToStaticMarkup(createElement(Players, { view, me: "p1", send: () => {}, duels }));
  expect(html).toContain('aria-label="Ty : Gracz 2 5:1"');
  expect(html).toContain('aria-label="Ty : Gracz 3 4:1"');
  expect(html.match(/>5:1</g)).toHaveLength(1);
  // Bez wspólnych partii z Graczem 4 nie ma liczby pod jego awatarem.
  expect(html).not.toContain("Gracz 4 0:0");
  const setup = read("Setup.tsx");
  expect(setup).not.toContain("<Duels");
  expect(setup).toMatch(/<Players[^>]*duels=/);
});

test("W10: opis gry głównej to jedno zdanie", () => {
  for (const g of Object.values(GAMES).filter((d) => isMainGame(d.id))) {
    const blurb = BLURBS[g.id]!;
    expect(blurb.match(/[.!?](\s|$)/g), `${g.id}: ${blurb}`).toHaveLength(1);
    expect(blurb.length, g.id).toBeLessThanOrEqual(100);
  }
});

test("ekran gry: opis gry w jednej karcie, lista graczy bez kafla, tytuł jak w Turnieju (DESIGN G, ekran gry)", () => {
  const html = setupHtml("podrobka");
  expect(html.match(/class="tile[ "]/g)).toHaveLength(1);
  expect(html).toContain('class="screen-title"');
});

test("ekran gry: po zgłoszeniu gotowości krótki status i osobne „Cofnij”", () => {
  const html = setupHtml("podrobka", { me: "p2", ready: ["p2"] });
  expect(html).toContain("Zgłoszone, czekamy na start");
  expect(html).toContain(">Cofnij<");
  expect(html).not.toContain("czekamy na Gracz");
});

test("ekran gry: korona stoi przy awatarze, przed statusem", () => {
  const html = setupHtml("podrobka");
  expect(html.indexOf('aria-label="Gospodarz"')).toBeGreaterThan(-1);
  expect(html.indexOf('aria-label="Gospodarz"')).toBeLessThan(html.indexOf(">czeka<"));
});

test("ekran gry: podpowiedź o przenoszeniu graczy tylko, gdy ktoś ogląda", () => {
  expect(setupHtml("podrobka")).not.toContain("Dotknij gracza");
  expect(setupHtml("podrobka", { seats: ["p1", "p2"] })).toContain("Dotknij gracza");
  expect(setupHtml("podrobka", { seats: ["p1", "p2"], me: "p2" })).not.toContain("Dotknij gracza");
});

test("ekran gry: „Jak grać” leży przy opisie gry", () => {
  const html = setupHtml("podrobka");
  expect(html.indexOf("Jak grać")).toBeLessThan(html.indexOf("</section>"));
});

test("ekran gry: kolory są zwinięte pod własną kropką, jak w lobby", () => {
  const html = setupHtml("podrobka");
  expect(html).not.toContain(">Twój kolor<");
  expect(html).not.toContain('role="radiogroup" aria-label="Twój kolor"');
  expect(html.match(/zmień kolor/g)).toHaveLength(1);
  expect(lobby(2)).not.toContain(">Twój kolor<");
});

test("ekran gry: przycisk gościa to „Zgłaszam gotowość” bez nazwy gry", () => {
  const html = setupHtml("podrobka", { me: "p2" });
  expect(html).toContain(">Zgłaszam gotowość<");
});

test("opisy gier z kartą nie powtarzają punktacji z „Jak grać”", () => {
  for (const id of ["podrobka", "licytacja"]) expect(BLURBS[id]).not.toMatch(/punkt|rund/i);
});

test("15-03: TournamentSetup nie pokazuje „Jak grać”", () => {
  const setup = read("Setup.tsx");
  expect(setup).toContain("<RulesButton before");
  expect(setup.slice(setup.indexOf("export function TournamentSetup"))).not.toContain("Rules");
});

test("15-03: Game montuje RulesButton tylko w fazie playing i przekazuje help grom z własnym nagłówkiem", () => {
  const game = read("Game.tsx");
  expect(game).toMatch(/view\.phase === "playing" && <RulesButton gameId=\{def\.id\}[^\n]*?\/>/);
  for (const name of ["PanstwaMiasta", "Kalambury"]) {
    const mount = game.slice(game.indexOf(`<${name}\n`), game.indexOf("onMove", game.indexOf(`<${name}\n`)));
    expect(mount, name).toMatch(/help=\{ownHeader && <><RulesButton gameId=\{def\.id\}[^\n]*?\/>\{exitButton\}<\/>\}/);
  }
});

test("15-03: PanstwaMiasta i Kalambury renderują help w nagłówku z timerem", () => {
  for (const name of ["PanstwaMiasta", "Kalambury"]) {
    const src2 = readFileSync(join(src, "..", "games", `${name}.tsx`), "utf8");
    expect(src2, name).toMatch(/help\?: ReactNode/);
    const header = src2.slice(src2.indexOf("{timer && ("), src2.indexOf("</header>"));
    expect(header, name).toContain("{help}");
  }
});

test("16-04: Kropki i kreski w lobby mają nazwę, ikonę, opis i limit 2-4, a nie są mini-grą ani grą z rekordem", () => {
  const html = lobby(3);
  expect(html).toContain("Kropki i kreski");
  expect(html).toContain("2-4 os.");
  expect(ICONS["kropki-i-kreski"]).toBeDefined();
  expect(BLURBS["kropki-i-kreski"]).toMatch(/kwadrat/);
  expect(BLURBS["kropki-i-kreski"]).not.toMatch(/kwadrans|Skull|Uno|Quoridor|—/i);
  expect(MINI_GAME_IDS).not.toContain("kropki-i-kreski");
  expect(GAMES["kropki-i-kreski"].record).toBeUndefined();
});

test("16-04: Game montuje Kropki i kreski po nonce z graczami, ruchem i polem canMove, w ResultDetails", () => {
  const game = read("Game.tsx");
  expect(game).toMatch(/<KropkiIKreski\s+key=\{\(game\.view as KropkiIKreskiView\)\.nonce\}/);
  const mount = game.slice(game.indexOf("<KropkiIKreski"), game.indexOf("/>", game.indexOf("<KropkiIKreski")));
  for (const prop of ["players={people}", "canMove={myTurn}", 'send("move", move)']) expect(mount).toContain(prop);
  expect(game.indexOf("<ResultDetails")).toBeLessThan(game.indexOf("<KropkiIKreski"));
  expect(game.indexOf("<KropkiIKreski")).toBeLessThan(game.indexOf("</ResultDetails>"));
});

test("W09: tryby to jeden rząd nazw, opis tylko wybranego trybu", () => {
  const html = setupHtml("chinczyk");
  const modes = GAMES.chinczyk.modes!;
  for (const m of modes) expect(html).toContain(`>${m.name}<`);
  const chosen = modes.find((m) => m.default) ?? modes[0];
  expect(html).toContain(chosen.hint);
  for (const m of modes.filter((m) => m !== chosen)) expect(html).not.toContain(m.hint);
  expect(html).toMatch(/aria-label="Tryb"[^>]*grid-template-columns:repeat\(2/);
  // Cztery tryby Statków w dwóch rzędach po dwa.
  expect(setupHtml("statki")).toMatch(/grid-template-columns:repeat\(2, minmax\(0, 1fr\)\)/);
});

test("31-09: każda gra główna ma scenkę", () => {
  for (const g of Object.values(GAMES).filter((d) => isMainGame(d.id) && !d.long)) expect(SCENES[g.id], g.id).toBeDefined();
});

test("31-09: opis wybranego trybu stoi nad trybami, żeby taca go nie zasłoniła", () => {
  const html = setupHtml("statki");
  expect(html.indexOf('id="mode-hint"')).toBeGreaterThan(-1);
  expect(html.indexOf('id="mode-hint"')).toBeLessThan(html.indexOf('aria-label="Tryb"'));
});

test("31-09: turniej ma zwinięty zestaw, a po rozwinięciu listy z autorami", () => {
  expect(tournament()).toMatch(/<details(?![^>]*open)/);
  expect(tournament()).toContain("Wylosujemy 8 gier");
  const html = tournament(["refleks"], ["balon"]);
  expect(html).toContain("1 na pewno · 7 losowych · 1 wykluczona");
  expect(html).toContain("Zmieniasz zestaw dla wszystkich.");
  expect(html).toContain("Refleks: z powrotem losowo");
  expect(html).toContain("na pewno · Ola");
});

test("31-10: gospodarz widzi życzenia w tacy z liczbą chętnych, gość swoje z „Cofnij”", () => {
  const view: RoomView = {
    code: "ABCD", hostId: "p1", phase: "lobby", solo: false, party: null, gameId: null, mode: null,
    players: Array.from({ length: 4 }, (_, i) => ({ id: `p${i + 1}`, nick: ["Ala", "Bob", "Cyd", "Dan"][i], color: PLAYER_COLORS[i], connected: true, ready: false })),
    seats: [], tournament: null, markedBy: {}, scores: {}, game: null, wishes: { p2: "memory", p3: "kapsle", p4: "kapsle" }, vote: null,
    evening: { games: 0, played: [], table: [], titles: [] },
  };
  const render = (me: string) => renderToStaticMarkup(createElement(Lobby, { view, me, dropped: false, send: () => {}, onLeave: () => {}, onMini: () => {} }));
  const host = render("p1");
  expect(host.indexOf('aria-label="Kapsle, chcą: Cyd, Dan"')).toBeGreaterThan(-1);
  expect(host.indexOf('aria-label="Kapsle, chcą')).toBeLessThan(host.indexOf('aria-label="Memory, chcą'));
  const guest = render("p2");
  expect(guest).toContain("Chcesz zagrać: <b");
  expect(guest).toContain(">Cofnij<");
  expect(guest).not.toContain("Goście chcą zagrać");
});

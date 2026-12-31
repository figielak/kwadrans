import type { PartySummary, PartyTvView } from "@kwadrans/games";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { END_MS } from "../games/mafiaShow.ts";
import { championLine, podium, shareParty, titleView, totals } from "./partySummary.ts";
import { qrMatrix } from "./qr.ts";
import { ago, holdMs, nextShow, showsAfter, takeView, TV_START, tvCode, tvLayout, tvPages } from "./tv.ts";

// 35-12 i 35-13: ekran TV i podsumowanie imprezy. TV pokazuje tylko to, co się zmieniło na jego oczach.
vi.hoisted(() => {
  Object.assign(globalThis, { location: { hostname: "localhost", origin: "http://localhost", host: "localhost", search: "", hash: "" } });
});
const { SummaryScreen } = await import("./ImprezaSummary.tsx");
const { TvScreen } = await import("./ImprezaTv.tsx");
const text = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");

const rows = (...points: number[]) => points.map((n, i) => ({ id: i + 1, nick: `Osoba ${i + 1}`, points: n, wins: 0, matches: 2, place: 1 + points.filter((p) => p > n).length }));
const summary = (over: Partial<PartySummary> = {}): PartySummary => ({ code: "ABCD", name: "Sylwester", me: 2, standings: rows(9, 6, 3), titles: [], matches: 5, seconds: 8040, buddy: { nick: "Osoba 1", matches: 3 }, ...over });
const played = (...nicks: string[]) => nicks.map((nick, i) => ({ nick, place: i + 1, points: i ? 1 : 4 }));
const tvRows = (...points: number[]) => rows(...points).map((row) => ({ ...row, was: row.place }));
const tv = (over: Partial<PartyTvView> = {}): PartyTvView => ({ code: "ABCD", name: "Sylwester", people: 3, matches: 1, tables: [], standings: tvRows(4, 1, 0), last: [{ id: 1, gameId: "kapsle", players: played("Osoba 1", "Osoba 2"), agoMs: 180_000 }], duels: [{ nicks: ["Osoba 1", "Osoba 2"], wins: [5, 3], matches: 9 }], ...over });

describe("podsumowanie", () => {
  test("mistrz, wspólne pierwsze miejsce i tłum na szczycie", () => {
    expect(championLine(rows(9, 6))).toEqual({ label: "Mistrz imprezy", names: "Osoba 1" });
    expect(championLine(rows(9, 9, 1))).toEqual({ label: "Remis na szczycie", names: "Osoba 1 i Osoba 2" });
    expect(championLine(rows(1, 1, 1, 1, 1))).toEqual({ label: "Remis na szczycie", names: "5 osób" });
  });
  test("podium stawia pierwszego w środku, remis ma równe słupki", () => {
    expect(podium(rows(9, 6, 3, 1)).map((p) => p.row.nick)).toEqual(["Osoba 2", "Osoba 1", "Osoba 3"]);
    expect(podium(rows(9, 6)).map((p) => p.row.nick)).toEqual(["Osoba 2", "Osoba 1"]);
    const [second, first] = podium(rows(9, 9, 3));
    expect(second.height).toBe(first.height);
  });
  test("tytuły po polsku, z odmianą", () => {
    const title = (kind: "wins" | "matches" | "rivals" | "pair" | "game", count: number, nicks = ["Ola"], gameId: string | null = null) => titleView({ kind, count, nicks, gameId });
    expect(title("wins", 1)).toEqual({ title: "Najwięcej wygranych", who: "Ola", detail: "1 wygrana" });
    expect(title("matches", 12).detail).toBe("12 partii");
    expect(title("rivals", 3).detail).toBe("z 3 osobami");
    expect(title("rivals", 1).detail).toBe("z 1 osobą");
    expect(title("pair", 4, ["Ola", "Kuba"])).toEqual({ title: "Nierozłączna para", who: "Ola i Kuba", detail: "4 wspólne partie" });
    expect(title("game", 2, [], "kapsle")).toEqual({ title: "Gra imprezy", who: "Kapsle", detail: "2 partie" });
  });
  test("„Kto z nas?” ma nazwę w tytule i w ogłoszeniu na TV, choć nie ma jej w rejestrze gier", () => {
    expect(titleView({ kind: "game", count: 2, nicks: [], gameId: "kto-z-nas" }).who).toBe("Kto z nas?");
    const last = [{ id: 2, gameId: "kto-z-nas", players: played("Ola", "Kuba", "Iga", "Jan"), agoMs: 0 }];
    expect(showsAfter(tv(), tv({ last }))[0]).toMatchObject({ title: "Ola wygrywa", sub: "Kto z nas?" });
  });
  test("liczby imprezy i tekst do udostępnienia", () => {
    expect(totals(summary())).toBe("5 partii · 2 h 14 min grania · 3 osoby");
    expect(totals(summary({ matches: 1, seconds: 40 }))).toBe("1 partia · 1 min grania · 3 osoby");
    const shared = shareParty(summary({ titles: [{ kind: "wins", nicks: ["Osoba 1"], gameId: null, count: 2 }] }));
    for (const s of ["Sylwester", "Mistrz imprezy: Osoba 1 (9 pkt)", "2. Osoba 2 (6 pkt)", "Najwięcej wygranych: Osoba 1 (2 wygrane)"]) expect(shared).toContain(s);
    expect(shared).not.toContain("ABCD");
  });
  test("ekran: mój wynik i cała tabela; impreza bez partii to jedno zdanie bez podium", () => {
    const t = text(renderToStaticMarkup(<SummaryScreen summary={summary({ standings: rows(...Array.from({ length: 30 }, (_, i) => 30 - i)) })} onDone={() => {}} />));
    for (const s of ["Mistrz imprezy", "Twój wynik", "2. miejsce", "Najczęściej z: Osoba 1", "Osoba 30", "Udostępnij"]) expect(t).toContain(s);
    const empty = text(renderToStaticMarkup(<SummaryScreen summary={summary({ matches: 0, standings: rows(0, 0), buddy: null })} onDone={() => {}} />));
    expect(empty).toContain("Nie było żadnej ukończonej partii");
    for (const s of ["Mistrz", "Remis", "Udostępnij", "Twój wynik"]) expect(empty).not.toContain(s);
  });
});

describe("TV", () => {
  test("pięciu zwycięzców trafia do podpisu pod nazwą gry", () => {
    const players = Array.from({ length: 10 }, (_, i) => ({ nick: "G" + i, place: i < 5 ? 1 : 6, points: i < 5 ? 4 : 1 }));
    const last = [{ id: 2, gameId: "tajniacy", players, agoMs: 0 }];
    expect(showsAfter(tv(), tv({ last }))[0]).toMatchObject({ title: "Tajniacy", sub: "Wygrywają G0, G1, G2, G3 i G4" });
  });
  test("adres: kod z dowolną wielkością liter, inne ścieżki to nie TV", () => {
    expect(tvCode("/impreza/abcd")).toBe("ABCD");
    expect(tvCode("/impreza/ABCD/")).toBe("ABCD");
    for (const path of ["/impreza", "/impreza/", "/impreza/ABCDE", "/", "/statystyki"]) expect(tvCode(path)).toBeNull();
  });
  test("pierwszy widok niczego nie ogłasza, nowe wyniki po kolei, stare nie wracają", () => {
    expect(showsAfter(null, tv())).toEqual([]);
    expect(showsAfter(tv(), tv())).toEqual([]);
    const next = tv({ matches: 3, last: [{ id: 3, gameId: "statki", players: played("Osoba 2", "Osoba 3"), agoMs: 0 }, { id: 2, gameId: "stoper", players: played("A", "B").map((row) => ({ ...row, place: 1 })), agoMs: 0 }, ...tv().last] });
    expect(showsAfter(tv(), next)).toEqual([{ id: 2, title: "Remis", sub: "Stoper · A i B", winners: ["A", "B"], party: false }, { id: 3, title: "Osoba 2 wygrywa", sub: "Statki", winners: ["Osoba 2"], party: true }]);
  });
  test("tablica czeka z punktami, aż zejdzie ostatnie ogłoszenie; pierwsza partia nie czeka", () => {
    const result = (id: number) => ({ id, gameId: "statki", players: played("Osoba 2", "Osoba 3"), agoMs: 0 });
    const [one, two, three] = [tv(), tv({ matches: 2, last: [result(2), ...tv().last] }), tv({ matches: 3, last: [result(3), result(2), ...tv().last] })];
    const quiet = takeView(TV_START, one);
    expect(quiet).toMatchObject({ board: one, queue: [] });
    let state = takeView(takeView(quiet, two), three);
    expect(state.view).toBe(three);
    expect(state.board).toBe(one);
    state = nextShow(state);
    expect(state).toMatchObject({ queue: [{ id: 3 }], leaving: false });
    expect(state.board).toBe(one);
    state = nextShow(state);
    expect(state.leaving).toBe(true);
    expect(state.board).toBe(one);
    expect(nextShow(state)).toEqual({ view: three, board: three, queue: [], leaving: false });
    // Wynik, który przyszedł w czasie gaśnięcia, wraca na ekran, a tablica dalej czeka.
    const four = tv({ matches: 4, last: [result(4), ...three.last] });
    expect(nextShow(takeView(state, four))).toMatchObject({ board: one, queue: [{ id: 4 }], leaving: false });
    const none = tv({ matches: 0, last: [] });
    expect(takeView(takeView(TV_START, none), one)).toMatchObject({ board: one, queue: [{ id: 1 }] });
  });
  test("zmiana samodzielnego lidera dopisuje się do ostatniego wyniku", () => {
    const standings = tvRows(4, 5).sort((a, b) => b.points - a.points);
    const last = [{ id: 2, gameId: "kapsle", players: played("Osoba 2", "Osoba 3", "Osoba 1").map((row, i) => ({ ...row, place: i < 2 ? 1 : 3 })), agoMs: 0 }, ...tv().last];
    expect(showsAfter(tv(), tv({ standings, last }))).toEqual([{ id: 2, title: "Osoba 2 i Osoba 3 wygrywają", sub: "Kapsle", winners: ["Osoba 2", "Osoba 3"], party: true, leader: "Osoba 2" }]);
    expect(showsAfter(tv(), tv({ standings: tvRows(4, 4), last }))[0].leader).toBeUndefined();
  });
  test("przed pierwszą partią widać kod QR, gości i stoły, bez podium i ostatnich partii", () => {
    const html = renderToStaticMarkup(<TvScreen view={tv({ matches: 0, last: [], duels: [], standings: tvRows(0, 0), tables: [{ code: "ST0", gameId: "minigolf", phase: "playing", free: 5, elapsedMs: 0, players: [{ nick: "Osoba 1", color: "#3b9eff", connected: true }] }] })} silent={false} show={null} />);
    const t = text(html);
    expect(html).toContain('aria-label="Na imprezie"');
    for (const s of ["Zeskanuj", "ABCD", "Osoba 1", "Osoba 2", "Minigolf", "wygrana 4 pkt"]) expect(t).toContain(s);
    for (const s of ["Ostatnie partie", "Podium"]) expect(html).not.toContain(s);
  });
  test("im więcej stołów, tym prostszy stół", () => {
    expect([0, 1, 3, 4, 6, 9, 12].map((n) => tvLayout(n).tile)).toEqual(["seats", "seats", "seats", "heads", "heads", "line", "line"]);
  });
  test("podium stoi, a reszta idzie stronami po dwanaście; bez punktów nie ma podium", () => {
    const list = rows(...Array.from({ length: 30 }, (_, i) => 30 - i));
    const { fixed, pages } = tvPages(list);
    expect(fixed).toEqual(list.slice(0, 3));
    expect(pages.map((page) => page.length)).toEqual([12, 12, 3]);
    expect(pages.flat()).toEqual(list.slice(3));
    expect(tvPages(rows(4, 1, 0)).fixed).toHaveLength(2);
  });
  test("kod QR: wzorzec odczytany niezależnym czytnikiem (jsQR), za długi adres nie daje kodu", () => {
    const rows = qrMatrix("https://games.figielak.dev/?kod=H7EF")!.map((row) => parseInt(row.map(Number).join(""), 2).toString(36));
    expect(rows.join(" ")).toBe("8tergf 4iv0ap 6grrz1 6gb7tp 6grzh9 4jbvb5 8tz2pr 1z40 586s9s oznex 1m28u6 7f4sx2 7l0hu3 3tb6o0 89tw9r 3rwc0q 6s6ao2 286wa1 6ncyk3 1zl3mr 5wpe5w 15h5j 8tn2he 4j1ogu 6gn3lf 6gw3um 6gnoyl 4ihjo2 8uarwa");
    expect(qrMatrix("x".repeat(107))).toBeNull();
  });
  test("kiedy skończyła się partia", () => {
    expect([20_000, 60_000, 200_000, 3_900_000].map(ago)).toEqual(["przed chwilą", "1 min temu", "3 min temu", "1 h 5 min temu"]);
  });
  test("ekran: kod, adres, wszystkie stoły, podium i ostatnie partie", () => {
    const table = { gameId: "kapsle", phase: "playing" as const, players: [{ nick: "Ala", color: "#3b9eff", connected: true }], free: 5, elapsedMs: 60_000 };
    const t = text(renderToStaticMarkup(<TvScreen view={tv({ tables: Array.from({ length: 12 }, (_, i) => ({ ...table, code: `ST${i}` })) })} silent={false} show={null} />));
    for (const s of ["ABCD", "localhost", "Osoba 1", "Kapsle · 3 min temu"]) expect(t).toContain(s);
    expect(t.match(/Ala/g)).toHaveLength(12);
    expect(t).not.toContain("ST0");
    const alone = text(renderToStaticMarkup(<TvScreen view={tv()} silent={false} show={null} />));
    for (const s of ["Zeskanuj", "ABCD"]) expect(alone).toContain(s);
    const win = showsAfter(tv(), tv({ last: [{ id: 2, gameId: "kapsle", players: played("Osoba 1", "Osoba 2"), agoMs: 0 }] }))[0];
    expect(text(renderToStaticMarkup(<TvScreen view={tv()} silent={false} show={win} />))).toContain("Osoba 1 wygrywa");
    expect(text(renderToStaticMarkup(<TvScreen view={tv()} silent show={null} />))).toContain("Łączenie");
  });
});

test("TV czeka ze świeżym wynikiem Mafii do końca odsłony na telefonach, z innymi nie", () => {
  const result = (id: number, gameId: string, agoMs: number) => ({ id, gameId, agoMs, players: played("Ola", "Kuba") });
  const before = tv({ last: [result(1, "kapsle", 60_000)] });
  const wait = holdMs(before, tv({ last: [result(2, "mafia", 1000), result(1, "kapsle", 61_000)] }));
  expect(wait).toBeGreaterThanOrEqual(END_MS - 1000);
  expect(wait).toBeLessThan(5000);
  expect(holdMs(before, tv({ last: [result(2, "kapsle", 0)] }))).toBe(0);
  expect(holdMs(before, tv({ last: [result(2, "mafia", 6000)] }))).toBe(0);
  // Pokazany już wynik nie wstrzymuje następnych widoków, a TV włączony w trakcie odsłony też czeka.
  const shown = tv({ last: [result(2, "mafia", 0)] });
  expect(holdMs(shown, shown)).toBe(0);
  expect(holdMs(null, shown)).toBeGreaterThan(0);
});

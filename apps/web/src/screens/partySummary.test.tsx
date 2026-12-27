import type { PartySummary, PartyTvView } from "@kwadrans/games";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { championLine, podium, shareParty, titleView, totals } from "./partySummary.ts";
import { showsAfter, tvCode } from "./tv.ts";

// 35-12 i 35-13: ekran TV i podsumowanie imprezy. TV pokazuje tylko to, co się zmieniło na jego oczach.
vi.hoisted(() => {
  Object.assign(globalThis, { location: { hostname: "localhost", origin: "http://localhost", host: "localhost", search: "", hash: "" } });
});
const { SummaryScreen } = await import("./ImprezaSummary.tsx");
const { TvScreen } = await import("./ImprezaTv.tsx");
const text = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");

const rows = (...points: number[]) => points.map((n, i) => ({ id: i + 1, nick: `Osoba ${i + 1}`, points: n, wins: 0, matches: 2, place: 1 + points.filter((p) => p > n).length }));
const summary = (over: Partial<PartySummary> = {}): PartySummary => ({ code: "ABCD", name: "Sylwester", me: 2, standings: rows(9, 6, 3), titles: [], matches: 5, seconds: 8040, buddy: { nick: "Osoba 1", matches: 3 }, ...over });
const tv = (over: Partial<PartyTvView> = {}): PartyTvView => ({ code: "ABCD", name: "Sylwester", people: 3, matches: 1, tables: [], top: rows(4, 1, 0), last: [{ id: 1, gameId: "kapsle", winners: ["Osoba 1"], players: ["Osoba 1", "Osoba 2"] }], ...over });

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
  test("adres: kod z dowolną wielkością liter, inne ścieżki to nie TV", () => {
    expect(tvCode("/impreza/abcd")).toBe("ABCD");
    expect(tvCode("/impreza/ABCD/")).toBe("ABCD");
    for (const path of ["/impreza", "/impreza/", "/impreza/ABCDE", "/", "/statystyki"]) expect(tvCode(path)).toBeNull();
  });
  test("pierwszy widok niczego nie ogłasza, nowe wyniki po kolei, stare nie wracają", () => {
    expect(showsAfter(null, tv())).toEqual([]);
    expect(showsAfter(tv(), tv())).toEqual([]);
    const next = tv({ matches: 3, last: [{ id: 3, gameId: "statki", winners: ["Osoba 2"], players: ["Osoba 2", "Osoba 3"] }, { id: 2, gameId: "stoper", winners: ["A", "B"], players: ["A", "B"] }, ...tv().last] });
    expect(showsAfter(tv(), next)).toEqual([{ id: 2, title: "Remis", sub: "Stoper · A i B" }, { id: 3, title: "Osoba 2 wygrywa", sub: "Statki" }]);
  });
  test("zmiana samodzielnego lidera dopisuje się do ostatniego wyniku", () => {
    const top = rows(4, 5).sort((a, b) => b.points - a.points);
    const last = [{ id: 2, gameId: "kapsle", winners: ["Osoba 2", "Osoba 3"], players: ["Osoba 1", "Osoba 2", "Osoba 3"] }, ...tv().last];
    expect(showsAfter(tv(), tv({ top, last }))).toEqual([{ id: 2, title: "Osoba 2 i Osoba 3 wygrywają", sub: "Kapsle", leader: "Osoba 2" }]);
    expect(showsAfter(tv(), tv({ top: rows(4, 4), last }))[0].leader).toBeUndefined();
  });
  test("ekran: kod, adres, najwyżej sześć stołów i reszta słowem", () => {
    const table = { gameId: "kapsle", phase: "playing" as const, players: [{ nick: "Ala", color: "#3b9eff", connected: true }], free: 5, elapsedMs: 60_000 };
    const t = text(renderToStaticMarkup(<TvScreen view={tv({ tables: Array.from({ length: 9 }, (_, i) => ({ ...table, code: `ST${i}` })) })} silent={false} show={null} />));
    for (const s of ["ABCD", "localhost", "Kapsle", "i jeszcze 3 stoły", "Osoba 1"]) expect(t).toContain(s);
    expect(t).not.toContain("ST0");
    const alone = text(renderToStaticMarkup(<TvScreen view={tv()} silent={false} show={null} />));
    for (const s of ["Jak zagrać", "Wpisz kod", "ABCD"]) expect(alone).toContain(s);
    expect(text(renderToStaticMarkup(<TvScreen view={tv()} silent show={null} />))).toContain("Łączenie");
  });
});

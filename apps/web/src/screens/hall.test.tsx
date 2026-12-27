import type { PartyRoom, PartyView } from "@kwadrans/games";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { endNote, hallGroups, hallLine, hallRows, personStatus, tableState } from "./hall.ts";

// 35-09: sala imprezy. Ludzi odróżnia nick i inicjał, nie kolor: kolorów graczy jest tylko sześć, więc mają je tylko krzesła przy stole.
vi.hoisted(() => {
  Object.assign(globalThis, { location: { hostname: "localhost", origin: "http://localhost", search: "", hash: "" } });
});
const { Hall } = await import("./Hall.tsx");
const text = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");

const table = (over: Partial<PartyRoom> = {}): PartyRoom => ({ code: "STOL", gameId: "kapsle", phase: "lobby", players: [{ nick: "Osoba 1", color: "#3b9eff", connected: true }], free: 5, elapsedMs: null, ...over });
function view(people: number, tables: PartyRoom[] = [], over: Partial<PartyView> = {}): PartyView {
  const nicks = Array.from({ length: people }, (_, i) => ({ id: i + 1, nick: `Osoba ${i + 1}` }));
  return {
    code: "ABCD", name: "Sylwester", me: 1, admin: false, tables, matches: 0, invites: [],
    people: nicks.map((p) => ({ ...p, admin: p.id === 1, status: "hall", table: null })),
    standings: nicks.map((p, i) => ({ ...p, points: people - i, wins: 0, matches: 1, place: i + 1 })), ...over,
  };
}
const render = (v: PartyView | null, silent = false) => renderToStaticMarkup(<Hall code="ABCD" view={v} silent={silent} onTable={async () => {}} onAdmin={async () => {}} onLeave={() => {}} />);

describe("stół na sali", () => {
  test("stan i akcja: wolne miejsce, trwająca partia, komplet", () => {
    expect(tableState(table({ gameId: null }))).toEqual({ title: "Wybierają grę", note: "5 wolnych miejsc", action: "Dosiądź się", open: true });
    expect(tableState(table({ free: 1 }))).toMatchObject({ title: "Kapsle", note: "1 wolne miejsce", action: "Dosiądź się" });
    expect(tableState(table({ phase: "playing", elapsedMs: 250_000, free: 2 }))).toEqual({ title: "Kapsle", note: "Grają od 4 min", action: "Oglądaj", open: true });
    expect(tableState(table({ phase: "playing", elapsedMs: 20_000 })).note).toBe("Grają od chwili");
    expect(tableState(table({ free: 0, phase: "playing", elapsedMs: 60_000 }))).toMatchObject({ action: "Pełny", open: false });
    expect(tableState(table({ phase: "over", free: 3 })).note).toBe("3 wolne miejsca");
  });
  test("najpierw stoły z miejscem, potem trwające partie, pełne na końcu; w grupie kolejność założenia", () => {
    const list = [table({ code: "FULL", free: 0 }), table({ code: "PLAY", phase: "playing" }), table({ code: "A" }), table({ code: "BOTH", phase: "playing", free: 0 }), table({ code: "B", phase: "over" })];
    const { sit, busy } = hallGroups(list);
    expect(sit.map((t) => t.code)).toEqual(["A", "B"]);
    expect(busy.map((t) => t.code)).toEqual(["PLAY", "FULL", "BOTH"]);
  });
  test("koniec imprezy mówi, ile partii przepadnie", () => {
    const playing = table({ phase: "playing" });
    expect(endNote([table()])).toBe("Zobaczycie podsumowanie, a nowych partii już nie będzie.");
    expect(endNote([playing])).toContain("1 trwająca partia się nie policzy");
    expect(endNote([playing, playing])).toContain("2 trwające partie się nie policzą");
    expect(endNote(Array(5).fill(playing))).toContain("5 trwających partii się nie policzy");
  });
});

describe("osoby i tabela", () => {
  test("stan osoby: gra, stół bez gry, sala, poza salą", () => {
    const at = (over: object) => ({ id: 2, nick: "Ola", admin: false, status: "table" as const, table: "STOL", ...over });
    expect(personStatus(at({}), [table()])).toBe("Kapsle");
    expect(personStatus(at({}), [table({ gameId: null })])).toBe("przy stole");
    expect(personStatus(at({ status: "hall", table: null }), [])).toBe("na sali");
    expect(personStatus(at({ status: "away", table: null }), [])).toBe("poza salą");
  });
  test("pięć pierwszych, a mój wiersz niżej tylko wtedy, gdy mnie w nich nie ma", () => {
    const { standings } = view(12);
    expect(hallRows(standings, 3).map((r) => r.id)).toEqual([1, 2, 3, 4, 5]);
    expect(hallRows(standings, 9).map((r) => r.id)).toEqual([1, 2, 3, 4, 5, 9]);
    expect(hallRows(standings.slice(0, 2), 1)).toHaveLength(2);
  });
});

describe("moje miejsce w nagłówku", () => {
  const rows = (...points: number[]) => points.map((n, i) => ({ id: i + 1, nick: `Osoba ${i + 1}`, points: n, wins: 0, matches: 1, place: points.indexOf(n) + 1 }));
  test("mówi, ile brakuje do podium, do lidera albo ile mam przewagi", () => {
    expect(hallLine(rows(9, 6, 5, 2), 4)).toBe("4. miejsce · 2 pkt · do podium 3 pkt");
    expect(hallLine(rows(9, 6, 5, 2), 2)).toBe("2. miejsce · 6 pkt · do 1. miejsca 3 pkt");
    expect(hallLine(rows(9, 6, 5, 2), 1)).toBe("1. miejsce · 9 pkt · 3 pkt przewagi");
    expect(hallLine(rows(9, 9, 5), 1)).toBe("1. miejsce · 9 pkt");
  });
  test("równe punkty przy gorszym miejscu: bez zera w różnicy; bez mojego wiersza nic", () => {
    const tied = rows(9, 6, 5, 5).map((r, i) => ({ ...r, place: i + 1 }));
    expect(hallLine(tied, 4)).toBe("4. miejsce · 5 pkt");
    expect(hallLine(tied, 99)).toBeNull();
  });
});

describe("ekran", () => {
  test("stół ma krzesło na każde miejsce, a grupy stoją w kolejności", () => {
    const html = render(view(5, [table({ code: "PLAY", phase: "playing", elapsedMs: 60_000 }), table({ code: "SIT", players: [{ nick: "Osoba 1", color: "#3b9eff", connected: true }, { nick: "Osoba 2", color: "#ffc53d", connected: false }], free: 4 })], { matches: 1 }));
    expect(html.match(/data-seat="free"/g)).toHaveLength(4);
    expect(html.match(/data-seat="taken"/g)).toHaveLength(2);
    // Obecny ma krzesło w swoim kolorze, rozłączony sam obrys.
    expect(html).toMatch(/data-seat="taken"[^>]*background-color:#3b9eff[^>]*>Osoba 1/);
    expect(html).toMatch(/data-seat="taken"[^>]*border-color:#ffc53d[^>]*>Osoba 2/);
    const t = text(html);
    expect(t.indexOf("Możesz usiąść")).toBeLessThan(t.indexOf("Grają"));
    expect(html.indexOf('data-spot="stol-SIT"')).toBeLessThan(html.indexOf('data-spot="stol-PLAY"'));
    expect(t).toContain("1. miejsce · 5 pkt");
  });
  test("przed pierwszą partią nagłówek nie mówi o miejscu", () => {
    expect(text(render(view(3)))).not.toContain("miejsce ·");
  });
  test("pierwsza osoba widzi kod i co z nim zrobić, bez pustej tabeli", () => {
    const t = text(render(view(1)));
    for (const s of ["Sylwester", "Podaj ten kod", "Otwórz pierwszy stół", "Nowy stół"]) expect(t).toContain(s);
    expect(t).not.toContain("Punkty");
  });
  test("30 osób i 12 stołów: wszystko na liście, a nowego stołu nie da się otworzyć", () => {
    const html = render(view(30, Array.from({ length: 12 }, (_, i) => table({ code: `ST${i}` })), { matches: 3 }));
    expect(html.match(/data-spot="osoba-/g)).toHaveLength(30);
    expect(html.match(/data-spot="stol-/g)).toHaveLength(12);
    expect(text(html)).toContain("Jest już 12 stołów");
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>(?:(?!<\/button>).)*Nowy stół/s);
  });
  test("koniec imprezy widzi tylko administrator", () => {
    expect(text(render(view(3)))).not.toContain("Zakończ imprezę");
    expect(text(render(view(3, [], { admin: true })))).toContain("Zakończ imprezę");
  });
  test("przed pierwszą odpowiedzią i przy ciszy ekran stoi, z wyjściem i kodem", () => {
    const t = text(render(null, true));
    expect(t).toContain("ABCD");
    expect(t).toContain("Łączenie ponownie");
    expect(render(null)).toContain('aria-label="Wyjdź z imprezy"');
  });
});

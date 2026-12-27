import type { PartyRoom, PartyView } from "@kwadrans/games";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { endNote, hallRows, personStatus, tableState } from "./hall.ts";

// 35-09: sala imprezy. Ludzi odróżnia nick i inicjał, nie kolor: kolorów graczy jest tylko sześć.
vi.hoisted(() => {
  Object.assign(globalThis, { location: { hostname: "localhost", origin: "http://localhost", search: "", hash: "" } });
});
const { Hall } = await import("./Hall.tsx");
const text = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");

const table = (over: Partial<PartyRoom> = {}): PartyRoom => ({ code: "STOL", gameId: "kapsle", phase: "lobby", players: [{ nick: "Osoba 1", connected: true }], free: 5, elapsedMs: null, ...over });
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
    expect(tableState(table({ phase: "over", free: 3 })).note).toBe("Po partii, 3 wolne miejsca");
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

describe("ekran", () => {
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

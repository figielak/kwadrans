import type { PartyRoom, PartyView } from "@kwadrans/games";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { endNote, hallCrowd, hallGroups, hallLine, hallRows, largeTables, newAtTables, personStatus, tableState } from "./hall.ts";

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
    code: "ABCD", name: "Sylwester", me: 1, admin: false, tables, matches: 0, invites: [], ktoZNas: null, tajnaMisja: null,
    people: nicks.map((p) => ({ ...p, admin: p.id === 1, status: "hall", table: null })),
    standings: nicks.map((p, i) => ({ ...p, points: people - i, wins: 0, matches: 1, place: i + 1 })), ...over,
  };
}
/** Zbiórka do „Kto z nas?” na sali. */
const game = { id: "a", phase: "lobby" as const, host: "Osoba 2", players: 3, round: 0, rounds: 8, joined: false };
const render = (v: PartyView | null, silent = false) => renderToStaticMarkup(<Hall code="ABCD" view={v} silent={silent} onLook={async () => {}} onTable={async () => {}} onPhone={() => {}} onKtoZNas={() => {}} onMissions={() => {}} onAdmin={async () => {}} onLeave={() => {}} />);

describe("nowi przy stole", () => {
  const seats = (...nicks: string[]) => nicks.map((nick) => ({ nick, color: "#3b9eff", connected: true }));
  test("pierwszy widok jest zastany, potem nowy jest tylko ten, kto usiadł", () => {
    const before = [table({ players: seats("Ola", "Kuba") })];
    expect([...newAtTables(null, before)]).toEqual([]);
    expect([...newAtTables(before, [table({ players: seats("Ola", "Kuba", "Iga") })])]).toEqual(["STOL/Iga"]);
  });
  test("przesunięcie po czyimś wyjściu i start partii nie udają dosiadania, przejście do innego stołu tak", () => {
    const before = [table({ players: seats("Ola", "Kuba") }), table({ code: "DRUG", players: [] })];
    expect([...newAtTables(before, [table({ phase: "playing", players: seats("Kuba") })])]).toEqual([]);
    expect([...newAtTables(before, [table({ players: seats("Kuba") }), table({ code: "DRUG", players: seats("Ola") })])]).toEqual(["DRUG/Ola"]);
  });
  test("nowy stół wchodzi cały, bez osobnych krzeseł; zmiana grupy nie robi z niego nowego", () => {
    const before = [table({ players: seats("Ola") })];
    expect([...newAtTables(before, [...before, table({ code: "DRUG", players: seats("Kuba") })])]).toEqual(["DRUG"]);
    expect([...newAtTables(before, [table({ free: 0, players: seats("Ola") })])]).toEqual([]);
  });
});

describe("stół na sali", () => {
  test("stan i akcja: wolne miejsce, trwająca partia, komplet", () => {
    expect(tableState(table({ gameId: null }))).toEqual({ title: "Wybierają grę", note: "5 wolnych miejsc", action: "Dosiądź się", open: true });
    expect(tableState(table({ free: 1 }))).toMatchObject({ title: "Kapsle", note: "1 wolne miejsce", action: "Dosiądź się" });
    expect(tableState(table({ phase: "playing", elapsedMs: 250_000, free: 2 }))).toEqual({ title: "Kapsle", note: "Grają od 4 min", action: "Oglądaj", open: true });
    expect(tableState(table({ phase: "playing", elapsedMs: 20_000 })).note).toBe("Grają od chwili");
    expect(tableState(table({ free: 0, phase: "playing", elapsedMs: 60_000 }))).toMatchObject({ action: "Pełny", open: false });
    expect(tableState(table({ gameId: "czolko", free: 0, phase: "playing", elapsedMs: 60_000, phone: true }))).toEqual({ title: "Czółko", note: "Grają od 1 min", action: "Jeden telefon", open: false });
    expect(tableState(table({ phase: "over", free: 3 })).note).toBe("3 wolne miejsca");
  });
  test("najpierw stoły z miejscem, potem trwające partie, pełne na końcu; w grupie kolejność założenia", () => {
    const list = [table({ code: "FULL", free: 0 }), table({ code: "PLAY", phase: "playing" }), table({ code: "A" }), table({ code: "BOTH", phase: "playing", free: 0 }), table({ code: "B", phase: "over" })];
    const { sit, busy } = hallGroups(list);
    expect(sit.map((t) => t.code)).toEqual(["A", "B"]);
    expect(busy.map((t) => t.code)).toEqual(["PLAY", "FULL", "BOTH"]);
  });
  test("duży stół stoi osobno: pierwszy jest ten, przy którym zbierają się ludzie", () => {
    const large = (over: Partial<PartyRoom>) => table({ large: true, gameId: null, free: 14, ...over });
    const [plays, waits] = [large({ code: "PLAY", phase: "playing", gameId: "mafia" }), large({ code: "WAIT" })];
    expect(largeTables([plays, table(), waits])).toEqual({ all: [waits, plays], gathering: waits });
    expect(largeTables([plays]).gathering).toBeUndefined();
    expect(largeTables([large({ free: 0 })]).gathering).toBeUndefined();
    expect(hallGroups([plays, waits])).toEqual({ sit: [], busy: [] });
    expect(tableState(waits)).toEqual({ title: "Duży stół", note: "1 z 15 osób", action: "Dosiądź się", open: true });
  });
  test("koniec imprezy mówi, ile partii przepadnie", () => {
    const playing = table({ phase: "playing" });
    expect(endNote([table()])).toBe("Zobaczycie podsumowanie, a nowych partii już nie będzie.");
    expect(endNote([playing])).toContain("1 trwająca partia się nie policzy");
    expect(endNote([playing, playing])).toContain("2 trwające partie się nie policzą");
    expect(endNote(Array(5).fill(playing))).toContain("5 trwających partii się nie policzy");
    expect(endNote([playing], { ...game, phase: "question" })).toContain("2 trwające partie");
    expect(endNote([], { ...game, phase: "reveal" })).toContain("1 trwająca partia");
    for (const phase of ["lobby", "over"] as const) expect(endNote([], { ...game, phase })).toBe(endNote([]));
  });
});

describe("osoby i tabela", () => {
  test("na scenie stoją tylko osoby z sali, ja pierwszy, a powyżej dziesięciu ostatnie miejsce mówi, ilu jeszcze jest", () => {
    const { people } = view(12);
    expect(hallCrowd(people.slice(0, 10), 3).shown.map((p) => p.id)).toEqual([3, 1, 2, 4, 5, 6, 7, 8, 9, 10]);
    expect(hallCrowd(people, 12)).toMatchObject({ more: 3 });
    expect(hallCrowd(people, 12).shown).toHaveLength(9);
    expect(hallCrowd(people.map((p) => ({ ...p, status: "table" as const })), 1)).toEqual({ shown: [], more: 0 });
  });
  test("stan osoby: gra, stół bez gry, sala, poza salą", () => {
    const at = (over: object) => ({ id: 2, nick: "Ola", admin: false, status: "table" as const, table: "STOL", ...over });
    expect(personStatus(at({}), [table()])).toBe("Kapsle");
    expect(personStatus(at({}), [table({ gameId: null })])).toBe("przy stole");
    expect(personStatus(at({ status: "hall", table: null }), [])).toBe("na sali");
    expect(personStatus(at({ status: "away", table: null }), [])).toBe("poza salą");
    expect(personStatus(at({ status: "game", table: null }), [])).toBe("Kto z nas?");
  });
  test("podium, a mój wiersz tylko wtedy, gdy na nim nie stoję; osoby bez punktów odpadają", () => {
    const { standings } = view(12);
    expect(hallRows(standings, 3).top.map((r) => r.id)).toEqual([1, 2, 3]);
    expect(hallRows(standings, 3).mine).toBeUndefined();
    expect(hallRows(standings, 9).mine?.id).toBe(9);
    const zeros = standings.map((r) => (r.id > 2 ? { ...r, points: 0 } : r));
    expect(hallRows(zeros, 9)).toEqual({ top: zeros.slice(0, 2), mine: undefined });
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
    // Cztery przy małym stole i piętnaście wolnych przy dużym.
    expect(html.match(/data-seat="free"/g)).toHaveLength(4 + 15);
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
    for (const s of ["Sylwester", "Podaj ten kod", "Zajmij pierwsze miejsce", "Nowy stół"]) expect(t).toContain(s);
    expect(t).not.toContain("Punkty");
    expect(t).not.toContain("Duży stół");
    expect(t).not.toContain("Bez stołu");
    expect(t).not.toContain("Wszyscy");
  });
  test("pierwsza osoba widzi mały stół z sześcioma krzesłami, a od dwóch osób na sali stoi duży stół", () => {
    expect(render(view(1)).match(/data-seat="free"/g)).toHaveLength(6);
    const html = render(view(4));
    expect(html.match(/data-spot="duzy-stol"/g)).toHaveLength(1);
    for (const s of ["Duży stół", "3-15 osób", "Zajmij miejsce"]) expect(text(html)).toContain(s);
  });
  test("do zbierającego się dużego stołu się dosiadasz, a drugi można otworzyć dopiero, gdy pierwszy gra", () => {
    const large = table({ code: "DUZY", large: true, gameId: null, free: 13, players: ["Osoba 1", "Osoba 2"].map((nick) => ({ nick, color: "#3b9eff", connected: true })) });
    const html = render(view(5, [large]));
    expect(html).toContain('data-spot="stol-DUZY"');
    expect(html).not.toContain('data-spot="duzy-stol"');
    expect(html.match(/data-seat="taken"/g)).toHaveLength(2);
    expect(html.match(/data-seat="free"/g)).toHaveLength(13);
    expect(text(html)).toContain("Dosiądź się");
    const playing = render(view(5, [{ ...large, gameId: "mafia", phase: "playing", elapsedMs: 60_000 }]));
    expect(playing.indexOf('data-spot="stol-DUZY"')).toBeLessThan(playing.indexOf('data-spot="duzy-stol"'));
    expect(text(playing)).toContain("Drugi duży stół");
  });
  test("na scenie stoją osoby z sali, a wszyscy są w zwiniętej liście", () => {
    const v = view(4, [table()]);
    v.people[1] = { ...v.people[1], status: "table", table: "STOL" };
    v.people[2] = { ...v.people[2], status: "away" };
    const html = render(v);
    expect(html.match(/data-spot="wolna-\d+"/g)).toEqual(['data-spot="wolna-1"', 'data-spot="wolna-4"']);
    expect(html.match(/data-spot="osoba-/g)).toHaveLength(4);
    expect(text(html)).toContain("Wszyscy · 4");
    expect(html).not.toMatch(/<details[^>]*open/);
  });
  test("trwająca partia ma nicki z kolorem gracza", () => {
    expect(render(view(3, [table({ phase: "playing" })]))).toMatch(/background-color:#3b9eff[^>]*><\/span><span[^>]*>Osoba 1/);
  });
  test("30 osób i 12 stołów: wszystko na liście, a nowego stołu nie da się otworzyć", () => {
    const html = render(view(30, Array.from({ length: 12 }, (_, i) => table({ code: `ST${i}` })), { matches: 3 }));
    expect(html.match(/data-spot="osoba-/g)).toHaveLength(30);
    expect(html.match(/data-spot="stol-/g)).toHaveLength(12);
    expect(text(html)).toContain("Jest już 12 stołów");
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>(?:(?!<\/button>).)*Nowy stół/s);
  });
  test("partie na jednym telefonie nie zajmują limitu stołów, tak jak na serwerze", () => {
    const tables = Array.from({ length: 12 }, (_, i) => table({ code: `ST${i}`, ...(i < 2 && { phase: "playing", free: 0, phone: true }) }));
    expect(text(render(view(30, tables)))).not.toContain("Jest już 12 stołów");
  });
  test("„Kto z nas?” stoi na sali od dwóch osób, a trwająca zbiórka wchodzi nad stoły", () => {
    const place = (html: string) => html.indexOf('data-spot="kto-z-nas"');
    expect(place(render(view(1)))).toBe(-1);
    const idle = render(view(3, [table()]));
    expect(place(idle)).toBeGreaterThan(idle.indexOf('data-spot="stol-STOL"'));
    const html = render(view(3, [table()], { ktoZNas: game }));
    expect(html.match(/data-spot="kto-z-nas"/g)).toHaveLength(1);
    expect(place(html)).toBeLessThan(html.indexOf('data-spot="stol-STOL"'));
    expect(text(html)).toContain("Zaprasza Osoba 2 · 3 osoby w grze");
  });
  test("kto gra w „Kto z nas?”, nie stoi na scenie", () => {
    const v = view(3);
    v.people[1] = { ...v.people[1], status: "game" };
    expect(render(v).match(/data-spot="wolna-\d+"/g)).toEqual(['data-spot="wolna-1"', 'data-spot="wolna-3"']);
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

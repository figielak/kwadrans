import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { PARTY_IDLE_HOURS, PARTY_MAX_MEMBERS } from "@kwadrans/games";
import { afterEach, describe, expect, it } from "vitest";
import { openStats } from "./stats.ts";

// 35-04: impreza to dane w SQLite. Osobę rozpoznaje klucz urządzenia (w bazie tylko skrót), punkty wiszą na osobie, nie na kluczu.
const T = new Date(2026, 11, 31, 20, 0).getTime();
const HOUR = 3_600_000;

let dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
  dirs = [];
});
const file = () => {
  const dir = mkdtempSync(join(tmpdir(), "impreza-"));
  dirs.push(dir);
  return join(dir, "stats.db");
};
type Impreza = ReturnType<typeof openStats>["impreza"];
const free = () => false;

/** Impreza z podanymi osobami; pierwsza jest administratorem, klucz to „klucz-<nick>”. */
function setup(nicks: string[], path = ":memory:") {
  const { impreza } = openStats(path);
  const { party, code } = impreza.create({ nick: nicks[0], name: "Sylwester", key: `klucz-${nicks[0]}` }, free, T);
  const ids = [impreza.member(party, `klucz-${nicks[0]}`)!.id, ...nicks.slice(1).map((nick) => joined(impreza, party, nick))];
  return { impreza, party, code, ids };
}
function joined(impreza: Impreza, party: number, nick: string, key = `klucz-${nick}`, now = T): number {
  const answer = impreza.join(party, nick, key, now);
  if ("refusal" in answer) throw new Error(`Odmowa: ${answer.refusal}`);
  return answer.member;
}
const win = (first: number, ...rest: number[]) => [{ id: first, place: 1 }, ...rest.map((id) => ({ id, place: 2 }))];
const scores = (impreza: Impreza, party: number) => Object.fromEntries(impreza.standings(party).map((r) => [r.nick, r.points]));

describe("założenie i dołączanie", () => {
  it("założyciel jest administratorem, a impreza znajduje się po kodzie bez względu na wielkość liter", () => {
    const { impreza, party, code, ids } = setup(["Ala"]);
    expect(code).toMatch(/^[A-Z2-9]{4}$/);
    expect(impreza.find(code.toLowerCase())).toMatchObject({ id: party, code, name: "Sylwester", ended: false });
    expect(impreza.member(party, "klucz-Ala")).toEqual({ id: ids[0], nick: "Ala", admin: true });
    expect(impreza.find("????")).toBeNull();
  });
  it("kod omija zajęte kody pokoi", () => {
    const { impreza } = openStats(":memory:");
    const refused: string[] = [];
    const { code } = impreza.create({ nick: "Ala", name: "", key: "k" }, (c) => refused.length < 3 && refused.push(c) > 0, T);
    expect(refused).toHaveLength(3);
    expect(impreza.find(code)).not.toBeNull();
  });
  it("odmawia 31. osobie, ale kto już jest, wchodzi dalej", () => {
    const nicks = Array.from({ length: PARTY_MAX_MEMBERS }, (_, i) => `Osoba ${i}`);
    const { impreza, party, ids } = setup(nicks);
    expect(impreza.join(party, "Spóźniona", "k31", T)).toEqual({ refusal: "full" });
    expect(joined(impreza, party, "Osoba 5")).toBe(ids[5]);
  });
  it("nick jest jeden bez względu na wielkość liter i polskie znaki", () => {
    const { impreza, party } = setup(["Ala", "Łukasz"]);
    expect(impreza.join(party, "ala", "inny", T)).toEqual({ refusal: "nick" });
    expect(impreza.join(party, "lukasz", "inny", T)).toEqual({ refusal: "nick" });
  });
  it("ten sam klucz to ta sama osoba z nickiem z pierwszego dołączenia", () => {
    const { impreza, party, ids } = setup(["Ala", "Ola"]);
    expect(joined(impreza, party, "Nowa Ola", "klucz-Ola")).toBe(ids[1]);
    expect(impreza.members(party).map((m) => m.nick)).toEqual(["Ala", "Ola"]);
  });
  it("w bazie nie ma jawnego klucza, a klucz jednej imprezy nie działa w drugiej", () => {
    const path = file();
    const { impreza, party } = setup(["Ala"], path);
    const other = impreza.create({ nick: "Ola", name: "", key: "klucz-Ola" }, free, T);
    expect(impreza.member(other.party, "klucz-Ala")).toBeNull();
    expect(impreza.member(party, "klucz-Ola")).toBeNull();
    const db = new DatabaseSync(path);
    expect(JSON.stringify(db.prepare("SELECT * FROM party_members").all())).not.toContain("klucz-");
    db.close();
  });
});

describe("wyniki", () => {
  it("dodaje punkty i ogranicza powtórki", () => {
    const { impreza, party, ids: [ala, ola] } = setup(["Ala", "Ola"]);
    for (let i = 0; i < 3; i++) expect(impreza.record(party, { gameId: "kapsle", rows: win(ala, ola), seconds: 60 }, T + i)).toBe(true);
    expect(scores(impreza, party)).toEqual({ Ala: 9, Ola: 3 });
  });
  it("nie zapisuje partii jednej osoby, partii po końcu ani osoby spoza imprezy", () => {
    const { impreza, party, ids: [ala, ola] } = setup(["Ala", "Ola"]);
    expect(impreza.record(party, { gameId: "kapsle", rows: win(ala), seconds: 1 }, T)).toBe(false);
    expect(impreza.record(party, { gameId: "kapsle", rows: win(ala, 999), seconds: 1 }, T)).toBe(false);
    impreza.end(party, T);
    expect(impreza.record(party, { gameId: "kapsle", rows: win(ala, ola), seconds: 1 }, T)).toBe(false);
    expect(scores(impreza, party)).toEqual({ Ala: 0, Ola: 0 });
  });
  it("błąd w połowie zapisu nie zostawia połowy wyniku", () => {
    const path = file();
    const { impreza, party, ids: [ala, ola] } = setup(["Ala", "Ola"], path);
    const db = new DatabaseSync(path);
    db.exec("CREATE TRIGGER psuj BEFORE INSERT ON party_points WHEN NEW.place = 2 BEGIN SELECT RAISE(ABORT, 'psuj'); END");
    expect(() => impreza.record(party, { gameId: "kapsle", rows: win(ala, ola), seconds: 1 }, T)).toThrow();
    expect(db.prepare("SELECT COUNT(*) AS n FROM party_results").get()).toEqual({ n: 0 });
    db.exec("DROP TRIGGER psuj");
    db.close();
    expect(impreza.record(party, { gameId: "kapsle", rows: win(ala, ola), seconds: 1 }, T)).toBe(true);
    expect(scores(impreza, party)).toEqual({ Ala: 4, Ola: 1 });
  });
  it("po ponownym otwarciu bazy zostają osoby, punkty i licznik powtórek", () => {
    const path = file();
    const { impreza, party, code, ids: [ala, ola] } = setup(["Ala", "Ola"], path);
    for (let i = 0; i < 2; i++) impreza.record(party, { gameId: "stoper", rows: win(ala, ola), seconds: 60 }, T);
    const again = openStats(path).impreza;
    expect(again.find(code)?.id).toBe(party);
    expect(again.member(party, "klucz-Ola")?.id).toBe(ola);
    again.record(party, { gameId: "refleks", rows: win(ala, ola), seconds: 60 }, T);
    expect(scores(again, party)).toEqual({ Ala: 9, Ola: 3 });
  });
  it("ostatnie wyniki są od najnowszego", () => {
    const { impreza, party, ids: [ala, ola] } = setup(["Ala", "Ola"]);
    impreza.record(party, { gameId: "kapsle", rows: win(ala, ola), seconds: 60 }, T);
    impreza.record(party, { gameId: "statki", rows: win(ola, ala), seconds: 60 }, T);
    expect(impreza.last(party, 5, T + 90_000)).toMatchObject([
      { gameId: "statki", agoMs: 90_000, players: [{ nick: "Ola", place: 1, points: 4 }, { nick: "Ala", place: 2, points: 1 }] },
      { gameId: "kapsle", agoMs: 90_000, players: [{ nick: "Ala", place: 1, points: 4 }, { nick: "Ola", place: 2, points: 1 }] },
    ]);
    expect(impreza.last(party, 1, T)).toHaveLength(1);
  });
  it("tabela TV zna miejsca sprzed ostatniej partii", () => {
    const { impreza, party, ids: [ala, ola, kuba] } = setup(["Ala", "Ola", "Kuba"]);
    const places = () => impreza.tvStandings(party).map(({ nick, place, was }) => [nick, place, was]);
    expect(places()).toEqual([["Ala", 1, 1], ["Ola", 1, 1], ["Kuba", 1, 1]]);
    impreza.record(party, { gameId: "kapsle", rows: win(ala, ola), seconds: 60 }, T);
    impreza.record(party, { gameId: "statki", rows: win(kuba, ola), seconds: 60 }, T);
    expect(places()).toEqual([["Ala", 1, 1], ["Kuba", 1, 3], ["Ola", 3, 2]]);
  });
  it("podsumowanie liczy partie, czas i najczęstszego współgracza", () => {
    const { impreza, party, ids: [ala, ola, kuba] } = setup(["Ala", "Ola", "Kuba"]);
    impreza.record(party, { gameId: "kapsle", rows: win(ala, ola), seconds: 60 }, T);
    impreza.record(party, { gameId: "statki", rows: win(ala, ola), seconds: 90 }, T);
    impreza.record(party, { gameId: "minigolf", rows: win(kuba, ala), seconds: 30 }, T);
    expect(impreza.summary(party, ala)).toMatchObject({ name: "Sylwester", me: ala, matches: 3, seconds: 180, buddy: { nick: "Ola", matches: 2 } });
    expect(impreza.summary(party, null)).toMatchObject({ me: null, buddy: null });
  });
});

describe("administrator", () => {
  it("zwolniony nick przejmuje następne urządzenie razem z punktami, ale bez roli", () => {
    const { impreza, party, ids: [ala, ola] } = setup(["Ala", "Ola"]);
    impreza.record(party, { gameId: "kapsle", rows: win(ola, ala), seconds: 60 }, T);
    expect(impreza.admin(party, ala, { type: "grant", member: ola }, T)).toBeNull();
    expect(impreza.admin(party, ala, { type: "release", member: ola }, T)).toBeNull();
    expect(impreza.member(party, "klucz-Ola")).toBeNull();
    expect(joined(impreza, party, "ola", "nowy telefon")).toBe(ola);
    expect(impreza.member(party, "nowy telefon")).toEqual({ id: ola, nick: "Ola", admin: false });
    expect(scores(impreza, party)).toEqual({ Ola: 4, Ala: 1 });
  });
  it("usunięta osoba znika z listy i tabeli, zwalnia miejsce, a po powrocie ma swoje punkty", () => {
    const { impreza, party, ids: [ala, ola] } = setup(["Ala", "Ola"]);
    impreza.record(party, { gameId: "kapsle", rows: win(ola, ala), seconds: 60 }, T);
    expect(impreza.admin(party, ala, { type: "remove", member: ola }, T)).toBeNull();
    expect(impreza.members(party).map((m) => m.nick)).toEqual(["Ala"]);
    expect(impreza.member(party, "klucz-Ola")).toBeNull();
    expect(scores(impreza, party)).toEqual({ Ala: 1 });
    expect(joined(impreza, party, "Ola")).toBe(ola);
    expect(scores(impreza, party)).toEqual({ Ola: 4, Ala: 1 });
  });
  it("gość i nieznana osoba dostają odmowę", () => {
    const { impreza, party, ids: [ala, ola] } = setup(["Ala", "Ola"]);
    expect(impreza.admin(party, ola, { type: "remove", member: ala }, T)).toBe("forbidden");
    expect(impreza.admin(party, ola, { type: "end" }, T)).toBe("forbidden");
    expect(impreza.admin(party, ala, { type: "grant", member: 999 }, T)).toBe("unknown");
  });
  it("ostatni administrator nie zdejmie z siebie roli, z drugim już może", () => {
    const { impreza, party, ids: [ala, ola] } = setup(["Ala", "Ola"]);
    expect(impreza.admin(party, ala, { type: "remove", member: ala }, T)).toBe("lastAdmin");
    expect(impreza.admin(party, ala, { type: "release", member: ala }, T)).toBe("lastAdmin");
    impreza.admin(party, ala, { type: "grant", member: ola }, T);
    expect(impreza.admin(party, ala, { type: "release", member: ala }, T)).toBeNull();
  });
});

describe("koniec", () => {
  it("po końcu nie da się dołączyć ani rządzić, a wyniki zostają", () => {
    const { impreza, party, code, ids: [ala, ola] } = setup(["Ala", "Ola"]);
    impreza.record(party, { gameId: "kapsle", rows: win(ala, ola), seconds: 60 }, T);
    expect(impreza.admin(party, ala, { type: "end" }, T)).toBeNull();
    expect(impreza.find(code)?.ended).toBe(true);
    expect(impreza.join(party, "Kuba", "k", T)).toEqual({ refusal: "ended" });
    expect(impreza.admin(party, ala, { type: "grant", member: ola }, T)).toBe("ended");
    expect(impreza.summary(party, ola).standings[0]).toMatchObject({ nick: "Ala", points: 4 });
  });
  it("sama kończy się po 12 godzinach bez dołączenia i wyniku, chyba że działa stół", () => {
    const { impreza, party, code, ids: [ala, ola] } = setup(["Ala", "Ola"]);
    const idle = PARTY_IDLE_HOURS * HOUR;
    impreza.record(party, { gameId: "kapsle", rows: win(ala, ola), seconds: 60 }, T + HOUR);
    expect(impreza.endStale(new Set(), T + idle)).toEqual([]);
    expect(impreza.endStale(new Set([party]), T + HOUR + idle)).toEqual([]);
    joined(impreza, party, "Kuba", "k", T + 2 * HOUR);
    expect(impreza.endStale(new Set(), T + HOUR + idle)).toEqual([]);
    expect(impreza.endStale(new Set(), T + 2 * HOUR + idle)).toEqual([party]);
    expect(impreza.find(code)?.ended).toBe(true);
    expect(impreza.endStale(new Set(), T + 9 * idle)).toEqual([]);
  });
});

it("Tajna misja przeżywa restart z zadaniem i prośbą, zwolnienie nicku odcina nowy telefon od sekretów", () => {
  const path = file();
  const { impreza, party } = setup(["Ala", "Ola", "Kuba", "Jan", "Iga"], path);
  const [host, witness, ...rest] = impreza.members(party);
  const game = impreza.missions;
  game.act(party, host, { type: "open" }, T);
  const { id } = game.view(party, host)!;
  for (const me of [witness, ...rest]) game.act(party, me, { type: "join", id }, T);
  game.act(party, host, { type: "start", id }, T);
  game.act(party, host, { type: "report", id, mission: 0, witness: witness.id }, T);
  const before = game.view(party, witness)!;
  expect(before.asks).toHaveLength(1);
  const restored = openStats(path).impreza;
  expect(restored.missions.view(party, witness)).toEqual(before);
  expect(restored.admin(party, host.id, { type: "release", member: witness.id }, T)).toBeNull();
  joined(restored, party, witness.nick, "inny-telefon");
  const other = restored.member(party, "inny-telefon")!;
  expect(restored.missions.view(party, other)).toMatchObject({ mission: null, asks: [], joined: false });
  expect(restored.missions.view(party, host)?.past[0].lost).toBe(true);
});

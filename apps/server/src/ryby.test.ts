import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { ROOM_CODE_ALPHABET, type RybyAction, type RybyEvent } from "@kwadrans/games";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openStats } from "./stats.ts";

// 27-06: postęp w „Na ryby”. Profil rozpoznaje losowy klucz (w bazie tylko skrót), ryby to osobne wiersze,
// a zapis i ryba powstają w jednej transakcji.
const T = new Date(2026, 11, 22, 20, 0).getTime();

let dir: string;
let path: string;
let open: DatabaseSync[] = [];
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "ryby-"));
  path = join(dir, "stats.db");
});
afterEach(() => {
  for (const db of open) db.close();
  open = [];
  rmSync(dir, { recursive: true, force: true });
});

type Ryby = ReturnType<typeof openStats>["ryby"];
/** Drugie połączenie z tym samym plikiem, do zaglądania i psucia. */
const raw = () => {
  const db = new DatabaseSync(path);
  open.push(db);
  return db;
};
const rows = (table: string) => raw().prepare(`SELECT * FROM ${table}`).all();
const saveOf = (id: number) => JSON.parse((raw().prepare("SELECT save FROM ryby_profiles WHERE id = ?").get(id) as { save: string }).save);
const setSave = (id: number, save: unknown) => raw().prepare("UPDATE ryby_profiles SET save = ? WHERE id = ?").run(JSON.stringify(save), id);

function ok(ryby: Ryby, id: number, action: RybyAction, now = T): RybyEvent[] {
  const result = ryby.act(id, action, now);
  if ("refusal" in result) throw new Error(`Odmowa: ${result.refusal}`);
  return result.events;
}
/** Profil gracza, który ma już naukę za sobą. */
function veteran(ryby: Ryby, nick = "Ala") {
  const { id, key } = ryby.create(nick, T);
  setSave(id, { ...saveOf(id), hauls: 1 });
  return { id, key };
}
/** Wyciąga małą rybę bez szarpnięć: plan szarpnięć znika z zapisu, więc wystarczy trzymać i raz puścić. */
function land(ryby: Ryby, id: number, now = T) {
  if (!ryby.state(id).save.trip) ok(ryby, id, { type: "startTrip", water: "staw" }, now);
  ok(ryby, id, { type: "pick", size: "small" }, now);
  const save = saveOf(id);
  for (const fish of save.trip.shadows) fish.jerks = [];
  setSave(id, save);
  const { hooked } = save.trip;
  // 0,75 × 0,32 na tick od 30: trzymanie przez 200 ticków zostaje poniżej 100, krótkie puszczenie zbija napięcie.
  const action: RybyAction = { type: "finish", haul: hooked.id, ticks: [0, 200, 225, 425, 450] };
  const events = ok(ryby, id, action, now + 60_000);
  const caught = events.find((e) => e.type === "caught");
  if (!caught) throw new Error(`Ryba uciekła: ${JSON.stringify(events)}`);
  return { action, events, caught };
}
/** Cena ryby razem z premiami. */
const paidFor = ({ coins, bonuses = [] }: Extract<RybyEvent, { type: "caught" }>) => bonuses.reduce((sum, b) => sum + b.coins, coins);

describe("profil", () => {
  it("nowy profil ma pusty zapis i album, a rozpoznaje go tylko jego klucz", () => {
    const { ryby } = openStats(path);
    const { id, key } = ryby.create("Ala", T);
    expect(ryby.find(key, T)).toBe(id);
    expect(ryby.find("zły klucz", T)).toBeNull();
    expect(ryby.state(id)).toMatchObject({ save: { coins: 0, trip: null }, album: [] });
    const other = ryby.create("Ala", T);
    expect(other.id).not.toBe(id);
    expect(other.key).not.toBe(key);
  });

  it("baza nie zna klucza, tylko jego skrót", () => {
    const { ryby } = openStats(path);
    const { key } = ryby.create("Ala", T);
    expect(key.length).toBeGreaterThanOrEqual(32);
    expect(JSON.stringify([rows("ryby_keys"), rows("ryby_profiles")])).not.toContain(key);
  });

  it("kod ma 6 znaków z alfabetu pokoi i dodaje drugie urządzenie do tego samego profilu", () => {
    const { ryby } = openStats(path);
    const { id, key } = ryby.create("Ala", T);
    const code = ryby.code(id);
    expect(code).toHaveLength(6);
    expect([...code].every((c) => ROOM_CODE_ALPHABET.includes(c))).toBe(true);
    const second = ryby.link(` ${code.slice(0, 3).toLowerCase()}-${code.slice(3)} `, T);
    expect(second?.id).toBe(id);
    expect(second?.key).not.toBe(key);
    expect([ryby.find(key, T), ryby.find(second?.key ?? "", T)]).toEqual([id, id]);
    // Kod jest stały: działa też kolejny raz.
    expect(ryby.link(code, T)?.id).toBe(id);
  });

  it("nowy kod unieważnia stary, a urządzenia zostają", () => {
    const { ryby } = openStats(path);
    const { id, key } = ryby.create("Ala", T);
    const old = ryby.code(id);
    const fresh = ryby.renewCode(id);
    expect(fresh).not.toBe(old);
    expect([ryby.code(id), ryby.link(old, T), ryby.link(fresh, T)?.id, ryby.find(key, T)]).toEqual([fresh, null, id, id]);
    for (const wrong of ["", "ABCD", "0".repeat(6)]) expect(ryby.link(wrong, T)).toBeNull();
  });
});

describe("odłączanie urządzeń", () => {
  it("odłączone urządzenie traci dostęp, a profil i drugie urządzenie zostają", () => {
    const { ryby } = openStats(path);
    const { id, key } = ryby.create("Ala", T);
    const second = ryby.link(ryby.code(id), T)?.key ?? "";
    ryby.forget(key);
    expect([ryby.find(key, T), ryby.find(second, T)]).toEqual([null, id]);
    expect(ryby.link(ryby.code(id), T)?.id).toBe(id);
  });

  it("wylogowanie pozostałych zostawia tylko to urządzenie i zmienia kod, a cudzych profili nie rusza", () => {
    const { ryby } = openStats(path);
    const { id, key } = ryby.create("Ala", T);
    const ola = ryby.create("Ola", T);
    const old = ryby.code(id);
    const second = ryby.link(old, T)?.key ?? "";
    const code = ryby.forgetOthers(id, key);
    expect([ryby.find(key, T), ryby.find(second, T), ryby.link(old, T)]).toEqual([id, null, null]);
    expect(ryby.link(code, T)?.id).toBe(id);
    expect(ryby.find(ola.key, T)).toBe(ola.id);
  });
});

describe("łowienie", () => {
  it("złowiona ryba to monety i jeden wiersz z łowiskiem, czasem, łowcą i właścicielem", () => {
    const { ryby } = openStats(path);
    const { id } = ryby.create("Ala", T);
    const { caught } = land(ryby, id);
    expect(rows("ryby_fish")).toMatchObject([{ species: caught.species, mm: caught.mm, water: "staw", caught_at: T + 60_000, catcher: id, owner: id }]);
    expect(ryby.state(id).save.coins).toBe(paidFor(caught));
  });

  it("powtórzony wynik oddaje pierwszą odpowiedź bez drugiej ryby i drugich monet", () => {
    const { ryby } = openStats(path);
    const { id } = ryby.create("Ala", T);
    const { action, events, caught } = land(ryby, id);
    expect(ok(ryby, id, action, T + 90_000)).toEqual(events);
    expect(rows("ryby_fish")).toHaveLength(1);
    expect(ryby.state(id).save.coins).toBe(paidFor(caught));
  });

  it("premię za nowy gatunek liczy album tego gracza w bazie", () => {
    const { ryby } = openStats(path);
    const insert = raw().prepare("INSERT INTO ryby_fish (species, mm, water, caught_at, catcher, owner) VALUES ('ploc', 350, 'staw', ?, ?, ?)");
    const [ala, ola] = [veteran(ryby).id, veteran(ryby, "Ola").id];
    insert.run(T, ola, ola);
    expect(land(ryby, ala).caught.bonuses?.[0].kind).toBe("species");
    expect(land(ryby, ola).caught.bonuses).toBeUndefined();
  });

  it("strata i odmowa nie tworzą ryby, a odmowa nie zmienia zapisu", () => {
    const { ryby } = openStats(path);
    const { id } = veteran(ryby);
    ok(ryby, id, { type: "startTrip", water: "staw" });
    const before = saveOf(id);
    expect(ryby.act(id, { type: "buy", item: "rod", level: 2 }, T)).toEqual({ refusal: "phase" });
    expect(saveOf(id)).toEqual(before);
    ok(ryby, id, { type: "pick", size: "big" });
    expect(ok(ryby, id, { type: "finish", haul: 2, ticks: [] })).toEqual([{ type: "lost", reason: "slack" }]);
    expect(rows("ryby_fish")).toEqual([]);
  });

  it("album liczy sztuki, najdłuższą i pierwszą datę każdego gatunku, osobno dla każdego gracza", () => {
    const { ryby } = openStats(path);
    const [ala, ola] = [ryby.create("Ala", T).id, ryby.create("Ola", T).id];
    const insert = raw().prepare("INSERT INTO ryby_fish (species, mm, water, caught_at, catcher, owner) VALUES (?, ?, 'staw', ?, ?, ?)");
    insert.run("lin", 300, T, ala, ala);
    insert.run("lin", 510, T + 5, ala, ala);
    insert.run("lin", 400, T + 9, ala, ala);
    insert.run("karp", 900, T + 7, ala, ala);
    insert.run("ploc", 200, T, ola, ola);
    expect(ryby.state(ala).album).toEqual([
      { species: "lin", count: 3, mm: 510, firstAt: T },
      { species: "karp", count: 1, mm: 900, firstAt: T + 7 },
    ]);
    expect(ryby.state(ola).album.map((a) => a.species)).toEqual(["ploc"]);
  });

  it("echosonda porównuje cienie z albumem gracza", () => {
    const { ryby } = openStats(path);
    const { id } = veteran(ryby);
    setSave(id, { ...saveOf(id), gear: { rod: 1, float: 1, boat: 1, sonar: 2 } });
    ok(ryby, id, { type: "startTrip", water: "staw" });
    const unseen = () => ryby.state(id).save.trip?.shadows.map((s) => s.unseen);
    expect(unseen()).toEqual([true, true, true]);
    raw().prepare("INSERT INTO ryby_fish (species, mm, water, caught_at, catcher, owner) VALUES ('ploc', 200, 'staw', ?, ?, ?)").run(T, id, id);
    expect(unseen()).toEqual([false, true, true]);
  });
});

describe("trwałość", () => {
  it("po ponownym otwarciu pliku zostaje wszystko, także ryba na haczyku", () => {
    const first = openStats(path).ryby;
    const { id, key } = veteran(first);
    land(first, id);
    ok(first, id, { type: "pick", size: "medium" });
    const [state, code] = [first.state(id), first.code(id)];
    const again = openStats(path).ryby;
    expect(again.find(key, T)).toBe(id);
    expect(again.state(id)).toEqual(state);
    expect(again.code(id)).toBe(code);
    expect(state.save.trip?.hooked).not.toBeNull();
  });

  it("zapis starej wersji zachowuje monety, sprzęt i ryby, a traci tylko wyprawę", () => {
    const { ryby } = openStats(path);
    const { id } = ryby.create("Ala", T);
    land(ryby, id);
    setSave(id, { version: 0, coins: 5000, gear: { rod: 2, float: 1, boat: 1 }, hauls: 1, trip: { old: true } });
    expect(ryby.state(id)).toMatchObject({ save: { coins: 5000, gear: { rod: 2, float: 1, boat: 1, sonar: 1 }, trip: null }, album: [{ count: 1 }] });
    expect(ok(ryby, id, { type: "buy", item: "float", level: 2 })).toEqual([{ type: "bought", item: "float", level: 2 }]);
    expect(saveOf(id)).toMatchObject({ version: 2, gear: { rod: 2, float: 2 } });
  });

  it("błąd w połowie nie zmienia niczego, a po nim ten sam wynik przechodzi", () => {
    const { ryby } = openStats(path);
    const { id } = ryby.create("Ala", T);
    const db = raw();
    db.exec("CREATE TRIGGER broken BEFORE INSERT ON ryby_fish BEGIN SELECT RAISE(ABORT, 'awaria'); END");
    expect(() => land(ryby, id)).toThrow("awaria");
    const save = saveOf(id);
    expect(save).toMatchObject({ coins: 0, last: null, trip: { hooked: { id: 1 }, casts: 0 } });
    expect(rows("ryby_fish")).toEqual([]);
    db.exec("DROP TRIGGER broken");
    expect(ok(ryby, id, { type: "finish", haul: 1, ticks: [0, 200, 225, 425, 450] }, T + 60_000)[0].type).toBe("caught");
    expect(rows("ryby_fish")).toHaveLength(1);
  });

  it("zepsuty zapis rzuca i nie zostaje nadpisany", () => {
    const { ryby } = openStats(path);
    const { id } = ryby.create("Ala", T);
    setSave(id, { version: 0, coins: null });
    expect(() => ryby.act(id, { type: "startTrip", water: "staw" }, T)).toThrow();
    expect(saveOf(id)).toEqual({ version: 0, coins: null });
  });

  it("tabele nie ruszają wersji bazy", () => {
    openStats(path);
    expect(raw().prepare("PRAGMA user_version").get()).toEqual({ user_version: 3 });
  });
});

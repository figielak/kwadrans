import { createHash, randomBytes, randomInt } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import {
  newRybySave, readRybySave, ROOM_CODE_ALPHABET, rybyAct, type RybyAction, type RybyAlbumEntry, type RybyEvent, type RybyPlayerState, rybyPublicSave, type RybyRefusal,
} from "@kwadrans/games";
import { openContest } from "./rybyZawody.ts";

/** Krótki, bo przepisuje się go z ekranu; przed zgadywaniem chroni limit błędnych prób w `rybyApi.ts`. */
const CODE_LENGTH = 6;

/** Losowość ryb z systemu, a nie z ziarna 32-bitowego, które dałoby się odgadnąć z kilku rzutów. */
const rng = () => randomInt(2 ** 32) / 2 ** 32;
const hash = (key: string) => createHash("sha256").update(key).digest("hex");
const randomCode = () => Array.from({ length: CODE_LENGTH }, () => ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)]).join("");

/**
 * Postęp w „Na ryby”. Właścicielem jest losowy klucz urządzenia (tu tylko jego skrót), nick to etykieta.
 * Kod przenosin działa jak hasło: nie trafia do logów ani adresów.
 */
export function openRyby(db: DatabaseSync, transaction: (fn: () => void) => void) {
  db.exec(`CREATE TABLE IF NOT EXISTS ryby_profiles (
    id INTEGER PRIMARY KEY, nick TEXT NOT NULL, code TEXT NOT NULL UNIQUE, save TEXT NOT NULL, created INTEGER NOT NULL, seen INTEGER NOT NULL)`);
  db.exec("CREATE TABLE IF NOT EXISTS ryby_keys (hash TEXT PRIMARY KEY, profile INTEGER NOT NULL, created INTEGER NOT NULL)");
  // Każda ryba osobno: `catcher` nigdy się nie zmienia, `owner` zmieni się przy wymianie (faza 33).
  db.exec(`CREATE TABLE IF NOT EXISTS ryby_fish (
    id INTEGER PRIMARY KEY, species TEXT NOT NULL, mm INTEGER NOT NULL, water TEXT NOT NULL, caught_at INTEGER NOT NULL,
    catcher INTEGER NOT NULL, owner INTEGER NOT NULL)`);
  db.exec("CREATE INDEX IF NOT EXISTS ryby_fish_owner ON ryby_fish (owner, species)");
  db.exec("CREATE INDEX IF NOT EXISTS ryby_fish_species ON ryby_fish (species, mm)");

  const insertProfile = db.prepare("INSERT INTO ryby_profiles (nick, code, save, created, seen) VALUES (?1, ?2, ?3, ?4, ?4)");
  const insertKey = db.prepare("INSERT INTO ryby_keys VALUES (?, ?, ?)");
  const selectKey = db.prepare("SELECT profile FROM ryby_keys WHERE hash = ?");
  const touch = db.prepare("UPDATE ryby_profiles SET seen = ? WHERE id = ?");
  const selectProfile = db.prepare("SELECT nick, code, save FROM ryby_profiles WHERE id = ?");
  const selectCode = db.prepare("SELECT id FROM ryby_profiles WHERE code = ?");
  const updateCode = db.prepare("UPDATE ryby_profiles SET code = ? WHERE id = ?");
  const updateNick = db.prepare("UPDATE ryby_profiles SET nick = ? WHERE id = ?");
  const deleteKey = db.prepare("DELETE FROM ryby_keys WHERE hash = ?");
  const deleteOthers = db.prepare("DELETE FROM ryby_keys WHERE profile = ? AND hash != ?");
  const updateSave = db.prepare("UPDATE ryby_profiles SET save = ? WHERE id = ?");
  const insertFish = db.prepare("INSERT INTO ryby_fish (species, mm, water, caught_at, catcher, owner) VALUES (?1, ?2, ?3, ?4, ?5, ?5)");
  const selectAlbum = db.prepare("SELECT species, COUNT(*) AS count, MAX(mm) AS mm, MIN(caught_at) AS firstAt FROM ryby_fish WHERE owner = ? GROUP BY species ORDER BY firstAt, MIN(id)");

  const profile = (id: number) => {
    const row = selectProfile.get(id) as { nick: string; code: string; save: string } | undefined;
    if (!row) throw new Error(`Brak profilu Na ryby: ${id}`);
    return row;
  };
  const albumOf = (id: number) => selectAlbum.all(id) as RybyAlbumEntry[];
  const loadSave = (id: number) => readRybySave(JSON.parse(profile(id).save));
  const newCode = () => {
    let code = randomCode();
    while (selectCode.get(code)) code = randomCode();
    return code;
  };
  const renewCode = (id: number) => {
    const code = newCode();
    updateCode.run(code, id);
    return code;
  };
  const addKey = (id: number, now: number) => {
    const key = randomBytes(32).toString("base64url");
    insertKey.run(hash(key), id, now);
    return key;
  };

  return {
    /** Nowy profil. `key` widzi tylko urządzenie gracza; w bazie zostaje skrót. */
    create(nick: string, now = Date.now()): { id: number; key: string } {
      let id = 0;
      let key = "";
      transaction(() => {
        id = Number(insertProfile.run(nick, newCode(), JSON.stringify(newRybySave()), now).lastInsertRowid);
        key = addKey(id, now);
      });
      return { id, key };
    },

    /** Profil urządzenia z tym kluczem albo null. */
    find(key: string, now = Date.now()): number | null {
      const row = selectKey.get(hash(key)) as { profile: number } | undefined;
      if (!row) return null;
      touch.run(now, row.profile);
      return row.profile;
    },

    /** Dopisuje nowe urządzenie do profilu z tym kodem; wielkość liter, spacje i myślniki nie mają znaczenia. */
    link(code: string, now = Date.now()): { id: number; key: string } | null {
      const row = selectCode.get(code.toUpperCase().replace(/[\s-]/g, "")) as { id: number } | undefined;
      return row ? { id: row.id, key: addKey(row.id, now) } : null;
    },

    code: (id: number) => profile(id).code,

    /** Stary kod przestaje działać, dopisane urządzenia zostają. */
    renewCode,

    rename(id: number, nick: string) {
      updateNick.run(nick, id);
    },

    /** Odłącza jedno urządzenie; profil zostaje pod swoim kodem. */
    forget(key: string) {
      deleteKey.run(hash(key));
    },

    /** Zostawia tylko urządzenie z tym kluczem i zmienia kod, bo odłączone mogło widzieć stary. */
    forgetOthers(id: number, key: string): string {
      let code = "";
      transaction(() => {
        deleteOthers.run(id, hash(key));
        code = renewCode(id);
      });
      return code;
    },

    state(id: number): RybyPlayerState {
      const album = albumOf(id);
      return { nick: profile(id).nick, save: rybyPublicSave(loadSave(id), new Set(album.map((entry) => entry.species))), album };
    },

    contest: openContest(db, transaction, rng),

    /** Jedna akcja gracza: zapis i złowiona ryba powstają razem albo wcale. */
    act(id: number, action: RybyAction, now = Date.now()): { events: RybyEvent[] } | { refusal: RybyRefusal } {
      let answer: { events: RybyEvent[] } | { refusal: RybyRefusal } = { events: [] };
      transaction(() => {
        const before = loadSave(id);
        const result = rybyAct(before, action, rng, now, new Map(action.type === "finish" ? albumOf(id).map((entry) => [entry.species, entry.mm]) : []));
        if ("refusal" in result) {
          answer = { refusal: result.refusal };
          return;
        }
        answer = { events: result.events };
        // Powtórzony wynik oddaje ten sam zapis i stare zdarzenia: ryba już jest w bazie.
        if (result.save === before) return;
        updateSave.run(JSON.stringify(result.save), id);
        for (const event of result.events) if (event.type === "caught" && before.trip) insertFish.run(event.species, event.mm, before.trip.water, now, id);
      });
      return answer;
    },
  };
}

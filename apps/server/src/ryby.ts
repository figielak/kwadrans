import { createHash, randomBytes, randomInt } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import {
  newRybySave, readRybySave, ROOM_CODE_ALPHABET, rybyAct, type RybyAction, type RybyAlbumEntry, type RybyBeatenRecord, type RybyEvent, type RybyPlayerState, rybyPublicSave, type RybyRecordsView, type RybyRefusal, type RybySpeciesId, type RybyTileView,
} from "@kwadrans/games";
import { visible } from "./hidden.ts";
import { openContest } from "./rybyZawody.ts";

/** Krótki, bo przepisuje się go z ekranu; przed zgadywaniem chroni limit błędnych prób w `rybyApi.ts`. */
const CODE_LENGTH = 6;

/** Tyle ostatnich wiadomości widać w porcie. */
const NEWS = 10;

type ActAnswer = { events: RybyEvent[]; record?: RybyBeatenRecord } | { refusal: RybyRefusal };
type RecordRow = { species: RybySpeciesId; mm: number; profile: number; nick: string };
type NewsRow = { id: number; species: RybySpeciesId; mm: number; previous: number; winner: number; winnerNick: string; loser: number; loserNick: string; at: number; unread: number };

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

  // `haul`: numer holu zwycięzcy, po którym powtórzony wynik odnajduje swój rekord.
  db.exec(`CREATE TABLE IF NOT EXISTS ryby_news (
    id INTEGER PRIMARY KEY, species TEXT NOT NULL, mm INTEGER NOT NULL, previous INTEGER NOT NULL,
    winner INTEGER NOT NULL, haul INTEGER NOT NULL, loser INTEGER NOT NULL, at INTEGER NOT NULL)`);
  // `news_seen`: numer ostatniej przeczytanej wiadomości.
  if (!(db.prepare("PRAGMA table_info(ryby_profiles)").all() as { name: string }[]).some(({ name }) => name === "news_seen")) {
    db.exec("ALTER TABLE ryby_profiles ADD COLUMN news_seen INTEGER NOT NULL DEFAULT 0");
  }

  // Wiadomości sprzed założenia karty są od razu przeczytane.
  const insertProfile = db.prepare("INSERT INTO ryby_profiles (nick, code, save, created, seen, news_seen) VALUES (?1, ?2, ?3, ?4, ?4, (SELECT COALESCE(MAX(id), 0) FROM ryby_news))");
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
  const selectRecord = db.prepare(`SELECT f.catcher, f.mm FROM ryby_fish f JOIN ryby_profiles p ON p.id = f.catcher WHERE f.species = ? AND ${visible("nick_key(p.nick)")} ORDER BY f.mm DESC, f.id LIMIT 1`);
  const selectRecords = db.prepare(`
    SELECT f.species, f.mm, f.catcher AS profile, p.nick
    FROM (SELECT x.species, x.mm, x.catcher, ROW_NUMBER() OVER (PARTITION BY x.species ORDER BY x.mm DESC, x.id) AS n
      FROM ryby_fish x JOIN ryby_profiles p ON p.id = x.catcher WHERE ${visible("nick_key(p.nick)")}) f
    JOIN ryby_profiles p ON p.id = f.catcher WHERE f.n = 1`);
  const insertNews = db.prepare("INSERT INTO ryby_news (species, mm, previous, winner, haul, loser, at) VALUES (?, ?, ?, ?, ?, ?, ?)");
  const selectBeaten = db.prepare("SELECT p.nick, n.previous AS mm FROM ryby_news n JOIN ryby_profiles p ON p.id = n.loser WHERE n.winner = ? AND n.haul = ?");
  const selectNews = db.prepare(`
    SELECT n.id, n.species, n.mm, n.previous, n.winner, w.nick AS winnerNick, n.loser, l.nick AS loserNick, n.at, n.id > me.news_seen AND n.winner != me.id AS unread
    FROM ryby_news n JOIN ryby_profiles w ON w.id = n.winner JOIN ryby_profiles l ON l.id = n.loser JOIN ryby_profiles me ON me.id = ?
    WHERE ${visible("nick_key(w.nick)")} AND ${visible("nick_key(l.nick)")}
    ORDER BY n.id DESC LIMIT ${NEWS}`);
  const selectLost = db.prepare(`SELECT 1 FROM ryby_news n JOIN ryby_profiles p ON p.id = n.loser JOIN ryby_profiles w ON w.id = n.winner
    WHERE p.id = ? AND n.id > p.news_seen AND ${visible("nick_key(w.nick)")} LIMIT 1`);
  // Nie dalej niż istniejące wiadomości: za duży numer ukryłby przyszłe.
  const updateSeen = db.prepare("UPDATE ryby_profiles SET news_seen = MAX(news_seen, MIN(?, (SELECT COALESCE(MAX(id), 0) FROM ryby_news))) WHERE id = ?");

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

  const contest = openContest(db, transaction, rng);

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

    /** Jak `find`, ale niczego nie zapisuje. */
    peek: (key: string): number | null => (selectKey.get(hash(key)) as { profile: number } | undefined)?.profile ?? null,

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

    contest,

    /** Rekord każdego złowionego gatunku. `profile` nie wychodzi na zewnątrz. */
    records: () => selectRecords.all().map((row) => ({ ...row })) as RecordRow[],

    /** Ostatnie pobite rekordy, od najnowszego, te same dla wszystkich. `winner` i `loser` to profile, więc nie wychodzą na zewnątrz. */
    news: (id: number) => (selectNews.all(id) as NewsRow[]).map((row) => ({ ...row, unread: row.unread === 1 })),

    /** Rekordy i wiadomości oczami gracza, bez numerów profili. */
    recordsView(id: number): RybyRecordsView {
      return {
        records: this.records().map(({ profile: holder, ...record }) => ({ ...record, me: holder === id })),
        news: this.news(id).map(({ winner, winnerNick, loser, loserNick, ...entry }) => ({ ...entry, winner: winnerNick, loser: loserNick, won: winner === id, lost: loser === id })),
      };
    },

    tile(id: number, now = Date.now()): RybyTileView {
      const { locked, attempts, table } = contest.state(id, now);
      return {
        beaten: selectLost.get(id) !== undefined,
        fresh: !locked && attempts.length === 0,
        place: table.find(({ profile: who }) => who === id)?.place ?? null,
        album: albumOf(id).length,
      };
    },

    /** `last`: numer najnowszej wiadomości, którą gracz zobaczył. */
    readNews(id: number, last: number) {
      updateSeen.run(last, id);
    },

    /** Jedna akcja gracza: zapis, złowiona ryba i wiadomość o rekordzie powstają razem albo wcale. */
    act(id: number, action: RybyAction, now = Date.now()): ActAnswer {
      let answer: ActAnswer = { events: [] };
      transaction(() => {
        const before = loadSave(id);
        const result = rybyAct(before, action, rng, now, new Map(action.type === "finish" ? albumOf(id).map((entry) => [entry.species, entry.mm]) : []));
        if ("refusal" in result) {
          answer = { refusal: result.refusal };
          return;
        }
        // Powtórzony wynik oddaje ten sam zapis i stare zdarzenia: ryba już jest w bazie.
        if (result.save !== before) {
          updateSave.run(JSON.stringify(result.save), id);
          for (const event of result.events) {
            if (event.type !== "caught" || !before.trip || action.type !== "finish") continue;
            const record = selectRecord.get(event.species) as { catcher: number; mm: number } | undefined;
            insertFish.run(event.species, event.mm, before.trip.water, now, id);
            if (record && record.catcher !== id && event.mm > record.mm) insertNews.run(event.species, event.mm, record.mm, id, action.haul, record.catcher, now);
          }
        }
        const beaten = action.type === "finish" ? (selectBeaten.get(id, action.haul) as RybyBeatenRecord | undefined) : undefined;
        answer = { events: result.events, ...(beaten && { record: { ...beaten } }) };
      });
      return answer;
    },
  };
}

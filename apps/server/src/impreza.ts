import { openMissions } from "./tajnaMisja.ts";
import { createHash, randomInt } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import {
  tajnaMisja, lineupKey, lookOr, type MemberId, nickKey, PARTY_IDLE_HOURS, PARTY_MAX_MEMBERS, type PartyAdminAction, type PartyDuel, partyDuels, partyGameKey, type LocalRow, type PartyLastResult, type PartyMember, partyPoints, type PartyResult, type PartySummary, partyTable, type PartyTableRow, partyTitles, type PartyTvRow, roomCode,
} from "@kwadrans/games";

export interface Party {
  id: number;
  code: string;
  name: string;
  ended: boolean;
}
export interface Member extends PartyMember {
  admin: boolean;
}
export type JoinRefusal = "ended" | "full" | "nick";
export type AdminRefusal = "ended" | "forbidden" | "unknown" | "lastAdmin";

type PartyRow = { id: number; code: string; name: string; ended_at: number | null };
type MemberRow = { id: number; nick: string; nick_key: string; key_hash: string | null; admin: number; removed: number | null; look: string | null };
type StoredResult = PartyResult & { id: number; at: number; seconds: number };

const TV_DUELS = 5;
const rng = () => randomInt(2 ** 32) / 2 ** 32;
const hash = (key: string) => createHash("sha256").update(key).digest("hex");

/**
 * Impreza: osoby i punkty wielu stołów. Stoły to zwykłe pokoje, tu ich nie ma.
 * Kod wraca do puli po końcu imprezy, więc wszystko wisi na `id`, nie na kodzie.
 */
export function openImpreza(db: DatabaseSync, transaction: (fn: () => void) => void) {
  db.exec(`CREATE TABLE IF NOT EXISTS parties (
    id INTEGER PRIMARY KEY, code TEXT NOT NULL, name TEXT NOT NULL, created INTEGER NOT NULL, active_at INTEGER NOT NULL, ended_at INTEGER)`);
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS parties_live_code ON parties (code) WHERE ended_at IS NULL");
  // `key_hash` puste: nick zwolniony albo osoba usunięta; czeka na następne urządzenie z tym nickiem.
  db.exec(`CREATE TABLE IF NOT EXISTS party_members (
    id INTEGER PRIMARY KEY, party INTEGER NOT NULL, nick TEXT NOT NULL, nick_key TEXT NOT NULL, key_hash TEXT,
    admin INTEGER NOT NULL, joined INTEGER NOT NULL, removed INTEGER, UNIQUE (party, nick_key), UNIQUE (party, key_hash))`);
  // 45-03: wybrana postać; puste, gdy ktoś jeszcze nie wybrał.
  if (!(db.prepare("PRAGMA table_info(party_members)").all() as { name: string }[]).some((c) => c.name === "look")) db.exec("ALTER TABLE party_members ADD COLUMN look TEXT");
  db.exec(`CREATE TABLE IF NOT EXISTS party_results (
    id INTEGER PRIMARY KEY, party INTEGER NOT NULL, game_id TEXT NOT NULL, game_key TEXT NOT NULL, lineup TEXT NOT NULL, at INTEGER NOT NULL, seconds INTEGER NOT NULL)`);
  // 36-10: numer partii z jednego telefonu; powtórzona wysyłka tego samego wyniku nic nie dodaje.
  if (!(db.prepare("PRAGMA table_info(party_results)").all() as { name: string }[]).some((c) => c.name === "local_id")) db.exec("ALTER TABLE party_results ADD COLUMN local_id TEXT");
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS party_results_local ON party_results (party, local_id) WHERE local_id IS NOT NULL");
  db.exec("CREATE INDEX IF NOT EXISTS party_results_party ON party_results (party, game_key, lineup)");
  db.exec("CREATE TABLE IF NOT EXISTS party_points (result INTEGER NOT NULL, member INTEGER NOT NULL, place INTEGER NOT NULL, points INTEGER NOT NULL, PRIMARY KEY (result, member))");

  const insertParty = db.prepare("INSERT INTO parties (code, name, created, active_at) VALUES (?1, ?2, ?3, ?3)");
  // Żywa impreza przed zakończonymi z tym samym kodem, a z zakończonych najnowsza.
  const selectCode = db.prepare("SELECT id, code, name, ended_at FROM parties WHERE code = ? ORDER BY ended_at IS NULL DESC, id DESC LIMIT 1");
  const selectParty = db.prepare("SELECT id, code, name, ended_at FROM parties WHERE id = ?");
  const touch = db.prepare("UPDATE parties SET active_at = MAX(active_at, ?) WHERE id = ?");
  const endParty = db.prepare("UPDATE parties SET ended_at = ? WHERE id = ? AND ended_at IS NULL");
  const selectIdle = db.prepare("SELECT id FROM parties WHERE ended_at IS NULL AND active_at <= ?");
  const insertMember = db.prepare("INSERT INTO party_members (party, nick, nick_key, key_hash, admin, joined) VALUES (?, ?, ?, ?, ?, ?)");
  const selectMembers = db.prepare("SELECT id, nick, nick_key, key_hash, admin, removed, look FROM party_members WHERE party = ? ORDER BY id");
  const claim = db.prepare("UPDATE party_members SET key_hash = ?, removed = NULL WHERE id = ?");
  const dress = db.prepare("UPDATE party_members SET look = ? WHERE id = ? AND party = ?");
  const grant = db.prepare("UPDATE party_members SET admin = 1 WHERE id = ?");
  const release = db.prepare("UPDATE party_members SET key_hash = NULL, admin = 0 WHERE id = ?");
  const remove = db.prepare("UPDATE party_members SET key_hash = NULL, admin = 0, removed = ? WHERE id = ?");
  const insertResult = db.prepare("INSERT INTO party_results (party, game_id, game_key, lineup, at, seconds, local_id) VALUES (?, ?, ?, ?, ?, ?, ?)");
  const insertPoints = db.prepare("INSERT INTO party_points VALUES (?, ?, ?, ?)");
  const countSame = db.prepare("SELECT COUNT(*) AS n FROM party_results WHERE party = ? AND game_key = ? AND lineup = ?");
  const selectLocal = db.prepare("SELECT p.member AS id, p.place, p.points FROM party_results r JOIN party_points p ON p.result = r.id WHERE r.party = ? AND r.local_id = ? ORDER BY p.place, p.rowid");
  const selectResults = db.prepare(`
    SELECT r.id, r.game_id, r.game_key, r.at, r.seconds, p.member, p.place, p.points
    FROM party_results r JOIN party_points p ON p.result = r.id WHERE r.party = ? ORDER BY r.id, p.place, p.rowid`);

  // Sala i TV pytają co 3 s z każdego telefonu, a dane zmieniają się raz na partię: trzymamy je do pierwszego zapisu.
  type Cached = { members: MemberRow[]; results: StoredResult[]; table: PartyTableRow[]; tv?: { standings: PartyTvRow[]; duels: PartyDuel[] } };
  const cache = new Map<number, Cached>();
  const load = (party: number): Cached => {
    const known = cache.get(party);
    if (known) return known;
    const members = selectMembers.all(party) as MemberRow[];
    const results = new Map<number, StoredResult>();
    for (const row of selectResults.all(party) as { id: number; game_id: string; game_key: string; at: number; seconds: number; member: number; place: number; points: number }[]) {
      if (!results.has(row.id)) results.set(row.id, { id: row.id, gameId: row.game_id, gameKey: row.game_key, at: row.at, seconds: row.seconds, rows: [] });
      results.get(row.id)!.rows.push({ id: row.member, place: row.place, points: row.points });
    }
    const list = [...results.values()];
    const fresh: Cached = { members, results: list, table: partyTable(list, present(members)) };
    cache.set(party, fresh);
    return fresh;
  };
  /** Zapis w transakcji; po nim, także nieudanym, dane czytamy od nowa. */
  const write = (party: number, fn: () => void) => {
    try {
      transaction(fn);
    } finally {
      cache.delete(party);
    }
  };
  /** Liczone przy pierwszym pytaniu z TV: impreza bez telewizora tego nie potrzebuje. */
  const tvOf = (party: number) => {
    const data = load(party);
    return (data.tv ??= (() => {
      const people = present(data.members);
      const was = new Map(partyTable(data.results.slice(0, -1), people).map(({ id, place }) => [id, place]));
      return { standings: data.table.map((row) => ({ ...row, was: was.get(row.id) ?? row.place })), duels: partyDuels(data.results, people, TV_DUELS) };
    })());
  };
  const present = (members: MemberRow[]): PartyMember[] => members.filter((m) => m.removed === null).map(({ id, nick }) => ({ id, nick }));
  const isLive = (party: number) => (selectParty.get(party) as PartyRow | undefined)?.ended_at === null;

  const end = (party: number, now = Date.now()) => {
    missions.close(party, now);
    write(party, () => endParty.run(now, party));
  };

  const api = {
    /** Nowa impreza; `taken` mówi, czy kod ma już pokój. */
    create({ nick, name, key }: { nick: string; name: string; key: string }, taken: (code: string) => boolean, now = Date.now()): { party: number; code: string } {
      let code = roomCode(rng);
      while (taken(code) || this.find(code)?.ended === false) code = roomCode(rng);
      let party = 0;
      transaction(() => {
        party = Number(insertParty.run(code, name, now).lastInsertRowid);
        insertMember.run(party, nick, nickKey(nick), hash(key), 1, now);
      });
      return { party, code };
    },

    find(code: string): Party | null {
      const row = selectCode.get(code.toUpperCase()) as PartyRow | undefined;
      return row ? { id: row.id, code: row.code, name: row.name, ended: row.ended_at !== null } : null;
    },

    /** Dołącza urządzenie. Znany klucz to ta sama osoba, a nick bez klucza (zwolniony albo po usunięciu) przejmuje się razem z punktami. */
    join(party: number, nick: string, key: string, now = Date.now()): { member: MemberId } | { refusal: JoinRefusal } {
      if (!isLive(party)) return { refusal: "ended" };
      const { members } = load(party);
      const keyHash = hash(key);
      const known = members.find((m) => m.key_hash === keyHash);
      if (known) return { member: known.id };
      const same = members.find((m) => m.nick_key === nickKey(nick));
      if (same?.key_hash) return { refusal: "nick" };
      // Zwolniony nick dalej zajmuje swoje miejsce, usunięta osoba już nie.
      if ((!same || same.removed !== null) && present(members).length >= PARTY_MAX_MEMBERS) return { refusal: "full" };
      let member = same?.id ?? 0;
      write(party, () => {
        if (same) claim.run(keyHash, same.id);
        else member = Number(insertMember.run(party, nick, nickKey(nick), keyHash, 0, now).lastInsertRowid);
        touch.run(now, party);
      });
      return { member };
    },

    /** Osoba z tym kluczem albo null. */
    member(party: number, key: string): Member | null {
      const keyHash = hash(key);
      const row = load(party).members.find((m) => m.key_hash === keyHash);
      return row ? { id: row.id, nick: row.nick, admin: row.admin === 1 } : null;
    },

    members: (party: number): Member[] => load(party).members.filter((m) => m.removed === null).map(({ id, nick, admin }) => ({ id, nick, admin: admin === 1 })),

    /** Postacie wszystkich osób, także bez wyboru. */
    looks: (party: number): Record<MemberId, string> => Object.fromEntries(load(party).members.map(({ id, nick, look }) => [id, lookOr(look, nick)])),

    setLook(party: number, member: MemberId, look: string) {
      if (isLive(party) && load(party).members.some((m) => m.id === member && m.look !== look)) write(party, () => dress.run(look, member, party));
    },

    /** Zapisuje ukończoną partię. False, gdy się nie liczy: po końcu imprezy, jedna osoba albo ktoś spoza imprezy. */
    record(party: number, { gameId, rows, seconds, localId }: { gameId: string; rows: { id: MemberId; place: number }[]; seconds: number; localId?: string }, now = Date.now()): boolean {
      const ids = new Set(rows.map((row) => row.id));
      const { members } = load(party);
      if (!isLive(party) || ids.size !== rows.length || !rows.every((row) => members.some((m) => m.id === row.id))) return false;
      const gameKey = partyGameKey(gameId);
      const lineup = lineupKey([...ids]);
      const points = partyPoints(rows, (countSame.get(party, gameKey, lineup) as { n: number }).n);
      if (!points) return false;
      write(party, () => {
        const result = Number(insertResult.run(party, gameId, gameKey, lineup, now, Math.round(seconds), localId ?? null).lastInsertRowid);
        for (const { id, place } of rows) insertPoints.run(result, id, place, points[id]);
        touch.run(now, party);
      });
      return true;
    },

    /** Zapisany wynik partii z jednego telefonu albo null. */
    localRows(party: number, localId: string): LocalRow[] | null {
      const rows = (selectLocal.all(party, localId) as LocalRow[]).map(({ id, place, points }) => ({ id, place, points }));
      return rows.length ? rows : null;
    },

    standings: (party: number): PartyTableRow[] => load(party).table,

    matches: (party: number): number => load(party).results.length,

    /** Ostatnie wyniki od najnowszego. */
    last(party: number, limit: number, now = Date.now()): PartyLastResult[] {
      const { members, results } = load(party);
      const nick = (id: MemberId) => members.find((m) => m.id === id)?.nick ?? "";
      return results.slice(-limit).reverse().map(({ id, gameId, at, rows }) => ({
        id, gameId, agoMs: Math.max(0, now - at), players: rows.map((row) => ({ nick: nick(row.id), place: row.place, points: row.points })),
      }));
    },

    /** Tabela z miejscami sprzed ostatniej partii i pary na ekran TV. */
    tvStandings: (party: number): PartyTvRow[] => tvOf(party).standings,
    duels: (party: number): PartyDuel[] => tvOf(party).duels,

    summary(party: number, me: MemberId | null): PartySummary {
      const { code, name } = selectParty.get(party) as PartyRow;
      const { members, results, table } = load(party);
      const people = present(members);
      const mine = results.filter(({ rows }) => rows.some((row) => row.id === me));
      const buddy = people
        .filter(({ id }) => id !== me)
        .map(({ id, nick }) => ({ nick, matches: mine.filter(({ rows }) => rows.some((row) => row.id === id)).length }))
        .sort((a, b) => b.matches - a.matches)[0];
      return {
        code, name, me, standings: table, titles: partyTitles(results, people), matches: results.length,
        seconds: results.reduce((sum, result) => sum + result.seconds, 0), buddy: buddy?.matches ? buddy : null,
      };
    },

    /** Akcja administratora; null to zgoda. */
    admin(party: number, by: MemberId, action: PartyAdminAction, now = Date.now()): AdminRefusal | null {
      if (!isLive(party)) return "ended";
      const members = load(party).members.filter((m) => m.removed === null);
      const admins = members.filter((m) => m.admin === 1);
      if (!admins.some((m) => m.id === by)) return "forbidden";
      if (action.type === "end") {
        end(party, now);
        return null;
      }
      const target = members.find((m) => m.id === action.member);
      if (!target) return "unknown";
      if (action.type !== "grant" && admins.length === 1 && target.id === admins[0].id) return "lastAdmin";
      write(party, () => {
        if (action.type === "grant") grant.run(target.id);
        else if (action.type === "release") release.run(target.id);
        else remove.run(now, target.id);
      });
      if (action.type !== "grant") missions.forget(party, target.id, now);
      return null;
    },

    end,

    /** Kończy imprezy bez ruchu od `PARTY_IDLE_HOURS`, poza tymi z działającym stołem; oddaje zakończone. */
    endStale(withTables: Set<number>, now = Date.now()): number[] {
      const idle = (selectIdle.all(now - PARTY_IDLE_HOURS * 3_600_000) as { id: number }[]).map(({ id }) => id).filter((id) => !withTables.has(id));
      for (const id of idle) end(id, now);
      return idle;
    },
  };

  const missions = openMissions(db, (party, state, now) => {
    const localId = `misja-${state.id}`;
    // Po restarcie między zapisem punktów a zapisem finału korzystamy z istniejącego wyniku.
    if (!api.localRows(party, localId)) {
      api.record(party, { gameId: tajnaMisja.TAJNA_MISJA_ID, localId, seconds: (now - state.startedAt!) / 1000, rows: state.rows }, now);
    }
    const points = api.localRows(party, localId);
    return state.rows.map((row) => ({ ...row, points: points?.find((p) => p.id === row.id)?.points ?? null }));
  });
  return { ...api, missions };
}

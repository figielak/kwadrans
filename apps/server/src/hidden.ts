import type { DatabaseSync } from "node:sqlite";
import { nickKey } from "@kwadrans/games";

/** Nicki ukryte przez właściciela. Rankingi i profile pomijają je przy odczycie, więc partie zostają, a przywrócenie oddaje wszystko. */
export function openHidden(db: DatabaseSync) {
  db.exec("CREATE TABLE IF NOT EXISTS hidden_nicks (nick_key TEXT PRIMARY KEY, at INTEGER NOT NULL)");
  const insert = db.prepare("INSERT OR IGNORE INTO hidden_nicks VALUES (?, ?)");
  const remove = db.prepare("DELETE FROM hidden_nicks WHERE nick_key = ?");
  const select = db.prepare("SELECT nick_key FROM hidden_nicks ORDER BY nick_key");
  const one = db.prepare("SELECT 1 FROM hidden_nicks WHERE nick_key = ?");
  return {
    /** false, gdy nick był już ukryty. */
    hide: (nick: string, now = Date.now()) => Number(insert.run(nickKey(nick), now).changes) > 0,
    /** false, gdy nick nie był ukryty. */
    show: (nick: string) => Number(remove.run(nickKey(nick)).changes) > 0,
    has: (key: string) => one.get(key) !== undefined,
    list: () => (select.all() as { nick_key: string }[]).map((r) => r.nick_key),
  };
}

/** Warunek SQL na kolumnę z `nickKey` albo wyrażenie `nick_key(nick)` (funkcję rejestruje `openStats`). */
export const visible = (key: string) => `${key} NOT IN (SELECT nick_key FROM hidden_nicks)`;

import { randomBytes, randomInt } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { tajnaMisja as rules, type MemberId } from "@kwadrans/games";
import type { Member } from "./impreza.ts";

type State = rules.State;
type Action = rules.Action;
const rng = () => randomInt(2 ** 32) / 2 ** 32;

function move(state: State | null, me: Member, action: Action, now: number): State | rules.Refusal {
  if (action.type === "open") {
    if (state && state.phase !== "over") return "phase";
    return rules.open(randomBytes(12).toString("hex"), me, now);
  }
  if (!state || state.id !== action.id) return "phase";
  switch (action.type) {
    case "join": return rules.join(state, me, rng, now);
    case "leave": return state.phase === "over" ? "phase" : rules.leave(state, me.id, now);
    case "start": return rules.start(state, me.id, me.admin, rng, now);
    case "end": return rules.end(state, me.id, me.admin, now);
    case "report": return rules.report(state, me.id, action);
    case "answer": return rules.answer(state, me.id, action);
    case "probe": return rules.probe(state, me.id, action.target);
    case "accuse": return rules.accuse(state, me.id, action);
  }
}

/** Jedna gra na imprezę. Tylko ten moduł ma dostęp do surowego stanu z zadaniami. */
export function openMissions(db: DatabaseSync, award: (party: number, state: State, now: number) => rules.Row[]) {
  db.exec("CREATE TABLE IF NOT EXISTS party_missions (party INTEGER PRIMARY KEY, version INTEGER NOT NULL, state TEXT NOT NULL)");
  const read = db.prepare("SELECT state FROM party_missions WHERE party = ? AND version = ?");
  const write = db.prepare("INSERT OR REPLACE INTO party_missions (party, version, state) VALUES (?, ?, ?)");
  const remove = db.prepare("DELETE FROM party_missions WHERE party = ?");
  const cache = new Map<number, State>();
  function load(party: number): State | null {
    const known = cache.get(party);
    if (known) return known;
    const row = read.get(party, rules.STATE_VERSION);
    if (!row) return null;
    const state: State = JSON.parse(String(row.state));
    cache.set(party, state);
    return state;
  }
  function clear(party: number) {
    remove.run(party);
    cache.delete(party);
  }
  function save(party: number, next: State, now: number) {
    if (!next.players.length) return clear(party);
    const state = next.phase === "over" && !next.stopped ? { ...next, rows: award(party, next, now) } : next;
    write.run(party, rules.STATE_VERSION, JSON.stringify(state));
    cache.set(party, state);
  }
  return {
    tile(party: number, who: MemberId) {
      const state = load(party);
      return state && rules.tile(state, who);
    },
    tv(party: number, now: number) {
      const state = load(party);
      return state && rules.tvView(state, now);
    },
    view(party: number, me: Member) {
      const state = load(party);
      return state && rules.view(state, me.id, me.admin);
    },
    act(party: number, me: Member, action: Action, now: number) {
      const state = load(party);
      const next = move(state, me, action, now);
      if (typeof next === "string") return next;
      if (next !== state) save(party, next, now);
      return null;
    },
    forget(party: number, who: MemberId, now: number) {
      const state = load(party);
      if (!state) return;
      const next = rules.leave(state, who, now);
      if (next !== state) save(party, next, now);
    },
    close(party: number, now: number) {
      const state = load(party);
      if (state?.phase === "playing") {
        const final = rules.finish(state, now);
        if (!final.stopped) award(party, final, now);
      }
      clear(party);
    },
  };
}

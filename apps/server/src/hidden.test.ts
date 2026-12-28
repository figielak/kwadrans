import { execFile } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { GAMES, type MatchEntry } from "@kwadrans/games";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openHidden } from "./hidden.ts";
import { contestWeek } from "./rybyZawody.ts";
import { openStats } from "./stats.ts";

// 39-04: właściciel ukrywa nick w rankingach i profilach poleceniem na serwerze; partie zostają w bazie.
let dir: string;
let path: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "ukryte-"));
  path = join(dir, "games.db");
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const SCRIPT = fileURLToPath(new URL("./nicki.ts", import.meta.url));
const cli = async (...args: string[]) => (await promisify(execFile)(process.execPath, [SCRIPT, ...args], { env: { ...process.env, DB_PATH: path } })).stdout;
/** Drugie połączenie z bazą działającego serwera, tak jak robi to polecenie. */
function owner(action: "hide" | "show", nick: string) {
  const db = new DatabaseSync(path);
  openHidden(db)[action](nick);
  db.close();
}

const refleks = { id: "refleks", ...GAMES.refleks.record! };
const NOW = Date.now();
const match = (nicks: string[], over: Partial<MatchEntry> = {}): MatchEntry => ({
  roomKey: "r1", gameId: "statki", mode: null, kind: "room", source: "host", startedAt: NOW - 60_000, endedAt: NOW, started: true, observers: 0, outcome: "completed", reactions: 0,
  players: nicks.map((nick, i) => ({ nick, place: i + 1, won: i === 0, score: null, left: false, timeouts: 0 })),
  ...over,
});

describe("ukryty nick", () => {
  it("znika z wygranych, rekordów, rankingu dnia i profili, a po przywróceniu wraca", () => {
    const stats = openStats(path);
    stats.record("statki", ["Zły", "Ala"], "Zły");
    stats.recordScores("refleks", [{ nick: "Zły", score: 100, tie: null, detail: { kto: "Zły" } }], refleks);
    stats.recordScores("refleks", [{ nick: "Ala", score: 200, tie: null, detail: { kto: "Ala" } }], refleks);
    stats.recordMatch(match(["Zły", "Ala"]));
    const solo = (nick: string, score: number) => match([nick], { gameId: "refleks", kind: "solo", source: "daily", daily: true, players: [{ nick, place: 1, won: false, score, left: false, timeouts: 0 }] });
    stats.recordMatch(solo("Zły", 100));
    stats.recordMatch(solo("Ala", 200));
    const names = () => ({
      wins: stats.ranking().statki.map((r) => r.nick),
      records: stats.records([refleks]).refleks.map((r) => r.nick),
      daily: stats.dailyRanking(refleks, 0).map((r) => r.nick),
      profile: stats.profile("zly")?.nick ?? null,
      own: stats.history("zly").length,
      rivals: stats.profile("ala")!.rivals.map((r) => r.nick),
      history: stats.history("ala").at(-1)!.players.map((p) => p.nick),
    });
    const before = names();
    expect(before).toEqual({ wins: ["Zły", "Ala"], records: ["Zły", "Ala"], daily: ["Zły", "Ala"], profile: "Zły", own: 2, rivals: ["Zły"], history: ["Zły", "Ala"] });

    // Zmiana widoczna od razu, bez restartu. Pisownia nie ma znaczenia.
    owner("hide", " ZŁY ");
    expect(names()).toEqual({ wins: ["Ala"], records: ["Ala"], daily: ["Ala"], profile: null, own: 0, rivals: [], history: ["Ukryty gracz", "Ala"] });
    expect(JSON.stringify(stats.history("ala"))).not.toContain("zly");
    // Bilans partii Ali się nie zmienia: partie zostają.
    expect(stats.profile("ala")!.matches).toBe(2);

    owner("show", "zły");
    expect(names()).toEqual(before);
  });

  it("rekordowa partia należy do widocznego lidera i nie ginie po przywróceniu ukrytego", () => {
    const stats = openStats(path);
    stats.recordScores("refleks", [{ nick: "Zły", score: 100, tie: null, detail: { kto: "Zły" } }], refleks);
    owner("hide", "Zły");
    expect(stats.top(refleks)).toBeNull();
    stats.recordScores("refleks", [{ nick: "Ala", score: 200, tie: null, detail: { kto: "Ala" } }], refleks);
    expect(stats.top(refleks)).toEqual({ kto: "Ala" });
    owner("show", "Zły");
    expect(stats.top(refleks)).toEqual({ kto: "Zły" });
  });

  it("znika z rekordów i wiadomości Na ryby", () => {
    const { ryby } = openStats(path);
    const [zly, ala] = [ryby.create("Zły").id, ryby.create("Ala").id];
    const db = new DatabaseSync(path);
    const fish = db.prepare("INSERT INTO ryby_fish (species, mm, water, caught_at, catcher, owner) VALUES ('ploc', ?1, 'staw', 1, ?2, ?2)");
    fish.run(200, ala);
    fish.run(300, zly);
    db.prepare("INSERT INTO ryby_news (species, mm, previous, winner, haul, loser, at) VALUES ('ploc', 300, 200, ?, 1, ?, 1)").run(zly, ala);
    const { week } = contestWeek();
    const attempt = db.prepare("INSERT INTO ryby_attempts VALUES (?, ?, 1, '{}', ?, 1, 1, ?, 1)");
    attempt.run(week, zly, 50, 1);
    attempt.run(week, ala, 40, 2);
    db.close();
    const table = () => ryby.contest.state(ala).table.map((r) => [r.nick, r.place]);
    expect(ryby.records()[0]).toMatchObject({ nick: "Zły", mm: 300 });
    expect(table()).toEqual([["Zły", 1], ["Ala", 2]]);
    expect(ryby.tile(ala).beaten).toBe(true);
    owner("hide", "Zły");
    expect(ryby.records()).toEqual([{ species: "ploc", mm: 200, profile: ala, nick: "Ala" }]);
    expect(table()).toEqual([["Ala", 1]]);
    // Kafel nie obiecuje wiadomości, której w porcie nie widać.
    expect(ryby.news(ala)).toEqual([]);
    expect(ryby.tile(ala)).toMatchObject({ beaten: false, place: 1 });
  });

  it("polecenie ukrywa, pokazuje listę i przywraca, a błędne niczego nie zmienia", async () => {
    // Bez bazy pod tą ścieżką: literówka nie może założyć nowej, pustej.
    await expect(cli("ukryj", "Ala")).rejects.toThrow("Nie ma bazy");
    expect(existsSync(path)).toBe(false);
    const stats = openStats(path);
    stats.record("statki", ["Zły Pan", "Ala"], "Ala");
    await Promise.all([["ukryj"], ["ukryj", "  "], ["usun", "Ala"]].map((args) => expect(cli(...args)).rejects.toThrow("Użycie")));
    expect(await cli("lista")).toBe("Brak ukrytych nicków.\n");
    // Nick ze spacją działa także bez cudzysłowu.
    expect(await cli("ukryj", "Zły", "Pan")).toBe("zly pan: ukryty\n");
    expect(stats.ranking().statki.map((r) => r.nick)).toEqual(["Ala"]);
    expect(await cli("lista")).toBe("zly pan\n");
    expect(await cli("pokaz", "zły pan")).toBe("zly pan: znowu widoczny\n");
    expect(stats.ranking().statki).toHaveLength(2);
  }, 30_000);
});

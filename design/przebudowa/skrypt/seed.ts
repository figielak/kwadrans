// Baza testowa do zrzutów: sześć osób, rekordy, historia i wyzwanie dnia. Użycie: node seed.ts <plik.db> (kasuje podany plik).
import { GAMES, MINI_GAME_IDS, SOLO_GAME_IDS, dailyGame, createRng, soloState } from "../../../packages/games/src/index.ts";
import { openStats } from "../../../apps/server/src/stats.ts";
import { dailyDay } from "../../../apps/server/src/history.ts";
import { rmSync } from "node:fs";
const path = process.argv[2];
rmSync(path, { force: true });
const s = openStats(path);
const rng = createRng(7);
const people = ["Bartek", "Ola", "Zuza", "Kuba", "Maja", "Igor"];
// [najlepszy, krok, drugie kryterium]
const base: Record<string, [number, number, number?]> = {
  refleks: [248, 14], stroop: [31, 2, 640], liczenie: [22, 2, 1900], inny: [28, 2, 710], dziesiatki: [16, 1, 1800], obrot: [24, 2, 1500], literowka: [19, 2, 1700], stoj: [42, 3, 330],
  simon: [11, 1], kubki: [9, 1], sledzenie: [8, 1, 30], "w-pamieci": [9, 1, 2], wieza: [27, 3, 0.62], sloik: [2140, 160, 8], klocki: [3260, 240, 14], kolo: [968, 9], stoper: [38, 41], rytm: [17, 6],
  przytrzymaj: [52, 19], zaslona: [44, 17], balon: [412, 28, 2], schulte: [18400, 1700], sudoku: [41200, 5200], kolor: [310, 70], kropki: [14, 5], kat: [19, 6], rok: [57, 21], srodek: [21, 7],
  tort: [24, 8], zakupy: [86, 5, 21000], nozyczki: [18, 7], mapa: [1240, 380],
};
const daily = dailyGame(dailyDay().day, MINI_GAME_IDS);
const fresh = SOLO_GAME_IDS.filter((id) => !GAMES[id].long && id !== daily && !["refleks", "stoper"].includes(id)).slice(-4);
const DAY = 86_400_000;
const now = Date.now();
const nonce = () => Math.random().toString(36).slice(2);
SOLO_GAME_IDS.forEach((id, i) => {
  if (fresh.includes(id)) return;
  const [best, step, tie] = base[id] ?? [100, 5];
  const { lower, tie: hasTie } = GAMES[id].record!;
  // Co czwartą grę prowadzi Bartek, w pozostałych jest na zmianę 2.-5.
  const order = [...people.slice(1)].sort(() => rng() - 0.5);
  order.splice(i % 4 === 0 ? 0 : 1 + (i % 4), 0, "Bartek");
  const rows = order.slice(0, 4 + (i % 3)).map((nick, n) => ({ nick, score: Math.max(0, Math.round((lower ? best + step * n : best - step * n) * 1)), tie: hasTie ? (tie ?? 1) * (id === "wieza" ? 1 - n * 0.1 : 1) : null }));
  for (const row of rows) {
    if (id !== "stoper") { s.recordScores(id, [row]); continue; }
    const def = GAMES[id];
    const st = def.applyMove(def.setup(["x"], rng), "x", { type: "result", deviation: row.score, stopped: 10_000 + row.score }, rng);
    s.recordScores(id, [{ ...row, detail: soloState(st as never, "x") }]);
  }
  const at = now - (2 + (i % 18)) * DAY - i * 600_000;
  const seated = rows.slice(0, 2 + (i % 4));
  s.recordMatch({ roomKey: `wieczor${i % 5}`, gameId: id, mode: null, kind: "room", source: "host", startedAt: at, endedAt: at + 90_000, started: true, observers: 0, outcome: "completed", reactions: 3, daily: false,
    players: seated.map((r, n) => ({ nick: r.nick, place: n + 1, won: n === 0, score: r.score, tie: r.tie, left: false, timeouts: 0 })) } as never);
});
const main = ["kapsle", "licytacja", "kropki-i-kreski", "memory", "poprawka", "minigolf", "statki", "kampus-tour", "chinczyk", "wyscig-kurczakow"];
for (let k = 0; k < 40; k++) {
  const id = main[k % main.length];
  const pool = [...people].sort(() => rng() - 0.5).slice(0, id === "statki" ? 2 : 2 + (k % 3));
  const at = now - (1 + (k % 20)) * DAY - k * 900_000;
  s.record(id, pool, pool[0]);
  s.recordMatch({ roomKey: `wieczor${k % 7}`, gameId: id, mode: null, kind: "room", source: "host", startedAt: at, endedAt: at + 600_000, started: true, observers: 0, outcome: "completed", reactions: 5, daily: false,
    players: pool.map((nick, n) => ({ nick, place: n + 1, won: n === 0, score: null, tie: null, left: false, timeouts: 0 })) } as never);
}
const [b, st, t] = base[daily] ?? [100, 5];
const lower = GAMES[daily].record!.lower;
const dayPlay = (nick: string, days: number, score: number, isDaily: boolean) => {
  const at = days === 0 ? Math.max(now - 3_600_000, dailyDay().midnight + 1000) : now - days * DAY;
  const gameId = days === 0 ? daily : dailyGame(dailyDay(at).day, MINI_GAME_IDS);
  s.recordMatch({ roomKey: `solo${nonce()}`, gameId, mode: null, kind: "solo", source: "daily", startedAt: at, endedAt: at + 60_000, started: true, observers: 0, outcome: "completed", reactions: 0, daily: isDaily,
    players: [{ nick, place: 1, won: false, score, tie: GAMES[gameId].record!.tie ? (t ?? 1) : null, left: false, timeouts: 0 }] } as never);
};
for (const d of [1, 2, 3, 4]) dayPlay("Bartek", d, b, true);
["Ola", "Kuba", "Maja"].forEach((n, i) => dayPlay(n, 0, Math.max(0, lower ? b + st * (i + 1) : b - st * (i + 1)), true));
console.log("gra dnia", daily, "niegrane", fresh.join());

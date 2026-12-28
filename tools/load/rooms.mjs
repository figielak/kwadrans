// Test obciążenia pokoi (39-05): boty grają prawdziwe partie w coraz większej liczbie pokoi, a skrypt mierzy opóźnienie ruchu, pamięć i procesor.
// Opis i polecenia: tools/load/README.md. Nigdy nie kieruj go na produkcję: zapisuje partie do bazy serwera, z którym się łączy.
import { exec } from "node:child_process";
import { createRequire } from "node:module";
import { monitorEventLoopDelay } from "node:perf_hooks";
import { parseArgs, promisify } from "node:util";
import { GAMES } from "../../packages/games/src/index.ts";

// SDK jest zależnością frontendu; tu tylko z niego korzystamy.
const { Client } = createRequire(new URL("../../apps/web/package.json", import.meta.url))("@colyseus/sdk");
// SDK zgłasza zerwania na konsoli; liczymy je sami.
console.warn = () => {};

const { values: opt } = parseArgs({
  options: {
    url: { type: "string", default: "http://localhost:2577" },
    rooms: { type: "string", default: "5,10,20,40" },
    seconds: { type: "string", default: "8" },
    think: { type: "string", default: "1000" },
    probe: { type: "string" },
    guard: { type: "string" },
    limit: { type: "string", default: "256" },
    "max-p95": { type: "string", default: "300" },
  },
});
const steps = opt.rooms.split(",").map(Number);
const [seconds, think, limit, maxP95] = [opt.seconds, opt.think, opt.limit, opt["max-p95"]].map(Number);
if ([...steps, seconds, think, limit, maxP95].some((n) => !(n > 0)) || steps.some((n, i) => i > 0 && n <= steps[i - 1])) throw new Error("Złe liczby: --rooms musi rosnąć, reszta większa od zera.");
// Bot rusza się najszybciej po połowie `think`, a serwer przyjmuje 10 wiadomości na sekundę od osoby.
if (think < 220) throw new Error("--think co najmniej 220 ms, inaczej ruchy odrzuca limit wiadomości.");
if (/(^|\.)figielak\.dev$/.test(new URL(opt.url).hostname)) throw new Error("To adres produkcji. Podaj kontener testowy.");

/** Gry, w których z samego widoku gracza da się złożyć poprawny ruch; liczba osób przy stole. */
const TABLES = [["kampus-tour", 4], ["kropki-i-kreski", 4], ["chinczyk", 4], ["memory", 6], ["labirynt", 4], ["piec-w-rzedzie", 2]];
const rng = Math.random;
/** Ruch jak po limicie czasu; Chińczyk trzyma w widoku gotową listę pionków zamiast pełnego stanu. */
const moveOf = (gameId, view, me) =>
  gameId === "chinczyk" && view.phase === "move" ? { type: "move", pawn: view.movable[Math.floor(rng() * view.movable.length)] } : GAMES[gameId].timeoutMove(view, me, rng);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const quantile = (list, q) => (list.length ? [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * q))] : NaN);

let moves = [];
let sent = 0;
let messages = 0;
let closing = false;
const problems = [];
const played = {};
const bots = [];

function bot(room, size) {
  let view;
  let timer;
  let sentAt = 0;
  let waiting;
  const act = () => {
    timer = undefined;
    if (closing || !view) return;
    const me = room.sessionId;
    if (view.phase === "over") return void room.send("rematch");
    if (!view.game?.waitingFor.includes(me)) return;
    try {
      room.send("move", moveOf(view.gameId, view.game.view, me));
      sent++;
      sentAt = performance.now();
      // Odrzucony ruch nie dostaje odpowiedzi: bot by stanął, a wynik wyglądałby lepiej, niż jest.
      waiting = setTimeout(() => closing || problems.push(`${view.gameId}: brak odpowiedzi na ruch przez 5 s`), 5000);
    } catch (error) {
      problems.push(`${view.gameId}: ${error.message}`);
    }
  };
  room.onMessage("room", (next) => {
    messages++;
    if (sentAt) {
      moves.push(performance.now() - sentAt);
      sentAt = 0;
      clearTimeout(waiting);
    }
    if (next.phase === "over" && view?.phase !== "over") played[next.gameId] = (played[next.gameId] ?? 0) + 1 / size;
    view = next;
    timer ??= setTimeout(act, think * (0.5 + rng()));
  });
  for (const type of ["react", "live"]) room.onMessage(type, () => messages++);
  room.onLeave((code) => closing || problems.push(`rozłączenie ${code}`));
  bots.push(room);
  return { room, view: () => view };
}

async function until(check, what) {
  for (let i = 0; i < 200; i++) {
    if (check()) return;
    await sleep(50);
  }
  throw new Error(`Czas minął: ${what}`);
}

async function openTable(n) {
  const [gameId, size] = TABLES[n % TABLES.length];
  // Każdy pokój z osobnego adresu, inaczej zatrzymałby nas limit pokoi na IP.
  const client = new Client(opt.url, { headers: { "cf-connecting-ip": `load-${n}` } });
  const host = bot(await client.create("lobby", { nick: `Bot ${n}` }), size);
  const seats = [host];
  for (let i = 1; i < size; i++) seats.push(bot(await client.joinById(host.room.roomId, { nick: `Bot ${n} ${i}` }), size));
  host.room.send("pickGame", { gameId });
  await until(() => seats.every((s) => s.view()?.gameId === gameId), `wybór gry ${gameId}`);
  for (const seat of seats.slice(1)) seat.room.send("ready", { ready: true });
  await until(() => host.view().players.filter((p) => p.ready).length >= size - 1, `gotowość ${gameId}`);
  host.room.send("start");
  await until(() => host.view().phase !== "lobby", `start ${gameId}`);
}

/** Pamięć (bez pamięci podręcznej dysku) i procesor kontenera z cgroup. */
const run = promisify(exec);
async function probe() {
  if (!opt.probe) return null;
  const { stdout } = await run(opt.probe, { timeout: 10_000 });
  const read = (key) => Number(new RegExp(`^${key} (\\d+)$`, "m").exec(stdout)?.[1] ?? NaN);
  return { mb: read("anon") / 2 ** 20, cpu: read("usage_usec"), at: performance.now(), oom: read("oom_kill") };
}
async function ping(url) {
  const from = performance.now();
  try {
    const ok = (await fetch(`${url}/health`, { signal: AbortSignal.timeout(3000) })).ok;
    return ok ? performance.now() - from : Infinity;
  } catch {
    return Infinity;
  }
}

const first = await probe();
if (first && !(first.mb > 0 && first.cpu > 0)) throw new Error("--probe nie zwraca memory.stat i cpu.stat z cgroup.");
const guardBase = opt.guard ? quantile(await Promise.all([1, 2, 3, 4, 5].map(() => ping(opt.guard))), 0.5) : 0;
if (guardBase === Infinity) throw new Error("--guard nie odpowiada.");
console.log(`${opt.url} · krok ${seconds} s · ruch co ok. ${think} ms${first ? ` · na starcie ${first.mb.toFixed(0)} MB` : ""}${opt.guard ? ` · strażnik ${guardBase.toFixed(0)} ms` : ""}`);

const rows = [];
let stop = "";
const lag = monitorEventLoopDelay();
for (const target of steps) {
  try {
    // Po kilka naraz: szybciej, a bez fali, której prawdziwi gracze nie robią.
    for (let n = rows.at(-1)?.pokoje ?? 0; n < target; n += 5) await Promise.all(Array.from({ length: Math.min(5, target - n) }, (_, i) => openTable(n + i)));
  } catch (error) {
    stop = `otwieranie pokoi: ${error.message}`;
    break;
  }
  await sleep(1000);
  moves = [];
  [sent, messages] = [0, 0];
  const before = await probe();
  lag.enable();
  lag.reset();
  const health = [];
  let guard = 0;
  const end = performance.now() + seconds * 1000;
  while (performance.now() < end) {
    health.push(await ping(opt.url));
    if (opt.guard) guard = Math.max(guard, await ping(opt.guard));
    await sleep(250);
  }
  lag.disable();
  const after = await probe();
  const p95 = quantile(moves, 0.95);
  rows.push({
    pokoje: target, osoby: bots.length, "ruchy/s": Math.round(sent / seconds), "wiad./s": Math.round(messages / seconds),
    "ruch p50 ms": +quantile(moves, 0.5).toFixed(1), "ruch p95 ms": +p95.toFixed(1), "ruch max ms": +Math.max(...moves).toFixed(1), "health p95 ms": +quantile(health, 0.95).toFixed(1),
    ...(after && { "pamięć MB": Math.round(after.mb), "rdzeń %": Math.round((after.cpu - before.cpu) / (after.at - before.at) / 10) }),
    ...(opt.guard && { "strażnik max ms": Math.round(guard) }),
    // Zadyszka tego skryptu zawyża opóźnienia; przy kilkudziesięciu ms wynik nic nie mówi o serwerze.
    "skrypt p99 ms": +(lag.percentile(99) / 1e6).toFixed(1),
  });
  if (!(p95 <= maxP95)) stop = `ruch p95 powyżej ${maxP95} ms`;
  else if (after && after.mb > limit * 0.85) stop = `pamięć powyżej 85% z ${limit} MB`;
  else if (after && after.oom > first.oom) stop = "zabrakło pamięci";
  else if (guard > Math.max(500, guardBase * 5)) stop = "strażnik zwolnił";
  else if (problems.length) stop = "błędy botów";
  console.log(JSON.stringify(rows.at(-1)));
  if (stop) break;
}
closing = true;
console.table(rows);
console.log(stop ? `Przerwano: ${stop}` : "Wszystkie kroki przeszły.");
if (problems.length) console.log("Błędy:", Object.entries(Object.groupBy(problems, (p) => p)).map(([text, all]) => `${all.length}× ${text}`).slice(0, 10).join("; "));
console.log("Ukończone partie:", Object.fromEntries(Object.entries(played).map(([id, n]) => [id, Math.round(n)])));
await Promise.race([Promise.allSettled(bots.map((room) => room.leave())), sleep(5000)]);
process.exit(stop ? 1 : 0);

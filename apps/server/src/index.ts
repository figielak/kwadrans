import { fileURLToPath } from "node:url";
import { matchMaker, Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { dailyGame, dailyStreak, GAMES, MINI_GAME_IDS, nickKey, SOLO_GAME_IDS } from "@kwadrans/games";
import express from "express";
import { closePartyTables, isRoomCode, LobbyRoom, partiesWithTables, partyTables, restoreRooms, saveRooms, stats, unseatMember } from "./LobbyRoom.ts";
import { countVisits } from "./entries.ts";
import { dailyDay } from "./history.ts";
import { imprezaRouter } from "./imprezaApi.ts";
import { rybyRouter } from "./rybyApi.ts";

const port = Number(process.env.PORT ?? 2567);
const webDist = fileURLToPath(new URL("../../web/dist", import.meta.url));

const impreza = imprezaRouter(stats.impreza, stats.ktoZNas, { list: partyTables, withTables: partiesWithTables, isRoomCode, close: closePartyTables, unseat: unseatMember });
/** Błąd sprzątania nie może zatrzymać serwera; następna próba za godzinę. */
const sweepParties = () => {
  try {
    impreza.sweep();
  } catch (error) {
    console.error("sprzątanie imprez:", error);
  }
};

const server = new Server({
  // Domyślne 4 KB nie mieści rysunku z Narysuj koło (do 1000 punktów, ok. 19 KB): ws zamykał połączenie kodem 1009 i gracz wypadał z pokoju.
  transport: new WebSocketTransport({ maxPayload: 32 * 1024 }),
  // Pokoje sprzed restartu wracają, zanim serwer zacznie przyjmować połączenia: klient, który wraca za wcześnie, straciłby miejsce.
  beforeListen: async () => {
    // Konstruktor serwera dopiero zaczyna przygotowywać matchmaker; bez tego pokój nie ma jeszcze gdzie powstać.
    await matchMaker.onReady;
    const restored = await restoreRooms();
    if (restored) console.log(`odtworzone pokoje: ${restored}`);
    // Dopiero po stołach: impreza z działającym stołem trwa dalej.
    sweepParties();
    setInterval(sweepParties, 3_600_000).unref();
  },
  express: (app) => {
    app.get("/health", (_req, res) => {
      res.send("ok");
    });
    app.get("/api/stats", (_req, res) => {
      // W dev frontend stoi na innym porcie; ranking i tak widzi każdy na stronie.
      res.set("Access-Control-Allow-Origin", "*").json(stats.ranking());
    });
    app.get("/api/records", (_req, res) => {
      res.set("Access-Control-Allow-Origin", "*").json(stats.records(SOLO_GAME_IDS.map((id) => ({ id, ...GAMES[id].record! }))));
    });
    // Rekordowa partia gry: osobno, bo listę rekordów ciągną też lobby i ekran gry, a tam rysunki są zbędne.
    app.get("/api/records/:gameId/top", (req, res) => {
      const id = req.params.gameId;
      if (!SOLO_GAME_IDS.includes(id)) return void res.sendStatus(404);
      res.set("Access-Control-Allow-Origin", "*").json(stats.top({ id, ...GAMES[id].record! }));
    });
    // Wyzwanie dnia: gra na dziś i ranking pierwszych prób z kafla (wspólny układ) od północy (czas serwera, w kontenerze TZ=Europe/Warsaw).
    // `nick` dokłada serię dni tego gracza (`me`), bez niego `me` to null.
    app.get("/api/daily", (req, res) => {
      const { midnight, day } = dailyDay();
      const id = dailyGame(day, MINI_GAME_IDS);
      const key = typeof req.query.nick === "string" ? nickKey(req.query.nick) : "";
      const me = key ? dailyStreak(stats.dailyDays(key), day) : null;
      res.set("Access-Control-Allow-Origin", "*").json({ gameId: id, rows: stats.dailyRanking({ id, ...GAMES[id].record! }, midnight), me });
    });
    // Pojedynki obecnych w pokoju: powtarzany `n` (nick może mieć przecinek, do 6), `game` zawęża do jednej znanej gry.
    app.get("/api/duels", (req, res) => {
      const keys = [req.query.n ?? []].flat().filter((n) => typeof n === "string").map((nick) => nickKey(nick)).filter(Boolean).slice(0, 6);
      const game = typeof req.query.game === "string" && GAMES[req.query.game] ? req.query.game : undefined;
      res.set("Access-Control-Allow-Origin", "*").json(stats.duels(keys, game));
    });
    // Do których z ostatnich pokoi gracza da się teraz wejść i ile osób w nich siedzi: kod → liczba połączonych. Pełny pokój jest zamknięty (`locked`).
    app.get("/api/rooms", async (req, res) => {
      const codes = String(req.query.kody ?? "").split(",").filter(Boolean).slice(0, 3);
      const found = (await Promise.all(codes.map((roomId) => matchMaker.query({ roomId })))).flat();
      res.set("Access-Control-Allow-Origin", "*").json(Object.fromEntries(found.filter((r) => !r.locked).map((r) => [r.roomId, r.clients])));
    });
    // Profil gracza po nicku (nickKey), publiczny jak rankingi; 404, gdy nick nie ma żadnej partii.
    app.get("/api/profile/:nick", (req, res) => {
      const profile = stats.profile(nickKey(req.params.nick));
      if (!profile) return void res.set("Access-Control-Allow-Origin", "*").sendStatus(404);
      res.set("Access-Control-Allow-Origin", "*").json(profile);
    });
    // Historia stronami: `przed` to id ostatniej partii poprzedniej strony.
    app.get("/api/profile/:nick/history", (req, res) => {
      const before = Number(req.query.przed);
      res.set("Access-Control-Allow-Origin", "*").json(stats.history(nickKey(req.params.nick), Number.isInteger(before) && before > 0 ? before : undefined));
    });
    // Raport gier do ukrytej strony /statystyki: `dni` to okres wstecz, 0 albo brak to całość.
    app.get("/api/report", (req, res) => {
      const days = Number(req.query.dni);
      const since = Number.isFinite(days) && days > 0 ? Date.now() - days * 86_400_000 : 0;
      res.set("Access-Control-Allow-Origin", "*").json({ ...stats.report(Object.keys(GAMES), since), insights: stats.insights(since) });
    });
    app.use("/api/ryby", rybyRouter(stats.ryby, { secure: process.env.NODE_ENV === "production" }));
    app.use("/api/impreza", impreza.router);
    // Błąd licznika nie może zepsuć strony ani serwera.
    app.use(countVisits((page) => {
      try {
        stats.entry(page, "visit");
      } catch (error) {
        console.error("wejście na stronę gry", error);
      }
    }));
    // Strony gier (`/gry/statki`) to pliki .html z budowania frontendu, w adresie bez rozszerzenia i bez ukośnika na końcu.
    app.use(express.static(webDist, { extensions: ["html"], redirect: false }));
    app.get("/gry", (_req, res) => {
      res.sendFile(`${webDist}/gry/index.html`);
    });
    // Ukryty raport, ekran imprezy na telewizor i dema gier to ten sam frontend; bez linku z aplikacji i bez indeksowania.
    app.get(["/statystyki", "/impreza/:code", "/demo/:id"], (_req, res) => {
      res.set("X-Robots-Tag", "noindex").sendFile(`${webDist}/index.html`);
    });
  },
});

server.define("lobby", LobbyRoom);
// SIGTERM (deploy, restart) i nieobsłużony wyjątek: zapis pokoi, dopóki połączenia jeszcze żyją.
server.onBeforeShutdown(saveRooms);
await server.listen(port);
console.log(`listening on :${port}`);

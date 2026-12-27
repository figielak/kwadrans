<!-- telos-area: commit 6be41eab6435f1af995c215b5ad3c1cd0609d383 · 2026-12-23 · paths: apps/server/ -->
# server

## Purpose
Colyseus room, SQLite stats, records, match history and Na ryby, HTTP API.

## Entry points
- `apps/server/src/index.ts` — boot: `restoreRooms` before listening, then the sweep of stale parties, `maxPayload` 32 KB, `/api/*` routes, `/statystyki` and `/impreza/:code`
- `apps/server/src/LobbyRoom.ts:143` `saveRooms`, `:149` `restoreRooms`, `:183` `partyTables`, `:187` `closePartyTables`
- `apps/server/src/LobbyRoom.ts:286` — `onCreate` and message handlers
- `apps/server/src/LobbyRoom.ts:528` `openParty`, `:583` `snapshot`, `:619` `restore`, `:724` `partyAuth`, `:765` `takeOver`
- `apps/server/src/LobbyRoom.ts:1033` `startMatch`, then deadlines (`arm`, `expire`) and `play`, `:1153` `finish`, `:1215` `score` (party points)
- `apps/server/src/LobbyRoom.ts:1248` `measure` (match history), `:1321` `viewFor` (per-player view)
- Impreza: `apps/server/src/impreza.ts` `openImpreza` (SQLite, cached table), `apps/server/src/imprezaApi.ts` `imprezaRouter` (hall, TV, summary, admin, invitations); `apps/server/src/http.ts` `limiter`, `ipOf`
- Tests: `apps/server/src/roomHarness.ts` (sockets), `apps/server/src/impreza.load.test.ts` (30 people, restart with fresh modules and a file database)
- `apps/server/src/history.ts:19` `dailyDay`; `:110` `dailyRanking`, `:122` `duels`, `:138` `dailyTaken`; `apps/server/src/index.ts:42` `/api/daily`, `:50` `/api/duels?n=…&game=…`
- `apps/server/src/stats.ts` — `openStats`: wins, records, record matches, `rooms` table
- `apps/server/src/ryby.ts` `openRyby` (profiles, keys, fish; one transaction per action), `rybyApi.ts` `rybyRouter` (`/api/ryby`, cookie, limits); `rybyZawody.ts` `openContest` (week, attempts, ranking)
- `apps/server/src/history.ts` — `openHistory`: match history, profile, report

## Invariants
- Every move, including the clock's, passes `validateMove`; `MoveContext` comes from the call site, never from the client.
- Limits: 3 rooms per IP (solo 20), 10 messages/s, reactions 3/s, `live` 2/s; IP from `cf-connecting-ip`.
- Snapshot within 5 s of a change and on SIGTERM; `rng` and rate counters are not saved.
- A room closed by the server records no match; a history write error never changes the end of a match.

## Decisions
- Places after a match come from the server (`RoomView.game.places`), also main games (07, D-10); only present `seats` vote in "Inna gra" (07, D-11).
- Daily challenge (19-05, 19-06): only the first started solo attempt from the tile (`source = 'daily'`, today's game) gets the shared layout and enters the daily ranking (`matches.daily = 1`).
- Solo rooms take `SOLO_GAME_IDS`, tournament and daily `MINI_GAME_IDS` (30).
- Igrzyska (29) are a tournament with `cup`: own pool `ZAWODY_IDS`, at least 2 players, no settings, ranking id and history kind of their own.
- `matches.daily` and `match_players.tie` are added by `PRAGMA table_info` (`apps/server/src/history.ts:51`), not `user_version`: a fresh database still passes the version-3 import.

- The clock restarts only when `turn().key` changes, so a game's timeout move must change it (Poprawka, 14).

- Contest (28): fish of a cast come from `sha256` of the secret of the week, never from a public seed; answers carry `me`, not profile ids.
- Impreza (35): a party is data above ordinary rooms, a table is a `LobbyRoom` with `party`; hall and TV poll over HTTP. A finished match is saved at once (`saveNow`), so a crash cannot count it twice.
- Load (35-14): 30 people at 6 tables with 31 pollers peak at 128 MB RSS and hall p95 under 3 ms on a laptop.

## Rejected
- Direct `zod` dependency in `apps/server` — second `@colyseus/core` copy, "seat reservation expired".

## Pitfalls
- Restored seats never pass through Colyseus `_onLeave`: `restore` must lower the head count and call `unlock` itself, or a nearly full room stays locked (35-14).
- Colyseus answers every origin with credentials allowed, so `rybyRouter` strips those headers and refuses other sites (27-07).
- The Na ryby code works as a password: never in logs or URLs; the database holds only hashes of device keys.
- A secrecy test compares each rival's whole view with the observer's; single-field checks miss ids in events (14).
- `maxPayload` 32 KB: new drawing encodings need a size check.


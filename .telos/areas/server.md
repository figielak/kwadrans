<!-- telos-area: commit a7e2679496d10ae0dec9e43f7e91941dbfa46dcc · 2026-12-22 · paths: apps/server/ -->
# server

## Purpose
Colyseus room (lobby, matches, timers, votes, tournament, reconnect, persistence), SQLite stats, records and
match history, and the HTTP API.

## Entry points
- `apps/server/src/index.ts:11-79` — boot: `restoreRooms` before listening, `maxPayload` 32 KB, `/api/*` routes, `/statystyki`
- `apps/server/src/LobbyRoom.ts:130-180` — `saveRooms` and `restoreRooms`
- `apps/server/src/LobbyRoom.ts:244-482` — `onCreate` and message handlers (`pickCup` `:296`)
- `apps/server/src/LobbyRoom.ts:483-602` — `snapshot` and `restore`
- `apps/server/src/LobbyRoom.ts:603-740` — auth (IP limits), join, `takeOver`, leave
- `apps/server/src/LobbyRoom.ts:913-1090` — `startMatch`, deadlines (`arm`, `expire`), `play`, `finish`
- `apps/server/src/LobbyRoom.ts:1091-1160` — `measure` (match history), `update`, `viewFor` (per-player view)
- `apps/server/src/history.ts:19` `dailyDay`; `:110` `dailyRanking`, `:122` `duels`, `:138` `dailyTaken`; `apps/server/src/index.ts:41` `/api/daily` (with `?nick=` adds `me`), `:49` `/api/duels?n=…&game=…`
- `apps/server/src/stats.ts` — `openStats`: wins, records, record matches, `rooms` table
- `apps/server/src/ryby.ts` `openRyby` (profiles, keys, fish; one transaction per action), `rybyApi.ts` `rybyRouter` (`/api/ryby`, cookie, limits)
- `apps/server/src/history.ts` — `openHistory`: `matches`, `match_players`, `game_signals`, profile, report

## Invariants
- Every move, including the clock's, passes `validateMove`; `MoveContext` comes from the call site, never from the client.
- Limits: 3 rooms per IP (solo 20), 10 messages/s, reactions 3/s, `live` 2/s; IP from `cf-connecting-ip`.
- Snapshot within 5 s of a change and on SIGTERM; `rng` and rate counters are not saved.
- A room closed by the server records no match; a history write error never changes the end of a match.

## Decisions
- Places after a match come from the server (`RoomView.game.places`), also main games (07, D-10); only present `seats` vote in "Inna gra" (07, D-11).
- Daily challenge (19-05, 19-06): only the first started solo attempt from the tile (`source = 'daily'`, today's game) gets the shared layout and enters the daily ranking (`matches.daily = 1`); abandoned after the start it still uses the day; a database error means a training game.
- Solo rooms take `SOLO_GAME_IDS`, tournament and daily `MINI_GAME_IDS` (30).
- Igrzyska (29) are a tournament with `cup`: own pool `ZAWODY_IDS`, at least 2 players, no settings, ranking id and history kind of their own.
- `matches.daily` and `match_players.tie` are added by `PRAGMA table_info` (`apps/server/src/history.ts:51`), not `user_version`: a fresh database still passes the version-3 import.

- The clock restarts only when `turn().key` changes, so a game's timeout move must change it (Poprawka, 14).

## Rejected
- Direct `zod` dependency in `apps/server` — second `@colyseus/core` copy, "seat reservation expired".

## Pitfalls
- Colyseus answers every origin with credentials allowed, so `rybyRouter` strips those headers and refuses other sites (27-07).
- The Na ryby code works as a password: never in logs or URLs; the database holds only hashes of device keys.
- A secrecy test compares each rival's whole view with the observer's; single-field checks miss ids in events (14).
- `maxPayload` 32 KB: new drawing encodings need a size check.
- WebSocket test scripts: at most 10 messages/s per client.
- `cf-connecting-ip` can be spoofed if Cloudflare is bypassed.

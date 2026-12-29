<!-- telos-area: commit 2bd0bf149ff67ec3556109719520835888b99758 · 2026-12-29 · paths: apps/server/ -->
# server

## Purpose
Colyseus room, SQLite stats, records, match history and Na ryby, HTTP API.

## Entry points
- `apps/server/src/index.ts` — boot: `restoreRooms` before listening, then the sweep of stale parties, `maxPayload` 32 KB, routes
- `apps/server/src/LobbyRoom.ts:150` `saveRooms`, `:156` `restoreRooms`, `:190` `partyTables`, `:194` `closePartyTables`
- `apps/server/src/LobbyRoom.ts:295` — `onCreate` and message handlers
- `apps/server/src/LobbyRoom.ts:538` `openParty`, `:593` `snapshot`, `:630` `restore`, `:738` `partyAuth`, `:779` `takeOver`
- `apps/server/src/LobbyRoom.ts:1047` `startMatch`, then deadlines (`arm`, `expire`) and `play`, `:1171` `finish`, `:1233` `score` (party points)
- `apps/server/src/LobbyRoom.ts:1266` `measure` (match history), `:1310` `countEntry`, `:1344` `viewFor` (per-player view)
- Impreza: `apps/server/src/impreza.ts` `openImpreza`, `imprezaApi.ts` `imprezaRouter`; `http.ts` `limiter`, `ipOf`
- Tests: `roomHarness.ts` (sockets), `impreza.load.test.ts` (whole party)
- `apps/server/src/stats.ts` — `openStats`: wins, records, record matches, `rooms` table
- `apps/server/src/ryby.ts` `openRyby`, `rybyApi.ts` `rybyRouter`; `rybyZawody.ts` `openContest`
- `apps/server/src/history.ts` — `openHistory`: history, profile, report, daily ranking, duels, `entry` (table `page_entries`)
- `apps/server/src/entries.ts` `countVisits`; `hidden.ts`, `nicki.ts` (owner hides a nick)

## Invariants
- Every move, including the clock's, passes `validateMove`; `MoveContext` comes from the call site, never from the client.
- Limits: 80 rooms in total, 6 per IP (solo 20, party tables free), 10 messages/s, reactions 3/s, `live` 2/s; IP from `cf-connecting-ip`.
- Snapshot within 5 s of a change and on SIGTERM; `rng` and rate counters are not saved.
- A room closed by the server records no match; a history write error never changes the end of a match.

## Decisions
- Daily challenge (19): only the first started attempt from the tile gets the shared layout and `matches.daily = 1`.
- Igrzyska (29) are a tournament with `cup` and the pool `ZAWODY_IDS`.
- New history columns are added by `PRAGMA table_info`, not `user_version`.

- Contest (28): fish of a cast come from `sha256` of the secret of the week, never from a public seed; answers carry `me`, not profile ids.
- Impreza (35): a party is data above ordinary rooms, a table is a `LobbyRoom` with `party`; hall and TV poll over HTTP. A finished match is saved at once (`saveNow`), so it counts once.
- Entry source (39) is the public page; matches count in the first room opened after it.

## Rejected
- Direct `zod` dependency in `apps/server` — second `@colyseus/core` copy, "seat reservation expired".

## Pitfalls
- Restored seats never pass through Colyseus `_onLeave`: `restore` must lower the head count and call `unlock` itself, or a nearly full room stays locked (35-14).
- Colyseus answers every origin with credentials allowed, so `rybyRouter` strips those headers and refuses other sites (27-07).
- The Na ryby code works as a password: never in logs or URLs; the database holds only hashes of device keys.


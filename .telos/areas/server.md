<!-- telos-area: commit 4d9cef0591ab50078b5e6bf1701b2bb724f5a554 · 2026-12-29 · paths: apps/server/, tools/load/ -->
# server

## Purpose
Colyseus room, SQLite stats, records, match history and Na ryby, HTTP API.

## Entry points
- `apps/server/src/index.ts` — boot: `restoreRooms` before listening, then the sweep of stale parties, `maxPayload` 32 KB, routes
- `apps/server/src/LobbyRoom.ts:150` `saveRooms`, `:156` `restoreRooms`, `:190` `partyTables`, `:194` `closePartyTables`
- `apps/server/src/LobbyRoom.ts:295` — `onCreate` and message handlers
- `apps/server/src/LobbyRoom.ts:538` `openParty`, `:593` `snapshot`, `:630` `restore`, `:738` `partyAuth`, `:779` `takeOver`
- `apps/server/src/LobbyRoom.ts:1047` `startMatch`, then deadlines (`arm`, `expire`) and `play`, `:1171` `finish`, `:1233` `score` (party points)
- `apps/server/src/LobbyRoom.ts:1266` `measure` (match history), `:1310` `countEntry` (match from a game page), `:1344` `viewFor` (per-player view)
- Impreza: `apps/server/src/impreza.ts` `openImpreza` (SQLite, cached table), `apps/server/src/imprezaApi.ts` `imprezaRouter` (hall, TV, summary, admin, invitations); `apps/server/src/http.ts` `limiter`, `ipOf`
- Tests: `apps/server/src/roomHarness.ts` (sockets), `apps/server/src/impreza.load.test.ts` (whole party)
- `apps/server/src/stats.ts` — `openStats`: wins, records, record matches, `rooms` table
- `apps/server/src/ryby.ts` `openRyby` (profiles, keys, fish; one transaction per action), `rybyApi.ts` `rybyRouter` (`/api/ryby`, cookie, limits); `rybyZawody.ts` `openContest` (week, attempts, ranking)
- `apps/server/src/history.ts` — `openHistory`: match history, profile, report, daily ranking, duels, `entry` (table `page_entries`)
- `apps/server/src/entries.ts` `countVisits` (visits of `/gry…`, no robots); `apps/server/src/hidden.ts` `openHidden`, `visible`; `apps/server/src/nicki.ts` — owner's command hiding a nick
- `tools/load/rooms.mjs` — load test with bots, instructions in `tools/load/README.md`

## Invariants
- Every move, including the clock's, passes `validateMove`; `MoveContext` comes from the call site, never from the client.
- Limits: 80 rooms in total, 6 per IP (solo 20, party tables not counted per IP), 10 messages/s, reactions 3/s, `live` 2/s; IP from `cf-connecting-ip`.
- Snapshot within 5 s of a change and on SIGTERM; `rng` and rate counters are not saved.
- A room closed by the server records no match; a history write error never changes the end of a match.

## Decisions
- Daily challenge (19): only the first started attempt from the tile gets the shared layout and `matches.daily = 1`.
- Igrzyska (29) are a tournament with `cup` and the pool `ZAWODY_IDS`.
- New history columns are added by `PRAGMA table_info`, not `user_version`.


- Contest (28): fish of a cast come from `sha256` of the secret of the week, never from a public seed; answers carry `me`, not profile ids.
- Impreza (35): a party is data above ordinary rooms, a table is a `LobbyRoom` with `party`; hall and TV poll over HTTP. A finished match is saved at once (`saveNow`), so it counts once.
- Entry source (39) is the public page, counted by day without nick, IP or cookie; a match counts when it really starts, in the first room opened after coming from the page.
- 80 rooms come from the load test on the Pi (39-05): p95 25 ms, 66 MB; games whose moves the server recomputes were not measured.

## Rejected
- Direct `zod` dependency in `apps/server` — second `@colyseus/core` copy, "seat reservation expired".

## Pitfalls
- Restored seats never pass through Colyseus `_onLeave`: `restore` must lower the head count and call `unlock` itself, or a nearly full room stays locked (35-14).
- Colyseus answers every origin with credentials allowed, so `rybyRouter` strips those headers and refuses other sites (27-07).
- The Na ryby code works as a password: never in logs or URLs; the database holds only hashes of device keys.


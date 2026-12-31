<!-- telos-area: commit 72dd2c235986c2081a1387157b78d02d3d171064 · 2026-12-30 · paths: apps/server/ -->
# server

## Purpose
Room, SQLite, HTTP API.

## Entry points
- `apps/server/src/index.ts` — boot: `restoreRooms` before listening, routes
- `apps/server/src/LobbyRoom.ts:156` `saveRooms`, `:162` `restoreRooms`, `:196` `partyTables`, `:200` `closePartyTables`
- `apps/server/src/LobbyRoom.ts:304` — `onCreate` and message handlers
- `apps/server/src/LobbyRoom.ts:556` `openParty`, `:617` `snapshot`, `:654` `restore`, `:763` `partyAuth`, `:813` `takeOver`
- `apps/server/src/LobbyRoom.ts:1117` `startMatch`, then deadlines (`arm`, `expire`) and `play`, `:1244` `finish`, `:1313` `score` (party points)
- `apps/server/src/LobbyRoom.ts:1346` `measure`, `:1390` `countEntry`, `:1424` `viewFor` (per-player view)
- `impreza.ts` `openImpreza`, `imprezaApi.ts` `imprezaRouter`; tests: `roomHarness.ts`
- `apps/server/src/stats.ts` — `openStats`: wins, records, record matches, `rooms` table
- `apps/server/src/ryby.ts` `openRyby`, `rybyApi.ts` `rybyRouter`; `rybyZawody.ts` `openContest`
- `history.ts` — `openHistory`: profile, report, daily ranking, duels, `entry` (table `page_entries`)
- `entries.ts` `countVisits`; `hidden.ts`, `nicki.ts` (hidden nicks)

## Invariants
- Every move, also the clock's, passes `validateMove`; `MoveContext` comes from the call site.
- Limits: 80 rooms, 6 per IP (solo 20, party tables free), 10 messages/s, reactions 3/s, `live` 2/s; IP from `cf-connecting-ip`.
- Snapshot within 5 s of a change and on SIGTERM; `rng` and rate counters are not saved.
- A room closed by the server records no match; a history error never changes a result.

## Decisions
- Contest (28): fish come from `sha256` of a weekly secret; answers carry `me`, not profile ids.
- Impreza (35): a table is a `LobbyRoom` with `party`; hall and TV poll over HTTP. A finished match is saved at once (`saveNow`), so it counts once.
- One-phone Czółko (36): matches live in memory (`locals`); the result is accepted also after a restart.
- Large table: `party.large` gives 15 seats and only `LARGE_GAME_IDS`; `otherGame` skips the vote. One `gathering` large table per party; old `fixedGame` snapshots restore as large.
- Bez filtra (41): `viewFor` cuts `waitingFor` to the viewer in `submit`; the list shows who played.
- Hall and TV get only `visible` fields (37-16).
- Mafia (38): `match.left` names leavers (`RoomView.game.left`); `unseatMember` clears only `member`, so nobody claims the seat.
- Leaving (40): `playForLeft` moves for the absent unless the game has `leave`; `reseat` gives the seat back; `away` keeps series leavers; `withoutLeft` cuts results.

## Rejected
- `user_version` migrations

## Pitfalls
- A timed-out test keeps moving the fake clock of the next one (40).
- Direct `zod` here loads a second `@colyseus/core`.
- A held seat is decided when the 10 minutes expire, not at the disconnect (36-13).
- Restored seats skip Colyseus `_onLeave`: `restore` lowers the head count and calls `unlock` itself (35-14).
- Colyseus allows credentials for every origin; `rybyRouter` strips those headers and refuses other sites (27-07).
- Na ryby code: never in logs or URLs.


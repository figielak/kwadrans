<!-- telos-area: commit 2ea23253fec43c6b8bcbf83f5aaee1366ecd9ec1 · 2026-12-31 · paths: apps/server/ -->
# server

## Purpose
Room, SQLite, HTTP API.

## Entry points
- `apps/server/src/index.ts` — boot: `restoreRooms` before listening, routes
- `apps/server/src/LobbyRoom.ts:163` `saveRooms`, `:169` `restoreRooms`, `:203` `partyTables`, `:207` `closePartyTables`
- `apps/server/src/LobbyRoom.ts:326` — `onCreate` and message handlers
- `apps/server/src/LobbyRoom.ts:597` `openParty`, `:667` `snapshot`, `:706` `restore`, `:820` `partyAuth`, `:869` `reseat`, `:920` `takeOver`
- `apps/server/src/LobbyRoom.ts:1246` `startMatch`, `:1377` `finish`, `:1452` `score`
- `apps/server/src/LobbyRoom.ts:1485` `measure`, `:1530` `countEntry`, `:1564` `viewFor`
- `impreza.ts` `openImpreza`, `imprezaApi.ts` `imprezaRouter`, `ktoZNas.ts` `openKtoZNas`, `tajnaMisja.ts` `openMissions`; tests: `roomHarness.ts`
- `apps/server/src/stats.ts` — `openStats`: wins, records, record matches, `rooms` table
- `apps/server/src/ryby.ts` `openRyby`, `rybyApi.ts` `rybyRouter`; `rybyZawody.ts` `openContest`
- `history.ts` — `openHistory`: profile, report, daily ranking, duels, `entry` (table `page_entries`)
- `entries.ts` `countVisits`; `hidden.ts`, `nicki.ts` (nicks)

## Invariants
- Every move, also the clock's, passes `validateMove`; `MoveContext` comes from the call site.
- Limits: 80 rooms, 6 per IP (solo 20, party tables free), 10 messages/s, reactions 3/s, `live` 2/s; IP from `cf-connecting-ip`.
- Snapshot within 5 s of a change and on SIGTERM; `rng` and rate counters are not saved.
- A room closed by the server records no match; a history error never changes a result.

## Decisions
- Contest (28): fish come from `sha256` of a weekly secret; answers carry `me`, not profile ids.
- Impreza (35): a table is a `LobbyRoom` with `party`; hall and TV poll over HTTP. A finished match is saved at once (`saveNow`), so it counts once.
- One-phone Czółko (36): matches live in memory (`locals`); the result is accepted also after a restart.
- Large table: `party.large` gives 15 seats and only `LARGE_GAME_IDS`; `otherGame` skips the vote. One `gathering` large table per party.
- Hall and TV get only `visible` fields (37-16).
- Kto z nas? and Tajna misja: one game per party in an own SQLite table, no timer: reads move the clock. A result is recorded once by `localId`.
- Look (45): kept in `LobbyPlayer` and `party_members.look`, never in a game state.
- Mafia (38): `match.left` names leavers (`RoomView.game.left`); `unseatMember` clears only `member`, so nobody claims the seat.
- Leaving (40): `playForLeft` moves for the absent unless the game has `leave`; `reseat` gives the seat back; `away` keeps series leavers; `withoutLeft` cuts results.

## Rejected
- `user_version` migrations

## Pitfalls
- Direct `zod` here loads a second `@colyseus/core`.
- A held seat is decided when the 10 minutes expire, not at the disconnect (36-13).
- Restored seats skip Colyseus `_onLeave`: `restore` lowers the head count and calls `unlock` itself (35-14).
- Colyseus allows credentials for every origin; `rybyRouter` strips those headers and refuses other sites (27-07).
- Na ryby code: never in logs or URLs.

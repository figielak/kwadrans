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
- `impreza.ts` `openImpreza`, `imprezaApi.ts` `imprezaRouter`; tests: `roomHarness.ts`, `impreza.load.test.ts`
- `apps/server/src/stats.ts` — `openStats`: wins, records, record matches, `rooms` table
- `apps/server/src/ryby.ts` `openRyby`, `rybyApi.ts` `rybyRouter`; `rybyZawody.ts` `openContest`
- `history.ts` — `openHistory`: profile, report, daily ranking, duels, `entry` (table `page_entries`)
- `entries.ts` `countVisits`; `hidden.ts`, `nicki.ts` (hidden nicks)

## Invariants
- Every move, also the clock's, passes `validateMove`; `MoveContext` comes from the call site, never from the client.
- Limits: 80 rooms, 6 per IP (solo 20, party tables free), 10 messages/s, reactions 3/s, `live` 2/s; IP from `cf-connecting-ip`.
- Snapshot within 5 s of a change and on SIGTERM; `rng` and rate counters are not saved.
- A room closed by the server records no match; a history write error never changes the end of a match.

## Decisions
- Contest (28): fish come from `sha256` of a weekly secret; answers carry `me`, not profile ids.
- Impreza (35): a party is data above ordinary rooms, a table is a `LobbyRoom` with `party`; hall and TV poll over HTTP. A finished match is saved at once (`saveNow`), so it counts once.
- One-phone Czółko (36): matches live only in memory (`locals` in `imprezaApi.ts`); the result is accepted also after a restart.
- Large table: `party.large` gives 15 seats and only `LARGE_GAME_IDS`; the host changes the game at the table (`otherGame` skips the vote). One gathering large table per party (`gathering`). Old snapshots with `fixedGame` restore as large.
- Bez filtra (41): `viewFor` cuts `waitingFor` to the viewer in `submit`; the list shows who played.
- Hall and TV get only the fields listed in `imprezaApi.ts` `visible` (37-16).
- Mafia (38): `match.left` names leavers (`RoomView.game.left`); an admin release (`unseatMember`) clears only `member`, so nobody claims the seat.
- Leaving (40): with 3+ seats at the start the match goes on. `playForLeft` plays the clock's move unless the game has `leave`; `reseat` gives the seat back; `away` keeps series leavers. Results are cut once, in `withoutLeft`.

## Rejected
- `user_version` migrations

## Pitfalls
- A direct `zod` dependency here loads a second `@colyseus/core`.
- A held seat is decided when the 10 minutes expire, not at the disconnect: the match may start after the phone dropped (36-13).
- Restored seats never pass through Colyseus `_onLeave`: `restore` must lower the head count and call `unlock` itself, or a nearly full room stays locked (35-14).
- Colyseus answers every origin with credentials allowed, so `rybyRouter` strips those headers and refuses other sites (27-07).
- The Na ryby code is a password: never in logs or URLs.


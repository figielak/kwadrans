# 35-impreza

## Goal
Impreza: a party for up to 30 people above ordinary rooms. A hall shows people, tables and one shared score; a table is an ordinary room (6 people) that belongs to the party. Free seating, a read-only TV page, a closing summary. It lives 5-10 hours in SQLite and depends on no phone, not even the admin's.

## Done when
- 30 simulated people play at several tables at once and every finished match adds points: 1 for playing, 3 more for first place.
- The party survives a server restart and the admin leaving; the TV page and the summary work.
- Ordinary rooms behave as before: existing room tests pass unchanged.

## Decisions
- **Layer, not a big room**: the party is SQLite data plus an HTTP API; tables stay `LobbyRoom` with an optional `party` code. Rebuilding `LobbyRoom` for many matches would risk every game.
- **HTTP polling every 3 s**, not a second socket: it survives sleeping phones and restarts by itself, and 30 phones make about 10 requests/s.
- **Identity**: a random device key per party, in `localStorage` (`net.ts` `slot` suffix, so `/dev?n=4` frames differ), sent as header `x-impreza-key` and as room option `partyKey`; the database holds only its sha256. No cookie: frames would share it and the socket would not see it.
- **Nick is unique in a party** (`nickKey`) and fixed after joining. The server overwrites the nick at a table with the member's, so room logic keyed by `nickKey` works unchanged.
- **One code space**: party and room codes have the same 4 characters and never collide, so the four fields on Home serve both.
- **Points** are pure functions in `packages/games/src/impreza.ts`; the server only stores results and sums them. Same rule as the evening: only completed matches of 2+ people, no walkover or aborted match.
  - Everyone at the table gets 1; first place gets 3 more, also shared first place, unless everybody shares it.
  - From the third match of the same game with the same people, only the 1 for playing.
  - All single mini games count as one game for that rule (they last a minute). A Turniej, Szybka seria or Igrzyska is one match, scored at its end; its games add nothing.
- **Games**: `PARTY_GAME_IDS` = Statki, Kalambury, Podróbka, Kapsle, Minigolf, Wyścig kurczaków, Państwa-miasta and all `MINI_GAME_IDS`; Turniej and Igrzyska stay. No Kampus Tour, no long solo games. One constant, enforced by the server.
- **Free seating**: anyone in the party enters any table with a place; during a match they watch, as in a room today. No join requests.
- **Limits**: 30 members, 12 tables, 3 new parties per IP per hour. Party tables skip `ROOMS_PER_IP`, because the whole party shares one Wi-Fi address. No per-IP limit on reads for the same reason.
- **End**: the admin ends it, or it ends by itself after 12 h without a join or a result when no table is live. Ending closes the tables; a running match does not count, and the confirmation says how many are running.

## Tasks
- [x] **35-01 Rules and platform docs**
  `KONCEPT.md`: new section „Impreza” (what it is, table = room, hall, TV, summary), platform rules (points, limits, end, identity), API and tables in §3-4; correct „Do 6 graczy”, „Brak publicznej listy pokoi” and the IP limit where Impreza differs. `ZASADY-GIER.md`: scoring section next to Turniej with one worked example. Write the Decisions above in Polish, no em-dashes.
  Accept: every number from Decisions appears once in the right source file.
- [x] **35-02 Tests of the party rules**
  New `packages/games/src/impreza.test.ts`, separate commit before code. Cover: 1 and 1+3; shared first place; everybody tied; one person or no places gives nothing; third match of the same game and people, a changed line-up resets it, mini games share one key; series as one match; table order (points, wins, fewer matches, join order; equal points and wins share a place); titles; `PARTY_GAME_IDS` only holds registered ids, without `long` games.
  Accept: tests fail only because the module is missing.
- [x] **35-03 Party rules**
  `packages/games/src/impreza.ts`, exported from `index.ts`: constants, `partyPoints(rows, earlierSame)`, `partyGameKey`, `partyTable(results, members)`, `partyTitles` (most wins, most matches, most different opponents, inseparable pair, game of the party), view types `PartyView`, `PartyTableRow`, `PartyTvView`, `PartySummary`, zod schemas of request bodies (zod stays out of `apps/server`). Pure: no clock, no randomness.
  Accept: `pnpm --filter @kwadrans/games exec vitest run src/impreza.test.ts`, typecheck.
- [x] **35-04 Storage, tests first**
  `apps/server/src/impreza.ts` `openImpreza(db, transaction)`, opened in `stats.ts` like `openRyby` (`stats.ts:124`). Tables: `parties` (id, code, name, created, active_at, ended_at), `party_members` (party, nick, nick_key, key_hash, admin, joined, removed), `party_results` (party, game_id, game_key, line-up key, at, seconds), `party_points` (result, member, place, points). Codes are reused only after the party ended, so rows hang on `id`.
  Functions: create, find by code, join, member by key, record result (one transaction), table, summary, grant admin, remove, release nick (next device with that nick takes over the points), end, end stale. Cache the score table and drop it on a write.
  Tests `impreza.test.ts` with `:memory:`: 31st person refused, taken nick refused („Ala”/„ala”), release and takeover keep points, reopening the database keeps everything, stale end after 12 h, last admin cannot drop the role without another.
  Accept: new tests and `pnpm test` pass.
- [x] **35-05 Party tables in the room, tests first**
  `apps/server/src/LobbyRoom.ts`; tests in a new `LobbyRoom.impreza.test.ts` with the socket harness of `LobbyRoom.lifecycle.test.ts:1-60`.
  - `onCreate` (`:244`): options `party`, `partyKey`; refuse an unknown or ended party, a stranger and the 13th table. Room codes also avoid live party codes (`:254`).
  - `onAuth` (`:603`): a party table needs a member's key, takes the nick from the party and skips the IP limit; entering by code without a key says „To stół imprezy. Wpisz kod imprezy.”
  - Sitting down elsewhere frees the same member's disconnected seat at another table of the party.
  - `pickGame` (`:262`) and `voteOptions` (`:443`) use `PARTY_GAME_IDS`.
  - `finish` (`:1032`): record a completed match; for a series once, when `isDone`, with places from `standings`. Wrap in `guarded`: a database error never changes the end of a match.
  - `snapshot`/`restore` (`:490`, `:524`): optional `party`, so old snapshots load. `RoomView.party: { code, name } | null` in `packages/games/src/lobby.ts`.
  - Export from the live rooms: tables of a party (code, game, phase, nicks with presence, free places, start time) and closing them with a new close code next to `KICKED_CLOSE_CODE`. Never any game state.
  Accept: 4 tables from one IP work while a 4th ordinary room is still refused; points land once per match and after a restore; all old room tests pass unchanged.
- [x] **35-06 HTTP API, tests first**
  `apps/server/src/imprezaApi.ts` `imprezaRouter`, mounted in `index.ts` at `/api/impreza`; proxy entry in `apps/web/vite.config.ts:8`. Move `limiter` and `ipOf` out of `rybyApi.ts:11-26` to a shared file without changing them.
  Routes: `POST /` create, `GET /:code` exists or ended (no key), `POST /:code/join`, `GET /:code/hall`, `GET /:code/tv` (no key), `GET /:code/summary`, `POST /:code/admin` (grant, remove, release, end), `POST /:code/invite`. Presence in memory: at a table (from rooms), in the hall (polled within 15 s), otherwise away. Removing a member also takes them off the table. Sweep stale parties at boot and hourly.
  Tests: a stranger gets 401, a non-admin 403, wrong bodies 400; the hall and TV answers contain no key, hash, IP or session id; 20 wrong codes per IP per minute, then 429, without blocking members' polling.
  Accept: tests and typecheck pass.
- [x] **35-07 Client connection and routing**
  `apps/web/src/net.ts`: party calls, saved party `mg.impreza${slot}`, `createRoom`/`joinRoom` with party options, last 24 h party for „Wróć do imprezy”. New hook `apps/web/src/party.ts`: poll every 3 s only while visible, at once on return, keep the last view when the server is silent.
  `App.tsx`: no room and a saved party shows the hall instead of Home; a reload returns to the table first, then the hall; leaving a table lands in the hall and skips the evening summary; the new close code opens the party summary. „Wyjdź z imprezy” goes Home and keeps the key.
  Accept: unit tests of the hook's timing and of the choice of screen; `/dev?n=4` frames join as four people.
- [x] **35-08 Home: create and join**
  `Home.tsx`: second action „Zrób imprezę” in the tray (outline, „Utwórz pokój” stays the only filled one), optional name on a small sheet, row „Wróć do imprezy”. The last typed character first asks `GET /api/impreza/:code`, then joins the party or the room; `/?kod=` works for both. A taken nick asks for another one in place, without losing the code. `design/przebudowa/skrypt/start.mjs` must still pass: Home has only 5 px to spare at 360×640.
  Accept: script passes; room by code, party by code, wrong code and taken nick each checked in the browser.
- [x] **35-09 Hall**
  `apps/web/src/screens/Hall.tsx`, its own chunk. Top: name, code, share. Then tables (game, who plays, free places, „Dosiądź się” / „Oglądaj”), top five and my own row, people with status. Tray: „Nowy stół”. A person's sheet: points, matches, „Zagraj razem”. Admin sheet: people, grant admin, release nick, remove, „Zakończ imprezę” with confirmation. Empty states for the first person and for no tables.
  People are told apart by nick and initials, not colour: there are only 6 player colours.
  Accept: 1, 8 and 30 people with 0, 4 and 12 tables at 360×640: no sideways scroll, targets 48 px, `a11y`, `style-guard` and `words` tests pass.
- [x] **35-10 At a table**
  `Lobby.tsx`, `MiniGames.tsx`, `Setup.tsx`, `Vote.tsx`, `Game.tsx`: when `view.party` is set, show only `PARTY_GAME_IDS`, „Wróć do imprezy” instead of leaving to Home, sharing gives the party code, and after a match one line with my points and place in the party replaces `EveningTable`. Ordinary rooms render exactly as now.
  Accept: component tests for both variants; one match in each main party game and one Szybka seria played in `/dev?n=4`, points visible in the hall within 3 s.
- [x] **35-11 Invitations**
  „Zagraj razem” opens a table and invites the person; „Zaproś” in a table's lobby lists people in the hall. The invited see a strip in the hall with „Dosiądź się” and „Nie teraz” and one vibration. Held in memory for 2 minutes, one per pair, lost on a restart; people away or playing cannot be invited, and the button says why.
  Accept: API tests for expiry, repeats and a closed table; tried with two frames.
- [x] **35-12 TV page**
  `/impreza/KOD`: route in `main.tsx` (lazy) and `index.ts` like `/statystyki` (`noindex`), `apps/web/src/screens/ImprezaTv.tsx`. Read-only, landscape, readable from 3 m: large code and address, live tables, top ten, last results, totals. A new result and a new leader get a short show; reduced motion stands still. `navigator.wakeLock` where available, „Łączenie…” over the last data when the server is silent, the summary after the end.
  Accept: screenshots at 1280×720 and 1920×1080 with 4 and 30 people, no scrolling; no private game data in the answer.
- [x] **35-13 Summary**
  `apps/web/src/screens/ImprezaSummary.tsx`, on phones and the TV after the end: podium, my result (points, wins, matches, whom I played most), full table, titles, totals, „Udostępnij”. Reuse the pieces of `Evening.tsx`, `evening.ts` and `share.tsx`. Opens again from Home for 24 h. Empty party: a plain sentence, no podium.
  Accept: shared first place, 2 and 30 people, 360×640 and 1280×720; `Evening` tests unchanged.
- [x] **35-14 Thirty people, restart and admin**
  Test `apps/server/src/impreza.load.test.ts` on the socket harness: 30 people, 6 tables, matches of different games, people changing tables, the admin gone from the start. Restart in the middle through `saveRooms` and `restoreRooms` with a file database. Compare every person's points with an independent sum.
  Separately run the built server with 30 polling clients and 6 tables and record memory and response time in Notes; production has 256 MB.
  Accept: points agree, nobody is lost, memory stays under 200 MB, 95% of hall answers under 100 ms on this machine.
- [x] **35-15 Acceptance**
  Full walk in the browser: create, 4 people by code, two tables at once, reload, sleep and return, dropped connection, admin leaves, server restart, end, summary, TV open all along. Repeat an ordinary room and a solo game. Changelog entry and version, `README.md` dev notes, area files.
  Accept: `pnpm typecheck && pnpm test`, `pnpm --filter web build`, screenshots of every new screen shown to the user.

## Notes
- Order: 01-07 in sequence, then 08-10; 11, 12 and 13 are independent of each other. If time runs out before New Year's Eve, 11 can be dropped without touching the rest.
- Branch: a new one for this phase, from `master`.
- Assumed: a win gives 1 + 3 = 4 points; a series is one match; the list of games follows the earlier talk with the user.
- Assumed: matches at party tables also enter ordinary records, history and rankings by nick, and each table counts as an evening in profiles.
- Out of scope: tables above 6 people (37), one-phone games (36), hand-entered results of games outside the app, sound.
- A QR code on the TV needs a dependency or our own encoder, so the plan has only the code and address; the user may ask for it.
- Risk: a phone asleep at a table holds its seat for 10 minutes, as in rooms today. The hall shows such people as away, and a table with nobody connected is hidden.
- Risk: line numbers come from 2026-12-27 on `fix/limit-mini-gier`; find the names, not the lines.
- Carry-over item 28 (Na ryby data review about 2027-01-20) does not belong here and stays in STATUS.
- Done in 01-06: `PARTY_GAME_IDS` and `partyGameKey` live in `index.ts` (they need `MINI_GAME_IDS`); `POST /:code/invite` moved to 35-11, `PartyView.invites` is empty until then.
- A member with a live connection at one table is refused at another („Siedzisz już przy innym stole”); only a disconnected seat is freed. The client must leave the old table first.
- `apps/server/src/roomHarness.ts` is the shared socket harness for new room tests (use it in 35-14).
- Hall and TV answer 410 after the end; the client then asks for `/summary`.
- Done in 07: `Hall.tsx` and `ImprezaSummary.tsx` are basic working screens, 35-09 and 35-13 replace their looks. `net.ts` already has `createParty`, `joinParty`, `lastParty` for 35-08.
- Browser check: `design/przebudowa/skrypt/impreza.mjs` (needs a build and `PLAYWRIGHT`); `/dev?n=4&impreza` puts the frames in one party.
- Colyseus SDK does not reconnect a connection younger than 5 s (`minUptime`), in ordinary rooms too: the person lands in the hall and sits down again.
- Done in 08: the tray button reads „Impreza” (label „Zrób imprezę”), because the longer text broke „Utwórz pokój” into two lines at 360 px; it hides when the code is full. The sheet and the return row are in `PartySheet.tsx`.
- `GET /api/impreza/:code` does not count codes of live rooms as wrong, since Home asks it about every typed code.
- „Wyniki imprezy” on Home already reopens the summary for 24 h (part of 35-13).
- Done in 09: there is no separate admin sheet; role, release and removal sit in the person's sheet, „Zakończ imprezę” at the end of the list. „Zagraj razem” comes with invitations (35-11); until then the sheet offers the person's table.
- Tables and people keep a fixed order (created, joined), because the hall refreshes every 3 s under a finger.
- `chunk.ts` `lazyScreen` loads own chunks and reloads the page when a deploy removed the old file; use it for the TV page too.
- `impreza.mjs` covers the hall with 1, 2, 8 and 30 people; `w.table` in `shoot.mjs` seats a bot at a party table.
- Done in 10-11 (one commit, same places in the lobby): `RoomView.party.mine` carries my points, place and the gain of the last match from the server, so the line does not wait for polling. Screens read the party from `PartyTableContext` (`partyTable.ts`); `useInvite` (`Invite.tsx`) shares a link in a room and opens the people list at a party table.
- Done in 12-13: `Podium.tsx` and `partySummary.ts` serve the phone and the TV; `tv.ts` `showsAfter` decides what the TV announces. The TV scales by setting the root font size, so all sizes there are `rem`.
- Design round (after 13, asked by the user): running tables stand out in the hall, the match gain is a big „+4” with the climb in places (`PartyMine.was`), the TV fills the screen at a small party and shows „Jak zagrać” when nobody plays.
- Checks: do not run `impreza.mjs` together with the games suite, `obrot.test.ts` then hits its 60 s limit.
- Done in 14: load on the production build of the server (plain node, not the image, cgroup limit 256 MB without swap, Ryzen 7 7735U, not the Pi): 30 sockets at 6 tables, 30 hall pollers and a TV every 3 s, 150 earlier results, 6 minutes. Peak RSS 128 MB (120 MB at start), hall p95 2.6 ms and p99 3.9 ms (3571 answers of about 6.7 KB, no errors), TV p95 3.6 ms, CPU 1.9% of one core, no dropped sockets.
- `impreza.load.test.ts` found a bug in 2.5.0, ordinary rooms too: after a restart a return by code into a nearly full room left it locked. Fixed in `restore` of `LobbyRoom.ts`; mention it in the changelog entry of 15.
- Known limit, not changed: Colyseus refuses a join by code to a room with 6 people before our code runs, so at a full table a person who lost the token waits until the seat is released.
- Done in 15: one continuous evening in the browser with the TV open from start to end (4 people by code, two tables at once, reload, frozen page, dropped socket mid-match, admin gone after handing over the role, server restart mid-match, end, summary), an ordinary room and a solo game; `impreza.mjs`, `start.mjs` and `sciezka.mjs` pass. Points were 9, 4, 3 and 1 as counted by hand.
- Found and fixed in 15: the TV summary overflowed with five titles; `impreza.mjs` had checked it only after one match, without titles.
- After the acceptance, asked by the user: from 7 tables a TV tile shows only the game and nicks (two lines up to 9 tables, one up to 12); time and free places gave way, a running match has the accent colour.

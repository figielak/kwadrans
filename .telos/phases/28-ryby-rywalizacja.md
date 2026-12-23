# 28-ryby-rywalizacja

## Goal
Give Na ryby a reason to come back every week, also for a player who has all the gear and a full album: a weekly contest on equal terms,
species records with a holder, and a home tile that says what is new. Builds on 27 (`ZASADY-GIER.md` §19).

## Done when
Two players on two devices see the same weekly ranking, the holder of every species record, and the news that one beat the other's record;
the week changes on Monday at 00:00 Polish time; the home tile shows the news; an attempt survives a reload and a server restart.

## Decisions
- 28:D-01 (2026-12-23, the user's choice) Scope: contest, species records, live tile. Later, only if the data ask for it: orders („złów 3 okonie”) first, then custom looks (34).
  Not now: weekly boosted species, limited guest fish, trading (33). Never: login streaks, penalties for being away, resetting progress.
- 28:D-02 One contest per week on one water, waters rotate. An attempt is 10 casts with borrowed gear, the same for everybody, so gear bought in the game gives no edge.
  A player has 3 attempts a week and the best one counts. Attempt 1, 2 and 3 have different fish, but each is the same for all players. Reason: more than one visit a week, and fair comparison.
- 28:D-03 Contest fish go back to the water: no coins, album, medals or species records. Otherwise borrowed gear would open Głębina to a beginner. The screen says it before the first cast.
  The score is in points, not coins. The reward is the place, and the podium of the last week stays on show.
- 28:D-04 Rules reuse `act`: an attempt holds its own `Save` with borrowed gear, `hauls` above 0 (no lessons) and a full album (no rewards); points are `trip.coins`. No second copy of the haul, replay or clock check.
- 28:D-05 The fish of a cast come from `sha256(secret of the week, attempt, cast)`, the secret is random and lives only in SQLite. Reason: `createRng` has a 32-bit seed, and the public `dailySeed` would let anyone compute the fish.
  One seed per cast, so a guessed one reveals nothing about the next.
- 28:D-06 An attempt belongs to the week it started in. When the week ends an unfinished one keeps the points it has and cannot be played on. Leaving keeps it open; starting already uses it up. A reload during a haul loses the fish (27:D-07).
- 28:D-07 Records count the catcher, not the owner (33 may move fish). Equal length: the earlier fish keeps the record. A record in a species missing from my album shows holder and length, but no name (27-10 hides names).
- 28:D-08 Players are profiles, shown by nick. The contest opens after the first normal trip, because lessons teach the haul.
- 28:D-09 (2026-12-23, the user's choice) Players read „Połów tygodnia”, not „Zawody”, which is already a group of games in the lobby. Code, tables and routes keep `contest` and `rybyZawody`.
  Never write „w połowie”: it reads as „halfway”; use „miejsce”, „ranking” or „podejście” instead.

## Tasks
- [x] **28-01 Write down the rules**
  `ZASADY-GIER.md` §19: new parts „Zawody tygodnia” and „Rekordy gatunków” from D-02 to D-08, with the borrowed gear per water marked as tuned in 28-03. `KONCEPT.md` §2.6: what others see (nick, points, records).
  Accept: every number and edge case of D-02 to D-08 has one sentence there.
- [x] **28-02 Contest rules as pure functions**
  Tests first in their own commit: `packages/games/src/rybyZawody.test.ts`, then `rybyZawody.ts`.
  `CONTEST` (casts 10, attempts 3, loan per water), `contestWater(week)`, `startAttempt(water, rng)`, `actAttempt(attempt, action, rng, now)` around `act` (only `pick` and `finish`, refuses `buy`, `startTrip` and an 11th cast),
  `publicAttempt` (through `publicSave`, plus casts left), `contestTable(rows)` with shared places. zod schema of the actions here, not in `apps/server`.
  Cover: the same rngs give two players the same fish whatever they picked before; a repeated result; no species in the public view; the end after 10 casts; no rewards; a tie; the input is not mutated.
  Leave `act` and `SAVE_VERSION` alone. Accept: the test file and `pnpm run typecheck` pass.
- [x] **28-03 Tune the borrowed gear and the points**
  Throwaway simulation in the session scratchpad with weak, average and good bots (reaction 26/18/13 ticks, let go at tension 82/72/70, back at 45/45/50), 300 attempts per water.
  Targets: good beats average in 65-85% of weeks (best of 3); average beats weak in at least 70%; one fish gives at most half of the points in at least 80% of attempts; always taking the biggest shadow is not best for average.
  Try coins as points first. If rare fish decide too much, change the points of the contest, never the coins of the game.
  Accept: a table in Notes with fresh seeds; final numbers in `CONTEST`, its tests and `ZASADY-GIER.md`.
- [x] **28-04 Contest in SQLite**
  `apps/server/src/rybyZawody.ts`, opened in `ryby.ts` or `stats.ts:114`. Tables `ryby_weeks` (week, water, secret) and `ryby_attempts` (week, profile, no, state JSON, points, landed, casts, started, ended; unique on week, profile, no), `IF NOT EXISTS`, no `user_version`.
  Week: Monday 00:00 of the process TZ, computed like `dailyDay` in `history.ts:22` with local dates, so that it survives the clock change. The week row is created on first use. Each action is one transaction.
  Tests: Sunday 23:59 and Monday 00:00; both clock-change weeks; two profiles get the same fish; a fourth attempt; an attempt left open over Monday; reopening the file during a haul; the main save stays byte for byte the same.
  Accept: `pnpm --filter server exec vitest run src/rybyZawody.test.ts` passes.
- [x] **28-05 Records and news in SQLite**
  Record of a species: the longest `ryby_fish.mm`, then the lowest id, with the nick of `catcher`; the index `ryby_fish_species` is there. In the transaction of a catch compare with the previous record; when it had another holder, add a row to
  `ryby_news` (species, mm, previous mm, winner, loser, at). `ryby_profiles.news_seen` (last read id) by `PRAGMA table_info`, like `history.ts:51`.
  Tests: a first fish of a species is no news; beating my own is no news; equal length is no news; a repeated result adds no second row; contest fish never count; renaming a player shows the new nick.
  Accept: `pnpm --filter server exec vitest run src/ryby.test.ts` passes.
- [x] **28-06 HTTP API**
  In `rybyApi.ts`: `GET /contest` (week, water, end, my attempts and the open one, table, podium of the last week), `POST /contest/action`, `GET /records` (24 records and the last 10 news), `POST /news/seen`, `GET /tile` (small, read only, does not renew anything
  and never answers 401: no profile gives the plain tile). Same cookie, limits and origin check. Answers carry no profile ids and mark my rows with `me`.
  Accept: tests over real HTTP with two cookies cover both views, a visitor, a player before the first trip, limits and a repeated result.
- [x] **28-07 Play the contest**
  Entry in the harbour (`RybyPort.tsx`), new `RybyZawody.tsx`: water, days left, attempts, borrowed gear, ranking, last podium, one filled button „Podejście 2 z 3”; one line that the fish go back. Fishing reuses `Pool`, `Hol` and `Odslona` with borrowed gear;
  the bar shows points and „Rzut 4 z 10” instead of coins. After 10 casts: points, best attempt, place, who is just above and by how much.
  `rybyNet.ts`: the same endless retry. `mg.ryby.pending` must say whether the haul belongs to the contest, because haul numbers repeat. Split `Game` in `Ryby.tsx` only as far as both modes need it.
  Accept: at 360×640 a bot plays one attempt; a reload between casts and in a haul, 5 s offline at the result and a server restart lose no points beyond D-06.
- [x] **28-08 Records and news on screen**
  Record holder and length on the fish card of the album (`RybyPodglad.tsx`), also for missing species without the name; a crown when it is mine. A list of news in the harbour, unread ones marked; opening it marks them read.
  The reveal gets a line when my catch takes a record („Rekord! Kuba miał 118 cm”), above the album line of `albumNews`. No inflected nicks.
  Accept: two browser contexts: Ala beats Ola's record, Ola sees the news once and the new holder; album and reveal still fit 360×640.
- [x] **28-09 The live tile**
  `Home.tsx`: the small line of the tile „Na ryby” from `GET /tile`, first match wins: „Pobity rekord”, „Nowy połów” (no attempt this week), „2. miejsce”, „album 7/24”, and „album 24 ryb” without a profile or an answer. A dot for the first two.
  There is room for about 14 characters and Home has 5 px to spare, so the full sentence stands on the start screen (`RybyStart.tsx`). The request goes in parallel with the others and never delays Home.
  Accept: `design/przebudowa/skrypt/start.mjs` with the five states: nothing cut, tiles above the tray at 360×640.
- [x] **28-11 The contest gets its own place** (2026-12-23, the user's choice from three mock-ups)
  A notice board on the water of the week instead of plain tiles: the notice, borrowed gear, a slip per attempt, the ranking on planks. After an attempt a harbour scale: every fish moves the needle past the rivals.
  Accept: at 360×640 the empty week, the middle of the week and the summary fit without sideways scrolling; close results never cover each other; reduced motion shows the final picture at once.
- [x] **28-10 Acceptance**
  `CHANGELOG` 2.2.0 in the player's language, `ZASADY.md` (new vibration or animation only if one was added), `DESIGN.md` for the new screens.
  Two contexts at 360×640 against a real server with a movable clock: three attempts, ranking, Monday, last podium, a beaten record, the tile, a restart in the middle; compare each with the database. Reduced motion stands still; p95 of code per frame under 8 ms at 4x CPU throttling.
  All checks of the project pass. Leave the dev servers running.
  Accept: every point of Done when has evidence in Notes.

## Notes
- Assumed: contest unlocked after the first trip; no coins for taking part; ties share a place; the ranking shows everyone, because the group is small.
- Risk: the first player of an attempt can tell others what hides under the shadows. Accepted among friends; three attempts soften it. If it spoils the fun, show rivals' details only after Sunday.
- Risk: a new licence („Od nowa”) gives three new attempts under the same nick. Watch it, do not build a guard.
- Risk: with one or two players the ranking is empty. The own best of the last week should still be a target on the contest screen.
- To decide after four weeks of data: how many profiles have attempts in week 3 and 4 against week 1 (`ryby_attempts`), and where players stop in the main game (`ryby_fish.caught_at`, gear in the save). Then choose orders, looks or nothing.
- For the order of phases: 34 (looks) makes more sense before 33 (trading), because coins lose their use after the last purchase.
- `start.mjs` and the scripts of the 27-14 acceptance show how to drive the game with a bot; the latter lived in a scratchpad, so 28-07 needs a small autopilot again (hold Space below tension 60, let go on „Puść!” and „Szarpie!”).
- `POMYSLY-NA-GRY.md` has the user's uncommitted changes; do not stage it.
- 28-02, for 28-04 and 28-07: every contest action carries `week` and `attempt`, because haul numbers repeat between attempts and a late result must not hit the next one; the server compares both.
  `actAttempt` takes the shared rng of cast `trip.casts + 1` for `finish`, but a private random one for `pick`: the public wait time would otherwise reveal the hidden fish.
- 28-03, final numbers: rod 2 / 3 / 3 (Staw / Jezioro / Głębina), float 4, no sonar; a big fish gives half of its coins as points (`contestPoints`), the rest full coins. `actAttempt` writes the points into the events, the sum and the best fish.
  Fresh seeds 31, 32 and 33, 300 weeks each per water, every haul through `actAttempt`; each bot picks the shadow that pays it best. Bots rebuilt from 26 and 27, landed shares close to those notes (weak lands big fish more often).

  | Target | Staw | Jezioro | Głębina |
  |---|---|---|---|
  | good beats average in 65-85% of weeks | 85, 78, 84 | 82, 86, 81 | 81, 82, 83 |
  | average beats weak in at least 70% | 95-96 | 96-99 | 97-98 |
  | attempts where one fish gives at most half (at least 80%), weak / average / good | 91 / 95 / 98 | 98 / 100 / 100 | 98 / 100 / 100 |
  | average, mean points small / medium / big | 121 / 224 / 117 | 242 / 473 / 301 | 432 / 757 / 63 |

  One seed of nine is 1 point over the first target, the mean of each water is 82-83. Rejected: full coins with the matching rod (good wins 89-99%, big is best for average on Jezioro and Głębina), square-root points (good wins even more often),
  half points with rod 4 in Głębina (90%). Known weakness: in Głębina the bots never want the big shadow, so the choice there is small or medium.
- 28-03, for 28-07: the hint under a shadow must show contest points, not coins, and say that a big fish counts for half.
- 28-04, for 28-06 and 28-07: `openStats(path).ryby.contest` has `act` and `state`. `state` carries profile ids in `table` and `podium`; the API must replace them with `me`. New refusals: `locked`, `week`, `attempt`.
  A repeated `start` of the running attempt is accepted and changes nothing; a result settled before Monday still gets its answer after it, any other late one gets `week`.
- 28-04, pitfall: `ryby_attempts.state` is a `Save`, but nothing converts it, so a bump of `SAVE_VERSION` has to say what happens to attempts of the running week.
- 28-05, for 28-06 and 28-08: `ryby.records()`, `ryby.news(id)` and `ryby.readNews(id, last)`. Rows carry profile ids (`profile`, `winner`, `loser`), so the API must replace them with `me`. `act` also answers `record` (nick and length of the beaten one)
  for the line on the reveal; a repeated result gets it again, because `ryby_news.haul` keeps the haul. My own wins and news older than my licence are never unread.
- 28-06, for 28-07 to 28-09: answers are typed as `RybyContestView`, `RybyRecordsView` and `RybyTileView` in `@kwadrans/games`. `POST /contest/action` takes `{ nick, action }` like `/action` and shares its limit of 10 a second; a start refreshes the nick.
  Every action answers with the whole contest view, a refusal with 409 and the current one. `POST /news/seen` takes `{ last }`, the id of the newest news shown. `GET /tile` gives null without a profile and leaves the cookie alone,
  so the game itself still learns about an unlinked device; `beaten` is only about my own lost records.
- 28-07: the steps of one cast shared by the trip and the contest moved from `Ryby.tsx` to `RybyRzut.tsx` (`Cast`, `Walka`, `Outcome`); the rack of `RybyKoniec.tsx` is now `Zerdz`. The contest keeps its unconfirmed haul in an own key, `mg.ryby.pending.contest`,
  with week and attempt. The harbour already sends it (`loadContest`), because it counts only until Monday; its catch is shown when the player opens the contest.
- 28-07, checked in Chromium at 360×640 against a real server with a fresh database: whole attempts of two players with ranking and summary (138 and 181 points), a reload between casts (points kept) and in a haul (only that fish lost), 5 s offline at the result,
  a server restart in a haul, a page closed before sending (counted from the harbour), the end of the week and an unlinked device (both with a faked answer). The normal save stayed untouched and a normal trip works as before. No page errors.
  The scene of the harbour is 48 px lower to make room for the tile. The tile line holds about 37 characters at 360 px.
- 28-08: the harbour has no free height, so the news open from a bell in its header (`RybyWiesci.tsx`, a sheet with its own scroll); without any news there is no bell. The reveal says „Rekord! Poprzedni: Kuba, 118 cm”, because „miał” would guess the gender.
  Checked in Chromium at 360×640 with two contexts: Ala beats Ola's record, Ola sees „nowe: 1” once and the new holder in the album, also after a reload; a missing species shows holder and length without a name; ten news with long texts fit. No page errors.
- 28-09: `rybyTile` and `rybyNews` in `screens/home.ts` hold the order of the messages; Home asks again after coming back from the game, so a read message is gone at once. The start screen shows the sentence in the place of „Wyprawa trwa”, which goes first.
  `start.mjs` has the new world `ryby-kafel`: five states and a tile request that never answers; nothing cut, 5 px above the tray as before. A real server showed all changes in a row: guest, new contest, place, beaten record, read.
- 28-11: `RybyTablica.tsx` is the board, `RybyWaga.tsx` with `rybyWaga.ts` the scale; `climbed` and `dial` in `rybyZawodyShow.ts` hold their rules. Checked in Chromium at 360×640 and 360×860 with faked weeks (empty, five and eight players, close results,
  a long nick, reduced motion, an attempt whose fish the page no longer knows) and once through the real game and server, there only with a 0-point attempt. Not checked: a real phone, and an attempt with fish played by hand.
- 28-10, evidence for Done when: three contexts at 360×640 against the real server and the production build, server clock moved by a preload, every step compared with SQLite. No page errors; build, types and all tests pass.
  Same ranking for Ala and Ola and equal to the database, also after three attempts; a fourth is refused. Same casts gave both the same fish. Holders of all caught species equal the longest fish in the database for both players.
  Ala beat Ola's roach (30,1 over 26,7 cm): Ola's tile said „Pobity rekord”, the bell showed it once and was quiet after a reload. Every tile text matched the state from the server, on Thursday, after the attempts and on Monday.
  Server killed with SIGKILL during a haul played on screen: the result still counted (9 casts, 9 landed), the attempt went on after a reload. Sunday 23:59 was the same week, Monday 00:00:01 a new one with another water and an empty ranking;
  an attempt left open was refused with a message, the last week stayed untouched and its podium matched the database on both devices.
- 28-10, code per frame at 4x CPU throttling, p95: harbour 5,6 ms, board 1,1, choice of shadow 4,0, haul 1,8, scale 3,3 (limit 8). Reduced motion: board and scale do not change between two screenshots 0,5 s apart.
- 28-10, not checked: a real phone.

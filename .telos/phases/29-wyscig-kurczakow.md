# 29-wyscig-kurczakow

## Goal
Wyścig kurczaków, a main game for 2-6 players: five short heats on a shared track. Hold to speed up, release to brake, pass each obstacle at the right moment.
A hit throws the chicken back, it shakes itself off and runs on. The last obstacle is the one that can turn the order around.
Source: `POMYSLY-NA-GRY.md` §Wyścig kurczaków, reviewed and modelled on 2026-12-22.

## Done when
Rules and tests pass, the user accepts the movement on the dev-only build (29-06), 2 and 6 players with an observer finish five heats on 360×640,
tile and „Jak grać” card are in the lobby, and balance and timing numbers are in Notes.

## Decisions
- 29:D-01 Main game, `id` and files `wyscig-kurczakow` (permanent), no `modes`, no `record`. Five heats, because in one long race an early mistake decides everything.
- 29:D-02 Two stages. Stage 1 (29-01 to 29-06) is the rules of a single run and a dev-only screen with bots. The match, server and release start only after the user accepts it.
- 29:D-03 The heat runs on the phone, the server replays it from the input. A 60 Hz loop in the room would make the chicken wait for Wi-Fi, and sending each press as a move
  would send a full `update()` to everyone. Pattern: `replay` in `packages/games/src/sloik.ts:450`. The server counts finish tick, distance and hits itself.
  As in Owocowy słoik, a changed client could compute a perfect input; the server only guarantees that the result follows from the input.
- 29:D-04 Integers in thousandths of a unit, 60 ticks/s, only `+ - * /`, nothing random after the start of a heat. Constants to tune:
  `MAX_SPEED` 750, `ACCEL` 21, `BRAKE` 50 per tick, `HALF_BODY` 3 units, `STUN` 45 ticks (no control, no hits), `WARN` 24 ticks, `RUN_TICKS` 2700 (45 s).
  Order in a tick: input → stun or speed with the ground → move → hit → finish. A zone is closed when `(tick + offset) % cycle < closed`.
  A hit: part of the body in a closed zone. The chicken lands at `at - knock` with speed 0, always outside zones and grounds, so hits never come in series.
- 29:D-05 Two mechanics only: a zone with a cycle and a ground. A section is 130 units, `at` counts from its start. Values: `at`, depth, cycle, closed, knock.

  | Section | Data |
  |---|---|
  | Młot | 70, 10, 130, 52, 22 |
  | Dwa młoty | 45, 8, 110, 40, 20 and 90, 8, 110, 40, 20, shifted by 55 ticks |
  | Bramka | 70, 6, 150, 75, 12 |
  | Ulica | 60, 12, 110, 34, 26 |
  | Dwupasmówka | 45, 12, 120, 38, 26 and 90, 12, 110, 34, 22, shifted by 30; an island between the lanes |
  | Taśmociąg | ground 30-80 moves back 0.25 units per tick, also when standing; then a gate |
  | Kałuża | ground 35-60: braking 8 instead of 50; then a hammer |
  | Final: Wielki młot | 70, 12, 170, 105, 50 |
  | Final: Brama | 70, 8, 180, 120, 40 |
  | Final: Autostrada | 60 and 72, depth 10, cycle 150, closed 62, knock 50, second lane shifted by 130 |

- 29:D-06 Track: 30 units of start, 5 different sections in random order, a final, the finish; about 800 units, 18 s without stopping. Offsets come from `rng`.
  Heats 1-2 leave out Dwupasmówka and the pair of a ground with a gate. The long cycle and short window of the final let the field catch up with the leader.
- 29:D-07 Phases `run` (55 s = 3 countdown + 45 + 7 for the network) → `reveal` (12 s) → next heat or `over`. `turn()` key is `nonce:heat:phase`.
  Trap: `expire` in `LobbyRoom.ts:943` lists `waitingFor` once, so a phase may change only after the last person's move, or the others would get `pass` in a fresh heat.
- 29:D-08 Moves carry `nonce` and `heat`: `result { input }` (ascending integer ticks of changes, the first is a press, 0 to 2699, at most 800), `pick { option: 0 | 1 }`,
  `next`, and `pass` (distance 0), legal only with the timeout context. The input is not kept in the state. The next track is made on entering the heat, so nothing leaks.
- 29:D-09 A heat gives 1 point for each person with a strictly worse place, the fifth counts double. Finishers by finish tick, then the rest by distance.
  Total: points, then the lower sum of times (45 s when not finished), then a shared place; a shared first place has no winner.
- 29:D-10 The last in the table (tie: worse in the last heat, then later in `players`) may pick one of two finals for the next heat before their „Dalej”. The first is preselected.
  Everyone runs the same track, so this is influence and not a handicap. No slowing of the leader.
- 29:D-11 Chickens pass through each other. Rivals come through `live` (2/s): `(heat - 1) * 2000 + position`, position 0-1999, drawn about 0.7 s late and pale during my own run.
  This is decoration, places come only from the server. After the finish and for the observer the whole world is drawn 0.7 s late, so obstacles and chickens agree.

- 29:D-12 (user, 2026-12-22, replaces D-04, D-05, D-06) The chicken runs by itself; holding crouches and charges, releasing jumps. Five obstacles that each ask something else, a streak for clean landings,
  grain, and a collapsing bridge as the only final. Source: `ZASADY-GIER.md` §17. The input format and the replay (D-03, D-08) stay. D-10 (choosing a final) has nothing to choose now: decide again in 29-07.
- 29:D-13 (user, 2026-12-22, changes D-01, D-02 and D-10) Kapsle, Minigolf and this game form a lobby group „Zawody”: rivalry inside one match, not records. „Igrzyska” (`pickCup`) plays all three in short versions
  (4 rounds, 3 holes, 3 heats) on the tournament engine, with its own ranking `igrzyska`. Source: `ZASADY-GIER.md` §18. Choosing a final is dropped: there is one final.

## Tasks
- [x] **29-01 Specify the run**
  Add the table row and the next free numbered section “Wyścig kurczaków” to `ZASADY-GIER.md`, modelled on §15 Minigolf (`ZASADY-GIER.md:1403`): units, tick order, zones, grounds,
  hits, all sections and finals, track building, input format. Mark match rules as added in 29-07.
  Accept: worked examples for braking into a zone, a hit on the closing tick, the belt while standing and the 45 s end. No undefined number.
- [x] **29-02 Write the failing run tests**
  `packages/games/src/wyscig-kurczakow.test.ts`, header with the Polish checklist. Full speed after about 36 ticks, stop after 15, closing boundary to the tick, landing place, stun,
  belt and puddle, finish tick, distance, end at 2700. Stepping and `replay` give the same state. `isRunInput` rejects not ascending, negative, fractional, out-of-range and over 800 entries.
  Data: landings lie outside zones and grounds, and a search proves that every section and final can be passed without a hit from every tick of its cycle.
  Track: same seed same track, five different sections, limits of heats 1-2.
  Accept: red only because the module is missing. Commit `test(29-02)`.
- [x] **29-03 Implement the run**
  `packages/games/src/wyscig-kurczakow.ts` (`createTrack(rng, heat, final)`, `createRun`, `stepRun`, `replayRun`, `isRunInput`) and the data in `wyscigTrack.ts`, like `minigolfHoles.ts`.
  Export with `Wyscig` names from `packages/games/src/index.ts`, not yet in `GAMES`.
  Accept: 29-02 passes, `pnpm run typecheck` passes, a replay of 2700 ticks takes under 5 ms on this machine.
- [x] **29-04 Tune the windows with bots**
  Script in the session scratchpad over the real run: weak, average and good bots with an error of timing, and one that always holds. At least 1000 heats per mix of 2, 4 and 6.
  Gates: the average bot finishes at least 90% of heats; the first at the final loses the heat in 25-45% of cases at 4-6 players and at least 20% at two;
  always holding beats the average bot in at most 5% of heats. Change `ZASADY-GIER.md` and tests first, then constants. If one skill level wins almost always, widen the windows.
  Accept: a table in Notes, gates met on fresh seeds.
- [x] **29-05 Build the dev-only run**
  `apps/web/src/games/WyscigKurczakow.tsx` with drawing in `wyscigDraw.ts`, route `/dev/kurczaki` in `apps/web/src/main.tsx` behind `import.meta.env.DEV && location.pathname === "/dev/kurczaki"` and loaded with `lazy`.
  Canvas 2D, loop with an accumulator as in `Sloik.tsx:225-255`. The track runs up the screen, the camera shows about 130 units, 95 of them ahead. Five pale bots, 3-2-1, 45 s, „Jeszcze raz”.
  The whole track is the hold area: pointer capture, release on `pointerup`, `pointercancel`, `lostpointercapture`, hidden tab and lost focus, `touch-none select-none`, no context menu,
  second finger ignored, space bar on a computer. Closed zones read without colour (lowered hammer, shut wings, car in the lane); the warning is a shadow and a twitch for `WARN` ticks.
  A hit: an arc, feathers, shaking off, vibration `mistake`. „Na styk!” when passing under 6 ticks before closing, no points. The final dims the sides.
  Accept: a heat finishes at 360×640 without scrolling, p95 frame work under 8 ms at 4x CPU throttling, and the production bundle does not contain `dev/kurczaki`.
- [x] **29-06 Decide on the movement**
  Tell the user it is ready and leave the dev servers running. Questions: after a hit, do you want to try again at once; do you know why the chicken was hit;
  does the final keep you in suspense; is it still fun after five heats? At most two tuning rounds.
  Accept: the answer is in Notes. If the movement does not please, stop: drop the phase with `telos`, remove the module, screen, route and rules section.
- [x] **29-07 Specify and test the match**
  Rules first in `ZASADY-GIER.md` (phases, moves, points, tie, picking, timeout), then failing tests, checklist from `ZASADY.md` §2 with 2 and 6 players:
  points per heat, double fifth heat, not finished by distance, sum of times, tie on top, picker and tie of pickers, `pick` after `next` or by someone else, default final,
  second result, wrong heat, `pass` from a client, timeouts of several people in one phase (D-07), `turn().key` not changed by a rival's result, the same view for `""`.
  Add the game to `index.test.ts` and a strategy to `zapis.test.ts:17`.
  Accept: red only because the definition is missing. Commit `test(29-07)`.
- [x] **29-08 Implement and register the match**
  `GameDefinition` in the module from 29-03. State: `players`, `nonce`, `heat`, `phase`, `track`, `results`, `points`, `ticks`, `options`, `picker`, `choice`, `ready`. Register in `GAMES`.
  Accept: `pnpm --filter @kwadrans/games test` passes, including `zapis.test.ts`.
- [x] **29-09 Add the live position**
  New kind `position` in `GameDefinition.live` (`core.ts:46`) and `apps/web/src/live.ts:6`; `liveDots` draws no fraction for it. The test at `packages/games/src/index.test.ts:85` says today that
  main games have no `live`: change it on purpose, first, together with the table in `KONCEPT.md`. Pass `liveStore` from `Game.tsx:72` to the game; `LiveContext` alone only sends.
  Values of another heat are ignored, and a rival moves smoothly between the last two.
  Accept: tests for encoding, an old heat and smoothing in a pure helper; no change to `LobbyRoom.ts`.
- [x] **29-10 Connect the run to the room**
  Mount in `Game.tsx`. The start of a heat is counted once from the first `msLeft` (`now + msLeft - 52 s`) and kept in `sessionStorage` under `nonce:heat` with the input.
  Refresh: catch up to now without drawing, standing from the refresh on. Send the result again until it is seen in `results`. At 45 s send the input as it is.
  A side bar shows the whole track with all markers; six chickens on narrow lanes with initials, mine larger in the middle in the player's colour.
  Accept: two players finish a heat in `/dev?n=2`; a refresh in a run does not restart it; an offline moment during the run changes nothing after reconnect.
- [x] **29-11 Build the reveal and the end**
  Table of the heat: place, time or distance, points, sum; the two finals as cards for the picker, „{nick} wybiera finał” for the rest, „Dalej”, then `WaitingNote`.
  Sums on the header dots keep the value from before the heat until the reveal (`SCORE_ON_DOTS`). End: `RoundTable` with heats in columns. No gendered forms („Meta! 3. miejsce”).
  With reduced motion the chickens and obstacles still move, feathers and shakes disappear.
  Accept: the reveal with 6 players fits at 360×640 with the action in the tray.
- [x] **29-12 Finish lists and documents**
  `Lobby.tsx` (`ICONS`, `BLURBS`, `BOARD_GAMES`), `howToPlay.ts`, `format.ts`, `header.ts`, `vibrate.ts`, `moments.ts` and the tests that list games. Remove the dev route.
  Documents: `KONCEPT.md` §1, §2.2 and the `live` table, `ZASADY.md` §5 (canvas exception), `DESIGN.md`, `README.md`, `POMYSLY-NA-GRY.md`.
  Accept: `pnpm typecheck && pnpm test` pass.
- [x] **29-13 Check the room, size and balance**
  `LobbyRoom.test.ts` and `LobbyRoom.restore.test.ts`: six results in a row, a forged time ignored, timeout for several people, restart in `run` and `reveal`, takeover by nick,
  a picker who left the connection, walkover, rematch, 800 inputs under the 32 KB message limit. Full matches with bots: lead changes in the fifth heat, ties, match length.
  Accept: no change to `LobbyRoom.ts`; sizes, replay time and balance in Notes.
- [x] **29-14 Accept and prepare the release**
  Checklist from `ZASADY.md` §6 in `/dev` at 360×640: 2 players, then 6 with an observer, five heats driven by Playwright. Refresh, hidden tab, timeout, 500 ms of delay, tie, rematch, a rival leaving.
  Look at screenshots of the run, a hit, the final, the reveal and the end. One new changelog entry (next minor version) with its test. Update the area notes.
  Accept: `pnpm typecheck && pnpm test` and `pnpm --filter web build` pass. No push, leave the dev servers running.

## Notes
- 29-14, second part (2026-12-23), production build and real server at 360×640: a run played on screen reaches the finish and the server repeats it to the tick, also after a refresh in the run and with 500 ms of delay each way at 6 players.
  Hidden tab for 5 s and to the end of the run (the result leaves by itself), refresh in run, reveal and end, limits of run (55 s) and reveal (12 s), tie, rematch, walkover, lobby, ranking of wins, observer beside 2 players: all pass, no page errors.
  A full room has no place for an observer at 6 (room limit 6), the server tests cover it. Fixed: the title of the reveal was cut at the left edge while it popped in. Hidden tab and delay were simulated in Chromium.
  60 random tracks of all levels can be finished without a hit with ±2 ticks to spare; before a hammer one waits by holding longer than the full charge. Not checked: a real phone.
- 29-06 accepted (user, 2026-12-22: „Tak jest okej”) after the rebuild of D-12.
- 29-13 (2026-12-22): 6 results, forged time, timeout, 800 inputs, walkover, five idle heats with a tie, rematch, restart in run and reveal pass. `LobbyRoom.ts` changed only for Igrzyska.
  Full matches with bots (26-78 matches per row, assumed errors, so only a rough guide): 3.1-3.8 min. The only leader after heat 4 loses the match in 9 / 34 / 50% with 2 / 4 / 6 average players,
  0 / 14 / 15% in mixed groups. Good players win 84 / 62 / 38%. Skill decides more than in the old gates; no tie on top in any match.
- 29-14 (2026-12-22): headless 360×640 with bots over the real server: five heats at 2 with a refresh in heat 2, 6 players, 4 with an observer, Igrzyska. No console errors, the server repeats the screen to the tick.
  Fixed: the Igrzyska line in the header pushed Kapsle and Minigolf 14-20 px past the screen. Not checked: a real phone, a hidden tab, 500 ms of delay.
- 29-06 verdict 1 (user, 2026-12-22): obstacles are trivial and all the same with another look, holding does not engage, the final is like the rest, too little reward; seeing the others live is good.
  Balance of round 1 (bots, seed 77, 60-160 heats per row, so ±4-6 points; assumed errors weak 5, average 3, good 1.5 ticks):
  first at the bridge loses 19% / 39% / 55% with 2 / 4 / 6 average players, but 14% / 23% / 13% in mixed groups. Finishes: weak 78%, average 99%, good 100%. Falls 7.7 / 3.2 / 1.8.
  Tapping all the time or only full jumps never finishes. Open: skill now decides more than in the old gates (25-45% at 4-6); tune only if the movement is accepted.
  Answer: tuning round 1 of 2 = D-12. Trampoline fixed after the user read it as impossible: any touch bounces, water starts right behind it; the balance numbers above are from before that fix. Notes of 29-04 and 29-05 below describe the old movement.
- 29-05 (2026-12-22): `/dev/kurczaki`, `?seed=N` repeats the same tracks. Three heats (one per final) finished at 360×640 without scrolling, and the replay from the input matched the screen.
  Frame work at 4x CPU throttling, headless: p95 1.5 ms, longest 3.4 ms (script time only, not a real phone). Release on up, cancel, lost capture and blur, the second finger and the space bar were checked.
  The production bundle has no trace of the route. Bots live in `wyscigBots.ts`: delete it with the route in 29-12. „Jeszcze raz” moves to the next heat, so heats 3-5 show the hard sections.
- 29-04 (2026-12-22) changed the numbers of D-04 and D-05; `ZASADY-GIER.md` §17 is the source. `STUN` 45 → 55, knock on normal sections 14-17 (puddle 32),
  finals moved to 90-100 with knock 80-85 and cycles 180-190. The puddle hammer is at 64 and the gate after the belt at 100, both free in D-05.
- 29-04 bots on the real run, fresh seeds 20261 and 555, 3000-8000 heats per row. Error of timing: weak 11, average 7, good 3 ticks (assumed, not measured on people).

  | Mix | First at the final loses | Always holding beats average | Average finishes |
  |---|---|---|---|
  | 2 average | 21.1% | 3.0% | 99.6% |
  | 2 mixed | 19.8% | 2.6% | 99.6% |
  | 4 average | 36.2% | 3.1% | 99.6% |
  | 4 mixed | 34.5% | 2.7% | 99.5% |
  | 6 average | 44.3% | 2.8% | 99.6% |
  | 6 mixed | 44.5% | 2.9% | 99.7% |

  Median heat 26.6 / 25.5 / 24.2 s, hits 2.2 / 1.7 / 1.2 for weak / average / good. A good player wins 63% at two mixed and 28% at six.
  The gates at the final are met on the edge: 2 mixed is 0.2 points under 20% (noise ±0.6), and one seed gave 45.2% at six. Two and six players move together, so widening one breaks the other.
- 29-03: a replay of 2700 ticks takes about 2 ms cold and 0.1 ms warm.
- Assumed: the user ran `/telos:plan 29` without changes after three questions were put to them, so no contact between chickens, the double last heat with the picked final,
  and the early dev-only build count as accepted.
- Assumed: all numbers in D-04 to D-07. A typical match is 3.5-4 min, the worst case 5 × (55 + 12) s, about 5.6 min.
- Planning model (2026-12-22, 3000 heats, invented bot errors, no belt, no puddle, limit 40 s): median heat 28.5 / 25.5 / 23.5 s for weak / average / good,
  not finished 30 / 14 / 0%, hits 7 / 4 / 0.6. Always holding: 82% not finished. First at the final loses 35% at 6 players, 11% at two.
  Four equal bots: the leader loses the lead in the fifth heat in 42% of matches, 21% without doubling. Good against average and weak: first in 92%.
- Risk: hold and release may get dull after two heats; bots cannot show it, hence the stop at 29-06.
- Risk: skill may decide too much and two players see few reversals. First knob: the window of the final, never hidden help.
- Risk: a photo finish on screen may differ from the result, because rivals are 0.7 s late. Show places only from the server.
- Risk: a long press on iOS can open a menu or lose the finger; Playwright cannot confirm it.
- Out of scope: collisions, items, steering, upgrades, sound, a shared replay, a mini-game version.
- Shared files, touched mostly in 29-08 to 29-12: `packages/games/src/` `index.ts`, `core.ts`, `index.test.ts`, `zapis.test.ts`; `apps/web/src/` `main.tsx`, `live.ts`, `vibrate.ts`,
  `moments.ts`, `index.css`, `games/colors.ts`, `screens/*`; server tests; the documents. Phase 26 also edits `main.tsx` and `index.ts`.
- Independent of phases 14 and 30. Take the section number, counts and version from the files at the time of work.
- `POMYSLY-NA-GRY.md` has the user's uncommitted changes: keep them and never stage them silently.

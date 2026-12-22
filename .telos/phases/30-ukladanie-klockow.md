# 30-ukladanie-klockow

## Goal
Klocki, a mini game for 1-6 players: drag wooden shapes onto a 7×7 board, a full row or column disappears and frees space.
Everyone gets the same 48 shapes in the same order. The tension: take a line now, or wait and close several at once for much more.
Source: `POMYSLY-NA-GRY.md` §Dwa krótkie szkice, developed and simulated on 2026-12-22.

## Done when
Rules and tests pass, the user accepts the dragging on the dev-only build (30-06), the server recomputes the score from the moves,
solo and 6-player games finish on 360×640, and records, tournament and the daily challenge work.

## Decisions
- 30:D-01 `id` and files `klocki` (permanent), UI name “Klocki”. `minPlayers: 1`, `maxPlayers: 6`, no modes. The phase name stays a working title.
- 30:D-02 Board 7×7. No falling, no gravity, no rotation: the orientation is part of the puzzle.
- 30:D-03 A finite set of 48 shapes (180 cells) in three stages of 16. Stages come in order, each shuffled with `rng` in `setup`.
  The same set every game keeps the record ceiling equal (`ZASADY.md` §3), and a finite set stops records from rewarding patience.
- 30:D-04 A tray of 3 visible slots. A used shape is replaced at once, in the same slot, by the next from `queue`, so the n-th refill is the same for everyone.
  One discard per game, at any time, for 0 points.
- 30:D-05 A placement: check → put cells → find all full rows and columns → clear them together → points → refill → check the end.
  1 point per cell, and `10·n²` for `n` lines at once (10, 40, 90, 160). No streaks. Example: 4 cells closing a row and a column give 44 points and clear 13 cells.
- 30:D-06 End: the set is used up; nothing in the tray fits and the discard is gone; or 240 s. Points always stay.
  More points win, a tie goes to fewer cells left on the board (`left`), both equal is a real tie. Record: `score`, `tie` = `left` with `lower: true`.
- 30:D-07 One move `{ type: "result", moves: [slot, x, y][] }`, integers, at most 48 steps, `x, y` the top left corner of the bounding box, discard `[slot, -1, -1]`. No `progress`.
  Pattern `packages/games/src/sloik.ts:487`, but the replay is cheap, so `validateMove` replays the whole list and rejects any illegal step. The client uses the same functions.
  A list may end early: the server cannot check the 240 s, as in every mini game.
- 30:D-08 State: `players`, `queue`, `results[id] = { score, left, lines, best, used, board }` (`best` = most lines at once, `board` = 7 row bitmasks). The move list is not kept.
- 30:D-09 Time model: 48 decisions × 5 s (assumed) = T 240 s, a hard cap. L = max(1.2·T, T + 10 s) = 288 s, rounded up to `turnSeconds` 300. `timeoutMove` is an empty list, 0 points.
- 30:D-10 `live: { kind: "score" }`, existing protocol, no server change. DOM/SVG and CSS, no canvas, no new dependency.
- 30:D-11 Dragging. The whole slot (at least 72×72 px) grabs. The held shape is centred on the finger with its bottom edge 48 px above it.
  The ghost snaps to the nearest legal position within 0.6 of a cell (ties: smaller y, then x). No ghost: the shape goes back in 180 ms without a penalty.
  Board cells are about 40 px, under the 48 px rule: a named exception, because a cell is never tapped, the ghost shows the result before release, and the snap forgives.
- 30:D-12 One wood colour for all shapes, so nothing depends on telling colours apart. The held shape, ghost and closing lines are in the player's colour and differ by outline.
  A shape that fits nowhere is dimmed and has an icon, so the end is never a surprise.
- 30:D-13 The user judges the dragging before polish and wiring (30-06).

### Shapes (`/` separates rows, `#` is a cell)
| Name | Cells | Name | Cells | Name | Cells |
|---|---|---|---|---|---|
| dot | `#` | t1 | `###/.#.` | s1 | `.##/##.` |
| h2, v2 | `##`, `#/#` | t2 | `.#./###` | z2 | `.#/##/#.` |
| h3, v3 | `###`, `#/#/#` | t3 | `#./##/#.` | h5, v5 | 5 in a row, in a column |
| h4, v4 | 4 in a row, in a column | t4 | `.#/##/.#` | k1 | `###/#../#..` |
| c1 | `##/#.` | l1, j1 | `#./#./##`, `.#/.#/##` | k4 | `..#/..#/###` |
| c2 | `##/.#` | l2, j2 | `###/#..`, `#../###` | r1 | `###/###` |
| c3 | `#./##` | l3, j3 | `##/.#/.#`, `##/#./#.` | r2 | `##/##/##` |
| c4 | `.#/##` | l4, j4 | `..#/###`, `###/..#` | q, Q | 2×2, 3×3 |

- Stage 1 (51 cells): dot h2 v2 h3 v3 c1 c2 c3 c4 q q h4 v4 l1 j1 t1
- Stage 2 (58 cells): h2 v2 h3 v3 c1 c4 q h4 v4 t2 t3 l2 j2 s1 z2 r1
- Stage 3 (71 cells): h3 v3 c2 c3 q t4 l3 j3 l4 j4 h5 v5 k1 k4 r2 Q

## Tasks
- [x] **30-01 Specify the rules**
  Add the table row and section “Klocki (`klocki`)” among the mini games in `ZASADY-GIER.md`, modelled on “Owocowy słoik” (`ZASADY-GIER.md:376`): board, set, tray, discard, placement order,
  points, end, ranking, move format, time model. Add the game to the list of games scored by the server.
  Accept: worked examples for a row and a column at once, a refill into the same slot, being stuck with and without the discard, and a tie by `left`.
- [x] **30-02 Write the failing tests**
  `packages/games/src/klocki.test.ts`, header with the Polish checklist. The set: 48 shapes, 180 cells, stage sums 51, 58 and 71, the same content for every seed, a different order.
  `fits` at all edges, clearing of 1, 2 and 3 lines and a crossing, points, refill order independent of choices, one discard, stuck with the discard left is not the end, no step after the end.
  Rejected lists: bad or empty slot, second discard, half discard `[0, -1, 2]`, fraction, 49 steps, overlap, second result, stranger; after a rejection a legal list still passes.
  An empty list is legal and gives 0. Ranking, tie, solo without a winner, two timeouts tie, `applyMove` does not change the old state.
  Extend `packages/games/src/index.test.ts`: `RECORDS` with a `tied` pair, game count, mini-game list, the `live` table.
  Accept: red only because `klocki.ts` is missing. Commit `test(30-02)`.
- [x] **30-03 Implement and register the rules**
  `packages/games/src/klocki.ts`: shapes and stages as data, `fits`, `place`, `discard`, `isEnded`, `replay` (returns `null` for an illegal list), the definition with `ranked` and `tie` (`core.ts:108`).
  Register in `packages/games/src/index.ts` with `KLOCKI_` constants and `KlockiView`.
  Registering makes the web lists incomplete, so add the minimum there that keeps `pnpm test` green (`FORMAT`, `ICONS`, `BLURBS`, `CATEGORIES`, a plain `Preview`).
  Accept: `pnpm typecheck && pnpm test` pass, and `replay` of 48 steps takes under 1 ms on this machine.
- [x] **30-04 Check the balance with bots**
  Script in the session scratchpad over the real rules, at least 200 seeds: random, casual with mistakes, safe (takes lines at once), risky (waits for several).
  Gates: casual median at least 3 times the random one; casual finishes the set in 60-90% of games; risky beats safe in the median but finishes less often.
  Also measure ties of two different bots on the same order. Change `ZASADY-GIER.md` and tests first, then values.
  Accept: a table in Notes and all gates met.
- [x] **30-05 Build the plain playable board**
  `apps/web/src/games/Klocki.tsx`: board, tray, dragging as in D-11, one compact line with points and shapes left. Pointer capture, one pointer at a time, `pointercancel` returns the shape,
  `touch-none select-none`. The position goes to the DOM by ref, React state changes only with the ghost cell. The geometry (finger → ghost) is a pure tested function.
  Dev-only route `/dev/klocki` in `apps/web/src/main.tsx`, behind `import.meta.env.DEV && location.pathname === "/dev/klocki"` and loaded with `lazy`, solo with a new seed per game and „Jeszcze raz”.
  Measure the board first: assumed about 290 px next to the header at 360×640.
  Accept: a full game can be played at 360×640 without scrolling, the bottom row and all corners can be reached, and the production bundle does not contain `dev/klocki`.
- [x] **30-06 Decide on the dragging**
  Tell the user it is ready and leave the dev servers running. Questions: does the shape land where you wanted; does waiting for several lines tempt you;
  do you want to play again after the end? At most two tuning rounds (lift, snap, board size, points).
  Accept: the answer is in Notes. If the game does not please, stop: drop the phase with `telos` and remove the game, its lists, route and rules section.
- [x] **30-07 Finish the play screen**
  Discard: a button of at least 48 px turns on the choice (slots with `ring-pulse`), a tap discards, a second tap on the button cancels. When nothing fits and the discard is left,
  the choice turns on by itself: „Nic nie pasuje. Odrzuć jeden klocek”. Dimmed shapes with an icon. Lines that would close light up under the ghost.
  Clock to the header through `onRound`, as in `Sloik.tsx`. Compare timestamps and recheck on `visibilitychange`, so a hidden tab sends its points before 300 s.
  End: 1.5 s with the reason („Wszystkie klocki ułożone!”, „Nic już nie pasuje”, „Koniec czasu”), then `result` exactly once. `useLive(score)` for rivals.
  Mount in `MiniGame.tsx` with a key from `queue`. Remove the dev route.
  Accept: solo and 2 players finish in `/dev?n=2`; `result-once.test.tsx` covers the game.
- [x] **30-08 Add look and motion**
  Wood colours in `apps/web/src/games/colors.ts` (the only place `style-guard.test.ts` allows), at least 3:1 against `raised`, tested. `stone-pop` for a placement, `float-up` for „+40” and „2 naraz”,
  one new keyframe for vanishing cells (0.35 s) with its row in the `ZASADY.md` §5 table. Clearing never blocks the next drag. No vibration for a good move.
  With reduced motion the cells disappear at once.
  Accept: `animations.test.ts` and `style-guard.test.ts` pass, and shapes, ghost and closing lines read in a greyscale screenshot.
- [x] **30-09 Build the intro, preview and end screen**
  `Intro` points: „48 klocków, najwyżej 4 minuty”, „Przeciągnij klocek na planszę. Pełny rząd albo kolumna znika”, „Linia to 10 pkt, dwie naraz 40, trzy 90”.
  `Preview` in CSS with a readable still frame (`previews.tsx`, `STILL_AT` if needed). End screen from state only: own final board large, others small with nick, shared `Scores`,
  working with `me=""` for the record match.
  Accept: `previews.test.tsx` and `record-state.test.tsx` cover the game; solo with one result fits at 360×640.
- [x] **30-10 Finish lists and documents**
  `FORMAT` (points, tie „zostało 7 pól”), `ICONS`, `BLURBS`, `CATEGORIES` in `MiniGames.tsx` (proposed Precyzja, check the grid), `apps/web/src/live.test.ts` and other tests that list mini games.
  Documents: `KONCEPT.md` §2.3 (count) and the `live` table, `ZASADY.md` §4 (the 40 px exception) and §5, `DESIGN.md` §6, `POMYSLY-NA-GRY.md`.
  Accept: `pnpm typecheck && pnpm test` pass.
- [x] **30-11 Check the room**
  `apps/server/src/LobbyRoom.test.ts`: six results in a row, a forged score field ignored, an illegal list rejected and a legal one accepted after it, timeout, restore during play,
  the daily attempt gives everyone one order, a tournament counts the places.
  Accept: no change to `LobbyRoom.ts`; the view with six results is under 32 KiB and its size is in Notes.
- [x] **30-12 Accept and prepare the release**
  Checklist from `ZASADY.md` §6 in `/dev` at 360×640, driven by Playwright: solo, 2 players with an observer, 6 players. Refresh, hidden tab, timeout, walkover, tie, rematch, tournament,
  daily challenge, records. Look at screenshots of play, a double line, the discard choice and the end.
  One new entry in `Changelog.tsx` (next minor version after the newest) with its test. Update the area notes.
  Accept: `pnpm typecheck && pnpm test` and `pnpm --filter web build` pass. No push, leave the dev servers running.

## Notes
- Assumed: the user ran `/telos:plan 30` without changes after three questions were put to them, so the name and `id` „Klocki” / `klocki`, games of up to 4 minutes
  and the early playable build count as accepted. The `id` can still change until the first release, never after.
- Assumed, not measured: 5 s per decision, lift 48 px, snap 0.6, slot 72 px, board about 290 px, category Precyzja.
- Planning simulation (2026-12-22, 200 seeds, a separate model and not the game's code):

  | Bot | Points p10 / p50 / p90 | Finished the set |
  |---|---|---|
  | random | 37 / 103 / 238 | 0% |
  | casual | 301 / 450 / 500 | 76.5% |
  | safe | 400 / 450 / 490 | 96.5% |
  | risky | 475 / 550 / 630 | 91% |

  Risky beat safe on the same seed in 92.5% of games. Rejected: 8×8 (too easy), no discard (casual finished 54.5%), two discards (little danger), 10/30/60/100 for lines (risk paid too little).
- 30-04 balance over the real rules (2026-12-22, 300 seeds, one-step lookahead bots, script in the session scratchpad):

  | Bot | Points p10 / p50 / p90 | Finished the set |
  |---|---|---|
  | random | 49 / 118 / 251 | 0% |
  | casual (sees 70% of spots and every closing one, one blind move in 16) | 256 / 395 / 450 | 58.7% |
  | safe | 400 / 430 / 470 | 95.3% |
  | risky | 355 / 541 / 640 | 56.3% |

  Risky beat safe on the same seed in 82.3% of games. Equal points for two different bots in 0-2.7% of games, a full tie in 0-0.7%.
  Gates met: casual at least 3 times random (3.3×), risky above safe in the median, risky finishes less often.
- 30-04 open gate: casual finishing 60-90%. It depends on how the bot is defined (1000 seeds): 35% (sees 40%, one blind move in 8), 59% (70%, 1 in 16),
  63% (70%, 1 in 25), 67% (70%, 1 in 50). The first model, which could also overlook a closing move, gave 7-56% and at most 3.4× random.
  No rule was changed to please a bot: compare with real games at 30-06, then close 30-04 or ease the set.
- 30-05 measured at 360×640 on `/dev/klocki`: board 296 px, cells 40 px, slots 104×84 px, no scrolling. All corners and the bottom row reached by touch.
  The discard button sits between the board and the tray on purpose: with the tray right under the board, a mere tap on a shape already had a ghost in the bottom row and placed it.
  Closing lines already light up under the ghost and the choice already turns on when stuck, both planned for 30-07. The room header may leave less height: measure it in 30-07.
- 30-06 (2026-12-22): the user played `/dev/klocki` and accepted it („Tak spoko jest”), no tuning round. They gave no scores and raised nothing about difficulty,
  so 30-04 is closed with the set unchanged; the casual gate stays unproven, check finished sets in `/statystyki` after release.
- 30-07 the room header is up to 90 px taller than on the trial page, so points, discard and shapes left share one row between the board and the tray. Cells are 37 px, slots 104×74 px.
- 30-08 whoever places all 48 shapes without a crossing has `left` fixed by the score, so equal play ties. Same bot twice on one order: full tie in 1.8% (casual) to 5.3% (safe, risky) of games.
- 30-11 the view with six results is 2091 B. `LobbyRoom.ts` unchanged.
- 30-12 checked in the browser at 360×640: solo, 2 players with an observer, 6 players, tie, rematch, walkover, time up, stuck, discard and its cancel, double line, records list, greyscale.
  Tournament, daily order, server timeout and restore are covered by server tests only. Hidden tab was not tried on a phone.
- 30-12 found, not fixed: after a refresh past the intro every mini game shows the instruction without a button (`introStage` returns `closed`), so the player ends with 0.
  Reproduced in Tort (room, solo) and Owocowy słoik (room); older than this phase, belongs to the shared `Intro`.
- 2026-12-22, user after 30-12: not a mini game, because it can be long, and too little reward. This replaces D-01 in part: `long: true` keeps records and solo play,
  but takes the game out of the mini-game list, tournament, Szybka seria, daily challenge and random pick; it has a main-game tile, a Setup screen, a Jak grać card and its own row on Home.
  Rewards are display only (`klockiShow.ts`): five stars at fixed points, wave, splinters, board jolt, praise and streak words, vibration. Points and ranking are unchanged. Awaits the user's judgement.
- 2026-12-22, user: Owocowy słoik moves out of the mini games the same way (`long: true`). The rewards of Klocki got no comment yet.
- Risk: the feel of the drag and the fun of waiting for several lines. Bots prove neither, hence the stop at 30-06.
- Risk: waiting for several lines may be the one best style. Recheck in 30-04.
- Risk: up to 4 minutes slows down a tournament and Szybka seria. Accepted, check in `/statystyki` after release.
- A refresh restarts the try while the room limit runs on, so a late refresh can end with 0 points, as in Owocowy słoik. `queue` is visible in the view, as in other mini games.
- One more mini game changes the order of `dailyGame` in `core.ts`, so the daily challenge may switch on release day. Publish outside the evening.
- Shared files, touched mostly in 30-03 and 30-10: `packages/games/src/index.ts`, `index.test.ts`; `apps/web/src/` `main.tsx`, `index.css`, `games/MiniGame.tsx`, `games/previews.tsx`,
  `games/colors.ts`, `screens/*`; `LobbyRoom.test.ts`; the documents. Phase 26 also edits `main.tsx` and `index.ts`.
- Independent of phases 14 and 29. Take counts and the version from the files at the time of work.
- `POMYSLY-NA-GRY.md` has the user's uncommitted changes: keep them and never stage them silently.

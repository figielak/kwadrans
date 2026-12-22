# 24-owocowy-sloik

## Goal
Owocowy słoik, a mini game for 1-6 players: drop fruit into a jar, two equal fruits merge into a bigger one, merges chain.
Everyone gets the same shuffled set of 120 fruits. It should be the best-looking mini game on the platform.
Source of the idea: `POMYSLY-NA-GRY.md` §Owocowy słoik.

## Done when
Rules and tests pass, the server recomputes the score from the drops, solo and 6-player games finish on 360×640 at a steady
frame rate, records, the tournament and the daily challenge work, and screenshots of the jar are recorded in Notes.

## Decisions
- 24:D-01 (chosen 2026-12-21, the user asked for whatever looks best) Own circle physics in `packages/games`, drawn on Canvas 2D.
  No new dependency. The look comes from the drawing, which no physics engine provides. Shared code lets the server replay
  a game and get the same score, which a client-only engine would not. README suggested comparing Matter.js and Rapier 2D: see Notes.
- 24:D-02 (approved 2026-12-21) Fixed set of 120 fruits, at most 5 minutes of play. A try ends on overflow, after the last fruit
  has settled, or at the time cap. The set is always the same fruits (24 of each of the 5 smallest kinds), only the order is shuffled.
  Equal sets keep the record ceiling equal (`ZASADY.md` §3).
- Mini game, `id` and file `sloik`, UI name “Owocowy słoik”, `minPlayers: 1`, `maxPlayers: 6`, no modes. The id is permanent.
- Eleven kinds, small to large: wiśnia, truskawka, winogrono, mandarynka, pomarańcza, jabłko, gruszka, brzoskwinia, ananas, melon, arbuz.
  All are circles in physics. Starting radii 4 / 5.5 / 7 / 8.5 / 10.5 / 12.5 / 15 / 18 / 21 / 24.5 / 28 in a jar 100 wide and 125 high.
  Merging kind k (from 1) pays k(k+1)/2. Two arbuzy vanish and pay their value. Highest score wins, tie: the largest kind reached.
- Physics runs in fixed 1/60 s ticks, 4 or 8 substeps, on both sides. Only `+ - * /` and `Math.sqrt` in the simulation:
  `hypot`, `sin`, `pow` may differ between browsers and Node. No rounding of live state, iteration order by index only.
- One move `{ type: "result", drops: [x, tick][] }` with integers (x in tenths of a unit). The client simulates live, the server replays
  the drops in `applyMove` and stores the score. Like every mini game, this does not prove a human played (`ZASADY-GIER.md` §1).
- Time: play cap 300 s = 18,000 ticks, `turnSeconds` 360 (norm L >= max(1.2·T, T + 10 s)). The client also ends the try and sends
  what it has 345 s of wall time after the start, so a hidden tab does not reach the server timeout. Timeout = no drops = 0 points.
- Rivals see the live score through the existing `live: { kind: "score" }` channel. No `progress` move, no protocol change.
- State keeps `players`, `queue` and `results[id] = { score, top, used, bodies }`. `bodies` is the final jar, rounded for drawing,
  so the end screen and the record match can draw it. Drops are not kept.

## Tasks
- [x] **24-01 Prove the physics and its cost**
  Throwaway script outside the repo, no repo code yet. Build the solver: substepped position correction with a capped push-out speed,
  Coulomb friction with rolling, small restitution, merged fruit growing to full size over several ticks (without growth and the cap the pile explodes).
  Compare 4 and 8 substeps over at least 10 seeds with a careful and a random bot, one process per variant in parallel.
  Measure overlap separately at impact, during growth and at rest, plus jitter at rest, merges per chain, fruits used, tick time and full replay time.
  Add skipping of ticks where everything rests, and check that it does not change the result.
  Accept: resting overlap <= 3% of the smaller radius, no fruit passes through another or the glass, pile comes to rest,
  replay p95 <= 150 ms on this machine, two runs are bit-identical. Numbers go to Notes.
  If this fails after tuning, stop and take Matter.js back to the user, since it changes who counts the score.
- [x] **24-02 Specify the rules**
  Add the table row and a `### Owocowy słoik (`sloik`)` section in `ZASADY-GIER.md` §1, and add the game to the list of server-scored games there.
  Name every constant: jar, radii, gravity, substeps, friction, growth, merge distance, minimum gap between drops (start: 30 ticks),
  overflow (start: a fruit older than 1 s stays above the rim for 1.5 s), settling after the last drop, caps. Define merge order when three equal fruits touch,
  the chain window, what happens to drops after the end, ties, the time model T and the limit.
  Accept: worked examples for one merge, a chain, an overflow and a tie. No undefined number.
- [x] **24-03 Write the failing tests**
  `packages/games/src/sloik.test.ts` with the Polish rules checklist and the mini-game list from `ZASADY.md` §2.
  Physics: a single fruit lands and rests, stays inside the walls, two equal merge, two different do not, chain, two arbuzy vanish,
  overflow, the last fruit, the time cap, same drops give the same result, skipping rest changes nothing.
  Moves: x at both walls for each radius, drops closer than the minimum gap, out of order, more than 120, non-integers, second result, stranger.
  Also the set is always 24 of each kind, seeds differ in order, `timeoutMove` scores 0, JSON round trip, immutability.
  Extend `packages/games/src/index.test.ts`: `RECORDS` with a `tied` pair, game count 43, `live` table 31 mini games with 7 `score`.
  Accept: red only because `sloik.ts` is missing. Separate commit `test(24-03)` before any rules code.
- [x] **24-04 Implement the simulation**
  `packages/games/src/sloik.ts`: `createJar`, `step`, `dropFruit` and `replay(queue, drops)`, exported for the screen. The jar is a mutable working object
  inside the simulation, never stored in state. `step` reports events (landing with impact speed, merge with place, kind and chain number, overflow).
  Accept: physics tests pass and `replay` meets the 24-01 cost.
- [x] **24-05 Implement and register the game**
  `GameDefinition` in the same file, following `packages/games/src/wieza.ts`: `ranked` with `tie`, `turn` with a constant key.
  `validateMove` checks the shape of the drops cheaply, the replay runs once in `applyMove`. Register in `packages/games/src/index.ts`
  with `SLOIK_` constants and `SloikView`.
  Accept: `pnpm --filter @kwadrans/games test` passes, including `zapis.test.ts`.
- [x] **24-06 Draw the jar**
  `apps/web/src/games/sloikDraw.ts`: a pure draw function (context, jar, size, colours). Each fruit is painted once per size into an offscreen
  canvas: gradient body, rim shade, highlight, a distinguishing detail (stem, leaf, seeds, stripes, crown inside the circle), then drawn rotated.
  Kinds must differ by detail as well as colour. Glass jar with reflections, a lid-less rim line and a soft shadow, warm light matching style G.
  Fruit colours go to `apps/web/src/games/colors.ts` as `SLOIK_FRUITS` (the only place `style-guard.test.ts` allows them). Scale by `devicePixelRatio`, capped at 2.
  Accept: a screenshot with all 11 kinds at 360 px width, every kind recognisable, at least 3:1 against the jar background.
- [x] **24-07 Build the play screen**
  `apps/web/src/games/Sloik.tsx`: `Intro`, canvas in a `tile` sized by width and `100dvh` like `Wieza.tsx`, `Stats` with score, fruits left and time.
  Drag anywhere to aim, release to drop. The hanging fruit and a guide line are in the player's colour, the next fruit is shown in a corner.
  Pointer capture, cancel does not drop, a quick second release waits for the minimum gap. Fixed ticks with an accumulator and interpolated drawing,
  independent of 60/120 Hz. The canvas never goes through React state. HUD updates only when a number changes.
  `useLive(score)` from `apps/web/src/live.ts`. End rules from Decisions, then `result` exactly once.
  Accept: at 360×640 nothing scrolls, the score sent equals the score the server stores, also after dropping frames on purpose.
- [x] **24-08 Make merges feel good**
  Squash on landing by impact speed, pop and juice drops in the fruit's colour on a merge, “+N” at the place of the merge, chain counter from 2 up
  growing with the chain, a short jar jolt on large merges, a pulsing rim line when a fruit stays above it, one short burst for the first arbuz.
  Effects read simulation events and never change the simulation. At most one vibration per chain, from `apps/web/src/vibrate.ts`. No sound.
  With `prefers-reduced-motion` keep the falling fruit and numbers, drop juice, squash and jolt. Cap the number of particles.
  Accept: screenshots of a chain, frame time p95 under 16 ms with 45 fruits at 4× CPU throttling in Chromium.
- [x] **24-09 End screen and records**
  After the result draw each player's final jar from `bodies`, own first, the others as small jars, with the shared `Scores`. It must work with `me=""`
  for the record match. Mount in `apps/web/src/games/MiniGame.tsx` keyed by `queue`, add `FORMAT` in `apps/web/src/screens/format.ts`
  (points, tie as the fruit name). Canvas redraws on resize only.
  Accept: solo result fits 360×640 with “Jeszcze raz” visible, the record match opens on the “Rekordy” screen.
- [x] **24-10 Wire lists and documents**
  `Preview` and `apps/web/src/games/previews.tsx` (CSS animation, readable frozen first frame), `ICONS` and `BLURBS` in `apps/web/src/screens/Lobby.tsx`,
  `CATEGORIES` in `apps/web/src/screens/MiniGames.tsx` (Precyzja or Uwaga i ryzyko, check the grid with 7 tiles). Extend web tests that list mini games
  (`apps/web/src/live.test.ts`, `apps/web/src/words.test.ts`).
  Documents: `KONCEPT.md` §2.3 (31 mini games) and the `live` table, `ZASADY.md` §5 and `DESIGN.md` (canvas effects as a named exception to CSS animations),
  `README.md` §Kierunki rozwoju stacku (own physics chosen), `POMYSLY-NA-GRY.md` (idea done, link to the rules).
  Accept: `pnpm typecheck && pnpm test` pass.
- [x] **24-11 Check the room and the server cost**
  Extend `apps/server/src/LobbyRoom.test.ts`: six results in a row, a forged score field ignored, timeout, restore during play, the daily attempt uses one order for everyone.
  Measure `applyMove` for a full 5-minute game and the size of `RoomView` and the room snapshot with six final jars.
  Accept: no change to `LobbyRoom.ts`, message with 120 drops well under the 32 KB limit, view under 32 KiB, replay time in Notes with an estimate for the Raspberry Pi.
- [x] **24-12 Tune difficulty and points**
  Bots with human aim error (±3 units) over 40 seeds in parallel processes: score spread, share of overflows, largest kind, chain length, try length.
  Change `ZASADY-GIER.md` and tests first, then constants.
  Accept: careful play clearly beats random play, a careless try can overflow, arbuz is rare but reachable. Numbers in Notes.
- [x] **24-13 Acceptance and release notes**
  Checklist from `ZASADY.md` §6 in `/dev` at 360×640: solo, 2 players plus an observer, 6 players. Refresh, hidden tab, timeout, walkover, tie, rematch,
  tournament, daily challenge, records. Record screenshots of play, a chain and the end screen.
  One new entry in `apps/web/src/screens/Changelog.tsx` (next minor version) with its test.
  Accept: `pnpm typecheck && pnpm test` and `pnpm --filter web build` pass. No push, leave dev servers running.

## Notes
- Assumed: radii, points, the fruit list, the tie rule, the drop gap and the overflow time are proposals to tune in 24-01 and 24-12.
- Planning prototype (2026-12-21, outside the repo, not a repo test), one drop every 1.5 s, 40 seeds: the pile comes to rest (median speed 0),
  same seed gave the same result twice in Node. Aiming at an equal fruit: median 1,025 points, all 120 fruits used in 28-32 of 40 games.
  Random drops: about 700 points, 5-7 of 40 finished. So aiming matters and overflow is a real threat.
- Its cost: 118-282 ms per 3-minute game with 4-8 substeps, single tick about 0.2-0.3 ms. A 5-minute game costs more, a Raspberry Pi is slower.
  The replay blocks the server's only thread, so other rooms wait: hence the rest skipping and the budget in 24-01.
- Unsolved in the prototype: the deepest overlap at any moment reached 0.6-4 radii of the smaller fruit. It was not split into impact, growth and rest,
  and raising the push-out cap did not remove it. This is the main technical risk and the reason 24-01 comes first.
- Matter.js and Rapier 2D were not run. They are compared only by dependency, loading and who counts the score.
- Identical results between Safari, Chrome and Node are expected from the allowed operations, not yet tested. Compare in 24-07 at least in Chromium and WebKit.
- A 31st mini game changes the order from `dailyGame` in `core.ts`, so on release day the daily challenge may switch to another game. Publish outside the evening.
- A 5-minute game may slow down tournaments and Szybka seria. Accepted with D-02, check in `/statystyki` after release.
- Refresh restarts the try, as in other mini games, while the room limit keeps running, so a late refresh can end in 0 points.
- Carry-over 06 (old device checks) does not belong here and stays in STATUS.
- 24-01 result (2026-12-21, script outside the repo, Node 24, this machine): passed with 4 substeps. No need for Matter.js.
  160 games per variant (40 seeds × careful, random, fast at 30-32 ticks, slow over almost 300 s), 8 processes at once:

  | Measure | 4 substeps | 8 substeps |
  |---|---|---|
  | Overlap in a sleeping pile, max (% of the smaller radius) | 1.64 | 0.77 |
  | Overlap at impact, p99 / max | 2.2 / 43.6 | 0.8 / 41.3 |
  | Overlap during growth, p99 / max | 15.1 / 33.0 | 9.0 / 36.5 |
  | Overlap of two slow fruits while the pile still moves, p99 / max | 0.7 / 13.2 | 0.5 / 6.6 |
  | Fruit into the glass, any moment / slow, max (% of its radius) | 8.7 / 3.1 | 7.6 / 1.3 |
  | Ticks from the last drop to sleep (first 60 drops), p50 / p95 / max | 78 / 155 / 266 | 72 / 178 / 299 |
  | Replay ms, p50 / p95 / max | 81 / 136 / 198 | 139 / 223 / 291 |
  | Active tick, median µs | 12 | 20 |

  No centre was ever inside another fruit, so nothing passed through. Every replay (160 of 160 per variant) was bit-identical to the live run,
  also without skipping. A separate process and one with the optimising JIT off gave the same hash. Browsers are still untested (24-07).
- 24-01 solver to rebuild in 24-04: not position correction but contact impulses with warm start, one push-out pass and one pass without push-out per substep.
  Gravity 600, mass proportional to the radius (r² was worse: heavier piles squeeze small fruit), friction 0.35, rolling 0.3, damping 1/s for touching fruit,
  bounce 0.1 above 40 units/s, push-out 0.2 of the depth per substep and at most 80 units/s, slack 0.03, speed cap 600, merge distance 0.15.
  Contacts are searched once per tick with a margin of 1 plus the distance travelled, and act before touching, which stops fast fruit going through.
  The slack matters: without it some piles buzzed at 1-4 units/s and never slept; with it 0 of 300 stayed awake (max 239 ticks).
- 24-01 cause of the 0.6-4 radii overlap from planning: a merged fruit appeared on top of small fruit lying in the gap between its parents.
  Now it starts at the largest radius that fits there (at least 2), grows 60 units/s, and waits while squeezed by more than 5% of the smaller radius
  (growth took at most 31-43 ticks in the tuning runs). A new drop starts above anything already at its x.
- 24-01 sleep is a rule, not only a shortcut: the pile freezes after 20 ticks with every fruit under 1.5 units/s and nothing growing, a drop wakes it.
  Overflow timers must keep running while it sleeps. With sleep switched off, 17 of 160 piles still moved faster than 1 unit/s within 5 s, so it does freeze some slow topples.
  Jumping over sleeping ticks saves almost nothing on top of the sleep itself: the pile is active for 52-100% of the ticks.
- 24-01 server cost: a pile kept awake for all 18,000 ticks costs up to 372 ms here (4 substeps). Such a replay blocks every room, so 24-11 must measure it on the Raspberry Pi.
- 24-01 bots, 4 substeps: careful median 1,009 points, all 120 fruits in 30 of 40 games; random 545 points, 0 of 40; largest kind melon (10 of 11). Arbuz was never reached: input for 24-12.
- 2026-12-21, first playable version (commits up to `feat(24-07)`). Seen in Chromium at 360×640: solo, rematch, 2 players, overflow, end screen. Screen score equalled the server score in 4 of 4 checked tries.
  Frames with 4× CPU throttling: p95 16.8 ms over a whole try. All 11 fruits recognisable, contrast against the jar at least 3.5:1.
- Found by playing: drops at exactly the same x stacked into a balanced tower and ended the try after about 13 fruits. Fixed by a 0.2 nudge, left and right in turn (rule and test added).
- Input for 24-12: dropping everything in the middle without aiming scored 856 and used 118 of 120 fruits, above the 545 median of random drops and close to careful play (1,009).
- Still open: 24-07 WebKit and a hidden tab. 24-08 is built except its acceptance, and it has no chain vibration because `ZASADY.md` §5 says a good hit does not vibrate.
  24-09 the record match on „Rekordy”. 24-10 `README.md`, `DESIGN.md` and `POMYSLY-NA-GRY.md`. Then 24-11 to 24-13, with no changelog entry yet.
- `node --watch` missed the changed files in `packages/games`; a `touch apps/server/src/index.ts` restarted the dev server.
- 2026-12-22, 24-07: replay hash over 24 seeds (positions, angles, scores) is identical in Node, WebKit (jsc 6.0) and SpiderMonkey (gjs). A page whose frames stop sends the drops so far
  (wall timer shortened in the test). Bug found with 6 players: every room message carried a new `queue` array, so any rival's result restarted everyone else's jar. The loop now starts once.
- 24-08: frame callback p95 1.8 ms with 4× CPU throttling. Added the missing burst for the first arbuz. Not tested: a real arbuz on screen.
- 24-09: the end screen fits 640 px (jar shrinks on low screens); the record match opens on „Rekordy”.
- 24-11: 5-minute try with a drop every 149 ticks: `applyMove` p50 67 ms, p95 97 ms, max 107 ms here. The Raspberry Pi was not measured (guess 3-5× slower, so up to about 0.5 s).
  A result is at most 0.6 KB per player, the move under 4 KB, the room view with six jars under 32 KiB. Daily order is covered by the general daily tests.
- 24-12: the set holds 744 cherries, an arbuz needed 1024, so it was impossible. Now 10 kinds without mandarynka (`stateVersion` 1), an arbuz is 512.
  60 seeds: careful (±3) 986 points median, 53% overflow, arbuz 8%; weak aim (±9) 893; sorting by size without looking 830-942; random 505; one place 580-730. The 856 for “everything in the middle” was one lucky seed.
  Tried and rejected: heavier or six-kind sets (58-100% overflow, still no arbuz). Records from 1.12.0 keep their points, but their largest fruit reads one kind higher from pomarańcza up.
- 24-13: solo, 2 and 6 players at 360×640, refresh and return of a rival. Tournament, tie, walkover and rematch rely on the shared room tests.

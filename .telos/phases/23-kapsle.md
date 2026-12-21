# 23-kapsle

## Goal
Kapsle, a main game for 2-6 players with 8 simultaneous shots per player, collisions and a central scoring target.
Aim for 3-5 minutes. A player should be able to see exactly how a rival knocked them off the target.

## Done when
Rules and tests pass, 2 and 6 players finish 8 rounds on 360×640, shots stay secret until reveal, and balance simulations and `/dev` timing are recorded.
Every viewer sees the same finish, including round 8. The game has a lobby tile, instructions, rankings and a working rematch.

## Decisions
- 23:D-01 (approved 2026-12-21, no trials with people or on a real phone, balance simulation right after 23-05) Adopt the proposed first version below. Keep the stable id `kapsle` and name “Kapsle”.
  One board, no modes, dependencies, mini-game record, `live` channel or new room protocol.
- 23:D-02 (approved 2026-12-21, replaces the per-round reset) Caps stay where they stopped. Only caps that left the table or scored 5
  return to a start, shifted along the circle when it is occupied. Gaps are 36 degrees, not 20. A private `stay` move skips the shot.
- Space starts evenly on a circle so everyone travels the same distance to the target.
  Use a circular table with one visible open stretch midway between each pair of neighbouring starts.
  This preserves rotational symmetry for any player count and allows both bank shots and knockouts.
- Initial tuning in table units: radius 100, cap radius 6, starts at radius 72 or 82.
  Shuffle four of each once in `setup` with `rng` to vary the required power. Later radii apply to returning caps only and stay secret.
  Each gap spans 36 degrees. When the centre reaches radius 94 moving outwards, a gap (including its edges)
  removes the cap for this round. The remaining rim reflects it. An eliminated cap stops interacting immediately.
- 23:D-03 (approved 2026-12-21) A cap scores the best ring its edge touches, the 5 ring grows from 10 to 13,
  and in duels caps bounce off each other at 0.5 instead of 0.85. The rim keeps 0.85.
- 23:D-04 (requested 2026-12-21, narrows D-03) Scoring 5 needs at least 3/4 of the cap width on the 5 ring (centre within 10). Other rings still score on touch.
- Award every cap by its final position. Rings 13 / 25 / 45 / 60 pay 5 / 3 / 2 / 1 respectively, best matching ring wins.
  Off target or out scores 0. No bonuses for hits. Highest total over 8 rounds wins (0-40), equal totals share places.
- Follow `packages/games/src/licytacja.ts` for concurrent hidden choices. Each round is `aim` (25 s) then `reveal` (10 s).
  Advance early on all confirmations. Include the last reveal before `over` so players see the decisive shot.
  The nominal ceiling is 8 × (25 + 10) = 280 s, excluding connection and recovery delays. Measure typical duration separately.
- Drag anywhere on the board in the direction of travel to avoid running out of screen near the rim.
  Drag length controls power. Draw a private arrow from the cap and show power. Allow repeated edits until “Strzel”.
  Hide predicted landings. An aim timeout leaves the cap stationary but hittable, including for points if pushed.
  Reveal ends with “Dalej” (“Wyniki” on round 8) or automatic confirmation when time runs out.
- Resolve all shots in one pure server simulation, independent of packet order. Send a compact sampled path for the latest
  reveal only, including collision and exit times, plus authoritative final positions and points. Keep just round scores for history.
  This avoids a per-frame network loop, divergent client physics and a growing room snapshot.

## Tasks
- [x] **23-01 Specify the rules**
  Add the table row and section in `ZASADY-GIER.md` before tests. Specify the board, units, boundaries, starting angles,
  gesture mapping, shot ranges, equal masses, launch speed, friction, restitution, collision tolerances, step and stop limits
  as named constants. Document simultaneous contacts, both timeouts, observation, scoring, ties, disconnects and the last reveal.
  Accept: worked examples cover a bank, a knockout, a cap on a line and a tied total. No undefined physical or timing rule.
- [x] **23-02 Write the failing physics tests**
  Start `packages/games/src/kapsle.test.ts` with the Polish rules checklist. Test isolated shots, monotonic range,
  all ring boundaries, head-on and glancing hits, a stationary target, chain reactions, rim, gap endpoints and removal.
  Include two mirrored shots, six simultaneous centre shots, near-tangency and maximum speed. Compare rotated and relabelled
  fixtures within tolerance, check no missed collisions, energy gain, invalid numbers, unresolved overlaps or infinite motion.
  Accept: expected outcomes are independent of solver code. The focused Vitest run is red before implementation.
- [x] **23-03 Write the failing match tests**
  Extend the same test file with the full `ZASADY.md` §2 checklist using `createRng`, legal moves and seeded fixtures.
  Cover 2-6 seats, shuffled schedule, all input boundaries, wrong phase, duplicate, stale round or nonce, forged timeout,
  observer, unknown id, privacy, deadlines, immutability, JSON, every winner, ties and the eighth reveal.
  Change message order for identical choices and compare outcomes. Check an all-timeout match ends.
  Accept: run `pnpm --filter @kwadrans/games exec vitest run src/kapsle.test.ts` red. Keep 23-02/03 together in
  a separate tests-only commit before rules code when commits are authorised, per AGENTS.md.
- [x] **23-04 Implement motion and scoring**
  In `packages/games/src/kapsle.ts`, implement table geometry, launch vectors, fixed steps, speed decay, rim and exits.
  Bound travel per substep against cap radius to prevent tunnelling. Stop below a speed threshold with a hard iteration cap.
  Score final centres before display rounding. Keep simulation inputs immutable and independent of clocks and screen size.
  Accept: isolated motion, stopping, exits and scoring fixtures pass.
- [x] **23-05 Resolve collisions and record the replay**
  In the same module solve contacts from a common step state, with bounded iterative impulse and overlap correction.
  Never derive contact priority from arrival order or session ids. Preserve sharp turns when sampling the replay.
  Bound replay size and pin its last frame to the scored positions, including exit markers.
  Accept: collision fixtures pass, identical inputs produce identical results, six-way symmetry survives and no cap tunnels.
  Then, before 23-06, run seeded simulations with 2-6 players using straight, offset, hard and bank shots with aim error.
  Compare score by seat, ties, collisions, exits and all-zero rounds. No strategy may beat all others, especially in duels.
  When tuning is needed, change `ZASADY-GIER.md` and tests first, then the constants. Record the results in Notes.
- [x] **23-06 Implement the match and register it**
  Build `GameDefinition` in `kapsle.ts`. Schema and `validateMove` check seat, nonce, round, phase, one move per player,
  `shoot` (integer angle 0-359 degrees and power 1-100), `next` or timeout-only `pass` checked via `context.source`.
  `waitingFor` shrinks without renewing `turn().key` (`nonce:round:phase`). The last aim resolves once.
  Explicitly whitelist `playerView` fields. Only owners recover their confirmed shot during aim. Reveal no future starts.
  Use `rankResults` and `rankPlaces` from `core.ts`. Export types and `KAPSLE_` constants from `index.ts`, add to `GAMES`.
  Extend phase coverage in `index.test.ts` and exercise nonzero shots in `zapis.test.ts`.
  Accept: `pnpm --filter @kwadrans/games test` passes with full matches and JSON round trips.
- [x] **23-07 Verify the room boundary**
  Extend `apps/server/src/LobbyRoom.test.ts` using the existing timed room and observer fixtures. Test private `viewFor`
  with six seats, staggered confirmations, expiry for multiple players, session takeover, restore in both phases,
  and a single finish. Check actual serialized view and snapshot sizes and six-player solve time under repeated collisions.
  Accept: no leak, duplicate score or stalled timer. Aim for a reveal view under 32 KiB and verify the snapshot guard in
  `zapis.test.ts`. Keep `LobbyRoom.ts` generic. Do not add a server dependency.
- [x] **23-08 Build the board and aiming controls**
  Create `apps/web/src/games/Kapsle.tsx` and its test. Use responsive SVG, token colours, legible ring values,
  distinct gaps, player initials, own marker, “Runda 3/8” and one player-coloured confirmation in `StickyBar`.
  Use pointer capture, a movement threshold, clamping, pointer cancellation and one active pointer. Derive power from
  board-relative distance. Keep drafts local keyed by nonce, round and phase. Render confirmed and spectator states read-only.
  Accept: same gesture proportions give the same shot at two sizes. No move on drag, tap or cancel. Controls ≥48 px.
- [x] **23-09 Play the reveal and show round points**
  In `Kapsle.tsx` animate the server samples together via linear CSS transforms between positions, using the sequential
  display pattern in `Chinczyk.tsx` and `index.css`. Target a readable 2-3 s replay. Show each gain and mark exits.
  Finish immediately on skip, reconnect, reduced motion or a newer round. A ready update must not restart playback.
  Prevent skipping from sending a second action. Put the eight round scores in `RoundTable` under `ResultDetails`.
  Accept: final cap centres and points match the server even after an interrupted replay. Check `animations.test.ts`
  and document any new animation in `ZASADY.md` §5.
- [x] **23-10 Wire the shared screens**
  In `apps/web/src/screens/Game.tsx` mount by nonce, handle both simultaneous phases, waiting, `MAIN_SCORE`,
  `SCORE_ON_DOTS` and `ResultHero`. Update `header.ts`, `format.ts`, `../vibrate.ts` and relevant tests for phase keys.
  Use shared feedback once per decision, never buzz on every impact. Add `ICONS` and `BLURBS` in `Lobby.tsx`,
  the card in `howToPlay.ts` (≤900 characters), coverage in the screen tests and the catalogue row in `KONCEPT.md` §2.2.
  Accept: both players and observers can read the rules. Rankings, shared places and evening points agree.
- [x] **23-13 Keep caps on the table between rounds**
  Implement 23:D-02 in rules, tests, `kapsle.ts` (`positions`, `stateVersion` 1), the aiming screen, instructions and room tests.
  Accept: typecheck and tests pass, and a full match in `/dev` with 2 frames at 360×640 shows kept and returned caps.
- [x] **23-11 Recheck balance and pacing**
  Repeat the seeded simulations from 23-05 through the finished `GameDefinition` over full 8-round matches with 2-6 players.
  Measure replay lengths, and full match time in `/dev` with 2 and 6 frames. No trials with people.
  Accept: results and times are in Notes, compared against 3-5 minutes, with outliers explained and retested after tuning.
- [x] **23-12 Complete acceptance and prepare release**
  Follow `ZASADY.md` §6 in `/dev` at 360×640 with 2 players plus a spectator and with 6 players (observer via 23-07).
  Check pointer input, last shot, refresh and timeout in both phases, WebSocket privacy, walkover, tie, rematch,
  lobby return, ranking and history. Before publication update `Changelog.tsx` and its test once with the next minor version.
  Accept: document the checklist and pass `pnpm typecheck && pnpm test` and `pnpm --filter web build`. No push.

## Notes
- Assumed: board geometry, distance variation, rings, timeouts, confirmation and replay duration are proposals for testing.
- Risks: a predictable centre shot in duels, seat bias in simultaneous contacts and unreadable six-player collisions.
  Tune the base table before considering obstacles, ice, holes or extra springy rails in a later phase.
- 23-01: a throwaway prototype outside the repo produced the worked examples and a first balance look, single rounds only.
  In duels a slightly offset shot beat the centre shot (4.39 to 3.18 points on average). Not a substitute for 23-05.
- 23-02/03: 110 tests, red only because `kapsle.ts` is missing. A throwaway draft outside the repo passed all of them,
  and ten deliberately broken variants each failed. The test file fixes the exports 23-04..06 must provide.
  Rules corrected first: `STEP` 1/960 s (1/240 was too coarse for glancing hits), `HIT_SPEED`, replay dropped at the next aim.
- 23-05: 68/68 physics tests pass. The 42 match tests and their missing imports await 23-06.
  In 2,000 additional rounds of strong shots near the centre, reversing the input order changed no scores.
  A tangential shot along a closed rim reached the 240-frame cap and retained all regular samples and the final frame.
- 23-06: 110/110 Kapsle tests pass, as do workspace typecheck, tests and web build. Registration automatically
  lists the game, so the lobby tile, instructions, catalogue entry and related tests from 23-10 landed here.
  The playable board and mount still need 23-08 through 23-10. No release yet.
- 23-07: eight room tests cover private views, staggered confirmations, timeouts, a single finish,
  takeover by nickname and two restarts with token returns. No changes to LobbyRoom. The shared save guard
  now counts UTF-8 bytes. Six-seat full-power fixtures in LobbyRoom.lifecycle.test.ts produced 10/11 hits
  and 74 frames per reveal. Maxima across one eight-round run: 11,520 bytes for the Colyseus room packet
  (in-memory socket), 10,289 bytes for RoomView JSON and 10,703 bytes for the SQLite room snapshot.
  Local Node 24, alternating those fixtures after 100 warmups: 1,000 final shoot applyMove calls,
  median 0.56 ms, p95 0.72 ms, max 1.66 ms. Excludes transport, persistence and rendering.
- 23-08..10: played all eight rounds in Chromium with 2 and 6 frames. Checked pointer capture, touch cancellation,
  private aim, skip without advancing, reduced motion, round eight, per-round details, tied places (1, 2, 2, 4, 4, 4),
  rematch and evening points. Checked rules and a reveal as a spectator with 2 seats. After trimming the gain row,
  all 6 frames measured 360×640 without overflow in aim and reveal. CSS linear() interpolates the server timestamps
  for both axes. Browsers without it show the scored positions immediately. Workspace typecheck, tests and web build pass.
  These fast automated runs are not the pacing measurement for 23-11 or the full acceptance checklist for 23-12.
- 23-13: bot simulations of full matches before the change. Two centre-aiming players in a duel: ties 19% with resets, 56% when all caps stay,
  20% when caps scoring 5 return. Caps out per round with mixed styles: 4 seats 2.0% to 6.4%, 6 seats 5.0% to 11.9%.
  A straight centre shot is still strong (4 seats: 2.7 points per round against 2.4 for a searching bot). The 23-05 table below describes
  the old rules. Next idea, not approved: a secret challenge that moves points between two players.
- 23:D-03 simulated with aim error ±5 degrees and ±15% power: in duels both players score 5 in nearly every round and almost every match ties.
  A smaller 5 ring does not help (10 with touch scoring: 80% ties). Paying 5 only to the closest cap, 3 to the others, gives 24% ties.
  That rule was proposed only. D-04 replaced touch scoring for the 5 ring instead.
- 23-11: full matches through `GameDefinition`, 1,200 per table size, five styles drawn at random (centre, hold ≥3 points, hunt, offset 9 degrees,
  power 75), aim error ±5 degrees and ±15% power. Seats 2/3/4/5/6: top tie 8/9/12/11/14%, caps out 1.1/6.2/5.2/7.5/8.2%, all-zero rounds
  1.1/1.3/0.4/0.1/0.1%, someone scores 5 in 53-60% of rounds. Seat means differ by at most 0.5 points per match.
  Duels, 200 matches per ordered pair: centre beats offset (85% wins), offset beats hunt (67%), hunt beats centre (57% to 43%).
  One deviator against n−1 equal opponents (150 matches): at 4-5 seats centre is the best or nearly best answer to every table, at 3 seats hunting
  a centre table wins 43%, at 6 seats power 75 wins 26%. So duels meet the "no strategy beats all" goal and 4-5 seats do not fully. Constants kept: the user
  played this version and accepted it. A possible later change is the secret challenge above.
- 23-11 pacing: motion median 1.4-1.7 s, longest 2.7 s, so a replay takes 2-3 s and 16-18 s per match. Scripted matches with no thinking time took 23 s
  (2 players) and 27 s (6 players). With 10-20 s of aiming and a few seconds per result a match should take about 2-3.5 minutes (estimate), at most 280 s.
  That is the lower part of the 3-5 minute goal. No human timing.
- 23-12: run on a production build with a separate database, one browser context per player at 360×640, 2 players plus an observer and 6 players.
  Passed: full matches, refresh and timeout in both phases, skip, tie, rematch, walkover, lobby return, ranking and history.
  No angle, power or schedule in the observer's WebSocket frames before the reveal, no console errors. Six players saw identical round points.
  All six screens fit in aim and reveal; the shared result screen with 6 players scrolls only to the head-to-head lines. Version 1.9.0 in the changelog.
- Push only on explicit request.

### 23-05 balance (single rounds, before GameDefinition)

Used `simulate` with `createRng(2305 + n)`, alternating radii 72 and 82. Eight choices in order:
centre (power 30/34), same power offset left or right at random by 6°, 12° or 15°, straight at power 50, 75 or 98,
and radially outwards off the rim (63/59). Independent uniform integer errors of ±2° and ±2 power per shot.
For duels, 500 passes over all 64 ordered pairs (seat 0 varies fastest). For 3–6 seats, 5,000 rounds each,
choosing independently and uniformly for all seats before drawing shot errors.

| Seats | Mean points by seat | Top tie | Round with hit | Hits/round | Caps out | All zero |
|---|---|---:|---:|---:|---:|---:|
| 2 | 2.393, 2.394 | 24.81% | 65.76% | 0.66 | 0% | 9.86% |
| 3 | 2.546, 2.542, 2.531 | 30.38% | 76.54% | 1.08 | 12.97% | 0.68% |
| 4 | 2.344, 2.336, 2.377, 2.298 | 33.50% | 97.18% | 2.21 | 2.75% | 0.34% |
| 5 | 2.226, 2.246, 2.212, 2.259, 2.236 | 37.10% | 99.88% | 3.37 | 7.25% | 0.02% |
| 6 | 2.170, 2.196, 2.121, 2.151, 2.146, 2.123 | 39.72% | 99.96% | 4.87 | 4.69% | 0% |

No universal winner in this sample. In duels the 6° offset lost to power 75 (0.25 vs 2.23),
but 15° beat 75 (2.61 vs 0.03), 75 beat centre (3.74 vs 0) and centre beat 15° (5 vs 2.99).
Centre also beat bank (4.18 vs 3.78). Unlike the early prototype, a small offset alone was insufficient.
An independent sweep (`createRng(23050 + n)`, 100 rounds per ordered pair per n, seat 0 against
n−1 players using the same opposing strategy) found different best responses for every table size.
For example, against centre at 3 seats, bank scored 4.24 vs 3.64 for centre. Against 15°, centre scored 5 vs 4.82 for bank.
Keep the constants. Recheck in 23-11 over eight rounds, especially zero scores in hard duels (75 vs 98 always scored 0–0
in these 1,000 duels), the weak hard shot at 3 seats and the readability of 6-seat collisions. No human trials.

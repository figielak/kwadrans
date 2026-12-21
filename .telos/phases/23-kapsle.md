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
- Reset every cap each round. Space starts evenly on a circle so everyone travels the same distance to the target.
  Use a circular table with one visible open stretch midway between each pair of neighbouring starts.
  This preserves rotational symmetry for any player count and allows both bank shots and knockouts.
- Initial tuning in table units: radius 100, cap radius 6, starts at radius 72 or 82.
  Shuffle four of each once in `setup` with `rng` to vary the required power. Show only the current arrangement.
  Each gap spans 20 degrees. When the centre reaches radius 94 moving outwards, a gap (including its edges)
  removes the cap for this round. The remaining rim reflects it. An eliminated cap stops interacting immediately.
- Award every cap by its final centre. Radii ≤10 / ≤25 / ≤45 / ≤60 pay 5 / 3 / 2 / 1 respectively, best matching ring wins.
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
- [ ] **23-04 Implement motion and scoring**
  In `packages/games/src/kapsle.ts`, implement table geometry, launch vectors, fixed steps, speed decay, rim and exits.
  Bound travel per substep against cap radius to prevent tunnelling. Stop below a speed threshold with a hard iteration cap.
  Score final centres before display rounding. Keep simulation inputs immutable and independent of clocks and screen size.
  Accept: isolated motion, stopping, exits and scoring fixtures pass.
- [ ] **23-05 Resolve collisions and record the replay**
  In the same module solve contacts from a common step state, with bounded iterative impulse and overlap correction.
  Never derive contact priority from arrival order or session ids. Preserve sharp turns when sampling the replay.
  Bound replay size and pin its last frame to the scored positions, including exit markers.
  Accept: collision fixtures pass, identical inputs produce identical results, six-way symmetry survives and no cap tunnels.
  Then, before 23-06, run seeded simulations with 2-6 players using straight, offset, hard and bank shots with aim error.
  Compare score by seat, ties, collisions, exits and all-zero rounds. No strategy may beat all others, especially in duels.
  When tuning is needed, change `ZASADY-GIER.md` and tests first, then the constants. Record the results in Notes.
- [ ] **23-06 Implement the match and register it**
  Build `GameDefinition` in `kapsle.ts`. Schema and `validateMove` check seat, nonce, round, phase, one move per player,
  `shoot` (integer angle 0-359 degrees and power 1-100), `next` or timeout-only `pass` checked via `context.source`.
  `waitingFor` shrinks without renewing `turn().key` (`nonce:round:phase`). The last aim resolves once.
  Explicitly whitelist `playerView` fields. Only owners recover their confirmed shot during aim. Reveal no future starts.
  Use `rankResults` and `rankPlaces` from `core.ts`. Export types and `KAPSLE_` constants from `index.ts`, add to `GAMES`.
  Extend phase coverage in `index.test.ts` and exercise nonzero shots in `zapis.test.ts`.
  Accept: `pnpm --filter @kwadrans/games test` passes with full matches and JSON round trips.
- [ ] **23-07 Verify the room boundary**
  Extend `apps/server/src/LobbyRoom.test.ts` using the existing timed room and observer fixtures. Test private `viewFor`
  with six seats, staggered confirmations, expiry for multiple players, session takeover, restore in both phases,
  and a single finish. Check actual serialized view and snapshot sizes and six-player solve time under repeated collisions.
  Accept: no leak, duplicate score or stalled timer. Aim for a reveal view under 32 KiB and verify the snapshot guard in
  `zapis.test.ts`. Keep `LobbyRoom.ts` generic. Do not add a server dependency.
- [ ] **23-08 Build the board and aiming controls**
  Create `apps/web/src/games/Kapsle.tsx` and its test. Use responsive SVG, token colours, legible ring values,
  distinct gaps, player initials, own marker, “Runda 3/8” and one player-coloured confirmation in `StickyBar`.
  Use pointer capture, a movement threshold, clamping, pointer cancellation and one active pointer. Derive power from
  board-relative distance. Keep drafts local keyed by nonce, round and phase. Render confirmed and spectator states read-only.
  Accept: same gesture proportions give the same shot at two sizes. No move on drag, tap or cancel. Controls ≥48 px.
- [ ] **23-09 Play the reveal and show round points**
  In `Kapsle.tsx` animate the server samples together via linear CSS transforms between positions, using the sequential
  display pattern in `Chinczyk.tsx` and `index.css`. Target a readable 2-3 s replay. Show each gain and mark exits.
  Finish immediately on skip, reconnect, reduced motion or a newer round. A ready update must not restart playback.
  Prevent skipping from sending a second action. Put the eight round scores in `RoundTable` under `ResultDetails`.
  Accept: final cap centres and points match the server even after an interrupted replay. Check `animations.test.ts`
  and document any new animation in `ZASADY.md` §5.
- [ ] **23-10 Wire the shared screens**
  In `apps/web/src/screens/Game.tsx` mount by nonce, handle both simultaneous phases, waiting, `MAIN_SCORE`,
  `SCORE_ON_DOTS` and `ResultHero`. Update `header.ts`, `format.ts`, `../vibrate.ts` and relevant tests for phase keys.
  Use shared feedback once per decision, never buzz on every impact. Add `ICONS` and `BLURBS` in `Lobby.tsx`,
  the card in `howToPlay.ts` (≤900 characters), coverage in the screen tests and the catalogue row in `KONCEPT.md` §2.2.
  Accept: both players and observers can read the rules. Rankings, shared places and evening points agree.
- [ ] **23-11 Recheck balance and pacing**
  Repeat the seeded simulations from 23-05 through the finished `GameDefinition` over full 8-round matches with 2-6 players.
  Measure replay lengths, and full match time in `/dev` with 2 and 6 frames. No trials with people.
  Accept: results and times are in Notes, compared against 3-5 minutes, with outliers explained and retested after tuning.
- [ ] **23-12 Complete acceptance and prepare release**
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
- Push only on explicit request.

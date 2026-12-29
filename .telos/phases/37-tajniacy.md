# 37-tajniacy

## Goal
Tajniacy (`tajniacy`), a two-team word game for 4-6 people in an ordinary room and up to 10 at an Impreza table. Each person plays on their own phone. Only Impreza can open a larger table.

## Done when
- Four and six people finish in an ordinary room and ten at a party table. A seventh connection to an ordinary room and an eleventh at the large table are refused, including after a server restart.
- Everyone sees the same 25 words and revealed cards throughout a match. Only the two chosen captains receive the key. Test actual messages to agents, spectators, the hall and TV, including after a reload and a role change on rematch.
- All three endings work for either side. Every eligible member of the winning team gets the win and the correct points exactly once. An interrupted match gives no points.
- The tile, „Jak grać”, team selection, board, results and rematch work at 360×640. Rule tests, `pnpm typecheck && pnpm test` and `pnpm --filter web build` pass.

## Decisions
### Table rules
- **Source.** Follow the user's supplied rules for the base game. The [Polish rulebook, p. 3](https://repository.rebel.pl/files/instrukcje/Instrukcja_Tajniacy-2025.pdf#page=3) confirms the minimum and extra guess. Use original Polish words and Kwadrans visuals. Keep advanced clue variants outside this phase.
- **Teams.** Players choose red or blue. Each side needs at least two people and chooses one „szef wywiadu” (captain). Everyone else on that team is a field agent. Keep teams and captains fixed until the match ends. A spectator belongs to neither side.
- **Shared board.** One 5×5 grid with 25 distinct words for the whole match. Both captains see the same secret assignments overlaid on those words. The starting colour has 9 agents, the other 8. The other cells are 7 neutral bystanders and 1 assassin. Mark the starting side on the board edge and show both remaining counts.
- **Clue.** Teams alternate. The active captain gives one word and a number indicating how many words the association connects. Everybody sees the submitted clue. The captain stays silent during the team's discussion. A clue must relate to meaning and cannot be a still-uncovered word. Players judge linguistic edge cases.
- **Discussion and guesses.** Agents discuss aloud. Any active field agent may commit one uncovered card for the team. Reveal it for everyone immediately. At least one guess is required. After a correct guess the team can stop or continue, up to the number plus one, including on the first turn. Earlier clues can guide any guess. With „morze 3”, one to four guesses are possible.
- **End of turn.** An own agent counts for that side and allows play to continue within the limit. A neutral card ends the turn. An opposing agent counts for the opponent and ends the turn. Passing or reaching the limit passes control to the other captain. Keep the board, all revealed cards and public clue history.
- **End of match.** The assassin immediately awards victory to the other team. Otherwise check the revealed agent's owner for zero remaining cards before any turn switch. The opponent can win on your guess. There is no ordinary draw, round limit or points per word.

### Kwadrans integration
- **Selection.** Use a pre-deal team screen on every entry path, including a vote and a rematch. Show suggested balanced sides, let players move themselves and volunteer or relinquish the single captain slot on their side. All seated players confirm a valid line-up. A change clears confirmations. No key before lock-in. A rematch has a fresh board and key.
- **Phone controls.** Enter the word and a positive number up to the team's remaining count. Check form and normalized equality against uncovered words server-side. Local selection enlarges the word for confirmation. Only confirmation submits a guess. The server applies the reveal automatically. Every move carries the match nonce and the expected action revision to reject a second tap from another phone even when the first guess was correct.
- **Platform clock (proposed).** Allow 120 s for selection, 90 s for a clue and 60 s per card decision. A correct guess starts a new decision. An expired clue or guess forfeits the rest of that turn without revealing a random card. This is the only exception to the one-guess minimum. Incomplete selection or four consecutive turns without a reveal stop the match without a result. A reveal resets the inactivity count. These limits are for idle rooms.
- **Outcome.** Return `ranking` with shared `places` (1 for winners, 1 + winning team size for others) and explicit `GameResult.winners` for a team win. Preserve singular `winner` for existing games and walkovers. Inferring a team from shared first place would turn old ties into wins.
- **Points.** Existing evening points by strictly lower places, existing individual-win tiebreak in the evening, existing Impreza §20 points (4/1, same line-up from the third match 1 each). Team wins count individually in room scores, history, profile and win rankings. No record, series or solo entry.
- **Capacity.** A separate „Tajniacy · do 10 osób” action in the hall opens a table fixed to this game. Normal party tables also offer it at 4-6. A fixed capacity avoids shrinking a live room or letting ten people start a six-player series. Keep regular tables, ordinary rooms and their palette at 6, solo at 1. Count observers towards capacity.
- **Leaving (proposed).** Preserve captain seats and assignments through disconnects and returns. If another agent of that side is still present, they can act. Never let a captain become an agent on a known board. With a missing captain or no agents, let the clock skip unavailable actions and allow return. Keep the platform walkover for one remaining player. If neither team can progress, use the idle stop above. No automatic win for having more agents left.

## Tasks
- [x] **37-01 Specify the rules and team scoring**
  In Polish, add the table row and next free section in `ZASADY-GIER.md` following `ZASADY.md` §1. Distinguish the table rules from the phone controls, clock and interruptions. Include visibility by role and examples for „morze 3”, a neutral, a last opposing agent and the assassin.
  Update `KONCEPT.md` §§1, 2.2, 2.7 and 3 for table limits, the catalogue, team wins and persistence. Document the first-turn exception to seat order and clarify the full-room observer check in `ZASADY.md` §6.
  Accept: a reader can explain the choices after each guess, who wins on the opponent's turn and how a third party match scores.
- [x] **37-02 Test the game rules**
  Write `packages/games/src/tajniacy.test.ts` before implementation, in its own test commit when authorised. Follow `ZASADY.md` §2 including Polish names, seeded setup, immutable JSON, schema garbage, wrong roles, duplicate, stale and post-game moves.
  Cover 4, 5, 6, 7, 9 and 10 seats, conflicting captain claims, changing sides, confirmations, both starts, identical word order, exact 9/8/7/1 counts and serialized views including `""`. Check uncovered and covered clue matches, number bounds and every timeout.
  Verify first-guess pass refusal, voluntary stop after a hit, the extra guess, automatic turn change, each card type, both teams winning by each route, two agents confirming simultaneously, no secret after rematch, and termination under clock-only play.
  Accept: the targeted test fails only on the absent module. Keep these expectations fixed while implementing.
- [x] **37-03 Define team wins**
  Tests first in `packages/games/src/core.test.ts`, then extend `GameResult` in `core.ts` with optional `winners?: PlayerId[]` and a shared winner-list helper for both result forms. Require distinct seated winners matching first place on a decided team result. Preserve ranking-only draws and old snapshots.
  Check the phase 40 result filter if present. Dropping a leaver must preserve team wins for the remaining winners and never promote a loser to winner on a draw.
  Accept: tests distinguish a team win, an individual win, a shared lead in an existing game, an all-player tie, a walkover and an aborted game.
- [x] **37-04 Prepare the word pool**
  `packages/games/src/tajniacy-dane.ts` with a tested original pool of at least 300 common Polish nouns, one word of 2-9 letters each. Mix objects, animals, places and ideas. Exclude proper names, close spelling variants and near-duplicate stems. Review a sample of ten seeded boards for plausible connections.
  Accept: the pool passes length, character and normalized uniqueness tests. Every sampled board contains 25 unique words.
- [x] **37-05 Implement team selection and private views**
  In `packages/games/src/tajniacy.ts` implement pre-deal selection and confirmation for 4-10 seats. Lock the roster before drawing from the supplied RNG. Sample one board without replacement and independently shuffle the assignments for the randomly chosen starting colour. Save both in JSON.
  Build `playerView` from public fields and add the private overlay only for the two locked captain ids. Expose clue history, remaining counts and revealed identities, never the seed, hidden assignments or draw order. Keep the clock readable from public fields.
  Accept: selection, distribution, secrecy and JSON tests from 37-02 pass, including identical public views when only hidden cells are permuted.
- [x] **37-06 Resolve turns, endings and interruptions**
  Finish `tajniacy.ts` with server-validated clue, guess, pass and timeout actions. Check victory before switching turns. Keep one deadline per decision, independent of how many agents may act. In `apps/server/src/LobbyRoom.ts` ensure the timeout loop cannot act on a new decision with an old waiting list. Route idle stops through the existing unscored interruption path.
  Export the view and prefixed constants in `index.ts`, register in `GAMES` and `PARTY_GAME_IDS`. Replace six-element fixtures in `index.test.ts` and `zapis.test.ts` with generated ids. Include eager moves through selection, clue and guessing with ten distinct players.
  Accept: `pnpm --filter @kwadrans/games exec vitest run src/tajniacy.test.ts src/index.test.ts src/zapis.test.ts` passes with every phase exercised.
- [x] **37-07 Test large table boundaries**
  Extend `apps/server/src/LobbyRoom.impreza.test.ts` and `LobbyRoom.restore.test.ts` with `roomHarness.ts`. Cover creation without membership, bogus size/game options, room and ordinary table at 6, dedicated table at 10, invitations, observer seats, concurrent final joins, disconnects, host transfer and restoring a full table.
  Try changing game, clearing the pick, voting, starting each series, taking an occupied colour or using a large-table colour in a normal room.
  Accept: only the new large-table behaviours fail before 37-08. Existing solo, regular table and room tests keep their expectations.
- [x] **37-08 Open and restore a dedicated table**
  `packages/games/src/lobby.ts` and `index.ts` provide capacity, a ten-colour party palette extending the six and the validated colour schema. Expose the fixed game in `RoomView.party` and the saved party descriptor. Derive capacity from the authorised table type, never a client number.
  In `apps/server/src/LobbyRoom.ts` set `maxClients` on create and restore, preselect the game, cap `maxSeats`, auto-seating and picks by both limits, and use actual capacity for `partyTable().free`. Guard every path from 37-07, including `quickSeries`. Default old snapshots to six. Keep normal table selection and one-phone play intact.
  Accept: 37-07 passes. After restart ten members reclaim distinct seats and colours, and a freed place can be filled once.
- [x] **37-09 Record one match for all winners**
  Tests first in `apps/server/src/stats.test.ts`, `LobbyRoom.history.test.ts` and `LobbyRoom.impreza.test.ts`. Adapt `LobbyRoom.finish`, `measure`, room scores and `stats.record` to process winning seats in one batch. Keep the existing duplicate-nick policy and one participation per seat. Never call the whole-match recorder once per winner.
  Reuse `placesFromResult`, `score` and `partyPoints`. Check party standings, evening points, profile, history and ranking, including a last enemy agent, assassin, repeat cap, excluded leaver, idle stop and restart after scoring.
  Accept: a 5 vs 5 win creates one match, ten player rows, five wins and party gains of 4 for each winner and 1 for each opponent. Existing games still pass.
- [x] **37-10 Handle departures and returns**
  Tests first in `tajniacy.test.ts` and `apps/server/src/LobbyRoom.leave.test.ts`. Preserve the locked role across id replacement, explicit exit and restore. Use the existing `leave` hook and coordinate explicit returns with phase 40's `rejoin`. Distinguish an unavailable player from a spectator.
  Cover a captain missing before a clue, the only field agent leaving, a teammate continuing, an unavailable team returning, and a spectator trying to act. Never hand a key to another seat on a live board.
  Accept: the same returning captain can read the key, a returning agent cannot, and a missing role never stalls a room indefinitely.
- [x] **37-11 Build team selection**
  In `apps/web/src/games/Tajniacy.tsx` show both rosters, the two captain slots, personal actions and the reason a team cannot start. Support 2 vs 2, uneven teams and ten players. Distinguish observers from the seven neutral cards. Keep selection public and the board hidden until ready.
  Accept: two players competing for the last captain slot cannot both take it. A changed roster requires fresh confirmations. Rematch allows new captains.
- [x] **37-12 Build the shared board**
  In `Tajniacy.tsx` render the same fixed grid for everybody. Distinguish captains' hidden assignments from public covers. Show team names, remaining counts, active side, clue, guesses left and a history sheet. The active captain gets a clue form, agents get a local preview, confirmation and eligible pass. Everyone else watches.
  Use team colours as board content with symbols and labels. Keep player actions in the player's colour. Validate tokens in `games/colors.ts` and `DESIGN.md`. Use existing CSS and vibration patterns in `index.css` and `vibrate.ts`. Clear stale previews on any accepted guess, turn change or rematch.
  Accept: at 360×640 all 25 cells keep 48 px targets, long words remain readable with preview, the keyboard leaves clue controls usable and reduced motion keeps reveals clear.
- [x] **37-13 Connect the game in six-seat rooms**
  Under `apps/web/src/screens/` wire `Game.tsx`, `header.ts`, `Lobby.tsx` icons and blurbs, `scenes.tsx` and `howToPlay.ts` (up to 900 characters, use exported constants). Show 4-6 in regular rooms and normal party tables by intersecting game and room limits. Show the active team's name, whether the captain or agents act and the current decision clock.
  Accept: in `/dev?n=5` four people play and one watches. At three seats start is unavailable. Tile, wish, „Jak grać”, vote and rematch work. The game is absent from solo and series.
- [x] **37-14 Connect the large table**
  Thread the dedicated creation action from `screens/Hall.tsx` through `App.tsx` to `net.ts` (`sitAtTable`). Joining uses the existing code and membership. Derive chairs and free seats from table data in the hall, invites and TV. Keep „Na jednym telefonie” separate.
  Adapt `screens/Lobby.tsx`, `Setup.tsx` and `Game.tsx` for two rows of five, 4-10, accessible colour names and the fixed setup. Keep invitations, host seating, „Na salę” and rematch. Hide game switching and series there. Keep the six-nick duels API unchanged and omit incomplete duel rows above six.
  Update `DESIGN.md` for palette and large rosters, with contrast tests in `apps/web/src/tokens.test.ts`.
  Accept: open from the hall, invite person ten, start at 4 and 10, return to setup, leave for the hall. No clipped controls at 360×640 or missing chairs on TV. Old tables still offer other games.
- [x] **37-15 Show team results**
  Tests first for `screens/results.ts` and `tv.ts`. Render two team rows with remaining agents and accessible member lists in `Game.tsx` and `ui.tsx`. Use the shared winner list for the title and personal win feedback. Keep individual party gain and placement. Show the decisive card and why the game ended, even when the other team made the last guess. Never display the hidden remainder of the key.
  Check hall and `ImprezaTv.tsx` with five long winning names. Preserve individual winners and shared first places in other games. Disable rematch below four active seats with a way back to setup.
  Accept: winners, opponents and observer see the same winning side. Each winner gets feedback once. A team victory never reads „Remis”. All ten people can find their outcome.
- [x] **37-16 Verify privacy and recovery over the network**
  New `apps/server/src/LobbyRoom.tajniacy.test.ts` with `roomHarness.ts` and the restart pattern from `impreza.load.test.ts`. Check actual room messages against an allowlist for each role in every phase. Permute unrevealed assignments and verify that agents and spectators receive identical public data. Check hall and TV responses in `imprezaApi.test.ts`.
  Exercise a captain becoming an agent on rematch, reconnection with replaced id, late spectator, restored deadline, simultaneous guesses, invalid client skip, idle stop and rematch. Test `viewFor` directly when a full table has no observer slot.
  Accept: the key reaches only the two captains, the same turn resumes with the correct guesses left and scoring runs once. A restart of the finished table never adds another win.
- [ ] **37-17 Play through and verify the release**
  Run `ZASADY.md` §6 with 4 plus observer, 5 and 6 in regular rooms, 7 and 10 via `/dev?n=10&impreza`. Set actual phone viewports to 360×640 (default dev frames are larger). Check timeouts, reloads, exit/return, all three endings, restart, rematch with changed roles and a second ordinary party table running alongside.
  Capture selection, captain, field agent, spectator, reveal, outcome and hall screens. Record turn durations, accidental taps and whether players understand the extra guess and last opposing agent. Test with people before claiming the pacing works. Before publication add one player-facing entry in `screens/Changelog.tsx` with a minor version bump.
  Accept: all Done when checks pass, screenshots and playtest observations are available, `pnpm typecheck && pnpm test` and `pnpm --filter web build` succeed.

## Notes
- Changed by the user on 2026-12-29: clues are spoken, never typed. The phone takes only the number, so the word, its checks and the keyboard in the decisions and tasks above no longer apply.
- The user's revised brief takes precedence over the first proposal. One persistent board, player-chosen sides and captains, public clues and alternating turns are required. No score race, team ballot or role rotation during a match.
- Assumed: players discuss aloud. The confirmation gesture, team selection mechanics, timers, idle stop, handling of missing roles and separate large table are Kwadrans proposals for approval.
- Order: agree 37-01 before implementation, then 02-06. Base the work on a feature branch with phase 36's `leave`. Coordinate 37-10 and 16 with 40-03/04 for explicit returns. A missing captain at 2 vs 2 cannot be replaced by an agent who is then allowed to guess on the same board. Resolve the trade-off with phase 40 before shipping.
- P1, observed in `lobby.ts` and `results.ts`: adding colours raises the global cap today, and the lack of a singular winner reads as a draw. Check both boundaries in 07-09 and 15.
- P1, inferred from shared controls: a delayed confirmation might reveal a second card after a hit. Check the revision guard in 02 and 16.
- P2, assumed: long words and captain overlays may be hard to read at 360 px. In 12 and 17 test the longest words and ask players to distinguish unrevealed targets from covered cards without relying on colour.
- Phase 38 can reuse the table mechanism later. No larger Mafia table in this phase. The Na ryby review (28) remains in STATUS.

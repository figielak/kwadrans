# 38-mafia

## Goal
Mafia (`mafia`), a hidden-role game for 7-15 people at one Impreza table. Each person uses their own phone. The server deals roles, runs the night, counts votes and announces the result so everyone can play.

## Done when
- Complete matches with 7 players plus an observer and with 15 players at a dedicated table. Six cannot start, a sixteenth connection is refused. Recheck after restore.
- Ordinary rooms, six-seat party tables, Tajniacy tables, direct game links, votes, solo and series offer no way to select or start Mafia.
- Only information allowed by the rules reaches each phone. Verify actual room messages, reconnects, hall, TV and summary responses. Eliminated players cannot act. A rematch starts with a fresh deal.
- Both sides can win and every eligible winner scores exactly once. An interrupted match adds no party points. The flow works at 360×640 and passes `pnpm typecheck && pnpm test` and `pnpm --filter web build`.

## Decisions
### Table and access
- Reuse the fixed-game path from Tajniacy. A new hall action opens „Mafia · 7-15 osób”. Count observers towards 15. Keep ordinary rooms and normal party tables at 6, Tajniacy at 10 and solo at 1. No switching games on a fixed table.
- Keep Mafia in `GAMES` for rules, results and history. Keep `PARTY_GAME_IDS` for games selectable at a normal party table. Share a separate fixed-table allowlist and an ordinary-room eligibility check across server, lobby and links. Minimum player count alone cannot prevent selection.

### Rules (approved 2026-12-30)
- One mode. Shuffle seats with the supplied RNG. Deal 2 mafia at 7-9, 3 at 10-12, 4 at 13-15, one detective, one doctor and the rest residents. The last three roles belong to the town. Everyone learns the starting counts. Only mafia learn their partners.
- **Deal (30 s).** Each player privately reads and acknowledges their card. Start night one on full acknowledgement. An incomplete deal at timeout stops without points. A player can privately revisit their role.
- **Night (30 s).** All living players choose and confirm once in parallel. Each mafia member selects a living town target. Highest count wins, break tied leaders with the supplied RNG, no votes means no attack. The doctor protects one living person, including self, never the same person on consecutive nights. The detective checks another living person's allegiance. Residents guess who is in the mafia; the guess has no game effect and hits stay secret until the end, when the best guesser gets an honorary title. Keep gestures and feedback alike.
- Resolve together once everyone has answered or timed out. Missed choices have no effect. Protection cancels a matching attack. Only a surviving detective receives the private result. Public dawn reports the casualty or „Nikt nie odpadł”, without a reason. No public role or side on elimination. Eliminated players keep their seat, watch silently and never act again.
- **Discussion (60 s plus 10 s per living player).** Talk aloud at the table. All living players can indicate readiness to vote. Advance on unanimity or expiry. Keep the latest public event visible through the next decision.
- **Vote (30 s).** Each living player privately confirms one other living person. A timeout abstains. Resolve on all responses or expiry. Publish aggregate counts only. A unique leader is eliminated. A positive tie triggers one 20 s runoff among tied targets with the same electorate and no self-vote. Another tie or no votes eliminates nobody. Show the verdict before the next night.
- **Action cards (added 2026-12-30).** Ten one-use cards, 4/6/8 dealt at 7-9/10-12/13-15 regardless of role, played openly during the discussion with a private result: `ZASADY-GIER.md` §24.
- **End.** Check after each resolution, before changing phase. Town wins at zero living mafia. Mafia wins at parity or a majority of living players. After two consecutive night/day cycles in which nobody made any choice, stop without points. Saves and tied votes never stop a match. Only original participants still seated see the final role list on a normal win.
- **Results.** Use `winners`, full `ranking` and shared `places` (1 and 1 + winner count) as in Tajniacy. Include eliminated teammates. Exclude explicit leavers who did not return. Stop without points if either side has no eligible participant. Apply §20 Impreza scoring, including the third-match cap. Retain the platform walkover for one seat.
- **Return.** A lost connection preserves the seat and the clock. Explicit exit marks the player absent, misses future actions while away and excludes them from scoring until return. Keep them targetable and counting towards parity until eliminated so leaving cannot force a win. Preserve confirmed actions. Restore the same role and alive status on authenticated return if space remains. No replacement can inherit private information.
- **Privacy.** Build views from public fields. Keep `waitingFor` role-independent by asking everyone alive to act at night, including residents. Share no night targets, private checks, specific role timers or role-specific notifications. Observers, hall, TV, public history and summaries only receive ordinary public data and results. Winners may imply a side after the match. Never include role cards in those feeds.

## Tasks
- [x] **38-01 Specify the table rules**
  After approval, add the row and next free section in `ZASADY-GIER.md` per `ZASADY.md` §1. Specify actions, limits, allowed disclosures, removal, missed turns, endings and examples of a save, a tied vote and parity.
  Update `KONCEPT.md` §§1, 2.2, 2.7 and 3 for the catalogue, dedicated table, direct links and private returns. Extend the full-table observer check in `ZASADY.md` §6.
  Accept: the rules resolve a seven-player night and a fifteen-player runoff without a narrator or undocumented choices.
- [x] **38-02 Test roles and secrecy**
  Start `packages/games/src/mafia.test.ts` before any implementation. Follow `ZASADY.md` §2 with Polish test names. Check every roster size, seeded deals, immutable JSON, wrong roles, malformed messages, forged timeout, repeated, stale and foreign moves.
  Compare serialized views for each role, eliminated seats and `""` through all phases. Permute secrets outside the viewer's knowledge and compare public fields and waiting lists.
  Accept: `pnpm --filter @kwadrans/games exec vitest run src/mafia.test.ts` fails on the missing module.
- [x] **38-03 Test the entire match**
  Complete the same rules test file with simultaneous submissions in different orders, last action versus timeout, tied attacks, saves, repeated protection, a killed detective, vote ties, runoff, inactivity, both win conditions, ranking and post-game rejection.
  Cover departure before and after confirmation, missing special roles, return after elimination, id replacement, and bounded clock-only play. Keep 02-03 together in a separate red test commit when authorised, before 04.
  Accept: the tests specify every transition and still fail on the absent module. Keep these expectations fixed.
- [x] **38-04 Deal roles and filter views**
  In `packages/games/src/mafia.ts` implement setup, JSON state, private view, acknowledgment, move schema and validation with a match nonce and phase revision. Use `core.ts` helpers. Keep public player order independent of the shuffled deal.
  Accept: deal and visibility tests pass at every size. Refreshing a card cannot reshuffle roles.
- [x] **38-05 Resolve night actions**
  Implement the night in `mafia.ts`. Validate targets on the server. Resolve outstanding choices together using stable seat order for tie candidates. Apply protection, detection and elimination once. Keep resident actions out of the attack tally.
  Accept: reversing arrival order with the same RNG gives the same outcome. Public dawn and private checks match 38-02/03.
- [x] **38-06 Resolve days and team results**
  Implement discussion, voting, runoff, verdict, end checks and scoring in `mafia.ts`. Use a public `turn()` key per decision. Advance it only on a phase change. Use `timeoutMove` with server context. Ensure every unfinished phase has a clock even if nobody can respond.
  Accept: both sides win via the tested routes. A tied runoff goes to night, idle play terminates, and no move changes a finished match.
- [x] **38-07 Handle departures and returns**
  Finish `leave` and `rejoin` in `mafia.ts`. Reuse the Tajniacy hooks. Skip absent voters, preserve locked decisions, stop an incomplete deal on departure and handle zero available actors without looping. Check `renameId` for targets, ballots, partners and private reports.
  Accept: all of `mafia.test.ts` passes. A return cannot revive a dead player, repeat a vote or reset the clock.
- [x] **38-08 Test access and capacity**
  Add cases in `apps/server/src/LobbyRoom.impreza.test.ts` and `LobbyRoom.restore.test.ts` with `roomHarness.ts`. Check authenticated creation, spoofed options, 6/7/15 players, simultaneous joins for seat 15, observer capacity, colour choice, invites and restore.
  Exercise pick, wish, vote, rematch, switching, solo, series and unknown fixed games. Test `?gra=mafia` and code precedence in `apps/web/src/link.test.ts`.
  Accept: tests distinguish ordinary rooms, normal party tables and both fixed tables. Only new behaviours should fail before wiring.
- [x] **38-09 Register Mafia and restrict entry**
  In `packages/games/src/index.ts` export the view and prefixed constants, register the game and define shared eligibility. Adapt the count and eager moves in `index.test.ts` and `zapis.test.ts`. Preserve the regular table list in `impreza.test.ts`.
  Use eligibility in `apps/server/src/LobbyRoom.ts` (`onCreate`, `allows`, start, restore), `apps/web/src/screens/Lobby.tsx` and `apps/web/src/link.ts`. Keep old snapshots valid. Never accept a client capacity.
  Accept: registry and JSON tests play through each phase. All disallowed entry paths in 38-08 fail closed, including crafted requests.
- [x] **38-10 Support fifteen seats**
  Extend `packages/games/src/lobby.ts` with a Mafia palette, `roomColors` and the colour schema. Keep the existing six and ten colours intact. Check `maxClients`, seating, free places and reconnect in `LobbyRoom.ts` against the fixed game.
  Add colour names in `screens/Lobby.tsx`, contrast checks in `apps/web/src/tokens.test.ts` and the palette and roster layout in `DESIGN.md`.
  Accept: 38-08 passes. All 15 seats have distinct colours after restore. A freed seat can be taken once. Old limits stay at 1/6/10.
- [ ] **38-11 Protect private seats on return**
  Tests first in `apps/server/src/LobbyRoom.leave.test.ts` and `imprezaApi.test.ts`. Verify party identity in `LobbyRoom.ts` on takeover, rejoin and restore. Invalidate access to a private seat when admin release/removal replaces its owner, including a player already in `match.left`. Distinguish that path in `imprezaApi.ts` from voluntary departure.
  Accept: the same participant recovers their private state after refresh or restart. Reclaiming a released nick on another device grants no former card, even when the member id is reused.
- [ ] **38-12 Verify network privacy and recovery**
  New `apps/server/src/LobbyRoom.mafia.test.ts` following `LobbyRoom.tajniacy.test.ts`. Check actual messages per recipient, including `waitingFor`, timer, result, observer, host changes, and a rematch with changed roles. Compare hall, TV and summary payloads in `imprezaApi.test.ts`.
  Restore a half-complete night and a runoff using the pattern in `impreza.load.test.ts`. Check pending actions, saved time and an expiry racing the last submission.
  Accept: only authorised fields cross the wire. One expiry settles one phase. No old private state appears on a new deal.
- [ ] **38-13 Verify team scoring**
  Extend `LobbyRoom.mafia.test.ts` and `LobbyRoom.history.test.ts` for both factions. Exercise the existing `LobbyRoom.finish`, history, profile, ranking and party points. Test an eliminated winner, explicit leaver, repeated lineup, stopped game and restart after scoring.
  Accept: one finished match creates one history entry, one row per starting player and one win per eligible winning seat. Party gains are 4/1, then 1 each on match three. Restart adds nothing.
- [x] **38-14 Open the table from the hall**
  In `apps/web/src/screens/Hall.tsx` reuse `onTable` through `App.tsx` and `net.ts`. Add the Mafia scene, icon and description in `screens/scenes.tsx` and `Lobby.tsx`. Adapt `Setup.tsx`, invite and colour controls for three rows of five. Keep the existing duels API limit.
  Add the Polish „Jak grać” card in `howToPlay.ts` with exported constants. Update `howToPlay.test.ts` and `lists.test.ts` to distinguish a main game from a selectable room game.
  Accept: the hall opens Mafia, the fifteenth invite works, six see how many are missing, setup fits at 360×640 and „Na salę” works. No Mafia tile in a regular lobby.
- [x] **38-15 Build the private card and night**
  In `apps/web/src/games/Mafia.tsx` add a concealed role card, private peek with an accessible alternative, role instructions, local target preview and explicit confirmation. Hide secrets on blur, backgrounding and reconnect. Clear selection on phase change or rematch.
  Mount in `screens/Game.tsx`. Use `screens/header.ts`, shared CSS and `vibrate.ts` for uniform prompts. No role-specific sound, colour, motion or vibration visible to neighbours.
  Accept: a resident and a detective perform comparable gestures. The card starts hidden on reload. An observer or eliminated player has no action controls.
- [x] **38-16 Build the day and results**
  In `Mafia.tsx` show dawn, private inspection, discussion, ballot, runoff and verdict. Distinguish living, absent and eliminated players by text and symbols. Allow all 15 names to be inspected with 48 px targets and a reachable action tray.
  Adapt `screens/Game.tsx`, `results.ts` and team result components for the winning side, reason, eligible final roles, party points, rematch below seven and return to setup. Verify long winner lists in `ImprezaTv.tsx` and `tv.ts`.
  Accept: a team win never reads „Remis”. Every participant can find their outcome. Observers and TV see no role list. Reduced motion retains the verdict.
- [ ] **38-17 Play through and verify release**
  Run `ZASADY.md` §6 with `/dev?n=8&impreza` (7 seated plus observer) and `/dev?n=15&impreza` (full table, observer via `viewFor`). Use 360×640 viewports. Check both wins, runoff, inactivity, reload per phase, host exit, restore, fresh rematch and a Tajniacy table alongside.
  Capture setup, concealed card, night, vote, eliminated view, result and TV with synthetic players. Play at a real table to check conspicuous gestures, pacing and time spent eliminated. Before publishing, add one minor-version entry in `apps/web/src/screens/Changelog.tsx`.
  Accept: record playtest findings and resolve blocking issues. All Done when checks pass.

## Notes
- Assumed: one silent mode, simultaneous night, four roles, composition thresholds, final disclosure to participants, voting method, clock values, inactivity stop and absence rules are proposals to approve before 38-01.
- Risk: `LobbyRoom.viewFor` sends `waitingFor` separately from the filtered game view. Check this and physical tells at the table in 38-12 and 38-17.
- Risk: admin release can reuse a member id in `apps/server/src/impreza.ts`. Test revocation independently from ordinary return in 38-11.
- Work from the fixed tables and team results of phase 37. Its playtest 37-17 is still open. Recheck the return hooks if phase 40 lands first. The Na ryby review remains in STATUS.

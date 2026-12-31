# 40-bez-konca-partii

## Goal
One person leaving or staying away never ends a match for the rest. It works in every game where three or more can play, and the person can come back to the same seat. Czółko already does the first half (`c21b995`).

## Done when
- In every game with 3+ seats, one person taps „Wyjdź z pokoju” or stays away over 10 minutes, and the others finish with a normal result, points and records.
- The person who left returns with the room code and the same nick to their seat, points and hidden cards.
- With one person left the match still ends by walkover. Gomoku and Statki (two seats) behave as today.
- `pnpm typecheck && pnpm test` pass.

## Decisions
- **Three cases, one rule for all games:**
  - *Away* (locked phone, other app, closed tab): the seat waits until the end of the match and stays in the results. Turns run out on the clock as today.
  - *Left* (tapped „Wyjdź z pokoju”): the seat stays only inside the match. It no longer delays anybody and is not in the results, unless the person returns.
  - *One person left*: walkover, as today. In a match of two, over 10 minutes away is also a walkover.
- **Where it is kept**: `match.left: { id, nick, color, member, at }[]` in `LobbyRoom` (`at` = index in `seats`), saved in the snapshot. The person leaves `players`, so colour and place in the room are free for others. `RoomView.game.left` carries id, nick and colour, so boards can still name them.
- **What the game does without them**, by how the game works:
  - no hook: the platform plays `timeoutMove` for them at once, whenever `waitingFor` names them. Right for games where the clock's move is „pass”.
  - `leave(state, player, rng)` and `rejoin(state, player)` in `GameDefinition`: the game keeps `gone?: PlayerId[]` and skips them. Needed where the clock's move hurts the others or takes a whole turn. `gone` is optional, so no `stateVersion` changes.
- **Nothing is deleted from the state** (cards, pawns, fields, points), otherwise nobody could return to it.
- **Results** are cut on the platform: people in `match.left` drop out of `ranking` and `places`, later places move up, and `winner` is the only present person in first place. Games do not repeat this.
- **Return**: `onJoin` with the `nickKey` (at a party: the member) of somebody in `match.left` runs `renameId` on the state, puts the seat back at `at`, and calls `rejoin`. Missed turns are lost. Works until the match ends, in a series until the series ends.
- **Nobody watching**: a seat is held only while at least one seated person is connected; otherwise the old 10 minutes apply, so an empty room never plays for an hour.
- **Unchanged**: „Przerwij grę” by the host stops the game for everybody; kicking works only in the lobby.

| Game | Without the person |
|---|---|
| Kapsle, Minigolf, Wyścig kurczaków | clock's `pass`/`next` at once; caps already on the table stay |
| Podróbka | empty answer and no vote at once; when the odd one out leaves before the reveal, the round is cancelled |
| Mini-games, Klocki, Owocowy słoik | clock's result at once, never saved as a record |
| Państwa-miasta | skipped in every phase; must not count as STOP |
| Kalambury | skipped as a guesser and as a future drawer; a drawer who leaves ends the round without points |
| Licytacja | lays no card, so it cancels nobody's |
| Poprawka | turn skipped; the hand is out of play and nobody can swap with it |
| Memory, Kropki i kreski, Labirynt | turn skipped; an open Memory card is turned back |
| Chińczyk | turn skipped; pawns stay on the board and can be captured |
| Kampus Tour | turn skipped; fields stay theirs, but no rent is collected from anybody who lands there |

## Tasks
- [x] **40-01 Rules in the sources of truth**
  `KONCEPT.md` §3 (the line „Gdy gracz z miejscem zniknie…”, the contract, „Powrót kodem”, „Zapis pokoi”) and §2.4 for series; `ZASADY-GIER.md`: one short „Ktoś znika” paragraph per game from the table above, Czółko §21 gets the return; `ZASADY.md` §2 and §6: tests of leaving and returning are mandatory for a new game.
  Accept: each game with 3+ seats has the paragraph and none contradicts Decisions.
- [x] **40-02 Platform tests, before code**
  Extend `apps/server/src/LobbyRoom.leave.test.ts` (uses `roomHarness.ts`) with Kapsle for the path without a hook and Czółko for the path with one.
  Cover: leave and finish; two leave at different times; the last present wins by walkover; results, evening points, party points and history without the leaver (`left`); return by code to the same hand and points; return when the colour is taken; a stranger with another nick only watches; a full room refuses; away over 10 minutes; everybody away; server restart with somebody in `match.left`; the host leaves; the clock is not restarted when a person nobody waited for leaves.
  Existing tests of an aborted match with 3+ people change here, because the rule changes: list them in the commit.
  Accept: only the new and changed tests fail.
- [x] **40-03 Platform: play on without a person**
  `apps/server/src/LobbyRoom.ts`: `removePlayer`, `goOn`, `holdsSeat`, `returned`, `finish`, `measure`, `score`, `snapshot`, `restore`. Replace the check for `def.leave` with „3+ seats at the start and 2+ still present”. Add `playForLeft()` after every state change: at most `seats × 4` moves in one go, then an error ends the match, so a faulty game cannot loop.
  A pure `withoutLeft(result, places, left)` goes to `packages/games/src/core.ts` with own tests (ties, the winner left, everyone after a leaver).
  Accept: 40-02 without the return cases passes; the whole server suite passes.
- [x] **40-04 Platform: return to the seat**
  `onJoin` looks in `match.left` before giving a new place; share the renaming with `takeOver`. `seats` order comes back from `at`; the old colour when free, otherwise another. At a party `partyAuth` recognises the member, also after sitting at another table.
  Accept: all of 40-02 passes.
- [x] **40-05 Client shell**
  `leaveEffect` in `Game.tsx`: „Reszta gra dalej. Możesz wrócić kodem pokoju.”, at a party „…dosiadając się do tego stołu”; walkover text only for two. Nicks and colours of `game.left` go to every board through one lookup, instead of „Gracz”; header dots show the person dimmed with „poza grą”. A short toast for the others: „Ola wychodzi, gracie dalej” and „Ola wraca”. After an own exit Home shows „Wróć do …” for that room.
  Accept: `/dev?n=4`, Kapsle, 360×640: leave, look, return; no „Gracz” on any screen.
- [x] **40-06 Czółko: return**
  `rejoin` in `czolko.ts`, tests first: own points return, missed turns do not, a person returning in their own turn's place waits for the next one. Drop the nick memory in `Czolko.tsx` in favour of 40-05.
  Accept: `czolko.test.ts` and 40-02 pass; the one-phone match is unchanged.
- [x] **40-07 Mini-games and series**
  No hook. One table test over `SOLO_GAME_IDS` with 3 players: one leaves before and after sending a result, the rest finish, places are right, no record for the leaver. Series (`turniej.ts`, Szybka seria, Igrzyska): the running game goes on, the leaver gets no points for games they missed, and a return in a later game keeps the earlier points.
  Accept: the table test passes for every id; a series of 3 games with a leave and a return ends with right sums.
- [x] **40-08 Kapsle, Minigolf, Wyścig kurczaków, Podróbka**
  Shared test in `packages/games/src/leave.test.ts`: play each game to the end with one person moved only by `timeoutMove`, in every phase. Podróbka also gets the cancelled round (tests first; it already has `cancelled` in history). Wyścig: a runner who left disappears from the track.
  Accept: the shared test passes; `/dev?n=4` one full match of each, one person out in round 2.
- [x] **40-09 Państwa-miasta and Kalambury**
  Tests first, then `leave`/`rejoin`. Państwa-miasta (`panstwa-miasta.ts:105-118`): completion counts present people only, and a leaver never sets `stop`; their answers of the current round still count for duplicates. Kalambury: `guessers`, the drawer order and `rounds` skip `gone`; the leaving drawer moves to the reveal with zero points.
  Accept: both test files pass; the clock key does not change when a waiting guesser leaves.
- [x] **40-10 Turn games: Memory, Kropki i kreski, Labirynt**
  Shared `nextSeat(players, turn, gone)` in `core.ts` with tests, then `leave`/`rejoin` in the three games; tests first. Labirynt has only `winner`, so the platform must accept a result without `ranking`. Move Czółko's own skipping to the helper only if it gets shorter.
  Accept: leave on own turn, on another's turn, two leavers, return; three test files pass.
- [x] **40-11 Chińczyk**
  `leave`/`rejoin`, both modes, tests first: leaving in `roll` and in `move`, after a six, while already finished (the place stays), and the end when only leavers are unfinished.
  Accept: `chinczyk.test.ts` passes; a match with 4 people and one leaver ends in both modes.
- [x] **40-12 Licytacja and Poprawka**
  Tests first. Licytacja: `waitingFor` and the reveal skip `gone`; the hand waits, and after a return the cards of missed rounds are dropped at random so that everybody has the same number. Poprawka: `current` never lands on `gone`, effects („następna osoba dobiera”, Sesja, Przepisywanie) pick present people only, in both directions.
  Accept: both test files pass; hidden hands never appear in `RoomView.game.left` or in an observer's view.
- [ ] **40-13 Kampus Tour** (skipped by the owner on 2026-12-31: the game will be reworked anyway)
  The largest game, so alone. Tests first: leaving in each phase (`pick`, `roll`, `card`, `buy`, `buyout`, `build`, `sell`, `juwenalia`), with a debt open to or from the leaver (debt to them is cancelled, their own waits), no rent on their fields, no buyout of them, monopoly and the 20-round end count present people only.
  Accept: `kampus-tour.test.ts` passes; summary (`KampusSummary.tsx`) reads well with a leaver.
- [ ] **40-14 Acceptance**
  A script in the scratchpad plays each game with 4 people: one leaves, one phone sleeps, one returns; screenshots at 360×640 of the board with a leaver, the exit window and the result. `/code-review` of the branch, Changelog entry, area files `server` and `games`.
  Accept: `pnpm typecheck && pnpm test`, `pnpm --filter web build`; screenshots shown to the user.

## Notes
- 40-13 is not in this phase. Until the rework the clock plays for a leaver in Kampus Tour: rolls and pays, buys nothing, their fields still charge rent. A person who left can come back.
- The owner confirmed on 2026-12-31 that Podróbka ends when two people are left.
- Known gaps: after a refresh of the result screen a person who left it may show as „Gracz”.
- Owner's decisions after the phase (2026-12-31): a silent player sits out the Podróbka round instead of cancelling it, and Anonimowe wyznania end at two people.
- Order: 01-05 first, then 06-13 in any order; 08 and 09 matter most for parties. The phase can ship after 09, because a game without its task still works through the clock's moves, except Państwa-miasta, which needs its hook.
- Branch from `feat/36-czolko` or from `master` after phase 36 is merged: `leave`, `holdsSeat` and `goOn` come from there.
- Assumed: a person who tapped „Wyjdź” may return to the seat (recommended on 2026-12-29, not confirmed yet).
- Assumed: no rent on the fields of a leaver in Kampus Tour; the other choice is bankruptcy, but then there is no return.
- Assumed: Gomoku and Statki stay as they are, because nobody is left to play with.
- Risk: `timeoutMove` was written for one missed turn, not for a whole match without a person; 40-08 checks it.
- Risk: returning by nick lets another phone with the same nick take the seat. That is already so for a disconnected person.
- Phases 37 and 38 (Tajniacy, Mafia) use this mechanism, so this one should come before them.

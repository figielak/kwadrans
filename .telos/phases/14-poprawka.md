# 14-poprawka

## Goal
Poprawka, a main game for 2-6 players: a student card game with hidden hands and our own cards. Play a card that fits by subject or symbol,
or draw one. The first empty hand wins. Source: `POMYSLY-NA-GRY.md` §Poprawka, reviewed and simulated on 2026-12-22.

## Done when
The card set is fixed in `ZASADY-GIER.md`, rules and tests pass, 2 and 6 players with an observer finish a match on 360×640 without scrolling
the hand, no message reveals a hidden card, and bot numbers over the real rules are in Notes.

## Decisions
- 14:D-01 One deal, no modes. `id` and files `poprawka` (permanent), 2-6 players, no `record`, no `live`. `players[0]` starts, the platform rotates seats.
- 14:D-02 Deck of 78. Subjects: Matma, Fizyka, Chemia, Polski. Card ids 0-77 are fixed in `setup`.

  | Card | Count | Subject | Effect |
  |---|---|---|---|
  | Grade 2, 3, 3.5, 4, 4.5, 5 | 48 (each twice per subject) | yes | none |
  | Kolokwium | 8 (2 per subject) | yes | next player draws 2 and still plays |
  | Dziekanka | 4 | yes | next player is skipped |
  | Zmiana planu | 4 | yes | direction turns; with 2 players the rival is skipped |
  | Termin zerowy | 4 | yes | play another fitting card at once; with none, or after a pass, the turn ends without a draw |
  | Warunek | 4 | any | pick the subject and draw 1, so it can never be the last card |
  | Przepisywanie | 3 | any | pick the subject and a player with fewer cards than you have left, swap hands; if nobody has fewer, only the subject |
  | Sesja | 3 | any | pick the subject, everyone else draws 1 |

- 14:D-03 Reasons for the changes against the sketch: only Dziekanka skips, because a lost turn at 6 players costs about a minute; Warunek draws 1,
  because nobody would play a card that costs 4; Przepisywanie looks at public counts; penalties do not stack, because the pause to answer
  would tell everyone who holds a Kolokwium. No shouting “last card”: reaction play suffers from lag, the screen marks it instead.
- 14:D-04 Turn: play one fitting card or draw 1. Drawing is always allowed. The drawn card may be played at once or kept.
  A card fits by subject, by symbol, or when it has no subject. After a card without a subject only the picked subject or another such card fits.
  Order of effects: card leaves the hand → subject → Warunek draw → empty hand ends the game → other effects → next player.
- 14:D-05 Hand 7 cards for 2-3 players, 5 for 4-6, at most 18; draws above 18 are lost, drawing with 18 only ends the turn.
  The first grade in the shuffled deck starts the pile. Empty deck: shuffle the pile without its top card with `rng`; still empty: draw what there is.
- 14:D-06 End: an empty hand, or the turn limit, the smallest multiple of the player count that is at least 90. An extra play is the same turn.
  Places by cards left, equal counts share a place (`rankResults`, `rankPlaces`, `core.ts:82-90`). A shared lowest count at the limit has no winner.
- 14:D-07 Phases `play`, `drawn`, `extra`, `over`. Moves carry `nonce` and `turn`: `play { card, subject?, target? }`, `draw`, `pass`,
  and `timeout`, legal only with `context.source === "timeout"`.
- 14:D-08 `turn()` key is `nonce:turn`, 25 s for the whole turn, a named exception to 60 s because of the waiting at 6 players.
  `LobbyRoom.ts:994` restarts the clock only when the key changes, so the timeout move must always end the turn: in `play` draw 1 and finish,
  in `drawn` and `extra` finish. A timeout that only moved to `drawn` would hang the room.
- 14:D-09 `playerView` gives: own hand, hand counts, top card, picked subject, direction, deck count, turn number, last event (who, card, how many drawn,
  swap pair). It never gives rivals' cards or their ids, the deck order or the drawn card. The observer `""` gets the same without a hand.
  After the end all remaining hands are shown. `drawn` stays open also when the card does not fit, otherwise an instant pass would tell the table.
- 14:D-10 Subject is an icon plus a letter on a paper card (`.paper-card`); a dark ink tint only helps and must read in greyscale, because colour on this platform
  means a player. Icons: `MathOperations`, `Atom`, `Flask`, `BookOpen` (all in the installed Phosphor). No layout or art of the known card game.

## Tasks
- [x] **14-01 Specify the rules**
  Add the table row and the next free numbered section “Poprawka (`poprawka`)” to `ZASADY-GIER.md`, modelled on §13 Licytacja (`ZASADY-GIER.md:1158`):
  deck, fitting, turn, effects in order, empty deck, limits, places, moves, views, screen. Name every constant. Record the 25 s exception and its reason.
  Accept: worked examples for Warunek as the last card, a swap when nobody has fewer cards, Kolokwium at 17 cards, an empty deck, and the turn limit with a tie.
- [x] **14-02 Write the failing tests for cards and turns**
  `packages/games/src/poprawka.test.ts`, header with the Polish rules checklist. Deck content and unique ids, hands per player count, starting card,
  fitting by subject, symbol and picked subject, every row of the D-02 table with 2 and with 4 players, order of effects, hand limit, reshuffle with `rng`,
  no stacking, playing the drawn card and only that card in `drawn`. A small `arrange` helper sets hands and the top card.
  Accept: red only because `poprawka.ts` is missing. Commit `test(14-02)`.
- [x] **14-03 Write the failing tests for match, views and time**
  Same file, checklist from `ZASADY.md` §2. Rejected moves: stranger, wrong turn or phase, card not in hand, card that does not fit, missing or needless subject,
  bad target, old `nonce` or `turn`, `timeout` from a client, any move after the end. End by empty hand for every seat, end at the limit for 2-6 players,
  shared places, tie without a winner. Views: search the JSON of rivals and of `""` for hidden ids in every phase, also after a swap and a draw.
  Timeout in each phase passes `validateMove` and changes `turn().key`; 200 timeouts in a row reach the end.
  Add `poprawka` to `packages/games/src/index.test.ts` and an `EAGER` strategy to `packages/games/src/zapis.test.ts:17` (timeouts alone never play a card).
  Accept: red only because the game is missing. Commit `test(14-03)` before any rules code.
- [x] **14-04 Implement the deck and the effects**
  `packages/games/src/poprawka.ts`: card table as data, `fits`, drawing, reshuffle and effects as pure functions, using `shuffle` from `core.ts`.
  Accept: the tests of 14-02 pass or fail only on the missing `GameDefinition`; `pnpm run typecheck` passes.
- [x] **14-05 Implement and register the game**
  `GameDefinition` with D-06 to D-09, `POPRAWKA_` constants and `PoprawkaView` exported from `packages/games/src/index.ts`, entry in `GAMES`.
  No `stateVersion`, the game is new. Do not change the tests to fit the code.
  Accept: `pnpm --filter @kwadrans/games test` passes, including `zapis.test.ts`.
- [ ] **14-06 Check the balance with bots**
  Script in the session scratchpad over the real `applyMove`, at least 2000 matches per player count from 2 to 6, a random bot and a planning bot.
  Record turns p10/p50/p90, share ended by the limit, matches without a winner, wins per seat, largest hand, swaps per match.
  Gates: limit reached in under 15% at 6 players, seat spread under 5 points, planning bot clearly ahead of random.
  If the limit is reached too often: first remove one Sesja, then deal 4 cards at 6 players. Change `ZASADY-GIER.md` and the test first.
  Accept: a table in Notes and all gates met.
- [x] **14-07 Build the table and the hand**
  `apps/web/src/games/Poprawka.tsx`, following `Licytacja.tsx`. Pile, picked subject, direction and deck count at the top; the hand in the tray (`StickyBar`),
  6 columns of about 49.7 × 52 px, 3 rows at 18 cards, sorted by subject and symbol. Cards that do not fit are dimmed (`paper-dim`).
  Tap lifts the card in the player's colour, a second button plays it: „Zagraj”, „Dobierz”, „Zostaw”. The draft is keyed by `nonce:turn:phase`.
  Mount it in `apps/web/src/screens/Game.tsx` and add the minimum in `Lobby.tsx` and `howToPlay.ts` needed to start the game.
  Accept: a match of 2 finishes in `/dev?n=2` at 360×640; a hand of 18 (test state) fits without scrolling and every target is at least 48 px.
- [x] **14-08 Add subject and target pickers**
  They replace the button row, 48 px each: four subjects, then for Przepisywanie the players with fewer cards, with nick, colour and count. A step back is possible
  until the move is sent. When nobody has fewer cards, skip the target and say why. Controls are hook-free functions tested without a DOM, as in `Licytacja.test.tsx`.
  Accept: tests cover the draft for every card without a subject; a card cannot be sent without its choice.
- [x] **14-09 Show what happened**
  One line for the last event („{nick}: Kolokwium, Ola dobiera 2”), hand counts on the header dots (`SCORE_ON_DOTS`, `Game.tsx:64`), a marker and „ostatnia karta” at one card.
  Reuse `stone-pop` for a played card; a draw and a swap get a movement that never delays the next move. Being hit by Kolokwium, Sesja or a swap uses `harm`,
  my turn the existing key in `apps/web/src/vibrate.ts`. Reaction hints in `apps/web/src/moments.ts` for a swap. No gendered forms in the texts.
  Accept: with reduced motion the line and the counts still tell everything; `animations.test.ts` and `vibrate.test.ts` pass.
- [x] **14-10 Finish lists, end screen and documents**
  `MAIN_SCORE` and `format.ts` for cards left: first check that `heroResult` (`apps/web/src/screens/results.ts:49`) can show a lower-is-better value with a gap,
  otherwise show the count without the gap. End screen: remaining hands under „Szczegóły”. `ICONS`, `BLURBS`, the full card in `howToPlay.ts` with all seven effects,
  `header.ts`, and the tests that list games (`howToPlay`, `header`, `lists`, `tables`, `moments`).
  Documents: `KONCEPT.md` §1 and §2.2 (no longer „do zrobienia”), `ZASADY.md` §3 (25 s), `DESIGN.md` for the subject marks, `README.md`, `POMYSLY-NA-GRY.md`.
  Accept: `pnpm typecheck && pnpm test` pass.
- [x] **14-11 Check the room**
  `apps/server/src/LobbyRoom.test.ts` and `LobbyRoom.restore.test.ts`: no hidden card id in any real message to a rival or observer, the clock over a whole turn with
  Termin zerowy, timeouts to the end, restart in `drawn`, takeover by nick keeps the hand (`renameId`), walkover, rematch with a new deal.
  Accept: no change to `LobbyRoom.ts`; the largest view is under 32 KiB and its size is in Notes.
- [x] **14-12 Accept and prepare the release**
  Checklist from `ZASADY.md` §6 in `/dev` at 360×640: 2 players, then 6 with an observer, full matches driven by Playwright. Refresh in `drawn`, timeout, swap, reshuffle,
  the limit, rematch, a rival leaving. Look at screenshots of play, both pickers, 18 cards and the end, also in greyscale.
  One new entry in `Changelog.tsx` (next minor version after the newest) with its test. Update the area notes.
  Accept: `pnpm typecheck && pnpm test` and `pnpm --filter web build` pass. No push, leave the dev servers running.

## Notes
- Assumed: the user ran `/telos:plan 14` without changes after three questions were put to them, so Warunek (draw 1), one deal, and Kolokwium without a lost turn count as accepted.
- Assumed: subject names, all counts, 25 s, 90 turns and the limit of 18 cards. Tune in 14-06.
- Planning simulation (2026-12-22, 4000 deals per row, simple bots, a separate model and not the game's code):

  | Players | Turns p10 / p50 / p90 | Turn limit reached | No winner |
  |---|---|---|---|
  | 2 | 14 / 25 / 51 | 0.9% | 0.2% |
  | 3 | 22 / 35 / 60 | 0.9% | 0.3% |
  | 4 | 19 / 34 / 63 | 1.1% | 0.5% |
  | 5 | 24 / 43 / 74 | 3.7% | 1.9% |
  | 6 | 31 / 53 / 90 | 10.8% | 5.0% |

  Seats win equally within 3 points. One planning bot against random ones wins 62% (2 players), 36% (4), 23% (6). Largest hand p99 is 10-12.
  Equal places somewhere in the table: 52% at 4 players, 94% at 6; accepted for a short deal.
- At an assumed 7 s per turn a match takes about 3 min for 2 players and 6 min for 6. Turn time with people was not measured.
- Worst case, if nobody ever plays: 92 × 25 s, about 38 min.
- Risk: waiting at 6 players. The first knobs are the turn time and the hand size, not new cards.
- Risk: a leak through ids, event text or timing. 14-03 and 14-11 search whole messages, not single fields.
- Shared files, touched mostly in 14-05, 14-07 and 14-10: `packages/games/src/index.ts`, `index.test.ts`, `zapis.test.ts`; `apps/web/src/screens/` `Game.tsx`, `Lobby.tsx`,
  `howToPlay.ts`, `format.ts`, `header.ts`, `Changelog.tsx`; `apps/web/src/` `vibrate.ts`, `moments.ts`, `index.css`; `LobbyRoom.test.ts`; the documents.
- Independent of phases 29 and 30. Take the section number, game counts and version from the files at the time of work.
- `POMYSLY-NA-GRY.md` has the user's uncommitted changes: keep them and never stage them silently.
- 14-06 over the real rules (4000 matches per row, all seats the planning bot; 2 players repeated with 100 000):

  | Players | Turns p10 / p50 / p90 | Turn limit | No winner | Wins per seat in % | Largest hand p99 / max | Swaps |
  |---|---|---|---|---|---|---|
  | 2 | 15 / 25 / 51 | 0.8% | 0.2% | 52.7 47.2 | 11 / 16 | 0.43 |
  | 3 | 23 / 36 / 59 | 0.9% | 0.4% | 34.0 33.8 31.8 | 11 / 15 | 0.81 |
  | 4 | 20 / 35 / 61 | 0.9% | 0.3% | 26.1 23.4 25.1 25.1 | 10 / 16 | 0.84 |
  | 5 | 25 / 44 / 72 | 3.5% | 1.6% | 20.6 17.9 20.4 19.6 19.9 | 11 / 14 | 1.19 |
  | 6 | 32 / 54 / 90 | 10.6% | 5.2% | 14.7 15.7 15.1 16.9 15.7 16.8 | 11 / 14 | 1.66 |

  With random bots 6 players reach the limit in 12.1%. One planning bot against random ones wins 61.9 / 43.5 / 32.3 / 25.7 / 22.2% for 2-6 players.
  Limit and skill gates pass. The seat gate (under 5 points) passes for 3-6 players and for random bots, but fails for 2 planning bots: 5.5 points for the starting seat.
  The plan has no knob for it and seats rotate on a rematch, so the rules stay as accepted; 14-06 stays open until the user decides.
- 14-07: the turn ends by itself after Termin zerowy when nothing fits, as D-02 says; it tells the table that no card fitted. A pass after Termin zerowy is „Koniec tury”.
- 14-09: a rival's Kolokwium always arrives with my turn, so the `turn` vibration would cut `harm` short; `harmedNow` in `vibrate.ts` lets the harm win (all games).
- 14-10: `heroResult` shows lower-is-better gaps, but the winner has zero cards, so the gap would repeat the count; it is hidden through `FORMAT.gap`.
- 14-11: no change to `LobbyRoom.ts`. Largest room message in the tested matches: 1.0 KiB with 2 players, 1.6 KiB with 6.
- 14-12: Playwright at 360×640 through the real screens: 2 players with an observer, 6 players (reshuffle, 4 swaps, 82 turns), 2 hoarding players up to the 90-turn limit (a tie),
  refresh in `drawn`, timeout in `drawn` and `play`, rematch with a rotated start, a rival leaving, reduced motion, 18 cards with a last-card mark. No page errors, no horizontal or vertical scroll.
  A timeout in `extra`, a restart in `drawn` and a takeover by nick are covered by room tests, not in the browser. With 6 players the observer is covered by `viewFor` (the room holds 6).
- After the user's review (screen dull, no reward): the list layout became a table with rivals around it, card flights, stamps, a streak and a finale. Rules and messages unchanged.
  Checked at 360×640 with 2 and 6 players, an observer, a table squeezed to 136 px, 18 cards, reduced motion; buttons under the finale stay tappable.

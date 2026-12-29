# 41-bez-filtra

## Goal
Bez filtra, an original Polish dark-humour card game for 3-6 players in rooms and at party tables, with anonymous answers and a rotating judge.

## Done when
3 and 6 players finish matches, the judge cannot identify authors from game messages before the verdict, reconnect preserves hands and order, scores and rematches work, and checks pass.

## Decisions
- Use original writing, artwork and identity. Build humour around Polish everyday absurdities, awkward social situations and dark twists. Show the tone in the lobby before joining.
- One prompt and one answer per person except the judge. Prefer questions or independent punchlines so random Polish pairs work without changing grammatical case.
- Deal six private answers to each player. Shuffle seats once with server rng and rotate the judge twice around the table for equal scoring opportunities. Draw without replacement. At six seats the maximum is 12 prompts and 96 answers including final refills.
- Submit simultaneously within 40 s, then let the judge open and read the shuffled answers one at a time (20 s per step) and pick one within 30 s. Only the judge receives the texts before the verdict, so the table listens instead of reading (changed 2026-12-29 at the user's request). On timeout play a random legal card for each missing player. A missed verdict awards no point to avoid random wins.
- Reveal the winning pair and its author only, award one point, then let the judge advance or auto-advance after 8 s. Keep the final reveal before results. Rank by points with shared places and no win on a tie at the top.
- Store shuffled order in server state once per round. Use round and slot for decisions. Only the server maps slots to owners. No free text, custom decks, shared phone or new dependencies.

## Tasks
- [x] **41-01 Specify the rules**
  Confirm the proposed name, tone and numbers before implementation. Add the table row and next free section in ZASADY-GIER.md following ZASADY.md §1.
  Define submit, pick and advance, phase deadlines, refill, missed verdict, final round, spectator view and exit behaviour under the current room contract.
  Accept: a worked three-player rotation and a tied finish agree with the table and all timeout rules.

- [x] **41-02 Test rounds and scoring**
  Start packages/games/src/bez-filtra.test.ts with the rule list and ZASADY.md §2 cases. Cover seeds, initial hands, rotation, no repeats, refill, full games at both limits, ties and every seat winning.
  Check immutable JSON transitions, stable turn keys, waitingFor, all timeouts and automatic completion.
  Accept: pnpm --filter @kwadrans/games exec vitest run src/bez-filtra.test.ts fails on the missing implementation.

- [x] **41-03 Test privacy and invalid moves**
  Extend the same suite with malformed moves, wrong roles, stale rounds, foreign cards, double submissions, invalid slots and forged timeout actions.
  Compare serialized views across phases for judge, submitter, spectator and restored players. Test deck sizes, unique normalized texts and stable IDs.
  Accept: each documented rule has a named case. Keep failing rule tests in a separate commit before implementation once commits are authorized.

- [x] **41-04 Write and playtest the deck**
  In packages/games/src/bez-filtra-deck.ts write 40 original prompts and 120 answers with stable IDs. Include short and long punchlines and local references understandable outside the group.
  Accept: read a seeded six-seat deal aloud, review every prompt with unrelated answers and replace duplicates, forced grammar and repetitive jokes.

- [x] **41-05 Implement dealing and submission**
  In packages/games/src/bez-filtra.ts define state, constants, moveSchema, setup, validateMove and simultaneous play. Use core.ts helpers and the supplied rng. Persist card IDs and the shuffled ballot.
  Accept: setup, submission and validation cases pass, and the last submission alone opens judging.

- [x] **41-06 Implement verdicts and private views**
  Complete applyMove, turn, timeoutMove, waitingFor, playerView and isOver in the same module. Filter by allowlist. Handle exits per 41-01 and keep other hands hidden even after results.
  Accept: the focused suite passes unchanged, including a full timeout game and a JSON round trip during judging.

- [x] **41-07 Register the game and check room delivery**
  Add exports, GAMES and PARTY_GAME_IDS in packages/games/src/index.ts and update registry tests. Update KONCEPT.md §§2.2 and 2.7. Keep existing seat limits.
  Test apps/server/src/LobbyRoom.ts viewFor and restore through room tests, including public waiting data and party TV. Check the actual messages for card IDs, submission order and owner hints.
  Accept: pnpm test covers room and party eligibility, private hands, stable ballot order after restart and no private data on TV.

- [x] **41-08 Build the hand and waiting screen**
  In apps/web/src/games/BezFiltra.tsx keep the prompt visible, preview a selected pair and confirm once in StickyBar. Show the locked answer to its owner and progress to the table.
  Accept: longest texts are readable at 360×640 with 48 px targets. Refresh restores a submitted card. Judge and spectator have no hand controls.

- [x] **41-09 Build judging and reveal**
  In BezFiltra.tsx display the same neutral numbered answers to everyone, with confirmation only for the judge. Show the winning pair, author and score change or a missed verdict.
  Use apps/web/src/index.css and shared vibration patterns per DESIGN.md and ZASADY.md §§4-5.
  Accept: no colour, motion or ordering hints at authorship. Reduced motion and refresh preserve the outcome.

- [x] **41-10 Connect lobby and results**
  In apps/web/src/screens/ wire Game.tsx including phase timers, scores and ResultDetails, Lobby.tsx icon and description, scenes.tsx and howToPlay.ts. Explain scoring, timeouts and tone in Polish.
  Accept: pnpm typecheck and pnpm test pass. Lobby, help, results, shared places and rematch agree with the rules.

- [x] **41-12 Judge-only reading and the censorship look**
  Add the read phase, send texts to the judge only and redraw every screen of BezFiltra.tsx around the black censor bar: black prompt card, large paper answers, the author uncovered 1.3 s after the answer.
  Accept: no message to other seats holds an answer text before the verdict, refresh and timeouts keep the step, screens fit 360×640 at 3 and 6 seats.

- [x] **41-11 Verify full matches**
  Run ZASADY.md §6 in /dev and at a party table. Play at 3 with a spectator and at 6 with spectator coverage via viewFor. Refresh and expire every phase, leave, tie, rematch and return to lobby.
  Inspect WebSocket messages, history, ranking and party points. Before publication add one player-facing entry in apps/web/src/screens/Changelog.tsx.
  Accept: pnpm typecheck && pnpm test and pnpm --filter web build pass. Record device checks and player feedback before closing.

## Notes
- Assumed: working title Bez filtra, id bez-filtra, standard rooms and ordinary party tables, one deck and two rotations. Confirm before assigning a permanent ranking key.
- Risk: at three seats a player can infer the other answer from their own. Anonymity protects the judge until the verdict.
- Recheck phase 40 before specifying departures. With two remaining seats there is no meaningful choice for the judge. Define a safe early finish if needed.
- Keep existing carry-over for phases 28 and 37 separate. Phase 38 has its own unfinished plan.

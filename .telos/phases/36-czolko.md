# 36-czolko

## Goal
Czółko (`czolko`): one person holds the phone to their forehead and guesses the word on it, the others give clues out loud. 3-6 people in a room (ordinary or party), 3-10 people on one shared phone at a party. Laughter happens at the table, not on the screens.

## Done when
- Rules and tests pass; tile and „Jak grać” card are in the lobby; every screen fits 360×640.
- A match finishes in an ordinary room with 3 and 6 people, and on one phone at a party with 3 and 10; both party ways add points once.
- The user has accepted the game on real phones.

## Decisions
- **Turn**: `ready` → `play` → `check`, then the next guesser. 3-5 people guess twice each, 6-10 once, so a match has 6-10 turns and lasts about 9-15 minutes.
- **Points**: 1 per guessed word for the guesser. In `check` the guesser names the best clue giver, who gets half of the turn's words, rounded up. Reason: with points only for the guesser, bad clues would pay off. Highest total wins; a tie is shared and has no winner.
- **Passing** costs nothing but time, and a passed word does not come back.
- **Marking** (user, 2026-12-29): no tilt. The next guesser marks every word (`clicker`), can undo the last one, and another clue giver takes over (`take`) when they disconnect. Tilt was built and removed: it needs HTTPS and permission, and one person with undo replaces it. Tasks below that mention tilt or a sensor no longer apply.
- **One phone without tilt** (2026-12-29): the next guesser taps the buttons on the screen at the forehead; `ready` and `check` have no limit there, „Pomiń turę” skips a person who left.
- **Leaving never ends the match for the rest** (user, 2026-12-29): `GameDefinition.leave`, used by Czółko; a disconnected seat is held until the end of the match. Meant also for 37 and 38.
- **Mistakes are fixed in `check`**, visible to everybody: the guesser can switch any word shown in this turn, also the last one that time cut off. This replaces any argument with the sensor.
- **Limits**: `ready` 45 s (timeout: the turn is skipped with 0), `play` 63 s (3 s countdown on the client + 60 s), `check` 30 s (timeout: words stay as marked, nobody gets the bonus).
- **Secrecy, a deliberate exception**: during `play` the guesser's phone must receive the word, because it shows it to the others. It also gets the next one, so a slow network never delays a change. Nobody else gets the next word, and nobody gets any word in `ready`.
- **Decks are `modes`**: `ogolne` „Ogólne” (default, 600 words), `pokaz` „Pokaż to” (250, gestures only, no speaking), `dorosli` „Dla dorosłych” (250, party words and innuendo, never the default and never drawn by „Inna gra”, which starts the default mode).
- **Sound**: the second exception from the silent mode, chosen by the user. Only on the guesser's phone, on by default, with a remembered switch: hit, pass, last 5 s, end. The guesser cannot see the screen and iPhone browsers do not vibrate. Web Audio as in `Rytm.tsx`, no files.
- **One phone** is not a room. The phone runs the same pure rules, keeps the state in `localStorage` and sends each turn's guesser, count and best clue giver at the end; the server recomputes points and places. A recorded exception, like the results of mini games: the whole group watches this one screen.

## Design review
Findings of `game-design-skill` (multiplayer, fairness, core loop), already settled above unless a task is named:
- P1 clue givers had no reason to help → best clue giver's half.
- P1 the guesser gets no feedback with the phone on the forehead → sound, vibration, and the table's reaction.
- P1 a false tilt feels unfair → arming threshold, lock and correction in `check`.
- P2 waiting: with 10 people on one phone nobody guesses for up to 13 minutes, but everybody gives clues all the time, so it stays.
- P2 the best clue giver is a popularity vote and may decide the last turn → capped at half; watch it in 36-12.
- P2 hard words stall a turn → word rules in 36-02.

## Tasks
- [x] **36-01 Rules in the sources of truth**
  `ZASADY-GIER.md`: new section „Czółko” and a table row, in Polish: everything from Decisions as named constants, move list, what each person and the observer sees in each phase, both exceptions with reasons. `KONCEPT.md`: catalogue row §2.2, silent mode §1 (second sound exception). One worked example of a turn's points.
  Accept: each point of `ZASADY.md` §1 has an answer; no number differs from Decisions.
- [x] **36-02 Words**
  `packages/games/src/czolko-dane.ts`: `DECKS` with three lists. Rules: known to people aged 18-35 in Poland, at most 3 words and 24 characters, guessable in about 10 s, no two entries sharing a stem that gives the other away. `pokaz`: only things that can be acted. `dorosli`: innuendo and parties, no slurs, nothing sexual about real people or minors.
  Test: counts, lengths, no repeats after `normalize`, no word in two decks, no copy of the Kalambury list above 20%.
  Stop: the user reads the lists, above all `dorosli`, before the game is published.
  Accept: test passes; the user has seen the lists.
- [x] **36-03 Rule tests**
  `packages/games/src/czolko.test.ts`, separate commit before code, with the mandatory list from `ZASADY.md` §2. Moves: `start { tilt }`, `mark { index, hit }`, `fix { index }`, `best { player }`, `next` (no words guessed), and timeout-only `end`.
  Cover: turn count for 3, 5, 6 and 10 people; a repeated `mark` with an old `index` changes nothing; only the guesser marks with tilt, only clue givers without it; `fix` only for shown words; the bonus for 0, 1, 7 and 8 words; the guesser cannot name themselves; `end` from a client is refused; an empty pile is reshuffled; each phase's view for guesser, clue giver and observer; ties; people leaving.
  Accept: tests fail only because the module is missing.
- [x] **36-04 Rules**
  `packages/games/src/czolko.ts`: `GameDefinition` with `modes`, `turn()`, `timeoutMove`, `places`; `scoreTurns(turns)` shared by the game and the server (36-10); registered in `GAMES`, exports in `index.ts`. `minPlayers` 3, `maxPlayers` 6; `setup` also takes up to `CZOLKO_LOCAL_MAX = 10` for one phone.
  Accept: `pnpm --filter @kwadrans/games exec vitest run src/czolko.test.ts`, whole package tests, typecheck.
- [x] **36-05 Tilt, sound and screen lock**
  `apps/web/src/games/czolkoTilt.ts`: a pure state machine from Decisions plus a thin `deviceorientation` listener; `requestPermission` of iOS inside the tap on „Zaczynam”; no event within 1 s means no sensor. `czolkoSound.ts`: four short tones, audio unlocked by the same tap. `navigator.wakeLock` only during `play`. All released on unmount and on a hidden page.
  Tests of the machine: slow drift, shaking at the threshold, both ways of holding, phone laid on a table, two quick tilts.
  Accept: tests pass; synthetic `DeviceOrientationEvent`s drive it in the browser.
- [x] **36-06 Game screen**
  `apps/web/src/games/Czolko.tsx`. The word lies along the long side (reuse `.landscape`, `index.css:481`) and is readable from 3 m; it fits also with 24 characters.
  - Guesser: `ready` with three short steps and „Zaczynam”; `play` only word, time and count; `check` with the word list to switch and faces to pick.
  - Clue giver: word, time, count, how to give clues in this deck; buttons only without tilt. Observer: the same without buttons.
  - Marks act on the phone at once and go to the server with their `index`; a reload returns to the same word and time.
  Accept: 360×640 and landscape 640×360 in every phase with 3 and 6 people, targets 48 px, the longest word of each deck.
- [x] **36-07 Wiring**
  `ZASADY.md` §6 points 5-7: `Game.tsx`, `ICONS`, `BLURBS`, `SCENES`, `howToPlay.ts` (up to 900 characters), score formats. „Uważaj” says: hold the phone firmly, sit or stand still.
  Accept: a full match with 3 and 6 people in `/dev?n=6` including timeouts of each phase, reload, a person leaving, rematch, restart of the server; `pnpm typecheck && pnpm test`.
- [x] **36-08 Feel of a hit, with `/game-feel`**
  Only after 36-07 works. Load the skill, keep its tiers, measure before and after. Starting point:
  - Hit (medium): whole screen in the success colour with „Dobrze!” for 350 ms, tone up, vibration. Pass (small): neutral colour 200 ms, low tone. Never red.
  - The next word stands still as soon as the colour goes; no movement while people read.
  - Last 5 s: a tick each second and larger digits. End (large): long tone, long vibration, „Koniec” until the phone is taken down.
  - At most 3 flashes per second (the 700 ms lock ensures it). With reduced motion the colour changes without moving; muted, every result still reads.
  Then the user tries the tilt on their own phone. Sensors need HTTPS, so not over plain LAN: offer an Android Chrome flag for the dev address or a temporary tunnel, and open a tunnel only with the user's consent.
  Accept: a mark shows in under 100 ms on 4× CPU slowdown; the user accepts the tilt or gives notes, which are applied here.
- [x] **36-09 One phone: play**
  Needs 35-01 to 35-09. In the hall „Na jednym telefonie”: choose Czółko, a deck and 3-10 people from the party (people at a running table are disabled, with the reason). `apps/web/src/games/CzolkoLocal.tsx` runs `czolko` with its own timers and the screen from 36-06, plus „Podaj telefon: Ola” between turns. State in `localStorage` after each move, words used at this party are not repeated while others remain. The app stays usable without a network until the end.
  Accept: 3 and 10 people to the end; a reload in each phase; the network off during the match.
- [x] **36-10 One phone: result on the server, tests first**
  `packages/games/src/impreza.ts` schemas, `apps/server/src/imprezaApi.ts`: `POST /:code/local` (start: game, people; returns an id) and `POST /:code/local/:id` (turns: guesser, count, best). The server checks membership, turn order, counts 0-60 and recomputes with `scoreTurns`; places go through the same function as party tables. Resending the same id adds nothing. A running one-phone match is held in memory for 60 minutes and shown as a table in the hall and on the TV; its result is accepted also after a restart or that hour, while the party lasts.
  Accept: tests for a stranger, a wrong order, a repeat, a restart in between, an ended party; the unsent result waits on the phone and is sent again.
- [x] **36-11 Party table**
  Add `czolko` to `PARTY_GAME_IDS` (35-03). The TV and hall show only game, people and time, never a word. `KONCEPT.md` Impreza section: one-phone games.
  Accept: a match at a party table and one on one phone each add points once; the TV answer contains no word from the decks.
- [x] **36-12 Motion, with `/find-animation-opportunities`**
  Run the skill on the finished screens; it only proposes. Expected candidates: the word list in `check` appearing one by one (30-60 ms apart, under 600 ms in all), the bonus going to the chosen face, passing the phone on, the winner. Expected rejections: words during `play`, the clock before the last 5 s.
  Stop: show the user the table and build only the chosen rows with `/animate`, or `/choreograph` when several things move. Check the scale of the best clue giver's bonus in a simulated match table at the same time.
  Accept: chosen motions work, stand still with reduced motion and never delay a tap.
- [x] **36-13 Acceptance**
  Checklist of `ZASADY.md` §6; screenshots of each phase at 360×640 for guesser, clue giver and observer; `/code-review` of the branch; `DESIGN.md` if a new pattern appeared; Changelog entry and version; area files.
  Accept: `pnpm typecheck && pnpm test`, `pnpm --filter web build`, screenshots shown to the user.

## Motion chosen in 36-12
Built: words in `check` one by one (`row-in`, 40 ms apart, under 0.6 s), last turn with the bonus popping in (`stone-pop`), „Podaj telefon” (`row-in`), winner on one phone (`winner-in`). Rejected: words and clock during `play`, preparation steps, choosing a deck or a face, confetti (only for series and champions).
Bonus in 4000 simulated matches: about 35% of all points; a favourite chosen three times as often as others wins 54% of matches of 6 people instead of 17%. A third instead of a half changes little (51%), so the scale stays; the user judges it in 36-13.

## Notes
- Order: 01-08 need nothing from phase 35 and can ship alone. 09-11 wait for 35-01 to 35-09. 12 and 13 come last.
- Chosen by the user on 2026-12-27: scoring, sound with a switch, 3-10 people on one phone, decks general, gestures and adult. „Polska i studia” was not chosen.
- Assumed: minimum 3 people, although the earlier talk said 2-3: with two there is no choice of the best clue giver.
- Assumed: one-phone play exists only at a party, because an ordinary room has no list of people to pick from. Its results add party points but no history or ranking by nick.
- Gap it fills: no game today is played mainly by talking and moving. Kalambury also guesses words, but on the screen and by typing.
- Risk: sensors differ between phones, and tests cannot prove the feel; hence the stop in 36-08 and the buttons without a sensor.
- Risk: a room does not remember words between matches, so a rematch repeats some; 600 words keep it rare in the default deck, less so in the two of 250.

# 31-przebudowa-interfejsu

## Goal
Platform screens outside games get a better layout and feel satisfying to use, above all picking a game.
Style G „Ciepłe drewno” stays. `/statystyki` and the screens of the games themselves are out of scope.

## Done when
The user accepted one pick-a-game variant and each of the five screen groups on 360×640 before/after screenshots;
every platform function and state from `KONCEPT.md` still works; the full path also works with reduced motion;
`pnpm typecheck && pnpm test` and `pnpm --filter web build` pass.

## Decisions
- 31:D-01 Order: screenshots, two independent audits, one list, variants, user picks, shared base, then screens one at a time.
  Nothing in `apps/` changes before 31-06 except the dev-only trial of 31-05.
- 31:D-02 Claude designs and builds. Codex audits, reviews and fixes only unambiguous defects (label, target size, contrast,
  reduced motion, typo); it does not change layout, motion or tests. Never both editing at once: Codex starts after Claude's commit.
- 31:D-03 The two layout audits use the same prompt, screenshots and format, and neither reads the other's file, so agreement means something.
- 31:D-04 Style G tokens, fonts and colours stay. Layout may leave `DESIGN.md`, which is then updated in the same task.
  Hard rules of `AGENTS.md` and `ZASADY.md` §4 stay. Colour still means a player, never a game.
- 31:D-05 Motion is CSS: transitions for anything tapped quickly, keyframes from the catalogue in `ZASADY.md` §5 first; a new one gets its row there.
  `element.animate` only where CSS cannot know the path (tile to tray, „Losuj”), written down as an exception in §5. No new packages.
- 31:D-06 Motion never delays an action: the message to the server goes out on tap and the next tap interrupts the show.
  No screen shake or hit-stop on platform screens. Vibration only supports what is visible, since iPhones do not vibrate from a web page.
- 31:D-07 Working files live in `design/przebudowa/`: audits and the list are committed, screenshots are ignored by git.

## Tasks
- [x] **31-01 Take the "before" screenshots** (Claude; `playwright-cli`)
  Add `design/przebudowa/zrzuty/` to `.gitignore`. Shoot 360×640 into `zrzuty/przed/` and list them in `design/przebudowa/spis.md` (file, screen, state).
  Home: new player, regular player, live room, full code, error. Lobby: 1, 2 and 6 people, host and guest, wishes. Mini games: nothing picked, picked, guest,
  „Dla was teraz”. Setup: main game with and without modes, tournament, Igrzyska. Vote: running and decided. Intro. After a match: mini game solo, room, new record; main game; tournament.
  Records: closed and open card. Profile: own and other. Evening. Changelog.
  Use a separate test server and database (`.telos/areas/web-shell.md`, Pitfalls); leave running dev servers alone. No app code changes.
  Accept: every listed state has a file, or `spis.md` says why not.
- [x] **31-02 Audit the layout, Claude** (`redesign-existing-projects`; needs 01)
  Look at every screenshot and at `apps/web/src/screens/` without `Statystyki.tsx`. Judge hierarchy, layout, readability, and whether picking a game and results feel rewarding.
  Finding: screen, file and line, problem, proposal, weight (high/medium/low); at most 5 per screen; at the end the 3 changes worth most.
  Write `design/przebudowa/audyt-claude.md`. Accept: every screen of `spis.md` is covered, no code changed.
- [x] **31-03 Audit the layout and touch, Codex** (user starts it; needs 01, can run beside 02)
  a) The same prompt as 02 into `audyt-codex.md`, without opening `audyt-claude.md`.
  b) Then `mobile-native` and `accessibility` on the same screens, `index.css` and `apps/web/index.html` into `audyt-dotyk.md`,
  separating what the code proves from what needs a real phone.
  Accept: both files exist, no code changed.
- [x] **31-04 Merge the audits into one list** (Claude; `find-animation-opportunities`; needs 02, 03)
  Check each finding in code and on the screenshot. Sort into agreed, single, disputed, rejected with a reason; disputed ones go to the user with both arguments.
  Add moments worth animating. Write `design/przebudowa/lista.md`, numbered, by screen and weight, each item assigned to a task 07-14.
  Accept: every finding has an outcome; the user has decided the disputed ones.
- [x] **31-05 Build three pick-a-game variants** (Claude; `game-feel`, `animate`, `choreograph`; needs 04)
  Dev-only trial at `/dev/wybor`, guarded by `import.meta.env.DEV` and lazy like `Ryby` in `apps/web/src/main.tsx:9`; own file `apps/web/src/screens/Wybor.tsx`, fake room data.
  The variants differ in layout and way of picking, not only in motion. Each covers: tap a tile, change the pick, „Losuj”, move on to „Zagraj”, a guest's wish.
  Leave `MiniGames.tsx`, `Lobby.tsx` and `Setup.tsx` alone. Then stop and wait for the user.
  Accept: all three work on 360×640, also with reduced motion; the user's choice and remarks are written under Notes.
- [x] **31-06 Extract the shared base** (Claude; `animate`, `game-feel`; needs the choice from 05)
  Extend what exists, no second system: tokens for curves and durations, press of `.btn` and `.tile`, `.tray` (`apps/web/src/index.css:143-240`),
  entering element, `VIBRATE` (`apps/web/src/vibrate.ts:4`), `StickyBar`, `Sheet`, `Screen` in `ui.tsx`. `.btn` and `.tray` are used by games too: check a card game, a board game and a mini game.
  Update `ZASADY.md` §5 and `DESIGN.md`. Accept: checks and build pass, the three games look and act as before.
- [x] **31-07 Review the base, Codex** (user starts it; `mobile-native`; needs 06)
  Read-only: regressions in games, animating more than transform and opacity, missing reduced motion, blocked touch, duplicated tokens, targets under 48 px.
  Accept: Claude has fixed or answered every finding before 08.
- [x] **31-08 Rebuild the mini game list** (Claude; `choreograph`, `game-feel`; needs 07)
  Chosen variant into `MiniGames.tsx` (`MiniGameGrid:53`, `ForYou:98`, `MiniGames:139`): tiles, tray with the pick, „Losuj”, „Dla was teraz”, guest view, table record.
  Keep `revealPick`. Remove `/dev/wybor` and `Wybor.tsx`. Accept: common screen criteria (Notes).
- [x] **31-09 Rebuild game, Igrzyska and tournament setup** (Claude; `choreograph`; needs 08)
  `Setup.tsx` (`Setup:23`, `CupSetup:99`, `TournamentSetup:147`): players, modes, readiness, start; same tiles and tray as 08. Everything above „Start” still fits with 6 people.
  Accept: common screen criteria.
- [x] **31-10 Rebuild the lobby and the vote** (Claude; `choreograph`; needs 09)
  `Lobby.tsx` (`Lobby:90`, `CupTile:177`, `PlayerRow:204`, `StartBar:424`, `Tile:526`, `GameTile:546`, `Code:718`): code, people joining, colour, wishes, game tiles, „Szybka seria”, kicking.
  Vote: `VoteCards` (`ui.tsx:62`), used by `OverActions` (`Game.tsx:934`); the winning card gets its moment without adding wait. Accept: common screen criteria.
- [x] **31-11 Rebuild the results** (Claude; `choreograph`, `game-feel`; needs 10)
  `ResultHero` (`ui.tsx:519`), `RecordPanel` (`Records.tsx:91`), `EveningTable` (`ui.tsx:18`), `OverActions` and `NextActions` (`Game.tsx:934`, `:1026`), Kampus summary if it shares them.
  Keep 21-22: every number once, one goal line, reveal at most about 2 s and skippable, `record-pop` once, nothing repeats after a reload. Accept: common screen criteria.
- [x] **31-12 Rebuild the home screen** (Claude; `redesign-existing-projects`, `animate`; needs 11)
  `Home.tsx:49`. Keep the order and rules of `KONCEPT.md` §1: „Wróć do”, code, „Sam”, daily challenge, goals, one filled button. Changing that order needs the user's yes first.
  Accept: common screen criteria.
- [x] **31-13 Rebuild records** (Claude; `redesign-existing-projects`; needs 12)
  `Records.tsx` (`GameCard:205`, `Target:271`, `Records:310`, `Wins:453`) with the top match view. Readability first, little motion. Accept: common screen criteria.
- [x] **31-14 Rebuild the profile and the evening summary** (Claude; `redesign-existing-projects`; needs 13)
  `Profile.tsx`, `Evening.tsx`, and `Changelog.tsx` only for shared parts. Accept: common screen criteria.
- [ ] **31-15 Check everything and close the documents** (Claude; `playwright-cli`; needs 14)
  Full "after" set by `spis.md`; compare screens with each other: buttons, trays, spacing, motion. Walk home → room → pick → match → result → vote → evening, then again with reduced motion.
  Remove unused code and keyframes; update `DESIGN.md`, `KONCEPT.md` and one `CHANGELOG` entry with the next free minor version (`Changelog.test.tsx` moves with it).
  Accept: Done when is met and the user accepted the set. No push.

## Notes
- Common screen criteria for 08-14: the task's items in `lista.md` are done or skipped with a reason; all its states from `spis.md` shot into `zrzuty/po/`
  on 360×640; no function lost; `pnpm typecheck && pnpm test` and web build pass; one commit. Then Codex reviews that commit (`web-design-guidelines`, `accessibility`)
  within D-02, Claude checks its diff and commits, and the user looks at the screen on a phone before the next task starts.
- If the rules of a consistency test must change (`hierarchy`, `states`, `tables`, `animations`), change the rule in `ZASADY.md` or `DESIGN.md` and the test first, with the reason.
- 29 (Wyścig kurczaków, Igrzyska) was merged from `master` before 31-01.
- Assumed: screens inside a match (header, dots, reactions, exit) stay as they are; `Intro` changes only through the shared base.
- Assumed: 26 is set aside as `drafted`; its open tasks and `/dev/ryby` stay. To resume: 26-09, the user picks a fishing mechanic, then 26-07.
- Line numbers are from `538fc3a`. The "after" set: `node design/przebudowa/skrypt/shoot.mjs design/przebudowa/zrzuty/po` (about 40 s). Carry-over 06 (device checks) is not part of this phase.
- The skills `animate`, `choreograph`, `mobile-native` and `find-animation-opportunities` are installed in the repo but not committed yet.
- 31-05 choice (user, 2026-12-22): variant A, the list (three proposals in a row, category shortcuts, thumbnail flies to the tray, „Losuj” hops over tiles), with a bigger preview in the tray; main game tiles in the lobby get a scene, three in a row, without the hint line. Accepted answers S-1..S-6 are in `lista.md`.
- 31-06 result: `useTrail` (`screens/trail.ts`), `useFlight`, `useShow`, `calm` (`screens/motion.ts`), `useShare` (`screens/share.tsx`), `onRadioKeys` (`screens/radios.ts`), `.press`, `--ease-settle|travel|spring`, `--tray`, `VIBRATE.pick`.
  Every new `Screen` on the platform gets a `name`. L-03 is done for the states only (initials on wishes, dimmed icon); the shared tile comes with its first use in 08 and 10. L-10 goes with each screen.
- 31-07 result: 21 of 22 findings fixed, answers at the end of `design/przebudowa/przeglad-bazy.md`. B-22 (Kampus Tour board fields 34 px wide) is a game screen, out of this phase.
  For 08: `useShow().start(end, clear)` and `finish`; return the result of `flight.land(...)` from the layout effect; `ease("settle")` for WAAPI; „Losuj” sends the pick on tap (D-06), the show only catches up;
  anything that opens a next screen gets `data-spot`. L-07: arrows move focus only, Enter picks (the mode change clears guests' readiness).
- 31-08 result: L-12..L-18 done. `MiniTile` in `MiniGames.tsx` is the shared tile of the list, „Dla was teraz” and the solo list; `TASKS` in `Lobby.tsx` holds the short tray lines; `StartBar` got `busy` and `idle`.
  The solo list on the home screen changed with it, so 12 only checks it. For 10: the lobby tile scenes of the prototype are in `git show b3bee16:apps/web/src/screens/Wybor.tsx` (`Scene`, `LobbyTiles`).
  Two scripts at once need different ports: `PORT0=2660`.
- 31-09 result: L-19..L-26 and C-21 done. `screens/scenes.tsx` has a scene for every main game (`GameScene`); 10 puts the same one on lobby tiles. `RulesDetails` is gone, `RulesButton before` replaced it.
  `Players` now also shows on the tournament screen. The flight from a lobby tile to the scene (C-19) waits for 10, when the tile gets its scene. The user started 09 without a Codex review of 08.
- 31-10 result: L-27..L-35 done. Host's wishes (L-31) went to the tray instead of the top of the list: visible while scrolling and a new wish does not move tiles under a finger.
  `screens/Vote.tsx` is the full-screen vote; `VoteCards` in `ui.tsx` stays only for the landscape Kampus Tour panel. `carry`/`arrive` and `showWinner` in `motion.ts` cross screens.
  Checks: `design/przebudowa/skrypt/baza.mjs` (behaviour), `naglowek.mjs` (touch areas of the match header); web build first; both exit 1 on failure.
- 31-11 result: L-36..L-50 done. Series final uses `seriesHero`, between games `seriesLine`, record marks `BADGE_TEXT` (`results.ts`). Goal texts avoid inflecting nicks („Przed Twoim rekordem: Igor, 41 ms różnicy”) instead of L-39's „od Igora”.
  „Rewanż” is on the right like in solo; the rival's request stands inside it. No player dots after a match. `useStage` in Kampus Tour now observes the document size: the scene was measured in a one-frame wide window and ran off the screen.
  Checks: `design/przebudowa/skrypt/wyniki.mjs` (about 25 s, exits 1 on failure).
- 31-12 result: L-51..L-57 done, order of the home screen unchanged. `wanted` in `Home.tsx` holds the action picked without a nick (game, room, joining, also from Records) and runs it after the nick.
  The daily line is shorter than L-53 („Liczy się pierwsza próba”) to stay in one line. `.field` got a lighter border for every text field, games included.
  Checks: `design/przebudowa/skrypt/start.mjs` (exits 1 on failure).
- 31-13 result: L-58..L-63 and D-16 done. Tabs are named „Najlepsze wyniki” and „Wygrane partie”: Klocki and Owocowy słoik have records but are main games in the lobby, so „Mini-gry” / „Gry główne” would mislead.
  `screens/records.ts` splits the games (every game in one place); `Row` and `Place` in `Records.tsx` are shared by both tabs. The records tab is 2.8k px instead of 6k. `fetchRanking` returns null on error.
  Checks: `design/przebudowa/skrypt/rekordy.mjs` (exits 1 on failure).
- 31-14 result: L-64..L-72 done. `titleBlocks` and `podiumDelays` in `evening.ts`, `highlight` in `profile.ts`, shared `ShowAll` in `Records.tsx`. Every `CHANGELOG` entry has a `title`; the entry of 31-15 needs one too.
  The reveal of the evening is CSS only, so it blocks nothing instead of being skippable; `EveningTable` lost its unused `onNick`.
  Checks: `design/przebudowa/skrypt/wieczor.mjs` (exits 1 on failure).
- 31-15 result: everything is done except the user's acceptance of the "after" set, so the box stays open. Before/after sheets: `design/przebudowa/zrzuty/porownanie/` (ignored by git). Version 1.17.0.
  New check `design/przebudowa/skrypt/sciezka.mjs` walks the whole evening with normal and reduced motion. It found that `title-pop` and `stone-pop` widened the page to 426-442 px for a moment; `#root` now clips sideways.
  `shoot.mjs` exits 1 on failure and keeps Schulte and Sudoku out of its tournament: they take an unfinished result only from the server clock. Not checked, needs a phone: D-29, D-30, D-31, D-33.

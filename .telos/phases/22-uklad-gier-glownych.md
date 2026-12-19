# 22-uklad-gier-glownych

## Goal
Match screens and summaries of the main games read at a glance: what is happening, whose move it is, what I can do now.
Less repeated text and numbers, one clear action, a result that invites a rematch. Same principles as phase 21, applied to
the 13 main games and the shared match shell; game rules and the style G tokens stay unchanged.

## Done when
- Screenshot inventory at 360×640 of every main game (2 players and the maximum: 4 or 6) with a findings list accepted by the user.
- Accepted findings fixed; after-screenshots reviewed and accepted by the user.
- In every game, on my turn, the action fits 360×640 without scrolling, and the result screen shows the winner and my place once.
- `pnpm typecheck && pnpm test` and `pnpm --filter web build` pass.

## Decisions
- Criteria for every screen (used by the inventory and by each fix): (1) in one second I know the phase and whose move it is,
  (2) no number or sentence shown twice, (3) no explanation repeated every turn (the "?" card explains rules),
  (4) my action fits 360×640 without scrolling, (5) one filled action, player colour for my own,
  (6) the result shows winner, my place and the next step (Rewanż) before anything else.
- Layout only: no change to rules, `validateMove`, state shape or `stateVersion`. A finding that needs a rule change goes to Notes
  as a proposal, not into this phase.
- Shared shell first (header, result, tray in `apps/web/src/screens/Game.tsx`), then games by group, so fixes in the shell are not
  repeated per game.
- The findings list lives in `.planning/UKLAD-GIER-SPIS.md` (like `.planning/STYL-G-SPIS.md` from phase 20): one line per finding,
  game, state, criterion number, proposal, and a column for the user's decision.
- Rewards reuse phase 21: `record-pop` and `VIBRATE.record` for the winner's moment; no new keyframes unless a finding needs one
  (then add it to `ZASADY.md` §5, `animations.test.ts`).

## Tasks
- [x] **22-01 Screenshot inventory and findings**
    With the running dev servers (`/dev?n=2`, `/dev?n=4`, `/dev?n=6`; `bringToFront()` before each action), capture at 360×640 for
    each main game (Gomoku, Statki, Chińczyk, Memory, Kalambury, Labirynt, Kropki i kreski, Sabotaż, Wyprawa, Podróbka,
    Licytacja, Państwa-miasta, Kampus Tour): Setup screen, my turn, waiting for others, a key moment (reveal, capture, vote),
    the result screen; 2 players and the maximum; one observer view per game. Save as `.playwright-mcp/22/<game>-<state>-<n>.png`.
    Write `.planning/UKLAD-GIER-SPIS.md`: findings against criteria 1-6, shared ones (shell) separated from per-game ones.
    Accept: the file lists every game with at least the five states, and every finding cites a screenshot.

- [x] **22-02 User decision on findings**
    Show the screenshots and the list to the user; record accept / reject / change per line in the spis.
    Set `telos status set awaiting=22-02` while waiting. Tasks 22-03..22-10 take only accepted lines.
    Accept: every line has a decision.

- [x] **22-03 Shared match header**
    `apps/web/src/screens/Game.tsx:232-346` (status text) and `:449-485` (header): one status line ("Twój ruch" in player colour,
    "Ruch: Ola", "Czekamy na: …"), timer, dots; drop what repeats the board. Fix the known defect: no "?" in a Kampus Tour match
    (`RulesButton`, `apps/web/src/screens/HowToPlay.tsx`). Plus accepted shell findings for the header.
    Keep `decisionKey` and vibration behaviour (`apps/web/src/vibrate.ts`) unchanged.
    Accept: `pnpm --filter web test` green; header screenshots of 3 games (turn-based, simultaneous, Kampus) at 360×640.

- [x] **22-04 Shared main-game result**
    `apps/web/src/screens/Game.tsx:358-400` (panels), `:592` (`ResultHero`), `:838-930` (`OverActions`) and `ResultHero` in
    `apps/web/src/screens/ui.tsx`: order is hero (winner or my place, once) → one line for the evening ("Prowadzisz w wieczorze",
    "Do lidera: 2 pkt") → evening table / duels → tray with Rewanż. Win moment: `record-pop` and `VIBRATE.record` once for the winner.
    If the line is computed, add a pure helper in `apps/web/src/screens/results.ts` with tests first (separate commit).
    Accept: result of Gomoku 2 players and Memory 4 players fits 360×640 down to the tray; no number twice.

- [x] **22-05 Board games: Gomoku, Labirynt, Kropki i kreski, Memory**
    Accepted findings in `apps/web/src/games/{PiecWRzedzie,Labirynt,KropkiIKreski,Memory}.tsx`. Keep board anchors used by tests
    (`KropkiIKreski.test.tsx` finds the board by its class).
    Accept: `pnpm --filter web test` green; after-screenshots of each in my turn and waiting.

- [x] **22-06 Statki and Chińczyk**
    Accepted findings in `apps/web/src/games/Statki.tsx` (placing and shooting phases) and `Chinczyk.tsx` (pawns, dice, home count
    in the header). Accept: tests green; screenshots placing/shooting and Chińczyk 4 players.

- [x] **22-07 Simultaneous games: Sabotaż, Wyprawa, Licytacja, Podróbka**
    Accepted findings in `apps/web/src/games/{Sabotaz,Wyprawa,Licytacja,Podrobka}.tsx`: decision, waiting after my choice, reveal.
    Licytacja choose screen must stay within 640 px with 2 and 6 players (area decision).
    Accept: tests green; screenshots at 6 players for each phase.

- [x] **22-08 Kalambury and Państwa-miasta**
    Accepted findings in `apps/web/src/games/{Kalambury,PanstwaMiasta}.tsx`: drawing / guessing roles, writing, STOP, voting.
    Accept: tests green; screenshots of each phase at 4 players.

- [x] **22-09 Kampus Tour and its summary**
    Accepted findings in `apps/web/src/games/KampusTour.tsx` (board, action panel, cards) and `KampusSummary.tsx`
    (align with the shared result from 22-04: winner and my place once, then details).
    Accept: tests green; screenshots of my turn, buying, a card and the summary at 4 players.

- [x] **22-10 Setup screen of main games**
    Accepted findings in `apps/web/src/screens/Setup.tsx` (description, mode, players, start, "Jak grać"): shorter text, one filled action.
    Accept: tests green; Setup of Chińczyk (modes) and Sabotaż (3-6) at 360×640.

- [x] **22-11 Docs and changelog**
    `DESIGN.md` (match header, main-game result), `ZASADY.md` §4-5 if a rule of layout or animation changed, `KONCEPT.md` §3 only if a
    platform rule changed. One `CHANGELOG` entry in `apps/web/src/screens/Changelog.tsx` (number by content: new things raise the second
    number), pinned version in `Changelog.test.tsx`. Refresh `.telos/areas/web-games.md` and `web-screens.md`.
    Accept: `pnpm typecheck && pnpm test` green.

- [ ] **22-12 After-screenshot review**
    Repeat the 22-01 states for changed screens into `.playwright-mcp/22/po/`, show the user, fix rejections, then `pnpm --filter web build`.
    Accept: user accepts; build passes.

## Notes
- Assumed: Poprawka (not built) is out of scope; Turniej and mini-games were covered in phase 21.
- Assumed: the inventory is done by Claude with Playwright on the dev servers, not on a phone (no tests with people).
- Risk: 22-01 is the largest task (13 games × 5 states × 2 sizes); if it runs long, split it into turn-based and simultaneous halves.
- Risk: Kampus Tour (`KampusTour.tsx`, ~1200 lines) may produce many findings; keep 22-09 to accepted lines and move the rest to a later phase.
- Carry-over 06 (device acceptances U03, U04, U09, U14, P11) stays with phase 06.
- Dev servers stay running after work (user tests them).
- Proposal (rule change, not in this phase): Wyprawa X01 asked to let a player change the choice until the phase ends; `validateMove` rejects a second `choose`, so 22-07 only sends on one tap.

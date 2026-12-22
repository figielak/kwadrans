<!-- telos-area: commit af4b085f6a3b7f2b02e664b562970ebb7e1fc6e4 · 2026-12-21 · paths: apps/web/src/games/ -->
# web-games

## Purpose
Per-game UI: main game boards, the 30 mini games, shared quiz and estimation screens, Kampus Tour summary.

## Entry points
- `apps/web/src/games/MiniGame.tsx:47` — `MiniGame` picks the mini-game component by id; end screen also for the record match
- `apps/web/src/games/Quiz.tsx` — Kolor liter, Liczenie, Inny element, Obrót, Literówka (Dziesiątki reuse its table)
- `apps/web/src/games/Szacowanie.tsx` — Policz kropki and Kąt
- `apps/web/src/games/KampusTour.tsx`, `apps/web/src/games/KampusSummary.tsx` — largest game screen and its summary
- `apps/web/src/games/previews.tsx` — `PREVIEWS` registry (every mini game exports its `Preview`), `GamePreview` (`:53`), `STILL_AT` (`:40`); used by tiles, "Dla was teraz" and the selected-game card
- Main-game screens to copy: `KropkiIKreski.tsx`, `Licytacja.tsx` in `apps/web/src/games/` (each with a test)

## Invariants
- A mini game runs on the client and sends `result` (some also `progress`); a refresh restarts it.
- Components are keyed by the state `nonce`, so a rematch resets local state.
- A mini-game end screen is drawn only from state (maps by player id), because the record match is shown with `me=""` (05-33).

## Decisions
- Licytacja: the card draft is keyed `nonce:round:phase`; controls are hook-free functions tested without a DOM; the choose screen fits 640 px with 2 and 6 players (no roster row since 22-07).
- Refleks/Stój! measure from the stimulus frame (rAF) to `e.timeStamp`; Stoper/Wieża via `performance.now()` (P4-061).
- Style G (20): a board is a `surface` tile without outline with `raised` fields (`line-2` grid); Chińczyk track is `line` because `raised` merged with the tile. Paper (`.paper-card`) only in Licytacja and Memory.
- Kampus Tour colours live in `games/colors.ts` (≥ 3:1, tested); 2.5D table and pawn shadow are classes in `index.css`.
- Layout (22, details in DESIGN §6): no "X is thinking" line; Kropki/Licytacja score on header dots; Statki thumbnail of the other fleet, no view transition. Tests: `boards`, `turns`, `simultaneous`, `drawing-writing`, `kampus-layout` `.test.tsx`.
- Tile preview is the intro `Preview` frozen by `.still`, not `animation: none` (empty frames, 19-03); Koło and Refleks use `STILL_AT`.
- End screen shows the record score once, in its `FORMAT` unit; Stoper/Rytm put stop time or tempo in a small line (21-03).

- Poprawka: the hand stays in the tray and pickers replace the button row; the table takes the free height (min 136 px). `poprawkaShow.ts` derives flights, marks and streak from the public event; the size container is an inner `absolute inset-0` layer, because `cqh` is 0 on a flex-stretched element in Chromium.
- Minigolf: `minigolfShow.ts` replays server samples.
- Kapsle: `track` replays server samples with CSS `linear()`.

## Rejected
- Hand-drawn SVG figures for Kampus Tour characters — unreadable at 25 px.

## Pitfalls
- Playwright: `bringToFront()` before each action and `waitFor`.
- Action during an animation: the first tap ends the show without sending a move; a new server state replaces the show (05-14).
- A test file that imports a screen pulling `net.ts` fails with `location is not defined`; keep pure helpers in `screens/profile.ts` or `forYou.ts`.
- `KropkiIKreski.test.tsx` finds the board by its class; a restyle moves that anchor.
- Mini games duplicate the intro, timeout and ranking skeleton; a fix in one does not reach the others.

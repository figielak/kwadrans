<!-- telos-area: commit bd86ce19b71aeca5b350800a537a37c8885f23ec · 2026-12-17 · paths: apps/web/src/games/ -->
# web-games

## Purpose
Per-game UI: main game boards, the 30 mini games, shared quiz and estimation screens, Kampus Tour summary.

## Entry points
- `apps/web/src/games/MiniGame.tsx:47` — `MiniGame` picks the mini-game component by id; end screen also for the record match
- `apps/web/src/games/Quiz.tsx` — Kolor liter, Liczenie, Inny element, Obrót, Literówka (Dziesiątki reuse its table)
- `apps/web/src/games/Szacowanie.tsx` — Policz kropki and Kąt
- `apps/web/src/games/KampusTour.tsx`, `apps/web/src/games/KampusSummary.tsx` — largest game screen and its summary
- `apps/web/src/games/previews.tsx` — `PREVIEWS` registry (every mini game exports its `Preview`), `GamePreview` (`:53`), `STILL_AT` (`:40`); used by tiles, "Dla was teraz" and the selected-game card
- Recent main-game screens to copy: `apps/web/src/games/Wyprawa.tsx`, `apps/web/src/games/Sabotaz.tsx`, `apps/web/src/games/KropkiIKreski.tsx`, `apps/web/src/games/Licytacja.tsx` (each with a `.test.tsx`)

## Invariants
- A mini game runs on the client and sends `result` (some also `progress`); a refresh restarts it.
- Components are keyed by the state `nonce`, so a rematch resets local state.
- A mini-game end screen is drawn only from state (maps by player id), because the record match is shown with `me=""` (05-33).

## Decisions
- Licytacja: the card draft is keyed `nonce:round:phase`; controls are hook-free functions tested without a DOM; the choose screen is exactly 640 px with 2 and 6 players.
- Refleks and Stój! measure from the first frame with the stimulus (rAF) to `e.timeStamp`; Stoper and Wieża from their own start via `performance.now()` (P4-061).
- Kampus Tour characters are Phosphor icons.
- Style G (20): a board is a `surface` tile without outline with `raised` fields (`line-2` grid); Chińczyk track is `line` because `raised` merged with the tile. Paper (`.paper-card`) only in Licytacja, Sabotaż and Memory.
- Statki: hit and sunk ship are `warning`/`warning-text`, no accent (the accent became peach, a platform colour).
- Kampus Tour group and corner colours live in `games/colors.ts` (≥ 3:1 on their tile, tested); free tile ring `fg-subtle`; the 2.5D table and pawn shadow are classes in `index.css`, windows have no shadow.

- Tile preview is the intro `Preview` frozen by `.still`, not `animation: none` (empty frames, 19-03); Koło and Refleks use `STILL_AT`.

## Rejected
- Hand-drawn SVG figures for Kampus Tour characters — unreadable at 25 px.

## Pitfalls
- Playwright: background tabs are throttled; `bringToFront()` before each action or the timeout plays the move.
- Action during an animation: the first tap ends the show without sending a move; a new server state replaces the show (05-14).
- A test file that imports a screen pulling `net.ts` fails with `location is not defined`; keep pure helpers in `screens/profile.ts` or `forYou.ts`.
- `KropkiIKreski.test.tsx` finds the board by its class; a restyle moves that anchor.
- Mini games duplicate the intro, timeout and ranking skeleton; a fix in one does not reach the others.

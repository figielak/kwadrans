<!-- telos-area: commit f5305e21ceb7a3d6467ca697e7f015ac384b7b15 · 2026-12-23 · paths: apps/web/src/games/ -->
# web-games

## Purpose
Per-game UI: main boards, 32 solo games, shared quiz and estimation screens.

## Entry points
- `apps/web/src/games/MiniGame.tsx:49` — `MiniGame` picks the mini-game component by id; end screen also for the record match
- `apps/web/src/games/Quiz.tsx` — Kolor liter, Liczenie, Inny element, Obrót, Literówka (Dziesiątki reuse its table)
- `apps/web/src/games/Szacowanie.tsx` — Policz kropki and Kąt
- `apps/web/src/games/KampusTour.tsx`, `apps/web/src/games/KampusSummary.tsx` — largest game screen and its summary
- `apps/web/src/games/previews.tsx` — `PREVIEWS` registry (every mini game exports its `Preview`), `GamePreview` (`:57`), `STILL_AT` (`:42`); used by tiles, "Dla was teraz" and the selected-game card

- Na ryby, opened by `Home.tsx` as an own chunk: `Ryby.tsx` (phases), `RybyHol.tsx` (haul), `RybyWoda.tsx` (choice), `RybyPort.tsx`, `RybySklep.tsx`, `RybyAlbum.tsx`, `RybyKod.tsx`; `rybyNet.ts` (HTTP with endless retry);
  drawing in `rybyLook.ts` (species), `rybySprzet.ts` (gear), `rybyKrajobraz.ts` (waters), `rybyKamera.ts` (one camera for all scenes)

## Invariants
- A mini game runs on the client and sends `result` (some also `progress`); a refresh restarts it.
- Components are keyed by the state `nonce`, so a rematch resets local state.
- A mini-game end screen is drawn only from state (maps by player id), because the record match is shown with `me=""`.

## Decisions
- Refleks/Stój! measure from the stimulus frame (rAF) to `e.timeStamp`; Stoper/Wieża via `performance.now()`.
- Style G (20): a board is a `surface` tile without outline with `raised` fields (`line-2` grid); Chińczyk track is `line` because `raised` merged with the tile. Paper (`.paper-card`) only in Licytacja and Memory.
- Kampus Tour colours live in `games/colors.ts` (≥ 3:1, tested); 2.5D table and pawn shadow are classes in `index.css`.
- Layout (22, details in DESIGN §6): no "X is thinking" line; Kropki/Licytacja score on header dots; Statki thumbnail of the other fleet, no view transition.
- Tile preview is the intro `Preview` frozen by `.still`; Koło and Refleks use `STILL_AT`.
- End screen shows the record score once, in its `FORMAT` unit; Stoper/Rytm put stop time or tempo in a small line.

- Poprawka: the hand stays in the tray and pickers replace the button row; the table takes the free height (min 136 px). `poprawkaShow.ts` derives flights, marks and streak from the public event.
- Minigolf (`minigolfShow.ts`) and Kapsle (`track`, CSS `linear()`) replay server samples.
- Wyścig kurczaków (`wyscigShow.ts` pure, `wyscigDraw.ts` canvas): ticks follow the wall clock from `sessionStorage` `wyscig:<me>`; rivals come from `live` about 0.7 s late, places only from the server.
- Kampus Tour `useStage` (`apps/web/src/games/KampusTour.tsx:243`) observes the document size: measured once, a one-frame wide window pushed the scene off the screen (31).
- Klocki: the row above the tray stops a tap from placing a shape (30-05).

## Rejected
- Hand-drawn SVG figures for Kampus Tour characters — unreadable at 25 px.

## Pitfalls
- Na ryby: an unconfirmed haul waits in `localStorage` (`mg.ryby.pending`); clear it when the profile changes, because haul numbers repeat between profiles.
- Action during an animation: the first tap ends the show without sending a move; a new server state replaces the show.
- A test file that imports a screen pulling `net.ts` fails with `location is not defined`; keep pure helpers in `screens/profile.ts` or `forYou.ts`.
- Mini games duplicate the intro, timeout and ranking skeleton; a fix in one does not reach the others.

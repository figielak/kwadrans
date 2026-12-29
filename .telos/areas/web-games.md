<!-- telos-area: commit 4d9cef0591ab50078b5e6bf1701b2bb724f5a554 · 2026-12-29 · paths: apps/web/src/games/ -->
# web-games

## Purpose
Per-game UI: main boards, 32 solo games, shared quiz and estimation screens.

## Entry points
- `apps/web/src/games/MiniGame.tsx:49` — `MiniGame` picks the mini-game component by id; end screen also for the record match
- `apps/web/src/games/Quiz.tsx` — Kolor liter, Liczenie, Inny element, Obrót, Literówka (also Dziesiątki)
- `apps/web/src/games/Szacowanie.tsx` — Policz kropki and Kąt
- `apps/web/src/games/KampusTour.tsx`, `apps/web/src/games/KampusSummary.tsx` — largest game screen and its summary
- `apps/web/src/games/previews.tsx` — `PREVIEWS` registry (every mini game exports its `Preview`), `GamePreview` (`:57`), `STILL_AT` (`:42`); used by tiles, "Dla was teraz" and the selected-game card

- Na ryby, opened by `Home.tsx` as an own chunk: `Ryby.tsx` (phases), `RybyHol.tsx` (haul), `RybyWoda.tsx` (choice), `RybyPort.tsx`, `RybySklep.tsx`, `RybyAlbum.tsx`, `RybyKod.tsx`; `rybyNet.ts` (HTTP with endless retry);
  drawing: `rybyLook.ts` (species), `rybySprzet.ts` (gear), `rybyKrajobraz.ts` (waters), `rybyKamera.ts` (one camera)
- Połów tygodnia: `RybyZawody.tsx` (phases), `RybyTablica.tsx` (board), `RybyWaga.tsx` with `rybyWaga.ts` (scale), `rybyZawodyShow.ts` (texts, `climbed`, `dial`); `RybyRzut.tsx` is the cast shared with a trip; `RybyWiesci.tsx` beaten records

## Invariants
- A mini game runs on the client and sends `result` (some also `progress`); a refresh restarts it.
- Components are keyed by the state `nonce`, so a rematch resets local state.
- A mini-game end screen is drawn only from state (maps by player id), because the record match is shown with `me=""`.

## Decisions
- Style G (20): a board is a `surface` tile with `raised` fields; paper (`.paper-card`) only in Licytacja and Memory.
- Layout (22, details in DESIGN §6): no "X is thinking" line; Kropki/Licytacja score on header dots; Statki thumbnail of the other fleet, no view transition.
- The end screen explains the mistake and shows the record score once, in its `FORMAT` unit (2.3.0).

- Poprawka: the hand stays in the tray; `poprawkaShow.ts` derives the show from the public event.
- Minigolf and Kapsle replay server samples.
- Wyścig kurczaków (`wyscigShow.ts` pure, `wyscigDraw.ts` canvas): ticks follow the wall clock from `sessionStorage` `wyscig:<me>`; rivals come from `live` about 0.7 s late, places only from the server.
- Kampus Tour `useStage` observes the document size, because one wide frame pushed the scene off the screen (31).

## Rejected
- Hand-drawn SVG figures for Kampus Tour characters — unreadable at 25 px.

## Pitfalls
- Na ryby: an unconfirmed haul waits in `localStorage` (`mg.ryby.pending`); clear it when the profile changes, because haul numbers repeat between profiles. The contest has an own key, `mg.ryby.pending.contest`, with week and attempt.
- Action during an animation: the first tap ends the show without sending a move; a new server state replaces the show.
- A test file that imports a screen pulling `net.ts` fails with `location is not defined`; keep pure helpers in `screens/profile.ts` or `forYou.ts`.


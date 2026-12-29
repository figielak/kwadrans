<!-- telos-area: commit 6c883b7db7c66e2d898f5fe4a939327ef3e89edb · 2026-12-29 · paths: apps/web/src/games/ -->
# web-games

## Purpose
Per-game UI.

## Entry points
- `apps/web/src/games/MiniGame.tsx:49` — `MiniGame` picks by id; also shows record matches
- `Quiz.tsx` — Kolor liter, Liczenie, Inny element, Obrót, Literówka, Dziesiątki; `Szacowanie.tsx` — Policz kropki, Kąt
- `KampusTour.tsx`, `KampusSummary.tsx`
- `previews.tsx` — `PREVIEWS` registry (each mini game's `Preview`), `GamePreview` (`:57`), `STILL_AT` (`:42`)

- Na ryby, opened by `Home.tsx` as an own chunk: `Ryby.tsx` (phases), `RybyHol.tsx` (haul), `RybyWoda.tsx` (choice), `RybyPort.tsx`, `RybySklep.tsx`, `RybyAlbum.tsx`, `RybyKod.tsx`; `rybyNet.ts` (endless retry);
  drawing in `ryby{Look,Sprzet,Krajobraz,Kamera}.ts`
- Połów tygodnia: `RybyZawody.tsx` (phases), `RybyTablica.tsx`, `RybyWaga.tsx`; `RybyRzut.tsx` is the cast shared with a trip

## Invariants
- A mini game runs on the client and sends `result` (some also `progress`); a refresh restarts it.
- Components are keyed by the state `nonce`, so a rematch resets local state.
- A mini-game end screen draws from state only: the record match has `me=""`.

## Decisions
- Style G (20): a board is a `surface` tile with `raised` fields; paper (`.paper-card`) only in card games, Czółko and Tajniacy.
- Layout (22, details in DESIGN §6): no "X is thinking" line; Kropki/Licytacja score on header dots; Statki thumbnail of the other fleet, no view transition.
- The end screen explains the mistake and shows the record score once, in its `FORMAT` unit (2.3.0).

- Czółko (36): `Czolko.tsx`, `CzolkoPostac.tsx` (guesser with a card, piles, bubbles, `fitWord`), `CzolkoLocal.tsx` with `czolkoLokalna.ts` (one phone), `czolkoSound.ts`.
- Tajniacy (37): `Tajniacy.tsx` (teams, board, result `TajniacySummary`), `TajniacyArt.tsx` (figures, `CoverCard`). The summary reveals the deciding word and calls `onDone`.
- Bez filtra (41): `BezFiltra.tsx`, one component per phase. Listeners see no texts, even their own. The author appears `AUTHOR_MS` after the answer; until then `onSecret` holds the old scores. The winner's phone floods with their colour (user likes it).
- Poprawka: the hand stays in the tray; `poprawkaShow.ts` derives the show from the public event.
- Wyścig kurczaków (`wyscigShow.ts` pure, `wyscigDraw.ts` canvas): ticks follow the wall clock from `sessionStorage` `wyscig:<me>`; rivals come from `live` about 0.7 s late, places only from the server.

## Rejected
- SVG figures for Kampus Tour characters: unreadable at 25 px.

## Pitfalls
- Chrome sends `pointerdown` to a disabled button: an `onPointerDown` action has to check the condition itself (`press` in `Czolko.tsx`).
- `cqh` of a flex-grown container (`flex-1` with `container-type: size` on the same element) can stay at 0 in Chrome; put the container in an `absolute inset-0` child.
- Na ryby: clear `mg.ryby.pending` (unconfirmed haul) on a profile change, because haul numbers repeat.
- Action during an animation: the first tap ends the show without sending a move; a new server state replaces the show.
- A test importing a screen that pulls `net.ts` fails with `location is not defined`.


<!-- telos-area: commit 72dd2c235986c2081a1387157b78d02d3d171064 · 2026-12-30 · paths: apps/web/src/games/ -->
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
- The end screen explains the mistake and shows the record score once, in its `FORMAT` unit (2.3.0).

- Czółko (36): `Czolko.tsx`, `CzolkoPostac.tsx` (guesser with a card, piles, bubbles, `fitWord`), `CzolkoLocal.tsx` with `czolkoLokalna.ts` (one phone), `czolkoSound.ts`.
- Bez filtra (41): `BezFiltra.tsx`, one component per phase. Listeners see no texts, even their own. The author appears `AUTHOR_MS` after the answer; until then `onSecret` holds the old scores. The winner's phone floods with their colour (user likes it).
- Anonimowe wyznania (42): `Glosowanie.tsx`; the chosen answer has only a neutral mark.
- Ranking Znajomych (43): nothing in the winner's colour mounts before the winner lands; the curtain opens only in the reveal (user).
- 5 sekund (44): the last ball lands exactly when the server clock ends (`ballAt`); the digit and the panic forget the previous turn between turns, or a stale „1” flashes.
- Wyścig kurczaków (`wyscigShow.ts` pure, `wyscigDraw.ts` canvas): ticks follow the wall clock from `sessionStorage` `wyscig:<me>`; rivals come from `live` about 0.7 s late, places only from the server.
- Mafia (38): `Mafia.tsx`, `MafiaTown.tsx` (`Sky`, `Town`, `MafiaShow`), `mafiaShow.ts` (reveal timing). The phone lies on the table: a private pick never moves a house or names a nick; three houses stay dark to the end also on a quiet night, so nobody is hinted as saved.
- Sound (38): `sound.ts` `createSound`; Czółko on, Mafia off by default.

## Rejected
- SVG figures for Kampus Tour characters: unreadable at 25 px.

## Pitfalls
- Chrome sends `pointerdown` to a disabled button: an `onPointerDown` action has to check the condition itself (`press` in `Czolko.tsx`).
- `cqh` of a flex-grown container (`flex-1` with `container-type: size` on the same element) can stay at 0 in Chrome; put the container in an `absolute inset-0` child.
- Na ryby: clear `mg.ryby.pending` (unconfirmed haul) on a profile change, because haul numbers repeat.
- Action during an animation: the first tap ends the show without sending a move; a new server state replaces the show.
- A test importing a screen that pulls `net.ts` fails with `location is not defined`.
- An SVG with `flex-1` keeps its intrinsic height and stretches the page; put it `absolute inset-0` in a `flex-1` box (`House`).

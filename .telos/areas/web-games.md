<!-- telos-area: commit 2ea23253fec43c6b8bcbf83f5aaee1366ecd9ec1 · 2026-12-31 · paths: apps/web/src/games/ -->
# web-games

## Purpose
Per-game UI.

## Entry points
- `apps/web/src/games/MiniGame.tsx:49` — `MiniGame` picks by id; also shows record matches
- `Quiz.tsx` — Kolor liter, Liczenie, Inny element, Obrót, Literówka, Dziesiątki; `Szacowanie.tsx` — Policz kropki, Kąt
- `KampusTour.tsx`
- `previews.tsx` — `PREVIEWS` registry (each mini game's `Preview`), `GamePreview` (`:57`), `STILL_AT` (`:42`)
- Na ryby, opened by `Home.tsx` as an own chunk: `Ryby.tsx` (phases), `RybyHol.tsx` (haul), `RybyWoda.tsx` (choice), `RybyPort.tsx`, `RybySklep.tsx`, `RybyAlbum.tsx`, `RybyKod.tsx`; `rybyNet.ts` (endless retry);
  drawing in `ryby{Look,Sprzet,Krajobraz,Kamera}.ts`
- Połów tygodnia: `RybyZawody.tsx` (phases), `RybyTablica.tsx`, `RybyWaga.tsx`; `RybyRzut.tsx` is the cast shared with a trip

## Invariants
- A mini game runs on the client and sends `result` (some also `progress`); refresh restarts it.
- Components are keyed by the state `nonce`, so a rematch resets local state.
- Mini-game end screens draw from state only: record matches have `me=""`.

## Decisions
- The end screen explains the mistake; the record score shows once (2.3.0).
- Czółko (36): `Czolko.tsx`, `CzolkoPostac.tsx`, `CzolkoLocal.tsx` with `czolkoLokalna.ts` (one phone), `czolkoSound.ts`.
- Bez filtra (41): `BezFiltra.tsx`, one component per phase. Listeners see no texts, even their own. The author appears `AUTHOR_MS` after the answer. The winner's phone floods with their colour (user).
- Anonimowe wyznania (42): `Glosowanie.tsx`; neutral mark on the choice, identical figures in the reveal.
- Ranking Znajomych (43): nothing in the winner's colour mounts before the winner lands; the curtain opens only in the reveal (user).
- 5 sekund (44): the last ball lands exactly when the server clock ends (`ballAt`).
- Wyścig kurczaków (`wyscigShow.ts`, `wyscigDraw.ts`): ticks follow the wall clock from `sessionStorage` `wyscig:<me>`; rivals come from `live`, places only from the server.
- Pod przykrywką: `Spy` (`PodPrzykrywkaPostac.tsx`) always hides the own hat and glasses, they would hint at the agent.
- Hall games without a room: `KtoZNas.tsx` (network in `ktoZNasNet.ts`), `KtoZNasTv.tsx` (also the Tajna misja final), `TajnaMisja.tsx`.
- Mafia (38): `Mafia.tsx`, `MafiaTown.tsx` (`Sky`, `Town`, `MafiaShow`), `mafiaShow.ts` (reveal timing). A private pick never moves a house or names a nick.
- People who left (40): nick and colour come from `players` (`Person`); counters skip `gone`.
- Sound (38): `sound.ts` `createSound`; Czółko on, Mafia off by default.

## Rejected
- SVG Kampus Tour characters: unreadable at 25 px.

## Pitfalls
- Chrome sends `pointerdown` to a disabled button: `onPointerDown` must check the condition itself.
- `cqh` can stay 0 in Chrome when `flex-1` and `container-type: size` share an element; use an `absolute inset-0` child.
- Na ryby: clear `mg.ryby.pending` on a profile change: haul numbers repeat.
- A test importing `net.ts` fails: `location is not defined`.
- An SVG with `flex-1` stretches the page; put it `absolute inset-0` in a `flex-1` box.

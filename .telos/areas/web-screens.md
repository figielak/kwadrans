<!-- telos-area: commit 254610e9c10ee55d4ce4063d5adfcb05f1dc7fdc · 2026-12-22 · paths: apps/web/src/screens/ -->
# web-screens

## Purpose
Platform screens: Home, Lobby, Setup, the game shell, mini-game list, Records, Profile, `/statystyki`, Evening,
Changelog, How to play, and shared UI pieces.

## Entry points
- `apps/web/src/screens/Game.tsx`: `:48` `MAIN_SCORE` (result per main game, also hero rows), `:66` `SCORE_ON_DOTS`, `:836` `SIMULTANEOUS`, `:843` `isSimultaneous` (Statki placing, Kapsle aim and reveal too), `:913` `OverActions`
- `apps/web/src/screens/header.ts` — `myPhaseTitle`, `waitingTitle`
- `apps/web/src/screens/Lobby.tsx:543` `ICONS`, `:596` `BLURBS` (main games: one sentence, 22-10); guarded by `apps/web/src/screens/lists.test.ts`
- `apps/web/src/screens/howToPlay.ts:30` — `HOW_TO_PLAY` cards
- `apps/web/src/screens/ui.tsx` — `Screen`, `StickyBar`, `Sheet`, `ResultHero`, `ScoreTable`, `RoundTable`, `Intro`, `WaitingNote` (`:951`)
- `apps/web/src/screens/MiniGames.tsx:53` `MiniGameGrid`, `:98` `ForYou`; `apps/web/src/screens/forYou.ts:24` `forYouNow`
- `apps/web/src/screens/results.ts:122` `resultModel`, `:166` `eveningLine`, `:179` `revealStep`, `:105` `keepUnits` (`RecordPanel`, `apps/web/src/screens/Records.tsx:91`); `apps/web/src/screens/home.ts:20` `homeGoals`; `apps/web/src/screens/format.ts:19` `FORMAT`
- `apps/web/src/screens/Changelog.tsx:5` `CHANGELOG`; `VERSION` (`:165`)

## Invariants
- A new main game is wired in `Game.tsx` (score, simultaneous phases, mount), `Lobby.tsx` (`ICONS`, `BLURBS`) and `howToPlay.ts` (`ZASADY.md` §6).
- A player-visible change gets one `CHANGELOG` entry before `master`; `Changelog.test.tsx` pins the newest version, so move it in the same commit.
- Only `/statystyki` has a wide layout; every other screen fits 360×640.

## Decisions
- "Dla was teraz": client-side, empty under 2 people.
- Style G (20): one filled platform action in the tray, confirmation as a bottom sheet. Home (21): "Wróć do", code fields, then "Sam".
- Result (21): one goal line, short ranking me / above / leader (a leader sees who is behind); full list only on Records. Reward once per match, no sound.
- Main games (22): header says one thing, icons in line 1; after a match no pills, score in hero rows, one `eveningLine`, reveal ≤ ~2 s, winner `record-pop` + `VIBRATE.record` once. Setup: one-sentence blurb, players above modes.

- `FORMAT.gap` returning "" hides the hero gap (Poprawka: the winner has zero cards, so it repeated the count) (14).

## Rejected
- Colour per game category for tile identity — colour means a player; shape and preview carry the game (19).

## Pitfalls
- The host tray grows on a mini-game pick; `revealPick` scrolls the tapped tile above it. The tray is sticky in flow, so no bottom padding.
- Every result number once, in the `FORMAT` unit (21-03). Goals skip zero scores in higher-is-better games, also behind a defended record (21-10).
- A short screen needs `mt-auto` on `StickyBar`, else a band under the tray (Home, 21-10); `hierarchy.test.ts` finds it by `<StickyBar`.
- Kampus Tour summary gets `evening` and `pop` from `Game.tsx`; it has no reveal, so its win vibration does not wait for one.

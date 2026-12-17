<!-- telos-area: commit a9162c1aa4257d37185d55d40a993ad05a2a607e · 2026-12-17 · paths: apps/web/src/screens/ -->
# web-screens

## Purpose
Platform screens: Home, Lobby, Setup, the game shell, mini-game list, Records, Profile, `/statystyki`, Evening,
Changelog, How to play, and shared UI pieces.

## Entry points
- `apps/web/src/screens/Game.tsx`: `:40` `MAIN_SCORE`, `:204-720` main game mounts (by `nonce`), `:762` `SIMULTANEOUS`/`isSimultaneous`, `:838` `OverActions`
- `apps/web/src/screens/Lobby.tsx:525-620` — `ICONS` and `BLURBS` of games; guarded by `apps/web/src/screens/lists.test.ts`
- `apps/web/src/screens/howToPlay.ts:25` — `HOW_TO_PLAY` cards (Licytacja `:69`), a test keeps the set complete
- `apps/web/src/screens/ui.tsx` — `Screen`, `StickyBar`, `Sheet`, `ResultHero`, `ScoreTable`, `RoundTable`, `Intro`
- `apps/web/src/screens/MiniGames.tsx:53` `MiniGameGrid` (preview tiles), `:98` `ForYou`; `apps/web/src/screens/forYou.ts:24` `forYouNow`
- `apps/web/src/screens/results.ts:122` `resultModel`, `:105` `keepUnits` (used by `RecordPanel`, `Records.tsx:91`); `home.ts:20` `homeGoals`; `format.ts:16` `FORMAT`
- `apps/web/src/screens/Duels.tsx:11` `Duels`; pure `duelLines`, `dailyStreakText` in `profile.ts`
- `apps/web/src/screens/Changelog.tsx:5` `CHANGELOG`, opened from the own Profile (21-06); `VERSION` (`:82`)

## Invariants
- A new main game is wired in `Game.tsx` (score, simultaneous phases, mount), `Lobby.tsx` (`ICONS`, `BLURBS`) and `howToPlay.ts` (`ZASADY.md` §6).
- A player-visible change gets one `CHANGELOG` entry before `master`; `Changelog.test.tsx` pins the newest version, so move it in the same commit.
- Only `/statystyki` has a wide layout; every other screen fits 360×640.

## Decisions
- Profile is public by `nickKey`, without login.
- "Dla was teraz": client-side, new-for-someone, closest lead, not played today; empty with fewer than 2 people (19-11).
- Duels in a room are plain text (19-09).
- Style G (20): one filled platform action, actions in the tray, confirmation as a bottom sheet; `/statystyki` panels without outline.
- Table record: only with others and when it differs from the leader; after the match one row with the duel (19-10, 21-04).
- Result (21): one goal line, short ranking me / above / leader (a leader sees who is behind); full list only on Records. Reward once per match, no sound.
- Home (21): "Wróć do", code fields, then "Sam" with the daily tile largest; hints once per device (`hintOnce`).

## Rejected
- Colour per game category for tile identity — colour means a player; shape and preview carry the game (19).

## Pitfalls
- Measure at 360×640 with 2 and 6 players, long nicks and an observer (05-09).
- The host tray grows on a mini-game pick; `revealPick` scrolls the tapped tile above it (21-08). The tray is sticky in flow, so no bottom padding.
- Every result number once, in the `FORMAT` unit (21-03). Goals skip zero scores in higher-is-better games, also behind a defended record (21-10).
- A short screen needs `mt-auto` on `StickyBar`, else a band under the tray (Home, 21-10); `hierarchy.test.ts` finds it by `<StickyBar`.
- Known defect: no "?" in a Kampus Tour match (15, still in 20).

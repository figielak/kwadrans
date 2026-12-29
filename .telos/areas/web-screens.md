<!-- telos-area: commit 4d9cef0591ab50078b5e6bf1701b2bb724f5a554 · 2026-12-29 · paths: apps/web/src/screens/ -->
# web-screens

## Purpose
Platform screens (Home, Lobby, Setup, game shell, Records, Profile, `/statystyki`, Evening …) and shared UI.

## Entry points
- `apps/web/src/screens/Game.tsx`: `:51` `MAIN_SCORE`, `:75` `SCORE_ON_DOTS`, `:913` `SIMULTANEOUS`, `:1002` `OverActions`, `:1105` `NextActions`
- `apps/web/src/screens/header.ts` — `myPhaseTitle`, `waitingTitle`
- `apps/web/src/screens/Lobby.tsx:684` `ICONS`, `:739` `BLURBS`, `:790` `TASKS`
- `apps/web/src/screens/howToPlay.ts:38` — `HOW_TO_PLAY` cards
- `apps/web/src/screens/ui.tsx` — `Screen`, `StickyBar`, `Sheet`, `ResultHero`, `ScoreTable`, `RoundTable`, `Intro`, `WaitingNote`
- `apps/web/src/screens/MiniGames.tsx:68` `MiniTile`, `:113` `MiniGameGrid`, `:192` `ForYou`; `apps/web/src/screens/forYou.ts:24` `forYouNow`
- `apps/web/src/screens/results.ts:184` `resultModel`, `:92` `seriesHero`; `apps/web/src/screens/home.ts:20` `homeGoals`, `:53` `rybyTile`; `apps/web/src/screens/format.ts:19` `FORMAT`
- Shared base (31) in `apps/web/src/screens/`: `trail.ts` `useTrail` (scroll and focus on return), `motion.ts` `useFlight`, `useShow`, `share.tsx` `useShare`, `radios.ts` `onRadioKeys`, `scenes.tsx` `GameScene`
- `apps/web/src/screens/Vote.tsx:13` `VoteStage` (`VoteCards` only for Kampus Tour); `apps/web/src/screens/records.ts:37` `recordSections`; `apps/web/src/screens/evening.ts:47` `titleBlocks`; `apps/web/src/screens/profile.ts:64` `highlight`
- `apps/web/src/screens/Changelog.tsx:5` `CHANGELOG`, also the version number

- Impreza: `apps/web/src/screens/Hall.tsx`, `PartySheet.tsx` (create, return row), `Invite.tsx` `useInvite`, `ImprezaSummary.tsx`, `ImprezaTv.tsx` with `tv.ts` (`showsAfter`, `tvLayout`), shared `Podium.tsx` and `partySummary.ts`

## Invariants
- A new main game (`isMainGame`) is wired in `Game.tsx` (score, simultaneous phases, mount), `Lobby.tsx` (`ICONS`, `BLURBS`) and `howToPlay.ts` (`ZASADY.md` §6).

## Decisions
- Rebuild (31): the pick goes to the server on tap and the show only catches up; guest wishes stand in the host tray, so tiles never move under a finger.
- `Confetti.tsx` only for series, evening and party champions (32).

## Rejected
- Colour per game category for tile identity — colour means a player; shape and preview carry the game (19).

## Pitfalls
- The TV sets the root font size, so its sizes are `rem`; check it with a full party (30 people, 12 tables, five titles), not after one match: the summary overflowed only with titles (35-15).
- The Home header holds the link to `/gry`; it must not squeeze the profile circle below 48 px (39-03).
- Home has 5 px to spare above the tray at 360×640 for a returning player with two goals; `start.mjs` measures it (27-13).
- Every platform `Screen` needs a `name`, and whatever opens a next screen a `data-spot`; without them „Wróć” loses the place and focus.
- The host tray grows on a mini-game pick; `revealPick` scrolls the tapped tile above it. The tray is sticky in flow, so no bottom padding.
- Every result number once, in the `FORMAT` unit (21-03). Goals skip zero scores in higher-is-better games.


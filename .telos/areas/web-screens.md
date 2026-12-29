<!-- telos-area: commit df0d6ab25c5cd613d042af750292077fb2e793c1 · 2026-12-29 · paths: apps/web/src/screens/ -->
# web-screens

## Purpose
Platform screens (Home, Lobby, Setup, game shell, Records, Profile, `/statystyki`, Evening …) and shared UI.

## Entry points
- `apps/web/src/screens/Game.tsx`: `:53` `MAIN_SCORE`, `:78` `SCORE_ON_DOTS`, `:939` `SIMULTANEOUS`, `:1031` `OverActions`, `:1140` `NextActions`
- `apps/web/src/screens/Lobby.tsx:686` `ICONS`, `:744` `BLURBS`, `:797` `TASKS`
- `apps/web/src/screens/howToPlay.ts:40` — `HOW_TO_PLAY` cards
- `apps/web/src/screens/ui.tsx` — `Screen`, `StickyBar`, `Sheet`, `ResultHero`, `Intro`
- `apps/web/src/screens/MiniGames.tsx:68` `MiniTile`, `:113` `MiniGameGrid`, `:192` `ForYou`; `apps/web/src/screens/forYou.ts:24` `forYouNow`
- `apps/web/src/screens/results.ts:190` `resultModel`, `:98` `seriesHero`; `apps/web/src/screens/home.ts:20` `homeGoals`, `:53` `rybyTile`; `apps/web/src/screens/format.ts:19` `FORMAT`
- Shared base (31) in `apps/web/src/screens/`: `trail.ts` `useTrail` (scroll and focus on return), `motion.ts` `useFlight`, `useShow`, `share.tsx` `useShare`, `radios.ts` `onRadioKeys`, `scenes.tsx` `GameScene`
- `apps/web/src/screens/Vote.tsx:13` `VoteStage` (`VoteCards` only for Kampus Tour); `apps/web/src/screens/records.ts:37` `recordSections`; `apps/web/src/screens/evening.ts:47` `titleBlocks`; `apps/web/src/screens/profile.ts:64` `highlight`
- `apps/web/src/screens/Changelog.tsx:5` `CHANGELOG`, also the version number
- Impreza: `apps/web/src/screens/Hall.tsx`, `PartySheet.tsx` (create, return row), `Invite.tsx` `useInvite`, `ImprezaSummary.tsx`, `ImprezaTv.tsx` with `tv.ts` (`showsAfter`, `tvLayout`), shared `Podium.tsx` and `partySummary.ts`

## Invariants
- A new main game (`isMainGame`) is wired in `Game.tsx` (score, simultaneous phases, mount), `Lobby.tsx` (`ICONS`, `BLURBS`) and `howToPlay.ts` (`ZASADY.md` §6).

## Decisions
- `OverActions` replaces „Rewanż” with a note when fewer are present than `minPlayers` (a match may end smaller than it started, 36-13).
- One-phone matches do not count against `PARTY_MAX_TABLES` (36-13).
- Rebuild (31): a pick goes to the server on tap; wishes stand in the host tray.

- Tajniacy (37): the header says what the team does (`teamWaitingTitle`): any one agent may guess.

## Rejected
- Colour per game category for tile identity — colour means a player; shape and preview carry the game (19).

## Pitfalls
- `Hall.tsx` measures tiles against the page (`spotOf`): a tile in an entrance animation reads `offsetLeft` 0, and the next tap was dropped (37-17).
- The TV sets the root font size, so its sizes are `rem`; check with 30 people, 12 tables, five titles (35-15).
- Home has 5 px to spare above the tray at 360×640 for a returning player with two goals (27-13).
- Every platform `Screen` needs a `name`, and whatever opens a next screen a `data-spot`; without them „Wróć” loses the place and focus.
- The host tray grows on a mini-game pick; `revealPick` scrolls the tapped tile above it. The tray is sticky in flow, so no bottom padding.
- Every result number once, in the `FORMAT` unit (21-03). Goals skip zero scores in higher-is-better games.


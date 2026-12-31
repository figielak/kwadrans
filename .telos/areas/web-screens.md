<!-- telos-area: commit 72dd2c235986c2081a1387157b78d02d3d171064 · 2026-12-30 · paths: apps/web/src/screens/ -->
# web-screens

## Purpose
Platform screens (Home, Lobby, Setup, game shell, Records, Profile, `/statystyki`, Evening …) and shared UI.

## Entry points
- `apps/web/src/screens/Game.tsx`: `:57` `MAIN_SCORE`, `:83` `SCORE_ON_DOTS`, `:980` `SIMULTANEOUS`, `:1073` `OverActions`, `:1182` `NextActions`
- `apps/web/src/screens/Lobby.tsx:687` `ICONS`, `:747` `BLURBS`, `:802` `TASKS`
- `apps/web/src/screens/howToPlay.ts:46` — `HOW_TO_PLAY` cards
- `apps/web/src/screens/ui.tsx` — `Screen`, `StickyBar`, `Sheet`, `ResultHero`, `Intro`
- `apps/web/src/screens/MiniGames.tsx:68` `MiniTile`, `:113` `MiniGameGrid`, `:192` `ForYou`; `apps/web/src/screens/forYou.ts:24` `forYouNow`
- `apps/web/src/screens/results.ts:190` `resultModel`, `:98` `seriesHero`; `apps/web/src/screens/home.ts:20` `homeGoals`, `:53` `rybyTile`; `apps/web/src/screens/format.ts:19` `FORMAT`
- Shared base (31) in `apps/web/src/screens/`: `trail.ts` `useTrail` (scroll and focus on return), `motion.ts` `useFlight`, `useShow`, `share.tsx` `useShare`, `radios.ts` `onRadioKeys`, `awake.ts` `useAwake`, `scenes.tsx` `GameScene`
- `apps/web/src/screens/Vote.tsx:13` `VoteStage` (`VoteCards` only for Kampus Tour); `apps/web/src/screens/records.ts:37` `recordSections`; `apps/web/src/screens/evening.ts:47` `titleBlocks`; `apps/web/src/screens/profile.ts:64` `highlight`
- `apps/web/src/screens/Changelog.tsx:5` `CHANGELOG`, also the version number
- `apps/web/src/screens/left.ts` (40): `peopleOf`, `remembered`, `leftMoment`, `leaveEffect`
- Impreza: `apps/web/src/screens/Hall.tsx`, `PartySheet.tsx` (create, return row), `Invite.tsx` `useInvite`, `ImprezaSummary.tsx`, `ImprezaTv.tsx` with `tv.ts` (`showsAfter`, `holdMs`, `tvLayout`), shared `Podium.tsx` and `partySummary.ts`

## Invariants
- A new main game (`isMainGame`) is wired in `Game.tsx` (score, simultaneous phases, mount), `Lobby.tsx` (`ICONS`, `BLURBS`) and `howToPlay.ts` (`ZASADY.md` §6).

## Decisions
- `OverActions` replaces „Rewanż” with a note when fewer are present than `minPlayers`.
- Bez filtra (41): header dots draw `dotView`, so a point never names the author.
- Mafia (38): `Game.tsx` owns the reveal (`useMafiaShow`): an overlay hides header and tray, `hush` holds the vibration. The TV waits (`holdMs`), the hall does not.

## Rejected
- Colour per game category for tile identity — colour means a player; shape and preview carry the game (19).

## Pitfalls
- Refreshed results may show a person who left as „Gracz” (40).
- `Hall.tsx` measures tiles against the page (`spotOf`): an animating tile reads `offsetLeft` 0 (37-17).
- The TV sets the root font size, so its sizes are `rem`; check with 30 people, 12 tables, five titles (35-15).
- Home has 5 px to spare at 360×640 with two goals (27-13).
- Every platform `Screen` needs a `name`, and whatever opens a next screen a `data-spot`, or „Wróć” loses place and focus.
- `revealPick` scrolls the picked tile above the host tray; the tray is sticky in flow, so no bottom padding.
- Every result number once, in the `FORMAT` unit (21-03). Goals skip zero scores in higher-is-better games.


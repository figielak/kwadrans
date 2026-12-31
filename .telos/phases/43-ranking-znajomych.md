# 43-ranking-znajomych

## Goal
Ranking Znajomych, a secret group ranking and prediction game

## Done when
3 and 6 players rank friends, reveal group results and finish on mobile in rooms and at party tables before personal playtesting

## Decisions
- Rank three distinct players including yourself if desired. Count 3/2/1 votes and award one game point per exact place, sharing tied places.
- Ordinary room and Impreza table. Use the existing seat recovery and result handling.

## Tasks
- [x] **43-01 Rules and failing tests**
  Document in ZASADY-GIER.md. Write packages/games/src/ranking-znajomych.test.ts before implementation.
  Accept: Vitest reports the missing rules module.
- [x] **43-02 Server rules**
  Implement ranking-znajomych.ts, seed the prompts, filter observer views and handle every deadline. Register in packages/games/src/index.ts.
  Accept: rules, serialization and timeout tests pass.
- [x] **43-03 Phone and table**
  Tap names in order with undo, show the group podium and personal hits. Wire apps/web/src/screens/Game.tsx, Lobby.tsx, scenes.tsx, format.ts and howToPlay.ts. Update KONCEPT.md.
  Accept: visible in both menus and playable at 360×640.
- [x] **43-04 Verification**
  Check min/max matches, timeouts, exits, privacy, reconnect and results per ZASADY.md §6.
  Accept: pnpm typecheck && pnpm test and web build pass, record any outstanding scenarios.
- [x] **43-05 Personal playtest**
  Owner plays, reports issues and reviews fixes. Only the owner accepts the game.

## Notes
- Assumed: original Polish prompts, no new dependencies. Keep phase 40 as the current pointer.
- Verified 2026-12-31: min/max matches in Chromium at 360×640 with reloads in every phase. Impreza points, rematch, lobby, spectator privacy, disconnect, leave and walkover covered by automated tests.
- Typecheck, test suite and web build passed. Phase 40 still owns return by code after intentional departure.
- Accepted by the owner 2026-12-31 after new Normalne and 18+ questions, the gala stage and a calmer curtain that opens only in the reveal.

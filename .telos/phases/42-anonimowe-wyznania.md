# 42-anonimowe-wyznania

## Goal
Anonimowe wyznania, a party game with secret answers and guesses about the group

## Done when
3 and 6 players finish in rooms and at party tables, individual answers stay private and automatic checks pass before personal playtesting

## Decisions
- Collect yes/no/pass and a predicted yes count together. Award 2 for exact, 1 for adjacent. Suppress totals below three answers, discard raw answers after scoring.
- Ordinary room and Impreza table. Use the existing seat recovery and result handling.

## Tasks
- [x] **42-01 Rules and failing tests**
  Document in ZASADY-GIER.md. Write packages/games/src/anonimowe-wyznania.test.ts before implementation.
  Accept: Vitest reports the missing rules module.
- [x] **42-02 Server rules**
  Implement anonimowe-wyznania.ts, seed the prompts, filter observer views and handle every deadline. Register in packages/games/src/index.ts.
  Accept: rules, serialization and timeout tests pass.
- [x] **42-03 Phone and table**
  Show private choices and a count selector, then the aggregate and personal prediction. Wire apps/web/src/screens/Game.tsx, Lobby.tsx, scenes.tsx, format.ts and howToPlay.ts. Update KONCEPT.md.
  Accept: visible in both menus and playable at 360×640.
- [x] **42-04 Verification**
  Check min/max matches, timeouts, exits, privacy, reconnect and results per ZASADY.md §6.
  Accept: pnpm typecheck && pnpm test and web build pass, record any outstanding scenarios.
- [x] **42-05 Personal playtest**
  Owner plays, reports issues and reviews fixes. Only the owner accepts the game.

## Notes
- Assumed: original Polish prompts, no new dependencies. Keep phase 40 as the current pointer.
- Verified 2026-12-31: min/max matches in Chromium at 360×640 with reloads in every phase. Impreza points, rematch, lobby, spectator privacy, disconnect, leave and walkover covered by automated tests.
- Typecheck, test suite and web build passed. Phase 40 still owns return by code after intentional departure.
- Accepted by the owner 2026-12-31 after adding Normalne and 18+ questions, the confession window and a discreet answer mark.

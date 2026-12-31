# 44-piec-sekund

## Goal
5 sekund, a spoken challenge with a five-second server clock and rotating judge

## Done when
2 and 6 players finish timed turns in rooms and at party tables with hidden upcoming prompts before personal playtesting

## Decisions
- Rotate the speaker three times around the table. The next player judges three spoken examples after five server seconds.
- Ordinary room and Impreza table. Use the existing seat recovery and result handling.
- After „Start” everyone reads the prompt for two seconds (`read`), then the clock starts by itself.

## Tasks
- [x] **44-01 Rules and failing tests**
  Document in ZASADY-GIER.md. Write packages/games/src/piec-sekund.test.ts before implementation.
  Accept: Vitest reports the missing rules module.
- [x] **44-02 Server rules**
  Implement piec-sekund.ts, seed the prompts, filter observer views and handle every deadline. Register in packages/games/src/index.ts.
  Accept: rules, serialization and timeout tests pass.
- [x] **44-03 Phone and table**
  Hide the prompt until start, show a central countdown and separate judge controls. Wire apps/web/src/screens/Game.tsx, Lobby.tsx, scenes.tsx, format.ts and howToPlay.ts. Update KONCEPT.md.
  Accept: visible in both menus and playable at 360×640.
- [x] **44-04 Verification**
  Check min/max matches, timeouts, exits, privacy, reconnect and results per ZASADY.md §6.
  Accept: pnpm typecheck && pnpm test and web build pass, record any outstanding scenarios.
- [x] **44-05 Personal playtest**
  Owner plays, reports issues and reviews fixes. Only the owner accepts the game.

## Notes
- Assumed: original Polish prompts, no new dependencies. Keep phase 40 as the current pointer.
- Verified 2026-12-31: matches of 3 and 6 players in Chromium at 360×640 and 360×844, about 2 s of reading and 5 s of answering
  measured on screen. Earlier the same day: min/max matches with reloads in every phase. Impreza points, rematch, lobby,
  spectator privacy, disconnect, leave and walkover are covered by automated tests.
- The owner played it, asked for the 18+ mode, the ball tower, bigger characters and time to read, then asked to close the phase.
  Still open for a rating: the panic in the last two seconds. Choosing a character is phase 45.

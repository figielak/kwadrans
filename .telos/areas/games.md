<!-- telos-area: commit a7e2679496d10ae0dec9e43f7e91941dbfa46dcc · 2026-12-22 · paths: packages/games/ -->
# games

## Purpose
Game rules as pure functions, registry, room messages, tournament, evening, history types.

## Entry points
- `packages/games/src/core.ts:14` — `GameDefinition` contract; helpers below it (`createRng`, `ranked`, `standing`, `soloState`, `dailyGame`, `renameId`, `withSum`)
- `packages/games/src/core.ts:221` `tableRecord`, `:308` `dailyStreak`
- `packages/games/src/index.ts:353` — `GAMES` registry, `:407` `MINI_GAME_IDS`, `:410` `ZAWODY_IDS`
- `packages/games/src/lobby.ts:29-74` — `RoomView`; `ROOM_MESSAGES` further down
- `packages/games/src/turniej.ts`, `packages/games/src/wieczor.ts` — tournament; evening table, titles, vote
- `wyscig-kurczakow.ts` — `stepRun`, `replayRun`; `wyscigTrack.ts` — sections; `ZAWODY_IDS` and `createCup` — Igrzyska
- `minigolf.ts` — `roll`; `klocki.ts` — `replay`; `poprawka.ts` — `CARDS` (id = secret), `playCard`, `arrange`
- Na ryby, outside `GAMES`: `ryby.ts` (haul, `replayHaul`), `rybyGatunki.ts` (`SPECIES`, `GEAR`, `ODDS`, `drawCast`), `rybyWyprawa.ts` (`act`, `publicSave`, `SAVE_VERSION`)
- `packages/games/src/profil.ts` — match-history, profile (`Duel`, `Profile.daily`) and report types
- Patterns to copy: turn-based `piec-w-rzedzie.ts`; hidden state `statki.ts`; simultaneous phases with `turn()` `licytacja.ts`; mini game `stoper.ts`; shared quiz `quiz.ts`

## Invariants
- `playerView` hides secrets; the observer gets the view for `""`.
- `id` never changes. Renamed in UI, old ids kept: Sekwencja `simon`, Kolor liter `stroop`, Odcień `kolor`, Gomoku `piec-w-rzedzie`.
- A changed state shape of an existing game bumps its `stateVersion`.
- `MINI_GAME_IDS` = `minPlayers: 1` without `long`: tournament, daily, random. `SOLO_GAME_IDS` adds `long` games: records, solo rooms.

## Decisions
- Mini-game limit is one deadline from the end of the intro; norm L >= max(1.2·T, T+10 s) (04, ZG4-v1).
- Difficulty comes from shuffled sets, Stoper fixed 10 s, Rytm fixed 100 BPM: equal record chances (05).
- `MoveContext.source` is set by the server; Kalambury `hint` is legal only from a timeout (P4-027).
- Daily challenge seed is used only for `setup` (19-05).
- Poprawka (14): the clock key is `nonce:turn`, so a timeout must end the whole turn; an extra play is the same turn.
- Na ryby (27): gear opens waters and species, it never eases a matching fight or changes length. Only boats raise income, so the middle of the game is slow (27-14).

## Rejected
- Random difficulty per board or balloon, random Stoper target or Rytm BPM — unequal record chances.
- `turn()` in a mini game — renewed the limit after each attempt.

## Pitfalls
- A changed Na ryby save shape bumps `SAVE_VERSION`; `readSave` keeps coins and gear. Haul maths uses only `+ - * /`, because the server replays it.
- A mini-game `record.score` returns NaN for a player without a result (match in progress or aborted); callers skip NaN (1.7.1).
- A mini-game timeout must give the worst possible result; "all zeros" or 0 mistakes can beat an honest game.
- Check timeout-only moves with `context.source === "timeout"`, never a field in client JSON (05-02).
- Rejection-sampling generators (W pamięci, Obrót): run 10 000 seeds for hangs.
- Schulte and Sudoku accept an unfinished result only from the server clock, so a test bot cannot finish them with `timeoutMove`.
- Heavy simulation tests hit the 5 s limit when other test suites run at the same time; run this package alone.
- The dev server restarts on any change here; rooms come back from SQLite, but a changed state shape without a `stateVersion` bump breaks restored matches.

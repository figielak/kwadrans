<!-- telos-area: commit af4b085f6a3b7f2b02e664b562970ebb7e1fc6e4 · 2026-12-21 · paths: packages/games/ -->
# games

## Purpose
Game rules as pure functions: contract, `GAMES` registry, every game, room messages, tournament, evening, history types.

## Entry points
- `packages/games/src/core.ts:14-52` — `GameDefinition` contract; helpers below it (`createRng`, `ranked`, `standing`, `soloState`, `dailyGame`, `renameId`, `withSum`)
- `packages/games/src/core.ts:215` `tableRecord`, `:288` `dailySeed`, `:302` `dailyStreak`
- `packages/games/src/index.ts:186-232` — `GAMES` registry and `MINI_GAME_IDS`
- `packages/games/src/lobby.ts:29-74` — `RoomView`; `ROOM_MESSAGES` further down
- `packages/games/src/turniej.ts`, `packages/games/src/wieczor.ts` — tournament; evening table, titles, vote
- `packages/games/src/kapsle.ts` — `simulate` (server physics), `pointsAt`
- `packages/games/src/minigolf.ts` — `roll`
- `packages/games/src/poprawka.ts` — `CARDS` (id = secret), `playCard` (order of effects), `arrange` for test tables
- `packages/games/src/profil.ts` — match-history, profile (`Duel`, `Profile.daily`) and report types
- Patterns to copy: turn-based `piec-w-rzedzie.ts`; hidden state `statki.ts`; simultaneous phases with `turn()` `licytacja.ts`; mini game `stoper.ts`; shared quiz `quiz.ts`

## Invariants
- Randomness only from `rng`; state is plain JSON; `applyMove` returns a new state.
- `playerView` hides secrets; the observer gets the view for `""`.
- `id` never changes. Renamed in UI, old ids kept: Sekwencja `simon`, Kolor liter `stroop`, Odcień `kolor`, Gomoku `piec-w-rzedzie`.
- A changed state shape of an existing game bumps its `stateVersion`.
- `MINI_GAME_IDS` (games with `minPlayers: 1`) is the only mini-game list.
- Rule change: `ZASADY-GIER.md` and test first; a main game also updates `howToPlay.ts`.

## Decisions
- Mini-game limit is one deadline from the end of the intro; norm L >= max(1.2·T, T+10 s) (04, ZG4-v1).
- Difficulty comes from shuffled sets, Stoper fixed 10 s, Rytm fixed 100 BPM: equal record chances (05).
- `MoveContext.source` is set by the server; Kalambury `hint` is legal only from a timeout (P4-027).
- Daily challenge seed: FNV-1a of `day:gameId`, used only for `setup`; moves still draw from the room `rng` (19-05).
- `dailyStreak` forgives one missing day when the previous 7 days of the walk had no other miss (19, D-05).
- Poprawka (14): the clock key is `nonce:turn`, so a timeout must end the whole turn; an extra play is the same turn.
- Kapsle (23): cap bounce 0.5 only in duels; it ended knockouts.

## Rejected
- Random difficulty per board or balloon, random Stoper target or Rytm BPM — unequal record chances.
- Kapsle: 5 points on touch: ties.
- `turn()` in a mini game — renewed the limit after each attempt.

## Pitfalls
- Balance bots need human aim error (±5°, ±15% power).
- A mini-game `record.score` returns NaN for a player without a result (match in progress or aborted); callers skip NaN (1.7.1).
- A mini-game timeout must give the worst possible result; "all zeros" or 0 mistakes can beat an honest game (05-03).
- Check timeout-only moves with `context.source === "timeout"`, never a field in client JSON (05-02).
- Rejection-sampling generators (W pamięci, Obrót): run 10 000 seeds for hangs (05-52).
- The dev server restarts on any change here; rooms come back from SQLite, but a changed state shape without a `stateVersion` bump breaks restored matches.

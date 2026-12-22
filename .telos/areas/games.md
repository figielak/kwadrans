<!-- telos-area: commit faf58dfd677e109dd827ed7877002ca00ec41a8d · 2026-12-22 · paths: packages/games/ -->
# games

## Purpose
Game rules as pure functions, registry, room messages, tournament, evening, history types.

## Entry points
- `packages/games/src/core.ts:14` — `GameDefinition` contract; helpers below it (`createRng`, `ranked`, `standing`, `soloState`, `dailyGame`, `renameId`, `withSum`)
- `packages/games/src/core.ts:219` `tableRecord`, `:306` `dailyStreak`
- `packages/games/src/index.ts:266` — `GAMES` registry and `MINI_GAME_IDS`
- `packages/games/src/lobby.ts:29-74` — `RoomView`; `ROOM_MESSAGES` further down
- `packages/games/src/turniej.ts`, `packages/games/src/wieczor.ts` — tournament; evening table, titles, vote
- `packages/games/src/kapsle.ts` — `simulate`, `pointsAt`
- `wyscig-kurczakow.ts` — `stepRun`, `replayRun`; `wyscigTrack.ts` — sections; `ZAWODY_IDS` and `createCup` — Igrzyska
- `minigolf.ts` — `roll`; `klocki.ts` — `replay`; `poprawka.ts` — `CARDS` (id = secret), `playCard`, `arrange`
- `packages/games/src/profil.ts` — match-history, profile (`Duel`, `Profile.daily`) and report types
- Patterns to copy: turn-based `piec-w-rzedzie.ts`; hidden state `statki.ts`; simultaneous phases with `turn()` `licytacja.ts`; mini game `stoper.ts`; shared quiz `quiz.ts`

## Invariants
- Randomness only from `rng`; state is plain JSON; `applyMove` returns a new state.
- `playerView` hides secrets; the observer gets the view for `""`.
- `id` never changes. Renamed in UI, old ids kept: Sekwencja `simon`, Kolor liter `stroop`, Odcień `kolor`, Gomoku `piec-w-rzedzie`.
- A changed state shape of an existing game bumps its `stateVersion`.
- `MINI_GAME_IDS` = `minPlayers: 1` without `long`: tournament, daily, random. `SOLO_GAME_IDS` adds `long` games: records, solo rooms.
- Rule change: `ZASADY-GIER.md` and test first; a main game also updates `howToPlay.ts`.

## Decisions
- Mini-game limit is one deadline from the end of the intro; norm L >= max(1.2·T, T+10 s) (04, ZG4-v1).
- Difficulty comes from shuffled sets, Stoper fixed 10 s, Rytm fixed 100 BPM: equal record chances (05).
- `MoveContext.source` is set by the server; Kalambury `hint` is legal only from a timeout (P4-027).
- Daily challenge seed is used only for `setup` (19-05).
- Poprawka (14): the clock key is `nonce:turn`, so a timeout must end the whole turn; an extra play is the same turn.
- Kapsle (23): cap bounce 0.5 only in duels; it ended knockouts.

## Rejected
- Random difficulty per board or balloon, random Stoper target or Rytm BPM — unequal record chances.
- Kapsle: 5 points on touch: ties.
- `turn()` in a mini game — renewed the limit after each attempt.

## Pitfalls
- Balance bots need human aim error (±5°, ±15% power).
- A mini-game `record.score` returns NaN for a player without a result (match in progress or aborted); callers skip NaN (1.7.1).
- A mini-game timeout must give the worst possible result; "all zeros" or 0 mistakes can beat an honest game.
- Check timeout-only moves with `context.source === "timeout"`, never a field in client JSON (05-02).
- Rejection-sampling generators (W pamięci, Obrót): run 10 000 seeds for hangs.
- The dev server restarts on any change here; rooms come back from SQLite, but a changed state shape without a `stateVersion` bump breaks restored matches.

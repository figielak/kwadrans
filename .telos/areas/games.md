<!-- telos-area: commit 1edfb7f1fc74089978ca2182f4aa936db79c2d57 · 2026-12-21 · paths: packages/games/ -->
# games

## Purpose
Game rules as pure functions: contract, `GAMES` registry, every game, room messages, tournament, evening, history types.

## Entry points
- `packages/games/src/core.ts:14-52` — `GameDefinition` contract; helpers below it (`createRng`, `ranked`, `standing`, `soloState`, `dailyGame`, `renameId`, `withSum`)
- `packages/games/src/core.ts:215` `tableRecord`, `:288` `dailySeed`, `:302` `dailyStreak`; `Duel` and `Profile.daily` in `packages/games/src/profil.ts`
- `packages/games/src/index.ts:186-232` — `GAMES` registry and `MINI_GAME_IDS`
- `packages/games/src/lobby.ts:29-74` — `RoomView`; `ROOM_MESSAGES` further down
- `packages/games/src/turniej.ts`, `packages/games/src/wieczor.ts` — tournament; evening table, titles, vote
- `packages/games/src/kapsle.ts` — physics (`simulate`), scoring (`pointsAt`) and the match; the client only replays `replay.frames`
- `packages/games/src/profil.ts` — match-history, profile and report types used by server and web
- Patterns to copy: turn-based `piec-w-rzedzie.ts`; hidden state `statki.ts`; simultaneous phases with `turn()` `licytacja.ts`; mini game `stoper.ts`; shared quiz `quiz.ts` (all in `packages/games/src/`)

## Invariants
- Randomness only from `rng`; state is plain JSON; `applyMove` returns a new state.
- `playerView` hides secrets; the observer gets the view for `""`.
- `id` never changes. Renamed in UI, old ids kept: Sekwencja `simon`, Kolor liter `stroop`, Odcień `kolor`, Gomoku `piec-w-rzedzie`.
- A changed state shape of an existing game bumps its `stateVersion`.
- `MINI_GAME_IDS` (games with `minPlayers: 1`) is the only mini-game list.
- Rule change: test and `ZASADY-GIER.md` first, then code; a main game also updates `howToPlay.ts`.

## Decisions
- Mini-game limit is one deadline from the end of the intro; norm L >= max(1.2·T, T+10 s) (04, ZG4-v1).
- Difficulty comes from shuffled sets, Stoper fixed 10 s, Rytm fixed 100 BPM: equal record chances (05).
- `MoveContext.source` is set by the server; Kalambury `hint` is legal only from a timeout (P4-027).

- Daily challenge seed: FNV-1a of `day:gameId`, used only for `setup`; moves still draw from the room `rng` (19-05).
- `dailyStreak` forgives one missing day when the previous 7 days of the walk had no other miss (19, D-05); numbers are day indices like `dailyGame`.
- Kapsle (23): the server solves all shots at once in seat order, so message order cannot matter. Caps stay between rounds (`positions`); out or 5 points returns to a start.
  Caps bounce at 0.5 in duels only: at 0.85 opposite starts threw both players off the centre, at 0.5 with 4-6 seats almost nobody left the table.

## Rejected
- Separate random difficulty per board or balloon instead of shuffled sets — unequal chances.
- Random Stoper target (6-14 s) or random Rytm BPM — unequal record chances.
- Kapsle: 5 points for touching the ring made duels tie almost every match; keeping caps that scored 5 made duels a stalemate.
- `turn()` in a mini game (old `kolo.turn`) — renewed the limit after each attempt.

## Pitfalls
- Kapsle bots aim better than people: simulate with ±5 degrees and ±15% power, or problems such as the duel bounce stay hidden.
- A mini-game `record.score` returns NaN for a player without a result (match in progress or aborted); callers skip NaN (1.7.1).
- A mini-game timeout must give the worst possible result; "all zeros" or 0 mistakes can beat an honest game (05-03).
- Check timeout-only moves with `context.source === "timeout"`, never a field in client JSON (05-02).
- Rejection-sampling generators (W pamięci, Obrót): run 10 000 seeds for hangs (05-52).
- The dev server restarts on any change here; rooms come back from SQLite, but a changed state shape without a `stateVersion` bump breaks restored matches.

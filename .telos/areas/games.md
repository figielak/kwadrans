<!-- telos-area: commit 4d9cef0591ab50078b5e6bf1701b2bb724f5a554 · 2026-12-29 · paths: packages/games/ -->
# games

## Purpose
Game rules as pure functions, registry, room messages, tournament, evening, history types.

## Entry points
- `packages/games/src/core.ts:14` — `GameDefinition` contract; helpers below it (`createRng`, `ranked`, `standing`, `soloState`, `dailyGame`, `renameId`, `withSum`)
- `packages/games/src/impreza.ts` — party points, table, titles, view types; `PARTY_GAME_IDS` in `packages/games/src/index.ts:436`
- `packages/games/src/index.ts:376` — `GAMES` registry, `:430` `MINI_GAME_IDS`, `ZAWODY_IDS` below, `entryPage` (public page id from a path) at the end
- `packages/games/src/nick.ts` — `rudeNick`, used by `cleanNick`
- `packages/games/src/lobby.ts:29-74` — `RoomView`; `ROOM_MESSAGES` further down
- `packages/games/src/turniej.ts`, `packages/games/src/wieczor.ts` — tournament; evening table, titles, vote
- Na ryby, outside `GAMES`: `ryby.ts` (haul), `rybyGatunki.ts` (`SPECIES`, `GEAR`, `BONUS`, `drawCast`), `rybyWyprawa.ts` (`act`, `publicSave`, `SAVE_VERSION`), `rybyZawody.ts` (weekly contest around `act`: `CONTEST`, `actAttempt`, `contestTable`)
- `packages/games/src/profil.ts` — match-history, profile (`Duel`, `Profile.daily`) and report types
- Patterns: turn-based `piec-w-rzedzie.ts`, hidden state `statki.ts`, simultaneous `licytacja.ts`, mini game `stoper.ts`

## Invariants
- `playerView` hides secrets; the observer gets the view for `""`.
- `id` never changes. Renamed in UI, old ids kept: Sekwencja `simon`, Kolor liter `stroop`, Odcień `kolor`, Gomoku `piec-w-rzedzie`.
- A changed state shape of an existing game bumps its `stateVersion`.
- `MINI_GAME_IDS` = `minPlayers: 1` without `long`: tournament, daily, random. `SOLO_GAME_IDS` adds `long` games: records, solo rooms.

## Decisions
- Mini-game limit is one deadline from the end of the intro; norm L >= max(1.2·T, T+10 s) (04, ZG4-v1).
- Difficulty comes from shuffled sets of equal content (Stoper 5, 10 and 7 s, Rytm three fixed tempos): equal record chances (05, 2.3.0).
- `MoveContext.source` is set by the server; Kalambury `hint` is legal only from a timeout (P4-027).
- Na ryby (27): gear opens waters and species, it never eases a matching fight or changes length (27). `act` takes the album before the catch, for one-time rewards (27:D-13).

## Rejected
- Random difficulty per board, Stoper target or Rytm tempo — unequal record chances.
- `turn()` in a mini game — renewed the limit after each attempt.

## Pitfalls
- A changed Na ryby save shape bumps `SAVE_VERSION`; `readSave` keeps coins and gear, but nothing converts contest attempts of the running week (28). Haul maths uses only `+ - * /`, because the server replays it.
- A mini-game `record.score` returns NaN for a player without a result (match in progress or aborted); callers skip NaN (1.7.1).
- After the limit finished rounds count and missing ones get the worst value (2.4.1); "all zeros" can beat an honest game.
- Check timeout-only moves with `context.source === "timeout"`, never a field in client JSON (05-02).
- The dev server restarts on any change here; rooms come back from SQLite, but a changed state shape without a `stateVersion` bump breaks restored matches.

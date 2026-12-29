<!-- telos-area: commit 07b75c9ea80751c5575d8b362ede2837b2593825 · 2026-12-29 · paths: packages/games/ -->
# games

## Purpose
Pure game rules, registry, messages, shared types.

## Entry points
- `packages/games/src/core.ts:28` — `GameDefinition` contract and shared helpers
- `packages/games/src/impreza.ts` — party points, table, titles, view types; `PARTY_GAME_IDS` in `packages/games/src/index.ts:459`
- `packages/games/src/index.ts:397` — `GAMES` registry, `:453` `MINI_GAME_IDS`, `ZAWODY_IDS` below, `entryPage` at the end
- `packages/games/src/nick.ts` — `rudeNick`
- `packages/games/src/lobby.ts:34` — `RoomView` (`ROOM_MESSAGES` at `:101`)
- `packages/games/src/turniej.ts`, `packages/games/src/wieczor.ts` — tournament; evening table, titles, vote
- Na ryby, outside `GAMES`: `ryby.ts` (haul), `rybyGatunki.ts` (`SPECIES`, `GEAR`, `BONUS`, `drawCast`), `rybyWyprawa.ts` (`act`, `publicSave`, `SAVE_VERSION`), `rybyZawody.ts` (weekly contest around `act`: `CONTEST`, `actAttempt`, `contestTable`)
- `packages/games/src/profil.ts` — match-history, profile (`Duel`, `Profile.daily`) and report types
- `czolko.ts` with words in `czolko-dane.ts`; `tajniacy.ts` with `tajniacy-dane.ts`
- Patterns: turn-based `piec-w-rzedzie.ts`, hidden state `statki.ts`, simultaneous `licytacja.ts`, mini game `stoper.ts`

## Invariants
- `playerView` hides secrets; the observer gets the view for `""`.
- `id` never changes. Renamed in UI, old ids kept: Sekwencja `simon`, Kolor liter `stroop`, Odcień `kolor`, Gomoku `piec-w-rzedzie`.
- A changed state shape of an existing game bumps its `stateVersion`.
- `MINI_GAME_IDS` = `minPlayers: 1` without `long`: tournament, daily, random. `SOLO_GAME_IDS` adds `long` games: records, solo rooms.

## Decisions
- `leave` (36): a game that has it goes on after somebody leaves, and keeps a disconnected seat to the end of the match; `rejoin` (37) gives a returning player the old role.
- Team wins (37): `GameResult.winners` with `resultWinners`; a shared first place alone may be a draw. `stopped` ends a match without a result.
- Czółko (36): no tilt sensor (HTTPS, permission); the next guesser marks and can undo.
- Mini-game limit is one deadline from the end of the intro; norm L >= max(1.2·T, T+10 s) (04, ZG4-v1).
- Difficulty comes from shuffled sets of equal content (Stoper 5, 10 and 7 s, Rytm three fixed tempos): equal record chances (05, 2.3.0).
- `MoveContext.source` is set by the server; Kalambury `hint` is legal only from a timeout (P4-027).
- Na ryby (27): gear opens waters, never eases a fight. `act` takes the album before the catch (27:D-13).

## Rejected
- Random difficulty per board, Stoper target or Rytm tempo — unequal record chances.
- `turn()` in a mini game — renewed the limit after each attempt.

## Pitfalls
- A changed Na ryby save shape bumps `SAVE_VERSION`; `readSave` keeps coins and gear, but nothing converts contest attempts of the running week (28). Haul maths uses only `+ - * /`, because the server replays it.
- `record.score` is NaN for a player without a result; callers skip it (1.7.1).
- After the limit finished rounds count and missing ones get the worst value (2.4.1); "all zeros" can beat an honest game.

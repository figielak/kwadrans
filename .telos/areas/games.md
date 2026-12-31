<!-- telos-area: commit 72dd2c235986c2081a1387157b78d02d3d171064 · 2026-12-30 · paths: packages/games/ -->
# games

## Purpose
Pure game rules and registry.

## Entry points
- `packages/games/src/core.ts:28` — `GameDefinition` contract and shared helpers
- `packages/games/src/impreza.ts` — party points, table, titles, view types; `PARTY_GAME_IDS` in `packages/games/src/index.ts:476`
- `packages/games/src/index.ts:412` — `GAMES`, `:470` `MINI_GAME_IDS`, `:479` `LARGE_GAME_IDS`, then `ZAWODY_IDS`, `entryPage`
- `nick.ts` — `rudeNick`
- `packages/games/src/lobby.ts:36` — `RoomView` (`ROOM_MESSAGES` at `:105`)
- `turniej.ts`, `wieczor.ts` — tournament; evening table, titles, vote
- Na ryby, outside `GAMES`: `ryby.ts` (haul), `rybyGatunki.ts` (`SPECIES`, `GEAR`, `BONUS`, `drawCast`), `rybyWyprawa.ts` (`act`, `publicSave`, `SAVE_VERSION`), `rybyZawody.ts` (weekly contest: `actAttempt`, `contestTable`)
- `profil.ts` — history and profile types
- `czolko.ts`, `tajniacy.ts` (words in `*-dane.ts`), `bez-filtra.ts` (`bez-filtra-deck.ts`), `mafia.ts`, `anonimowe-wyznania.ts`, `ranking-znajomych.ts`, `piec-sekund.ts`
- Patterns: `piec-w-rzedzie.ts` (turns), `statki.ts` (hidden), `licytacja.ts` (simultaneous)

## Invariants
- `playerView` hides secrets; the observer gets the view for `""`.
- `id` never changes. Old ids kept: Sekwencja `simon`, Kolor liter `stroop`, Odcień `kolor`, Gomoku `piec-w-rzedzie`.
- A changed state shape bumps `stateVersion`.
- `MINI_GAME_IDS` = `minPlayers: 1` without `long`: tournament, daily, random. `SOLO_GAME_IDS` adds `long` games: records, solo rooms.

## Decisions
- `leave`/`rejoin` (40): both or neither; without them the clock plays for the person. Games with 3+ seats go to `leave*.test.ts`; no player id in the `turn` key. Kampus Tour has none.
- Podróbka and Anonimowe wyznania (`quorum`) end at two people; a silent Podróbka player sits out the round. Ranking Znajomych stays playable at two (user).
- Team wins (37): `GameResult.winners` with `resultWinners`; a shared first place alone may be a draw. `stopped`: no result.
- Bez filtra (41): only the judge gets answer texts, one at a time (user). `next` carries `step` against double taps.
- Mini-game limit: one deadline from the end of the intro (04).
- Difficulty comes from shuffled sets of equal content: equal record chances (05).
- `MoveContext.source` is set by the server; Kalambury `hint` is legal only from a timeout.
- Na ryby (27): gear opens waters, never eases a fight. `act` takes the album before the catch (27:D-13).
- Mafia (38): only in `LARGE_GAME_IDS`. Everyone alive acts at night, so `waitingFor` never shows a role; a leaver still counts for parity.

## Rejected
- Random difficulty per board, Stoper target or Rytm tempo — unequal record chances.
- `turn()` in a mini game — renewed the limit.

## Pitfalls
- A changed Na ryby save shape bumps `SAVE_VERSION`; `readSave` keeps coins and gear; contest attempts are not converted (28). Haul maths uses only `+ - * /`: the server replays it.
- `record.score` is NaN for a player without a result; callers skip it (1.7.1).
- After the limit finished rounds count and missing ones get the worst value (2.4.1).

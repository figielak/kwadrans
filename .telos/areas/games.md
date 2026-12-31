<!-- telos-area: commit 2ea23253fec43c6b8bcbf83f5aaee1366ecd9ec1 · 2026-12-31 · paths: packages/games/ -->
# games

## Purpose
Pure game rules and registry.

## Entry points
- `packages/games/src/core.ts:50` — `GameDefinition` contract and shared helpers
- `packages/games/src/impreza.ts` — party points, table, titles, view types; `PARTY_GAME_IDS` in `packages/games/src/index.ts:501`
- `packages/games/src/index.ts:433` — `GAMES`, `:495` `MINI_GAME_IDS`, `:504` `LARGE_GAME_IDS`, then `ZAWODY_IDS`, `entryPage`
- `nick.ts` — `rudeNick`; `look.ts` — a character as 9 base-36 indexes
- `packages/games/src/lobby.ts:38` — `RoomView` (`ROOM_MESSAGES` at `:109`)
- `turniej.ts`, `wieczor.ts` — tournament; evening table, titles, vote
- Na ryby, outside `GAMES`: `ryby.ts` (haul), `rybyGatunki.ts` (`SPECIES`, `GEAR`, `BONUS`, `drawCast`), `rybyWyprawa.ts` (`act`, `publicSave`, `SAVE_VERSION`), `rybyZawody.ts` (weekly contest: `actAttempt`, `contestTable`)
- `profil.ts` — history and profile types
- `czolko.ts`, `tajniacy.ts` (words in `*-dane.ts`), `bez-filtra.ts` (`bez-filtra-deck.ts`), `mafia.ts`, `pod-przykrywka.ts`, `piec-sekund.ts`; `anonimowe-wyznania.ts` and `ranking-znajomych.ts` share `glosowanie.ts`
- Outside `GAMES`, for the whole party hall: `kto-z-nas.ts`, `tajna-misja.ts`
- Patterns: `piec-w-rzedzie.ts` (turns), `statki.ts` (hidden), `licytacja.ts` (simultaneous)

## Invariants
- `LOOK_PARTS` is append-only: saved looks are indexes (45).
- `playerView` hides secrets; the observer gets the view for `""`.
- `id` never changes. Old ids kept: Sekwencja `simon`, Kolor liter `stroop`, Odcień `kolor`, Gomoku `piec-w-rzedzie`.
- A changed state shape bumps `stateVersion`.
- `MINI_GAME_IDS` = `minPlayers: 1` without `long`: tournament, daily, random. `SOLO_GAME_IDS` adds `long` games: records, solo rooms.

## Decisions
- `leave`/`rejoin` (40): both or neither; without them the clock plays for the person. Games with 3+ seats go to `leave*.test.ts`; no player id in the `turn` key. Kampus Tour has none.
- Podróbka and Anonimowe wyznania (`quorum`) end at two people; a silent Podróbka player sits out the round.
- Team wins (37): `GameResult.winners` with `resultWinners`; a shared first place alone may be a draw. `stopped`: no result.
- Bez filtra (41): only the judge gets answer texts, one at a time (user).
- `MoveContext.source` is set by the server; Kalambury `hint` is legal only from a timeout.
- Na ryby (27): gear opens waters, never eases a fight. `act` takes the album before the catch (27:D-13).
- Mafia (38): only in `LARGE_GAME_IDS`. Everyone alive acts at night, so `waitingFor` never shows a role; a leaver still counts for parity.

## Rejected
- Random difficulty per board, Stoper target or Rytm tempo — unequal record chances.
- `turn()` in a mini game — renewed the limit.

## Pitfalls
- A changed Na ryby save shape bumps `SAVE_VERSION`; `readSave` keeps coins and gear. Haul maths uses only `+ - * /`: the server replays it.
- `record.score` is NaN for a player without a result; callers skip it (1.7.1).
- After the limit finished rounds count and missing ones get the worst value (2.4.1).

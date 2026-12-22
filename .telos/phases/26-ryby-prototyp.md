# 26-ryby-prototyp

## Goal
Find out whether catching fish in „Na ryby” is fun on its own, before building saves, album or rankings.
One dev-only screen: pick one of three fish shadows, hold to reel, release when the fish jerks. A trip is 10 casts.
Later phases, only after a "go": 27-ryby-postep (saved progress), 28-ryby-rywalizacja (rankings).

## Done when
At `/dev/ryby` on 360×640 a full 10-cast trip can be played, the simulation in Notes shows that no single shadow size wins
at every skill level, and the user's decision (go on, rework, drop) is recorded in HISTORY.

## Decisions
- 26:D-01 (changed 2026-12-22 on the user's request: `/dev/ryby` also works in production as a hidden, unlinked, noindex page, so that friends can test it)
  Originally dev-only: the route exists only under `import.meta.env.DEV`. Not in `GAMES`, no tile, no server code, no changelog,
  no version bump. A dropped prototype must cost one commit to remove.
- 26:D-02 The rules are pure functions in `packages/games/src/ryby.ts`, fixed 1/60 s ticks, only `+ - * /` and `Math.sqrt`
  in the simulation, no `Math.random` or `Date.now`. Reason: in 27 the server replays the haul from the input, as `replay` in
  `sloik.ts:450` does. The input of a haul is a list of ticks at which hold and release alternate, starting with a hold.
- 26:D-03 The size is decided before the haul: a shadow is small, medium or big and pays points for size within its species
  (small 10-40, medium 35-70, big 65-100). A lost fish pays 0 and uses up the cast. This is the main choice of the game.
- 26:D-04 No money, shop, bait, line, species album or weather here. Fish have only a temperament and a size.
- 26:D-06 (2026-12-22, the user's choice after playing all three) The haul is the original hold and release. Zacięcie and Przeciąganie are removed; their last version is in `d4559ea`.
- 26:D-05 Every jerk is announced on screen 24 ticks (0.4 s) ahead. Vibration only supports it, since iPhones do not vibrate
  from a web page. The reason for a lost fish is always named.
- Starting values, all named constants, to be tuned in 26-04: tension 0-100; hold raises it and brings the fish closer,
  release lowers it and lets the fish swim away. Tension at 100 for 36 ticks in a row snaps the line. Tension at 0 for 120 ticks
  in a row frees the fish. Distance 0 lands it. A haul is cut off as escaped after 60 s. Aim: small about 10 s, big up to 35 s.
- Temperaments: `calm` (steady, rare weak jerks), `jerky` (frequent short jerks), `diver` (rare long dives that pull distance back),
  `stubborn` (slow, high base tension, few jerks). Size scales strength and distance, not the length of the warning.

## Tasks
- [x] **26-01 Write the haul tests**
  New `packages/games/src/ryby.test.ts`, committed alone before any implementation (`AGENTS.md`, TDD).
  API to test: `createTrip(rng)` returns 10 casts, each with three shadows (one per size) holding temperament, points and a fixed jerk plan;
  `createHaul(fish)`, `stepHaul(haul, holding)`, `replayHaul(fish, input)`; a haul ends as `landed`, `snapped`, `slack` or `timeout`.
  Cover: point ranges of D-03; all four temperaments appear in every trip; same `rng` seed gives the same trip;
  constant hold snaps the line on a big fish; never holding ends in `slack`; every jerk has its 24-tick warning, jerks never overlap;
  live stepping and `replayHaul` give identical state; malformed input (not ascending, negative, non-integer, past the cap) is rejected by `isHaulInput`.
  Accept: `pnpm --filter @kwadrans/games exec vitest run src/ryby.test.ts` fails only because `ryby.ts` is missing.
- [x] **26-02 Implement the haul**
  New `packages/games/src/ryby.ts` with the API from 26-01 and the constants from Decisions. Use `createRng` and `shuffle` from `core.ts`.
  The jerk plan is drawn once in `createTrip`, so a haul needs no `rng`. Export from `packages/games/src/index.ts` with names
  that carry `Ryby`, like the `sloik` exports there; do not add it to `GAMES`.
  Leave `core.ts` and the `GameDefinition` contract alone. Do not change the tests to fit the code.
  Accept: the test file from 26-01 passes, `pnpm run typecheck` passes.
- [x] **26-03 Simulate skill and balance**
  Throwaway script in the session scratchpad, not in the repo. Bots react to a warning after a delay with a random spread:
  weak (about 450 ms, misses some warnings), average (300 ms), good (200 ms). Each plays at least 500 trips per strategy:
  always small, always medium, always big, and mixed (big unless `stubborn` or `jerky`).
  Record per bot and strategy: mean points per trip, share landed per size and temperament, median haul length, reasons for losing.
  Accept: a table in Notes; the weak bot scores best with small or medium, the good bot with big or mixed; no temperament is landed
  by the good bot less than half the time; median haul lengths fit the aim in Decisions.
- [x] **26-04 Tune the constants**
  Change only constants in `ryby.ts` until 26-03 passes, then rerun the final values on fresh seeds.
  If a test fails because the rule itself was wrong, fix the test first in its own commit and say why.
  Accept: 26-03 criteria met on fresh seeds, final values listed in Notes, `pnpm run test` passes.
- [x] **26-05 Dev route and trip screen**
  New `apps/web/src/games/Ryby.tsx`; route `/dev/ryby` in `apps/web/src/main.tsx`, guarded like `/dev`, loaded with `lazy` so that
  the production bundle does not contain it. Seed from `?seed=`, otherwise a new one per trip, shown small in the corner for bug reports.
  Flow: water with three moving shadows → tap one → short wait of 1-3 s and a bite → haul → result → next cast; after 10 a summary
  with total points, the biggest fish and „Jeszcze raz”. Shadows differ by size, and each temperament swims in its own way.
  In this task the haul may be plain bars; the look comes in 26-06. Polish texts, tokens only, targets of at least 48 px (`ZASADY.md` §4-5).
  Accept: a trip can be finished at 360×640 without scrolling; `pnpm run build` passes and `grep -r "dev/ryby" apps/web/dist` finds nothing.
- [x] **26-06 Make the haul feel good**
  Draw the scene on Canvas 2D: water, line, rod bending with tension, fish getting closer. Fixed tick loop with an accumulator like
  `apps/web/src/games/Sloik.tsx:225-255`. The whole scene is the hold area: pointer capture, release on `pointercancel` and when the tab hides,
  no text selection or context menu on a long press.
  One tension bar with a clear danger zone that also reads without colour. The warning: the fish turns and the line shakes, plus a short vibration
  through `apps/web/src/vibrate.ts`. Landing: splash and the points. Respect `prefers-reduced-motion`; the warning must stay visible there.
  Loss texts: „Żyłka pękła: trzymałeś przy szarpnięciu” must be reworded without gender, e.g. „Żyłka pękła. Puść, gdy ryba szarpie”
  and „Ryba się zerwała. Żyłka była za luźna”.
  Accept: Playwright at 360×640 lands one fish and loses one in each way; screenshots reviewed; p95 frame work under 8 ms at 4x CPU throttling.
- [x] **26-07 Teach it in the first three casts**
  For the first trip on a device only (`hintOnce` in `apps/web/src/net.ts:97`): cast 1 offers a small `calm` fish with „Trzymaj, żeby zwijać”,
  cast 2 a small `jerky` one with „Puść, gdy ryba szarpie” at the first warning, cast 3 shows the free choice with
  „Większy cień to więcej punktów i trudniejszy hol”. No separate instruction screen. `?nauka` forces it again for testing.
  Accept: with cleared storage the hints appear once in that order; the second trip has none.
- [x] **26-08 Hand over for the decision**
  Run `pnpm run typecheck`, `pnpm run test`, `pnpm run build`. Give the user the address for a phone in the same Wi-Fi
  (`pnpm --filter web dev --host`, then `/dev/ryby`) and leave the dev servers running.
  Ask after about 20 fish: do you want another one, is picking a shadow a real choice, does a lost fish feel fair?
  Record the answer with `telos history add`. Go: keep the code for 27. Rework: new tasks here, at most two rounds. Drop: remove
  `ryby.ts`, its test, `Ryby.tsx`, the route and exports, and mark 27 and 28 as dropped.
  Accept: the decision is in HISTORY and ROADMAP matches it.
- [x] **26-09 Try three other mechanics** (added after the user's first rounds: rework before 26-07)
  At `/dev/ryby` a menu opens Zacięcie (tap in the zone of a ring), Przeciąganie (keep the finger on a drifting zone) and the old hold for comparison; `?gra=zaciecie|przeciaganie|trzymanie` opens one directly.
  Rules: `apps/web/src/games/rybyProby.ts`. Haul scene shared by all: `RybyHol.tsx` with `rybyMechaniki.ts`. W głąb (dive and collect) was tried and removed.
  Accept: every mechanic can be played to the end at 360×640; the user picks one, then the others are removed and 26-07 follows for the winner.

## Notes
- Assumed: the rules stay in this file and the tests until the decision; `ZASADY-GIER.md` and `KONCEPT.md` get „Na ryby” in 27,
  because the catalogue lists only games that players can open.
- Assumed: the user judges the prototype alone; no trial with other people is planned.
- For 27: device key plus transfer code as the owner (the nick is only a label), server draws the fish and replays the haul,
  a reload during a haul counts as an escape, saves are migrated and never wiped, own contract instead of `GameDefinition`.
  Species, bait, line, waters and medals come there.
- For 28: the weekly ranking counts the best single trip on the water of the week, which is open to everyone.
- Risk: the haul may feel like Przytrzymaj or Balon. The difference has to come from the fish fighting back and the choice of shadow.
- Risk: bots do not measure fun. 26-03 only rules out a broken balance.
- Risk: long press on iOS can open the text or image menu; check it on a real iPhone if one is at hand.
- `POMYSLY-NA-GRY.md` has the user's uncommitted changes; do not stage it.
- 26-03, first run with the starting constants (500 trips per strategy and bot, seeds 1; seeds 2 agree within 13 points).
  Bots see the tension, aim at 72 with an error, and react to a warning after a delay. Landed share is over always-small, -medium and -big trips.

  | Bot | small | medium | big | mixed | big fish landed: calm / jerky / diver / stubborn |
  |---|---|---|---|---|---|
  | weak (450 ms, misses 25%) | 251 | 483 | **608** | 443 | 92 / 94 / 24 / 78% |
  | average (300 ms, misses 8%) | 252 | 524 | **776** | 564 | 100 / 100 / 76 / 99% |
  | good (200 ms, misses 1%) | 252 | 525 | **786** | 578 | 100 / 100 / 80 / 100% |
  | ignores every warning | 252 | 525 | **780** | 572 | 100 / 100 / 77 / 100% |

  Median haul: small 9 s, medium 18 s, big 32 s (fits). Losses: the weak bot mostly snaps the line (1161 of 5000 big), the good one only runs out of time on big divers.
  Verdict: NOT met. Always big wins for every bot, so the shadow is no choice yet, and a jerk can be ignored without a cost.
  For 26-04: jerks must hurt anyone who holds into them (`pull`, `strength` of big), and big divers must not end in a timeout (`flee`).
  Add the "ignores" bot to the check: it has to do clearly worse than the good one.
- 26-04, tuned constants (500 trips per strategy and bot, fresh seeds 11; seeds 12 and 13 agree within 10 points). Verdict: 26-03 criteria met.

  | Bot | small | medium | big | mixed | big fish landed: calm / jerky / diver / stubborn |
  |---|---|---|---|---|---|
  | weak | 230 | **253** | 72 | 172 | 17 / 7 / 4 / 6% |
  | average | 250 | **450** | 364 | 381 | 57 / 39 / 37 / 42% |
  | good | 253 | 519 | **735** | 559 | 92 / 91 / 84 / 87% |
  | ignores warnings, tension around 35-72 | 248 | 202 | 22 | 145 | 8 / 1 / 0 / 0% |
  | ignores warnings, tension around 15-45 | 252 | **517** | 379 | 399 | 64 / 40 / 32 / 46% |
  | good, tension around 15-45 | 252 | 520 | **807** | 601 | 98 / 98 / 98 / 96% |

  Median haul: small 9 s, medium 17 s, big 27 s. Losses are now almost only snapped lines; nobody runs out of time.
  Final values: `LOOSEN` 2.1, strength 0.75 / 1 / 1.25, distance 40 / 65 / 90 (unchanged), `SWIM` 0.03 (unchanged).

  | Temperament | tighten | reel | pull | flee | gap | ticks |
  |---|---|---|---|---|---|---|
  | calm | 0.32 | 0.10 | 4.2 | 0.025 | 340-420 | 39-53 |
  | jerky | 0.26 | 0.14 | 5.1 | 0.035 | 120-180 | 36-48 |
  | diver | 0.28 | 0.11 | 2.5 | 0.08 | 340-420 | 66-90 |
  | stubborn | 0.70 | 0.12 | 3.0 | 0.015 | 360-450 | 52-68 |

- A jerk shorter than `SNAP_TICKS` (36) can never snap the line on its own, so `jerky` starts at 36 ticks.
- Watch in 26-08: low tension is always the safer way to play, since reeling is equally fast at any tension. Constants cannot fix that.
  If hauls feel too cautious, let the reel speed grow with tension (a rule change: test first, then tune again).
- 26-06, after the user's first try ("too little dopamine"): feedback in three tiers (nibble and dodge, bite and jerk, landing and snap), a „Unik ×N” streak
  for releasing in time, a shadow that turns into a coloured fish, points that count up, and one line of praise (`rybyShow.ts`). Effects never touch the simulation.
  Frame work p95 1 ms at 4x CPU throttling in headless Chromium. Not checked on a real phone.
- 26-09, first bot numbers (180 fish or 60 dives per bot; weak / average / good). Zacięcie, big fish landed: 21 / 70 / 99%, haul about 5 s.
  Przeciąganie before a later raise of `TUG_STRENGTH`: 74 / 100 / 100%, 14 s. W głąb: 71 / 128 / 199 points per dive, 9 / 13 / 17 s.
  Przeciąganie was not measured again after the raise.
- 26-09, user's verdict after playing: W głąb is out (removed). Przeciąganie rebuilt on request: the zone drifts in random directions all the time,
  the finger has to stay on it, charge grows inside and drops outside. Full charge is a surge; an empty charge loses the fish (added by Claude, there was no way to lose otherwise).
  Bots, landed small / medium / big: weak 94 / 33 / 0%, average 100 / 99 / 78%, good 100 / 100 / 100%, finger held still 50 / 8 / 0%.
  This replaces the earlier Przeciąganie numbers. Still to choose: Zacięcie, Przeciąganie or the old hold.
- 26-09 closed: the user picked Trzymanie. `/dev/ryby` opens the trip directly, the menu and `?gra=` are gone; `rybyFight.ts` holds the view side of the haul.
- 26-07: rules of the lessons are in `rybyNauka.ts`. The first fish has no jerks, so it teaches only holding and tension (it still needs one release, „Puść na chwilę”). A bot played the whole first trip at 360×640: hints in order, none in the second trip or after a reload.
- 26-08: the user's decision is go (2026-12-22): fishing is fun, make the full game with album, coins and gear. Changes 26:D-04, which kept money out of the prototype.

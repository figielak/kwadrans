# 27-ryby-postep

## Goal
Na ryby as a full solo game with saved progress: 24 species on 3 waters, album with medals, coins, and upgrades of the rod,
float and boat. A new player wants to fill the album, a regular wants a bigger and rarer fish of each species.
Builds on the haul from 26 (`packages/games/src/ryby.ts`, `RybyHol.tsx`). Rivalry, limited and 1/1 fish are 28.

## Done when
Coins, gear and album survive a page reload, a server restart and a move to another device by code; the simulation reaches
all 24 species and meets the targets of 27-05; the game opens from the home screen and a trip can be played at 360×640.

## Decisions
- 27:D-01 Gear opens, it does not win. The boat opens waters, the float opens rarer species and improves their odds, the rod carries
  heavier classes. The length roll never depends on gear. With a rod that matches the class the fight is as hard as the tuned one
  from 26-04; a better rod makes it no easier. Reason: length records in 28 must come from luck and skill, not from hours played.
- 27:D-02 Not a `GameDefinition` and not a room: no match, no rivals, progress lasts for months. Rules are pure functions in
  `packages/games`, the server keeps the save, the client talks to it over HTTP under `/api/ryby`. `core.ts` stays as it is.
- 27:D-03 The server draws everything and replays the haul from the list of hold/release ticks (`replayHaul`). The client gets
  three shadows (size, swim) without species or length, and the fight numbers only after picking one. It learns the species after landing.
- 27:D-04 The owner is a random key in an HttpOnly cookie set by the server (SameSite=Lax, 400 days, renewed on use; Secure in production);
  SQLite holds only its SHA-256. Reason: Safari may delete `localStorage` after 7 days without a visit. The nick is only a label.
- 27:D-05 The transfer code has 6 characters from the `roomCode` alphabet (12 until 2026-12-22; the user wants it short: 887 million codes against 10 wrong tries
  an hour per IP are enough for a game among friends), is permanent until the player makes a new one, and adds a device
  to the same profile. It also rescues progress after cleared data, so a one-time code would not be enough. It is a password: never in
  logs, URLs or `GET` answers other than the owner's own code request.
- 27:D-06 Every landed fish is one row with an id: species, length in mm, water, time, catcher and owner. The first fish of a species and a longer
  one update the album; coins are paid at once, with no bag and no selling. Reason: 28 (1/1) and trading need single fish, and a bag adds only taps.
- 27:D-07 A lost fish pays nothing and uses the cast. A reload during a haul loses the fish. Sending the same result twice returns the
  first answer and never pays twice.
- 27:D-08 Trips are free and unlimited, 10 casts each. No energy, no daily limits, no real money, no paid random boxes.
- 27:D-09 A changed save shape is migrated. Coins, gear and fish are never wiped; only an unfinished trip may be dropped.
- 27:D-11 (2026-12-22, the user's wish after playing) A trip has no number of casts: the player picks a water, fishes as long as they like and goes back to the shore. Replaces the 10 casts of D-08.
  The save keeps only totals of the trip (casts, landed, streak, coins, best fish), so it does not grow. Trips in 27-05 mean 10 casts; the pace per cast is unchanged.
  Consequence for 28: „the best single trip” no longer compares players fairly; choose another weekly measure, for example a fixed number of casts or the longest fish.
- 27:D-12 (2026-12-22, the user's wish) Shadows swim freely in one water; a tap selects one and shows what it is worth, „Zarzuć” casts.
- Starting numbers, to be tuned in 27-05: water has 8 species: 4 common, 2 uncommon, 1 rare, 1 legendary, and a legendary bites in about
  1% of casts with the best float. Shadow size belongs to the species, swim is its temperament. Medals by length within the species:
  bronze from 60%, silver from 80%, gold from 95% of its range. Rod and float have 4 levels, the boat 3 (shore, rowing boat, motor boat).
- 27:D-10 (2026-12-22, the user's choice) All gear takes about 10 hours, with more gear instead of only higher prices: the float has 6 levels (3 and 5 only improve odds)
  and a new sonar has 4 (none, then one more water each). The sonar marks shadows of species missing from the album, nothing else: a deliberate exception to D-03.
  Replaces the gear counts and the 40-60 trips of 27-05. Rejected: higher prices alone, which left three gaps of about 30 trips in a row.

- 27:D-13 (2026-12-23, the user's choice after 27-14) A faster middle: lower prices from the boat 2 on, more coins for the fish a better rod unlocks, one-time rewards for a new species and for the first medal of each colour.
  All gear now takes about 6 hours instead of the 10 of D-10. Rejected: szczupak 110-250, because the average player then chased it and lost 45% of hauls.

## Tasks
- [x] **27-01 Write down the rules and the catalogue**
  New section 19 „Na ryby (`ryby`)” in `ZASADY-GIER.md`: trip, haul (from `ryby.ts` and phase 26), three waters (Staw, Jezioro, Głębina),
  a table of 24 species (name, water, rarity, shadow, temperament, weight class 1-4, length range, coins), gear with prices, medals.
  Real Polish names; the legendary one of each water may be invented. Coins grow with rarity and length.
  Show the species table to the user before 27-02; names and rarities are cheap to change only now.
  Accept: 24 rows, 8 per water, every size of shadow and every temperament in each water, all three sizes available at every float level.
- [x] **27-02 Species, gear and the cast draw**
  Tests first in their own commit: `packages/games/src/rybyGatunki.test.ts`, then `rybyGatunki.ts`.
  `SPECIES`, `WATERS`, `GEAR` from 27-01; `drawCast(water, gear, rng)` gives one fish per shadow size with species, length and jerk plan;
  `medal(species, mm)`, `coins(species, mm)`. Reuse `jerkPlan` and `between` from `ryby.ts`.
  Cover: same seed gives the same cast; a species never bites without its boat or float; the length distribution is the same for every gear;
  medal thresholds; ids are unique (they are database keys and never change).
  Accept: the test file and `pnpm run typecheck` pass.
- [x] **27-03 The rod and heavy fish in the haul**
  Tests first in `ryby.test.ts`. `createHaul` takes the rod level: a class above the rod tightens the line faster, one step is hard but
  possible, two steps nearly hopeless; a stronger rod than needed changes nothing. Length changes strength slightly (about ±10%).
  Keep only `+ - * /` in the simulation. Existing tests describe a matching rod and must pass with it unchanged.
  Accept: live stepping and `replayHaul` agree for every rod and class; `pnpm --filter @kwadrans/games exec vitest run src/ryby.test.ts` passes.
- [x] **27-04 Trip and shop as pure functions**
  Tests first: `rybyWyprawa.test.ts`, then `rybyWyprawa.ts`. The save is plain JSON: version, coins, gear, trip or null.
  Actions: `startTrip(water)`, `pick(size)`, `finish(input)`, `buy(item)`, `leaveTrip()`; all randomness from `rng`, time passed in.
  Each returns the new save plus events (caught fish, coins) or a named refusal. `publicSave` hides species and length of shadows (D-03).
  `finish` checks `isHaulInput` and that at least the simulated time has passed since the bite, with 1 s tolerance.
  zod schemas of the actions live here; `apps/server` must not import zod.
  Cover: D-07 with a repeated result, too few coins, a closed water, an action in the wrong phase, no secret anywhere in `publicSave`.
  Accept: the test file passes.
- [x] **27-05 Simulate progress and tune**
  Throwaway script in the session scratchpad with the bots from 26-03 (weak, average, good); fresh seeds for the final run.
  Targets: first purchase after 2-3 trips (average); all gear after 40-60 trips (average, about 4-5 hours); the common and uncommon fish of
  the pond within 15 trips; the full album after 120-200 trips (good), with every species reached; always the biggest shadow is not best
  for the weak bot; a matching rod keeps the landed shares of 26-04 within 10 points.
  Change only numbers in `rybyGatunki.ts`, then update `ZASADY-GIER.md`.
  Accept: a table in Notes with all targets met on fresh seeds.
- [x] **27-06 Save in SQLite**
  New `apps/server/src/ryby.ts` with `openRyby(db, transaction)`, opened from `stats.ts` next to `openHistory` (`stats.ts:110`).
  Tables: `ryby_profiles` (id, nick, code, save JSON, created, seen), `ryby_keys` (hash, profile, created), `ryby_fish` (D-06), with indexes on owner and species.
  Create tables with `IF NOT EXISTS`; do not touch `user_version`, version 3 imports history. Every action is one transaction: save and fish together.
  Album comes from `ryby_fish`: count, longest and first date per species.
  Tests in `ryby.test.ts` of the server: reopening the file keeps everything, an old save version migrates, a failure in the middle changes nothing.
  Accept: `pnpm --filter server exec vitest run src/ryby.test.ts` passes.
- [x] **27-07 HTTP API**
  `apps/server/src/rybyApi.ts`, mounted in `index.ts` before `express.static`: `GET /api/ryby` (save, album; empty for a visitor),
  `POST /api/ryby/action`, `GET` and `POST /api/ryby/code` (show, renew), `POST /api/ryby/link` (enter a code),
  `POST /api/ryby/unlink` (forget this device) and `POST /api/ryby/unlink-others` (forget the other devices and make a new code), for shared computers.
  A profile is created by the first trip, not by a visit. JSON body up to 32 KB, `Cache-Control: no-store`, no wildcard CORS here.
  Limits per IP from `cf-connecting-ip`: 60 new profiles (a whole class shares one campus address) and 10 wrong codes per hour; 10 actions/s per profile.
  Dev: proxy `/api/ryby` to :2567 in `apps/web/vite.config.ts`, so that the cookie is same-origin.
  Accept: tests over real HTTP cover the cookie flags, a second device by code, a wrong code, both limits and a repeated result.
- [x] **27-08 Play the trip against the server**
  `apps/web/src/games/rybyNet.ts` (fetch, retry of the same result after a lost connection) and `Ryby.tsx` on server data instead of `createRybyTrip`.
  `RybyHol.tsx` records the hold/release ticks. After landing the catch waits for the server's answer behind the leap, at most as „Ważenie…”.
  Reopening returns to the unfinished trip. Lessons from `rybyNauka.ts` move to the server's first trip of a profile, with their tests.
  Accept: a bot plays a trip at 360×640; a reload keeps coins and the trip; offline for 5 s during the result loses nothing.
- [x] **27-09 Fish that look like species**
  Parametric drawing in `rybyDraw.ts`: body shape, fins, pattern and colours per species, used on the canvas and as SVG. Colours in `games/colors.ts`.
  The shadow in water still shows only size and swim. Legendary fish get their own shape.
  Accept: a contact sheet of all 24 at 92 px, each pair in one water told apart also in greyscale; shown to the user.
- [x] **27-10 The reveal and the album**
  Outcome: species name, length in cm, medal, coins, and one line: „Nowy gatunek!”, „Twój największy szczupak” or praise from `rybyShow.ts`.
  Rare and legendary fish get a longer show; the first tap ends it. Album: three waters, 24 cards, silhouettes for missing ones,
  my longest fish, medal, number caught; a missing card says where it lives, not how to get it.
  Accept: screenshots at 360×640 of each reveal and of an empty, partial and full album; reduced motion stands still.
- [x] **27-11 Harbour and shop**
  Start screen of the game: choose a water (closed ones name the boat they need), coins, album progress „7/24”, one filled button „Wypłyń”.
  Shop: four ladders (with the sonar, D-10) with the next level, price and plain effect („Udźwignie szczupaka”). Buying is one tap plus a confirmation.
  My rod, float, boat and sonar look different at every level, also in the haul scene; that is the flex, and phase 34 builds on it.
  Accept: every level visible in the haul at 360×640; buying survives a reload; too few coins shows how many are missing.
- [x] **27-12 Move to another device**
  In the harbour „Przenieś postęp”: my code with copy, „Nowy kod”, and a field for a code. If this device already has progress, say plainly which
  profile stays and ask before switching; the old profile remains reachable by its own code, so show that code first.
  „Odłącz to urządzenie” shows the code first, then forgets this device; „Wyloguj pozostałe urządzenia” forgets the rest and shows the new code.
  Remind once, after the first gear bought, that the code also saves progress.
  Accept: two browser contexts share one profile by code; a switch never leaves a profile without a shown code.
- [x] **27-13 Put it in the app**
  Tile „Na ryby” in „Sam” on `Home.tsx`, opening the game without a room; asks for a nick like other actions. Remove `/dev/ryby` from `main.tsx` and
  `index.ts`, the point ranges and code used only by the prototype.
  Docs: `KONCEPT.md` (catalogue, „Bez kont”, API, architecture: a game without a room), `ZASADY.md` (haptics, animations), `DESIGN.md` if needed.
  Changelog 2.1.0 in the player's language.
  Accept: `pnpm run typecheck`, `pnpm run test`, `pnpm run build`; Home still fits its layout at 360×640.
- [x] **27-14 Acceptance**
  A new profile at 360×640 plays two trips, buys gear, sees the album; then reload, server restart in the middle of a trip, and a move by code.
  Check the save after each with the database, not only on the screen. Reduced motion and p95 frame work under 8 ms at 4x CPU throttling.
  Update area notes games, server, web-games. Leave the dev servers running and give the user the address.
  Accept: every point of Done when has evidence in Notes.

## Notes
- 27-01: the user accepted the 24 species, names and rarities (2026-12-22). A legendary fish shares its shadow and swim with a common one of the same water, so it cannot be spotted before the haul.
- 27-03: bots rebuilt from the description in 26 (they land matching fish within 11 points of 26-04). Tightening is multiplied by 1.25 / 2.5 / 4 for 1 / 2 / 3 classes above the rod.
  Average bot, medium shadows calm / jerky / diver / stubborn: matching 91 / 86 / 97 / 94%, one class above 67 / 46 / 48 / 57%, two above 2 / 1 / 0 / 0%; big shadows one above 18 / 6 / 0 / 4%.
  The first version of the difficulty test used a player with no reaction time, who lands almost everything; it now reacts after 0.3 s.
- 27-04: one entry point `act(save, action, rng, now)`. Every haul has a number that never repeats (`hauls`), and `last` keeps the answer of the last settled one, so a repeated
  result works also after the trip ended. Only a landed fish waits for the clock: a loss pays nothing, so after a reload the client can give the haul up at once with `ticks: []`.
  The shop is closed during a trip. `publicSave` hides the weight class the rod can carry, because it would tell a legendary fish from its common twin.
- 27-05, final numbers on fresh seeds (31 and 32, 60 players each; weak 40). The bots play every haul through `act`. Changed: legendary 1% -> 0.8% of casts,
  strength centred on the typical length. Prices and coins stayed as in 27-01.

  | Target | Result (median, p10-p90) | Met |
  |---|---|---|
  | first purchase after 2-3 trips (average) | 3 (2-3) | yes |
  | all gear after 40-60 trips (average) | 50 (47-53) | yes |
  | about 4-5 hours for it | 3.0 h with 4 s between casts, about 3.8 h with 10 s | no, a bit shorter |
  | common and uncommon of the pond within 15 trips | average 6 (5-9), good 4-5 (3-6); weak 78 | yes, not for weak |
  | full album after 120-200 trips (good) | 148 and 153 (86-242), all 24 species reached | yes |
  | the biggest shadow is not best for the weak bot | small or medium best on every water and gear | yes |
  | a matching rod keeps the landed shares within 10 points | length changes them by at most 8 points | yes, see below |

- 27-05: a good player who knows which shadow hides each legendary fish fills the album in 68 trips (51-117). Friends will tell each other, so expect something between.
  The average bot needs about 205 trips; 2 of 60 did not finish in 500, because the bot stays on one water until its album is full.
- 27-05 after D-10, fresh seeds 71 and 72, 40 players each (weak 16), 10 s between casts. This replaces the pace in the table above.
  Average: purchases after 3, 5, 11, 14, 20, 27, 37, 47, 61, 79, 96, 112, 130 trips; all gear 129-130 trips (123-133), 9.7-9.8 h; album 177-183 (152-240).
  Good: all gear 92 trips, 8.7 h; album 127-131 (104-184), and 129 when the player knows the legendary shadows, so hints no longer matter. All 24 species reached.
  Weak: all gear 202 trips, 13.4 h; no full album in 250 trips. The hours depend on the real pace of a trip: check it after 27-08.
- 27-06: `openStats(path).ryby` has `create`, `find`, `link`, `code`, `renewCode`, `state`, `act`. The key and the code come from `node:crypto`, and so does the randomness of
  fish: a 32-bit seed could be guessed from a few casts. A repeated result is recognised by the unchanged save object, so it adds no second fish.
  A save of another version keeps coins, gear and the haul number (`readSave`); a broken one throws and is never overwritten. When the shape changes, bump `SAVE_VERSION`.
- 27-07: `rybyRouter` in `rybyApi.ts`. `POST /action` takes `{ nick, action }` and answers `{ events, nick, save, album }`, or 409 with `refusal` and the same state;
  the nick is refreshed by every started trip. 401 means no profile, 429 a limit, 404 a wrong code. After 10 wrong codes even a right one waits an hour on that address.
- 27-07: Colyseus answers every origin with `Access-Control-Allow-Credentials: true`, also on our routes. The router removes these headers and refuses requests whose
  `Sec-Fetch-Site` is another site. Found only by driving the real server, since the test app has no Colyseus.
- 27-08: `rybyNet.ts` retries every request until the server answers. A finished haul waits in `localStorage` (`mg.ryby.pending`) until it is confirmed, so it also survives
  closing the page offline; without it the reopened page gives the fish up. Lessons are decided by the server (`trip.lessons`, a profile with no hauls yet).
  A bot played at 360×640 against a real server: offline for 5 s at the result, a reload in the middle of a haul, a lost answer and a page closed before sending. No fish or coins lost or doubled
  (only the reload during the haul costs the fish, D-07). Not checked on a phone.
- 27-08 after D-11 and D-12: `SAVE_VERSION` 2, an unfinished version-1 trip is dropped and coins stay. `rybySwim.ts` (pure paths) and `RybyWoda.tsx` (water, tapping).
  Every swimming size was hit with the first touch at 360×640, longest frame 17 ms. The caption counts only common species, so it never hints at a rarer one.
- 27-08: the user played on a computer: the haul feels balanced and it is clear why a fish is lost, so low tension stays as it is.
- 27-09: `rybyLook.ts` holds the 24 looks as data and one list of shapes for canvas and SVG (`RybyRyba.tsx`, also silhouettes for the album). The user accepted all 24 on `/dev/ryby/gatunki`
  (dev only; the page also has motion samples for the reveal of 27-10: glow, sparks, turns of rare fish). A caught fish stays a shadow until the server names it. Not checked on a phone.
- 27-10: `RybyOdslona.tsx` (reveal), `RybyAlbum.tsx`, `albumNews` in `rybyShow.ts`. A legendary fish leaps as a dark shape of its species and gets colours only in the reveal. The album line is computed from the
  album after the catch, so it also works after a lost answer. Missing cards hide the name and rarity. Checked at 360×640 with mocked server answers: 7 fish, three show frames, empty/partial/full album,
  first tap ends the show without pressing „Dalej”, reduced motion stands still. Not checked on a phone. The album opens from the shore; keep the entry when 27-11 builds the harbour.
- 27-11: `buy` carries the level and refuses any but the next one (`level`), so a purchase survives a lost answer (checked against a real server: one level, one payment, kept after a reload).
  `RybyPort.tsx` (harbour, shop, `Kit`), `rybySklep.ts` (texts), `rybySprzet.ts` (drawings, shared by haul, harbour and shop). The rod effects name only common fish. The float rides on the line during the haul.
  All 17 levels seen in the haul at 360×640 and listed on `/dev/ryby/gatunki`. Not checked on a phone.
- 27-11, rebuilt on the user's wish (2026-12-22, „too few fireworks”): the harbour is a live scene that fills the screen (`RybyWidok.tsx`, `rybyKrajobraz.ts`). Species already caught in that water jump out of it,
  a tap splashes and scares one, closed waters can be looked at. The water keeps its look in the shadow choice, the haul and the reveal, joined by one camera (`rybyKamera.ts`): the picture fills the whole screen under the panels, so from „Wypłyń” to the catch it is a single move without a cut.
  Code per frame at 4x CPU throttling: p95 4 ms in the harbour, 7 ms in the choice; the painting itself was not measured on a real phone GPU, check it in 27-14. 60 fps on a computer, still under reduced motion. Not checked on a phone.
- 27-12: `RybyKod.tsx`, new calls in `rybyNet.ts`. Three browser contexts against a real server: a guest joins by code, a switch and a disconnect show the current code first (fetched right before the question),
  a lost answer to `/link` is safe, the way back by code works. Found on the way: a disconnected device silently got an empty profile with the next trip. Now an unknown key gives 401 once and clears the cookie,
  and the game explains it. The reminder comes once, 1.2 s after a purchase, from any gear if the player has not seen it. Not checked on a phone.
- After D-13, bots on the final code, 30 fresh seeds each, picks weighted by income: average 6.2 h and at most 88 fish between purchases, good 4.9 h, weak 11.1 h (up to 167 fish). A purchase, a new species or a paid medal
  comes 4 times per 100 casts at casts 200-800, before 1-2. Still open: two species make up 45-75% of the catch, and the longest dry spell is about 100 casts; that needs content (for example orders), not numbers.
  Rewards come from the album before the catch (`bonuses`), by owner. For 33: a species traded away and caught again would pay again, so base it on `catcher` then.
- 27-14, evidence (browser at 360×640 against real servers, every step compared with SQLite): two trips, a purchase and a reload keep coins, gear and album; SIGTERM in the middle of a haul and SIGKILL
  during the result lose and double nothing, coins equal the sum of the fish rows; a second context joins by code (one profile, two keys) and sees the same album. For the purchase 1000 coins were added in the test database.
  Reduced motion: harbour, choice, reveal, end of trip, album and shop stand still. Code per frame at 4x CPU throttling, p95: 2.4-7.0 ms (album highest); painting on a phone GPU not measured. Not checked on a phone.
- 27-14, pace: bots through `act`, 30 fresh seeds each, 8.2 s between hauls. Average player, cheapest item first, landed fish between purchases:
  float 2: 21, rod 2: 22, boat 2: 56, float 3: 36, sonar 2: 56, float 4: 78, rod 3: 101, sonar 3: 131, float 5: 175, boat 3: 222, rod 4: 182, sonar 4: 191, float 6: 214; 1484 fish, 11.3 h.
  Rods and boats first: rod 2 after 24 fish (11 min), all gear 1231 fish, 9.4 h. Weak 2485 fish, 18.3 h; good 1330 fish, 10.7 h.
- 27-14, finding: the start is lively, the middle is monotonous. Only the boats raise income (coins per fish 20, then 38, then 65-70); rod 3 does not for the average bot. A purchase or a new species comes 16 times
  per 100 casts at first, 2 at casts 200-400 and 1.2-1.4 later. From rod 3 on a purchase takes 100-220 fish (45-105 min), and two species make up 60-70% of the catch (45-60% with random picks).
  Tuning is the user's decision.
- 27-13: the tile opens `Ryby.tsx` (own chunk, 47 kB gzip) inside `Home.tsx`; `/#ryby` in the address brings a reload back to the game. „Wróć” stands on the card and in the harbour.
  Home had 7 px to spare at 360×640, so „Losowa gra” became a narrow button beside „Wszystkie mini-gry”; a returning player still has 5 px left above the tray. `start.mjs` has a „ryby” scenario.
  The dev page `/dev/ryby/gatunki` stays, only in `pnpm dev`. Not checked on a phone.
- Done in 27-11: `buy` is not safe to retry, because after a lost answer the repeat buys the next level. Send the level with the action and refuse a wrong one.
  The start screen is a plain placeholder; the sonar label „Nie ma w albumie” is already on the shadows.
- For 27-08: `publicSave(save, album)` needs the set of caught species from `ryby_fish`; a shadow gets `unseen` only on water covered by the sonar.
- 27-05: the shares were compared with the same bots without the length effect (1500 fish per look). Against the table of 26-04 the rebuilt good bot lands big jerky fish
  less often (71% now, 78% without length, 91% there): most of it is the bot, since the haul constants did not change. Judge miecznik by hand in 27-08.
- Assumed: 24 species, 3 waters, coins paid at once without selling, and no fish lost by the boat or time of day. Weather and bait stay out.
- Assumed: after all gear is bought coins keep adding up; the sink is custom looks (34).
- Assumed: the game is alone on the phone; rivals appear in 28. Until then the flex is only what a friend sees on your screen.
- For 28: limited fish with a number („3 z 10”) and 1/1 fish with a name; one that escapes goes back to the water for everyone. Species records,
  water of the week with the same gear for everyone, a profile others can open. `ryby_fish` needs only a number column for it.
- For 33 (trading): `owner` changes, `catcher` never does, so records stay with the catcher.
- Risk: the server cannot tell a perfect bot from a perfect player. D-03 and the time check stop cheap cheating only; fine among friends.
- Risk: hauls get dull after a few hours. 27-05 should show that species differ in the fight; the user judges it after 27-08.
- Risk: low tension is still the safest way to play (26-04). If the user finds it too cautious, let reeling speed grow with tension before 27-05.
- `POMYSLY-NA-GRY.md` has the user's uncommitted changes; do not stage it.

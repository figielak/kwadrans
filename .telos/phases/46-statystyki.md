# 46-statystyki

## Goal
The owner gets a password-protected statistics panel with player search. Players get a statistics screen in the profile.
The database starts collecting the few facts both still miss, each tied to a question it answers.

## Done when
`/api/admin/*` answers 401 without the owner's session and `/api/report` is gone. The panel finds a player by part of a nick
and shows games, parties, Na ryby and errors. A player opens Statystyki from a profile on 360×640. A finished match stores
its party, winning side and dropped connections. `pnpm typecheck && pnpm test` pass.

## Decisions
- **Three audiences.** Public (profile): results only. Owner: hours, time spent, abandoned matches, sources, the list of all
  players. Nobody: answers, votes, drawings, IP, device identity, nick next to a content item. Without accounts "only me" does
  not exist, so anything in a profile is public.
- **Password, not a PIN**: `ADMIN_PASSWORD` in the environment, checked by the server. Unset in production = panel off (503),
  never open. Outside production the default is `dev`. The session is a random token in an HttpOnly cookie, only its hash in
  the database (as in `ryby_keys`).
- **Collect only what answers a question**, and first use what is already stored:

  | Question | Source |
  |---|---|
  | Which game keeps the table playing, which ends the evening? | existing: next match in the same `room_key` |
  | How long are the breaks between matches? | existing: gaps in one `room_key` |
  | Do new people come back? | existing: first match per nick, return within 7 and 30 days |
  | Does the seat or starting order decide? | existing: `match_players.seat`, `place` |
  | Did a release change anything? | existing: `CHANGELOG` dates drawn on the daily chart |
  | What is played at parties? | new: `matches.party`; the rest from `party_results` |
  | Is Mafia, Tajniacy or Pod przykrywką balanced? | new: `matches.side` |
  | Which words and questions fall flat? | new: `content_stats`, no nicks |
  | Do phones lose the connection? | new: `match_players.drops` |
  | What breaks on phones? | new: `app_errors`, no nicks |
  | Which game did people like? | new: one tap in the evening summary, `game_signals` |
- **No single "fun score"**: the signals stay separate, because a weighted sum would hide why a game looks weak.
- **Small numbers**: a share or a note appears from 5 cases; below that show the count alone. The owner sees "n=".
- Columns are added after a `PRAGMA table_info` check, as in `history.ts:55` (`user_version` migrations are rejected).
  Old rows keep NULL and the panel says from which day a fact is collected; NULL is never counted as zero.
- A failed statistics write never changes a match (`guarded`). No new dependencies: charts stay own SVG/CSS.
- The panel is loaded as a separate file (`lazy`), so players do not download it.

## Tasks

### Access
- [ ] **46-01 Owner session on the server**
      New `apps/server/src/adminApi.ts` (`adminRouter(stats, { password, secure, now })`) and `adminApi.test.ts`, tests first.
      `POST /api/admin/login` {password}, `POST /logout`, `GET /session`. Compare SHA-256 digests with `timingSafeEqual`.
      Table `admin_sessions (hash, created, expires)`, 90 days; cookie HttpOnly, SameSite=Strict, Secure in production,
      Path=/api/admin. Wrong tries: `limiter(10, hour)` per IP from `http.ts`. Copy the header stripping, `no-store` and
      `sec-fetch-site` check from `rybyApi.ts:42-50`. One guard before every route except login and session.
      Changing the password must end old sessions: store the password digest's own hash with the session and compare it.
      Never log the password. Accept: tests cover no cookie 401, wrong password 401, 11th try 429, unset password 503,
      expired session 401, changed password 401, foreign site 403.
- [ ] **46-02 Move the report behind the session**
      `apps/server/src/index.ts`: mount the router, move `/api/report` to `/api/admin/report`, delete the old route and its CORS.
      `apps/web/vite.config.ts`: add `/api/admin` to the proxy (cookies need the same origin in dev). `net.ts` `fetchReport`
      uses a relative path and tells 401 from an error. `Statystyki.tsx`: a login form (`type=password`,
      `autocomplete=current-password`), "Wyloguj", a message for 429 and 503; load the screen with `lazy` in `main.tsx`.
      `README.md`: how to set the variable; production env lives in the `homelab` repo (do not edit it from here).
      Accept: without login `/statystyki` shows only the form and `curl /api/report` returns no data.

### Collecting
- [ ] **46-03 Party, side and dropped connections in the history**
      Tests first in `history.test.ts` and `LobbyRoom.history.test.ts`. `MatchEntry` (`packages/games/src/profil.ts:15`) gets
      optional `party`, `side`, and `drops` per player. Columns `matches.party INTEGER`, `matches.side TEXT`,
      `match_players.drops INTEGER`, all nullable. `LobbyRoom.measure` passes `this.party?.id`. Count drops in `returned()`
      only for a seated player in a running match, in `MatchLog` by `nickKey` like `timeouts`; an old snapshot without the
      field restores. A server restart is not a drop. Accept: tests for a table at a party, an ordinary room, two drops and
      an old snapshot.
- [ ] **46-04 `facts` in the game contract**
      `core.ts`: optional `facts?(state): { side?: string; items?: { item: string; result: string }[] }`, called once in
      `measure` for a completed match, inside `guarded`. Table `content_stats (game_id, item, result, n)` with an upsert
      counter: no nick, no match id, no date. Implement where the final state is enough: `side` for `mafia`,
      `pod-przykrywka`, `tajniacy` (`won`); items for `czolko` (`history` words and marks: `hit`/`miss`).
      Update the contract in `KONCEPT.md` §3. Accept: unit tests per game; a table test that `facts` returns no player id.
- [ ] **46-05 Content results in Kalambury, 5 sekund and Bez filtra**
      These states forget past rounds. Add an optional `log` to each state: Kalambury chosen word `guessed`/`missed`,
      5 sekund prompt `yes`/`no`, Bez filtra answer card `played`/`won`. Optional field, so no `stateVersion` bump; a state
      without it must still finish. **`log` must never reach `playerView`** (views are built with `Omit`, check each one):
      add a test that serialises every view and looks for it. No rule changes. Accept: game tests and `zapis.test.ts` pass.
- [ ] **46-06 Error log**
      Table `app_errors (id, at, origin, version, place, message)`, newest 500 kept. Server: `logError` in
      `LobbyRoom.ts:1098` also writes (its own failure only goes to the console). Client: `window` `error` and
      `unhandledrejection` send `POST /api/errors` {version, place, message}, at most 5 per page load, never in dev; limit
      20 per hour per IP, message cut to 300 characters. `place` is a screen or game id. Strip query strings, party and room
      codes and nicks; never send the state. Accept: server tests for limits and trimming; a thrown test error shows one row.
- [ ] **46-07 Favourite game of the evening**
      `Evening.tsx`: one row of chips "Która gra była najlepsza?" with the games of the evening (`evening.played`), shown from
      two different games, one tap, no obligation, then "Dzięki". The room is closed by then, so `POST /api/favorite`
      {games, pick}: known ids only, 10 per hour per IP; signals `favShown` for each game and `favWon` for the pick (extend
      `SIGNALS`). Anonymous. The tray and podium must still fit 360×640. Leave the party summary alone.
      Accept: API test; the screen checked at 360×640 with 2 and 6 people.

### Owner's panel
- [ ] **46-08 Queries for the owner**
      New `apps/server/src/insights.ts`; move `insights()` out of `history.ts:256` unchanged first, then add with tests:
      `flow` per game (rematch, another game, end of the evening; median break), return of new players (7 and 30 days, only
      people whose window has passed), result by seat (average share of beaten opponents, turn-based games), `side` shares,
      content (worst and best items from 5 cases), drops per match, favourites. Imports are left out of time and flow.
      Accept: tests on hand-made matches; 50,000 synthetic matches answer in under 1 s locally and the number is noted here.
- [ ] **46-09 Panel shell: tabs and period**
      Split `Statystyki.tsx` (594 lines) into `apps/web/src/screens/statystyki/`: Przegląd, Gry, Gracze, Imprezy i ryby,
      Technika. Tab and period live in the address (`?widok=…&dni=…`), so refresh and Back work. Keep existing charts.
      Przegląd starts with three plain sentences on what changed against the previous period of the same length (nothing for
      "Całość"), then the numbers with that difference; release marks from `CHANGELOG` on the daily chart.
      Read the `dataviz` skill before drawing. Accept: all present numbers are still reachable; laptop and 360 px checked.
- [ ] **46-10 Gry tab**
      The table gets "Co dalej" (rematch / other game / end) and favourites. Details add breaks, seats, sides and content lists
      ("Najtrudniejsze hasła"). Extend `warnings` in `report.ts` with "często kończy wieczór" and "miejsce przy stole ma
      znaczenie", from 20 matches. Each new fact shows since when it is collected. Accept: `report.test.ts` covers thresholds.
- [ ] **46-11 Gracze tab with search and a player page**
      `GET /api/admin/players?q=` (`nickKey`, part of a nick, 50 at most, sorted by last match) and `/api/admin/player/:key`:
      spellings used, first and last match, matches per week, time played, hours, games, abandoned and left matches, timeouts,
      drops, co-players, history. Hidden nicks are visible here and marked. "Ukryj nick" / "Pokaż nick" with a confirmation
      through `hidden.ts` (the only write in the panel). Address `?widok=gracze&gracz=…`.
      Accept: "krys" finds "Kryś"; hiding removes the profile at once; tests for search, escaping of `%` and `_`, and both writes.
- [ ] **46-12 Imprezy i ryby, Technika**
      Imprezy: list with date, people, duration, results by game from `party_results` (also one-phone Czółko, Kto z nas?,
      Tajna misja), top game. Never show codes of live parties. Na ryby, read only: profiles, active in 7/30 days, album
      progress, casts, fish per water, weekly contest entrants; never the transfer code or keys. This feeds the review in the
      carry-over of 28. Technika: errors grouped by message and version, drops by game, database file size and row counts.
      Accept: a test checks that no answer contains `code`, `key_hash`, `secret` or `save`.

### Players' view
- [ ] **46-13 Player statistics on the server**
      New `apps/server/src/playerStats.ts`, tests first. `GET /api/profile/:nick/stats` (404 for a hidden nick):
      12 weeks of days with completed matches; last 20 places with table size; per game the share of opponents finished above
      (a tie counts half, so tables of 2 and 6 are comparable); best game and the one to practise (from 5 matches);
      most frequent co-player and hardest rival (from 5 matches); score history for each game with `record` (last 50).
      `GET /api/profile/:nick/versus/:other`: balance per game and the last 10 shared matches. Rules as in `VERSUS`
      (`history.ts:36`). Not here: hours, time spent, abandoned matches. Hidden co-players are skipped.
- [ ] **46-14 Statystyki screen in the profile**
      A "Statystyki" button in `Profile.tsx` under the three numbers opens a new `Screen` (`name`, `data-spot`, Back returns to
      the same place). Order: one sentence on the strongest thing, form, activity, games by share of beaten opponents, progress in
      a chosen mini-game (unit from `FORMAT`, direction from `record.lower`), people. A person opens "Ty i Kuba": balance per game.
      Charts carry a text for screen readers and do not use a player colour for data. Below 5 matches show what is still
      missing, without empty charts. Read `PREFERENCJE.md` and `DESIGN.md` first; texts plain, no slogans, no em-dashes.
      Accept: tests for a new, an average and a hidden player; screenshots at 360×640.

### Finish
- [ ] **46-15 Documents and final check**
      `KONCEPT.md`: report, profile, history, API list, §7 (what is collected and what never is). `DESIGN.md` for the new charts,
      `CHANGELOG` entry for players (only the profile statistics and the favourite game), `README.md` variable.
      Ask the user 2-4 short questions about the look and write the answers to `PREFERENCJE.md`.
      Accept: `pnpm typecheck && pnpm test && pnpm --filter web build`; a copy of an old database opens and shows old matches.

## Notes
- Assumed: a password (recommended to the user earlier, not objected to); statistics in the existing public profile, not a
  separate public page; one phase in three deployable parts (01-02, 03-07, 08-15).
- Collecting goes before the views, because lost weeks of data cannot be recovered.
- Before the first deploy the user sets `ADMIN_PASSWORD` in `homelab`; without it the panel is off, the games work.
- Start on a new branch after the uncommitted work on `feat/sylwester-impreza` is committed: it changes `LobbyRoom.ts`,
  `stats.ts`, `index.ts` and `imprezaApi.ts`. Line numbers here are from that working tree, so search by name if they moved.
- Not planned: merging nicks (irreversible, needs its own rules), device or browser data, per-move logs, notifications,
  a yearly summary. The last one can be built later from 46-13.
- Risk: `log` in 46-05 could reveal words; the view test is the guard. Risk: 256 MB on the Pi; 46-08 measures it.

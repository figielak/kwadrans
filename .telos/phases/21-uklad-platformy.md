# 21-uklad-platformy

## Goal
Home screen, mini-game result screen and progress rewards: less text, one goal per screen, a strong "play again" loop.
The look (style G from phase 20) stays; this phase changes density, order and hierarchy, not tokens.

## Done when
- Screenshots at 360×640 of Home (new player, returning player with records and streak) and of a mini-game result
  (solo, room with 2 players, new record, first result) reviewed by the user.
- Every number of a result is shown once, in one format (the record unit from `FORMAT` in `Records.tsx`).
- Solo result fits 360×640 without scrolling, "Jeszcze raz" reachable by thumb.
- `pnpm typecheck && pnpm test` and `pnpm --filter web build` pass.

## Decisions
- Scope split: platform screens here, main-game match screens and summaries in phase 22 (`22-uklad-gier-glownych`).
- Lobby stays as it is, including the dimmed grid of main games when alone: a newcomer sees what the site offers (user, 2026-12-17).
- Home order: "Wróć do …" rows (live rooms) on top when present, then "Sam" (daily challenge as the hero, goals),
  then "Ze znajomymi" with the four code fields still visible (user: fields stay, lower). This reverses KONCEPT §1
  ("Ze znajomymi" above "Sam"), so KONCEPT, DESIGN §Home and the Home tests change in the same task.
  The link `/?kod=` keeps joining directly and focuses the fields.
- Result ranking: only me, the person directly above and the leader (deduplicated; first-time and leader cases
  collapse to fewer rows). The full list lives on the Records screen.
- One goal line per result, chosen in this priority: new record / first result → promotion → gap to the person above
  → gap to own record → equalled record. It replaces the sentences "Ranking wszech czasów…", "Twój wynik: …".
- Rewards are short and quiet: CSS keyframes only, one new vibration pattern for "new record / promotion",
  no sound, no confetti libraries (no new dependencies).
- Explanatory sentences appear once: a `localStorage` flag per hint, never on every visit.

## Tasks
- [x] **21-01 Pure model of the mini-game result**
    In `apps/web/src/screens/results.ts` add `resultModel({ before, after, nick, order, score, format, gap })` returning
    `{ goal: { kind: "new" | "first" | "promo" | "gap" | "own" | "equal" | "lead", text } | null, rows: RecordRow[] (me, ahead, leader, unique, in ranking order) }`.
    Reuse `standing`, `recordChange` (already in results.ts / core.ts); keep `recordSummary` until 21-02 removes its callers.
    Tests first in `apps/web/src/screens/results.test.ts` (separate commit): leader, 2nd place, far place, first result,
    new record with promotion, equalled record, tie on the main score decided by `tie`, observer (no score → rows = top 3).
    Accept: `pnpm --filter web exec vitest run src/screens/results.test.ts` green.

- [x] **21-02 RecordPanel: one goal, short ranking**
    `apps/web/src/screens/Records.tsx:134-215` `RecordPanel` renders from `resultModel`: header label, the goal line
    as the main text (player colour for own progress, gold crown when leading), badge only for "Nowy rekord!"/"Pierwszy wynik",
    then `RecordList` with the rows from the model (leader keeps its crown row). Drop "Ranking wszech czasów",
    "Twój wynik", the separate "Wyżej: …" paragraph and the `underHero` one-line branch (the goal line covers it).
    Keep `TableRecord`, `Duels` and the evening table below as today.
    Accept: `pnpm --filter web test` green; at 360×640 the panel after a first Stoper game has at most 3 rows and no number twice.

- [x] **21-03 Hero shows the record score once**
    Audit the hero value of all 30 mini-games (`ResultHero` in `apps/web/src/screens/ui.tsx:471`, hero builders in
    `apps/web/src/screens/Game.tsx` around `:215` and the per-game `hero` of `apps/web/src/games/*.tsx`).
    Where the hero number differs from the record score (seen: Stoper shows "Twój czas 7,22" and "−2,78 s",
    the row shows "2783 ms"), make the hero the record score in its `FORMAT` unit and the other value a small detail line.
    With one seat (`view.seats.length === 1`) hide the own result row under the hero (it repeats the hero).
    Write the list of changed games in this task before editing.
    Audit (2026-12-17): in a room (2+) `ResultHero` already shows the record score and the game screen sits under
    "Szczegóły"; in solo `heroResult` is null, so the hero is the game's own end screen. Changed games:
    - Stoper, Rytm: big tile shows another value (stop time, tempo) than the record (deviation in ms). The tile shows
      the ms deviation; stop time / tempo become a small detail line; with one seat the own `Scores` row goes.
    - Środek, Mapa, Tort, Zasłona, Nożyczki: the score stands in `Scores` and again in the `RoundTable` row; the table drops it.
    - Policz kropki, Kąt, Który rok?, Sekwencja: the `Scores` row is a bare number ("750"), not the `FORMAT` unit ("750 kropek").
    - `FORMAT` and its formatters move from `Records.tsx` to `screens/format.ts` (games import it without a cycle).
    - Found while checking: Koło hides "Najgorsza" when it has the best score (one attempt); the short ranking says
      "ten wynik" in my row when this match is my record (first, new, equalled), instead of repeating the hero number.
    Unchanged: quiz/ScoreTable games (unit in the column head), Schulte, Sudoku, Kolor, Wieża, Śledzenie, Kubki,
    W pamięci, Balon, Zakupy, Przytrzymaj, Refleks, Stój!, Dziesiątki (one number, record format).
    Accept: `pnpm --filter web test` green; screenshots of Stoper, Refleks, Schulte and Liczenie solo show each number once.

- [x] **21-04 Result screen order and the replay loop**
    `apps/web/src/screens/Game.tsx:358-400` (panels) and `:826-910` (tray): order is hero → goal → short ranking →
    room extras (table record, duels, evening table) → tray. Solo: one filled "Jeszcze raz" and "Wyjdź"; room: keep
    "Rewanż" filled with "Inna gra" / "Do lobby" above (DESIGN §3.5). Remove the "Koniec" heading when the hero names the game.
    Accept: solo Stoper result fits 360×640 without scrolling; room with 2 players shows hero, goal and short ranking
    above the tray without scrolling (user, 2026-12-17: reactions move to the header toggle after the match too, table
    record and duel share one line; the line, evening table and "Szczegóły" may scroll).

- [x] **21-05 Reward moments**
    New keyframe in `apps/web/src/index.css` (e.g. `record-pop`, ≤ 600 ms, scale + glow in the player colour) on the
    hero and the goal line for "new"/"promo"; a count-up of the hero number is allowed only if done in CSS
    (`@property` integer) or with a short `requestAnimationFrame` hook, skipped under `prefers-reduced-motion`.
    Add `VIBRATE.record` (e.g. `[30, 50, 30]`) in `apps/web/src/vibrate.ts`, fired once per match for "new"/"promo",
    not for "first" when nobody else has played. Update the tables in `ZASADY.md` §5 (animation and vibration).
    Accept: `animations.test.ts` and the rest of `pnpm --filter web test` green.

- [ ] **21-06 Home: order and quiet hints**
    `apps/web/src/screens/Home.tsx`: render "Wróć do …" rows first (when any), then section "Sam", then "Ze znajomymi"
    with "Masz kod od znajomych?" and the four fields. The sentence "Grasz jako … Kółko u góry…" (`:379`) shows once,
    right after the nick is saved, behind a `localStorage` flag. Move "Wersja … · Co nowego" (`:395`) to the own
    Profile screen (`apps/web/src/screens/Profile.tsx`, below the history) and delete it from Home.
    Update KONCEPT §1 (Ekran główny, Stopka), DESIGN.md §Home (`DESIGN.md:106`) and the Home/Changelog tests that pin them.
    Accept: `pnpm --filter web test` green; `/?kod=ABCD` still joins; Home of a returning player has no explanatory sentence.

- [ ] **21-07 Home: daily challenge as the hero, goals as goals**
    The daily tile (`Home.tsx`, section "Sam") becomes the largest element: still frame of the game `Preview`
    (as on mini-game tiles), name, one status line (not played: "Jeden wspólny układ dla wszystkich"; played: place
    today "3. z 12"), streak from 2 days (`dailyStreakText`). Rows "Do pobicia" / "Do obrony" (`Home.tsx` ~`:147`)
    read as goals: game name, own value → target value, chevron; tapping starts the game as today.
    "Losowa gra" and "Wszystkie mini-gry (30)" stay one row below.
    Accept: Home for a returning player at 360×640 shows the daily tile, goals and the code fields without scrolling.

- [ ] **21-08 Mini-game list: selected card does not cover the grid**
    `apps/web/src/screens/MiniGames.tsx`: the sticky selected-game panel covers the first rows (pitfall in
    `.telos/areas/web-screens.md`). Add bottom padding equal to the panel height and scroll the tapped tile into view;
    shorten the panel to preview, name, one-line description, record line and the buttons.
    Accept: at 360×640 every tile can be scrolled fully above the panel.

- [ ] **21-09 Docs and changelog**
    KONCEPT §1 and §3 (result panel wording), DESIGN.md (Home, result screen, reward animation), ZASADY.md §4-5,
    one `CHANGELOG` entry 1.7.0 in `apps/web/src/screens/Changelog.tsx` in player language; move the pinned
    version in `Changelog.test.tsx`. Refresh `.telos/areas/web-screens.md` pitfalls (panel cover fixed).
    Accept: `pnpm typecheck && pnpm test` green.

- [ ] **21-10 Screenshot review**
    With the running dev servers, Playwright at 360×640: Home (new player, returning player with records and streak),
    mini-game list with a selected game, result solo / room 2 players / new record / first result / observer.
    Save under `.playwright-mcp/21/`, show to the user, fix what they reject. Then `pnpm --filter web build`.
    Accept: user accepts the screenshots; build passes.

## Notes
- Assumed: "Wróć do …" rows stay on top of Home, because a live room is more urgent than solo play.
- Assumed: the four code fields stay visible (not behind a button), only moved below "Sam".
- Risk: the Home order is pinned in KONCEPT §1 and probably in tests (`hierarchy.test.ts`, Home tests); change docs and tests in the same task, not later.
- Risk: hero changes in 21-03 touch many game files; keep them to the hero value, game logic untouched.
- Phase 22 (`22-uklad-gier-glownych`) starts with a screenshot inventory of every main game at 2 and 4-6 players.
- Dev servers stay running after work (user tests them).

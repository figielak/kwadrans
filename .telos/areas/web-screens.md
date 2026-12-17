<!-- telos-area: commit bd86ce19b71aeca5b350800a537a37c8885f23ec · 2026-12-17 · paths: apps/web/src/screens/ -->
# web-screens

## Purpose
Platform screens: Home, Lobby, Setup, the game shell, mini-game list, Records, Profile, `/statystyki`, Evening,
Changelog, How to play, and shared UI pieces.

## Entry points
- `apps/web/src/screens/Game.tsx:39-44` — `MAIN_SCORE` map and `Game`
- `apps/web/src/screens/Game.tsx:204-705` — mount of each main game screen (keyed by `nonce`; Licytacja at `:680`)
- `apps/web/src/screens/Game.tsx:735-745` — `SIMULTANEOUS` games and `isSimultaneous` phases (Sabotaż, Wyprawa, Licytacja)
- `apps/web/src/screens/Lobby.tsx:510-600` — `ICONS` and `BLURBS` of games; guarded by `apps/web/src/screens/lists.test.ts`
- `apps/web/src/screens/howToPlay.ts:25` — `HOW_TO_PLAY` cards (Licytacja `:69`), a test keeps the set complete
- `apps/web/src/screens/ui.tsx` — `Screen`, `StickyBar` (tray), `Sheet`, `TimePill`, `Toast`, `Stats`, `ResultHero`, `ScoreTable`, `RoundTable`, `Intro`
- `apps/web/src/screens/MiniGames.tsx:53` `MiniGameGrid` (preview tiles), `:98` `ForYou`; `apps/web/src/screens/forYou.ts:24` `forYouNow`
- `apps/web/src/screens/Duels.tsx:11` `Duels` (lobby, Setup, results); pure `duelLines` (`apps/web/src/screens/profile.ts:49`) and `dailyStreakText` (`apps/web/src/screens/profile.ts:42`)
- `apps/web/src/screens/Records.tsx`, `apps/web/src/screens/Profile.tsx`, `apps/web/src/screens/Statystyki.tsx`, `apps/web/src/screens/Evening.tsx`
- `apps/web/src/screens/Changelog.tsx:5` — `CHANGELOG` shown from the footer; `VERSION` (`:69`) is the first entry

## Invariants
- A new main game is wired in `Game.tsx` (score, simultaneous phases, mount), `Lobby.tsx` (`ICONS`, `BLURBS`) and `howToPlay.ts` (`ZASADY.md` §6).
- A player-visible change gets one `CHANGELOG` entry before `master`; `Changelog.test.tsx` pins the newest version, so move it in the same commit.
- Only `/statystyki` has a wide layout; every other screen fits 360×640.

## Decisions
- Vocabulary: "Zgłaszam gotowość", "Dalej" after a reveal, "Wyniki" only for the summary (P4-047).
- Profile is public by `nickKey`, without login.
- "Dla was teraz": client-side, order new-for-someone, closest lead, not played today, then the rest; empty with fewer than 2 people (19-11). Without records at the table all three cards are "Jeszcze nie dziś" (first games of the list).
- Duels in a room are plain text: the room has no profile screen (19-09).
- Style G (20): one filled platform action, actions in the tray, confirmation as a bottom sheet; `/statystyki` panels without outline.
- Table record: intro line, after the match, selected-game card; only with others and when it differs from the leader (19-10).

## Rejected
- Colour per game category for tile identity — colour means a player; shape and preview carry the game (19).

## Pitfalls
- Measure at 360×640 with the real header, 2 and 6 players, long nicks and an observer (05-09).
- The host tray grows when a mini-game is picked (84 → ~150 px). Fixed in 21-08: the tapped tile is scrolled just above the tray after the server answer
  (`revealPick` in `MiniGames.tsx`), the tray note is one line per item. Bottom padding is not needed: the tray is sticky in flow, so at the end of the list nothing is covered.
- The result screen shows every number once, in the `FORMAT` unit (`screens/format.ts`); a new hero or detail line must not repeat the record score (21-03).
- Known defect: no "?" in a Kampus Tour match (15, still in 20).

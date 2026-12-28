# 39-promocja

## Goal
Make Kwadrans easy to pass on and ready for strangers: public game pages that lead straight into a room, and basic protection of rankings and the server.
The link preview (title, description, Open Graph, `og-image.jpg`) was done before the phase on branch `feat/link-preview`.

## Done when
- `/gry` and 8 game pages show their text without JavaScript; each opens a room with its game already chosen.
- `sitemap.xml` is served and lists only these pages and `/`.
- Vulgar nicks are refused and the owner can hide a ranking entry.
- The room limit per IP comes from a load test on the Raspberry Pi.
- The report shows entries and started matches per source.

## Decisions
- **Order**: sharing among friends first, search second. Results from Google take weeks and phrases like „statki online” have strong competition.
- **Static HTML at build time** with the present Vite, React and `react-dom/server`; Express already serves `dist`. No Next.js, no new dependencies.
- **8 pages first**: Statki, Kalambury, Państwa-miasta, Chińczyk, Gomoku, Kropki i kreski, Memory, Kampus Tour. More only when Search Console shows interest.
- **One source of text**: names and limits from `GAMES`, rules from `apps/web/src/screens/howToPlay.ts`; no hand-written number of games.
- **`/?kod=` keeps the canonical to `/`**, without `noindex`, which would contradict it. `/statystyki` stays `noindex`.
- **Counter is anonymous**: a page id and a day, no nick, IP or cookie.
- Home keeps its layout; it only gets a quiet link „Poznaj wszystkie gry”.

## Tasks
- [x] **39-01 Room with a chosen game from an address**
  Tests first. An address such as `/?gra=statki` asks for a nick when it is missing, creates a room and picks that game; an unknown id opens plain Home.
  Accept: tests pass; a new and a returning player each reach the game screen in the browser.
- [ ] **39-02 Static game pages**
  Build step writes `/gry` and 8 pages: heading, screenshot, players, modes, rules, „Zagraj”, related games, own title, description, canonical and preview picture. Style from `DESIGN.md`.
  Accept: `curl` shows the rules; 360×640 without sideways scroll; `pnpm run build` and the production server return 200 for each page.
- [ ] **39-03 Sitemap and link from Home**
  `sitemap.xml` from the same list of pages, its address in `robots.txt` (Cloudflare adds its own part, check the result in production), link „Poznaj wszystkie gry”.
  Accept: sitemap matches the pages; Home still fits 360×640. The user adds the site to Search Console.
- [x] **39-04 Nicks and hiding entries**
  Today `cleanNick` (`packages/games/src/lobby.ts`) checks only the length. Tests first: vulgar words, also with Polish letters and spaces, and innocent nicks that contain such a string. An owner's command on the server hides a `nickKey` from rankings and profiles without deleting matches.
  Accept: tests pass; a hidden entry disappears from records and the daily ranking.
- [x] **39-05 Load test and room limit**
  Simulated rooms on the Pi with `mem_limit: 256m`, agreed with the user first because it touches production hardware. Then set `ROOMS_PER_IP` (`apps/server/src/LobbyRoom.ts`, now 3) and a limit of all rooms, and correct `KONCEPT.md` §3.
  Accept: memory and delay for each number of rooms are written down here; the new limits have tests.
  Script ready: `tools/load/rooms.mjs`, instructions in `tools/load/README.md`. Trial on the laptop as a plain process, no container: 20/60/120/200 active rooms (4 people each, a move every second)
  took 85/93/116/131 MB and 3/6/11/15% of a core, move p95 at most 1 ms.
  Measured on the Pi 2026-12-28 (container of production image da8d4d3, 256 MB, bots over the LAN, 12 s per step), memory at start 56 MB:

  | rooms | people | move p95 | move max | memory | one core | production /health max |
  |---|---|---|---|---|---|---|
  | 5 | 22 | 26 ms | 34 ms | 58 MB | 7% | 75 ms |
  | 10 | 42 | 25 ms | 28 ms | 59 MB | 5% | 52 ms |
  | 20 | 80 | 25 ms | 34 ms | 61 MB | 10% | 53 ms |
  | 40 | 162 | 24 ms | 44 ms | 66 MB | 15% | 110 ms |
  | 80 | 320 | 25 ms | 84 ms | 66 MB | 25% | 161 ms (158 ms before the test) |

  Not covered: Kapsle, Minigolf and Wyścig kurczaków (server recomputes the moves), hours of play, the way through Cloudflare. The user chose 80 rooms in total and 6 per IP.
- [ ] **39-06 Entry sources in the report**
  Count entries per page and matches started from them, shown on `/statystyki`.
  Accept: API test; the report shows both numbers for each source.

## Notes
- Assumed: Schema.org, pages of mini games and further splitting of JavaScript wait for Search Console and PageSpeed data.
- Order agreed with the user: 39-01, 39-04, 39-05, 39-02, 39-03, 39-06, so rankings and the server are protected before strangers arrive.
- Check paths again before starting: phase 35 changes Home, `net.ts` and `index.ts`.
- Promotion itself (recordings, posts) is the user's work, one place at a time, so that the sources can be compared.

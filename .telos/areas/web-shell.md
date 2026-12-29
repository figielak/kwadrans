<!-- telos-area: commit 4d9cef0591ab50078b5e6bf1701b2bb724f5a554 · 2026-12-29 · paths: apps/web/src/App.tsx, apps/web/src/main.tsx, apps/web/src/Dev.tsx, apps/web/src/net.ts, apps/web/src/resume.ts, apps/web/src/resume.test.ts, apps/web/src/party.ts, apps/web/src/party.test.ts, apps/web/src/partyTable.ts, apps/web/src/chunk.ts, apps/web/src/live.ts, apps/web/src/live.test.ts, apps/web/src/moments.ts, apps/web/src/moments.test.ts, apps/web/src/clock.ts, apps/web/src/clock.test.ts, apps/web/src/stimulus.ts, apps/web/src/stimulus.test.ts, apps/web/src/vibrate.ts, apps/web/src/vibrate.test.ts, apps/web/src/link.ts, apps/web/src/link.test.ts, apps/web/src/gry/, apps/web/vite.gry.ts, apps/web/index.html, apps/web/package.json, apps/web/tsconfig.json, apps/web/vite.config.ts, apps/web/public/ -->
# web-shell

## Purpose
Client bootstrap and connection: routing, reconnect, dev mode, `live`, moments and reactions, vibration.

## Entry points
- `apps/web/src/main.tsx:14` — routes: `/dev` and `/dev/ryby/gatunki` (dev only), `/statystyki`, `/impreza/KOD` (TV), otherwise `App`
- `apps/web/src/App.tsx:33` — `App`: screen state, last room view for the evening summary
- `apps/web/src/net.ts:161` — `watchRoom`, `watchLive`, `watchReact`, `createRoom`, `joinRoom`, `createParty`, `resumeRoom`, error texts
- `apps/web/src/resume.ts:18` — `resume` after a reload (`RESUME_TRIES`, `RESUME_WAIT_MS`)
- `apps/web/src/Dev.tsx:7` — `/dev?n=4`: frames `/?dev=N`, each with its own token and nick
- `apps/web/src/live.ts`, `apps/web/src/moments.ts` — `live` throttle and store; moments and reactions
- `apps/web/src/vibrate.ts:4` `VIBRATE`, `:63` `decisionKey` (one vibration per new decision, key per game), `apps/web/src/stimulus.ts`, `apps/web/src/clock.ts` — stimulus frame, `?zegar` probe
- `apps/web/src/party.ts` — saved party, `:42` `pickScreen`, `:54` `watchHall` (3 s, only while visible); `apps/web/src/partyTable.ts` `PartyTableContext`; `apps/web/src/chunk.ts` `lazyScreen` (reloads when a deploy removed the chunk)
- `apps/web/src/link.ts` — `gameInLink` (`/?gra=`), `pageBefore` (game page from the referrer)
- `apps/web/src/gry/` — public pages: `pages.ts` texts, `GamePage.tsx`, `render.tsx` (`PATHS`, `renderPath`, `renderSitemap`); `apps/web/vite.gry.ts` writes them and `sitemap.xml` at build

## Invariants
- Game pages are static HTML without scripts; rules, modes and player counts come from `HOW_TO_PLAY` and `GAMES`, `pages.ts` holds only descriptions.
- A reloaded page waits for the server up to 2 minutes and never drops the session token.
- `live` is a decorative client number; it never touches rules, results or records.

## Decisions
- `harmedNow` (`apps/web/src/vibrate.ts:85`): harm arriving with my turn wins, because a new `vibrate` cuts the old pattern (14).
- Fonts are local files in `apps/web/public/fonts/`; no font packages (20).
- The page a player came from is read from `document.referrer`, so links on the pages carry no extra parameter (39).

## Rejected
- Service worker — the game needs the server anyway.

## Pitfalls
- `render.tsx` swaps tags of `index.html` and stops the build when one is missing. In dev Vite serves `/gry` itself, so visits are counted only by the server with a built client.
- `/api/ryby` goes through the Vite proxy in dev, because its cookie must be same-origin; other API calls use `serverUrl` (27-07).
- Disconnected test seats keep a room 10 minutes and count against `ROOMS_PER_IP`, also after a restart, because rooms are restored; use a fresh `DB_PATH` per run or leave via "Zakończ grę" → "Wyjdź z pokoju". Spoofing `cf-connecting-ip` in Playwright breaks CORS (21-10).
- A full room answers "Ten pokój jest już pełny" before the takeover by nick, so a player who lost the token cannot return by code (not fixed).
- Playwright tabs share `localStorage`: the second player enters via `http://127.0.0.1:5173` (other origin), Vite with `--host`.
- Leave the dev servers (:2567, :5173) running after work; the user tests by hand.

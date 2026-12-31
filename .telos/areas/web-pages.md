<!-- telos-area: commit 2ea23253fec43c6b8bcbf83f5aaee1366ecd9ec1 · 2026-12-31 · paths: apps/web/src/gry/, apps/web/vite.gry.ts -->
# web-pages

## Purpose
Public pages `/gry` and `/gry/<id>` for people from a link or a search engine.

## Entry points
- `apps/web/src/gry/pages.ts` — `PAGES`, `LIST`: titles, descriptions, screenshots, related games
- `apps/web/src/gry/GamePage.tsx` — `GamePage`, `ListPage`
- `apps/web/src/gry/render.tsx` — `PATHS`, `renderPath`, `renderSitemap`
- `apps/web/vite.gry.ts` — writes the pages and `sitemap.xml` at build, serves the pages in dev

## Invariants
- Static HTML without scripts. Rules, modes and player counts come from `HOW_TO_PLAY` and `GAMES`; `pages.ts` holds only descriptions.
- Texts say plainly what you do in the game, no slogans.

## Decisions
- Eight pages first; more only when Search Console shows interest (39).

## Rejected
- Next.js or another framework — Vite and `react-dom/server` were enough (39).

## Pitfalls
- `render.tsx` swaps tags of `index.html` and stops the build when one is missing.
- In dev Vite serves `/gry`, so visits are counted only by the server with a built client.

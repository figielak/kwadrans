<!-- telos-area: commit 2ea23253fec43c6b8bcbf83f5aaee1366ecd9ec1 · 2026-12-31 · paths: apps/web/src/App.tsx, apps/web/src/main.tsx, apps/web/src/Dev.tsx, apps/web/src/net.ts, apps/web/src/phoneResults.ts, apps/web/src/resume.ts, apps/web/src/resume.test.ts, apps/web/src/party.ts, apps/web/src/party.test.ts, apps/web/src/partyTable.ts, apps/web/src/ktoZNasNet.ts, apps/web/src/chunk.ts, apps/web/src/live.ts, apps/web/src/live.test.ts, apps/web/src/moments.ts, apps/web/src/moments.test.ts, apps/web/src/clock.ts, apps/web/src/clock.test.ts, apps/web/src/stimulus.ts, apps/web/src/stimulus.test.ts, apps/web/src/vibrate.ts, apps/web/src/vibrate.test.ts, apps/web/src/link.ts, apps/web/src/link.test.ts, apps/web/index.html, apps/web/package.json, apps/web/tsconfig.json, apps/web/vite.config.ts, apps/web/public/ -->
# web-shell

## Purpose
Bootstrap and connection.

## Entry points
- `apps/web/src/main.tsx:14` — routes: `/dev` and `/dev/ryby/gatunki` (dev only), `/statystyki`, `/impreza/KOD` (TV), otherwise `App`
- `apps/web/src/App.tsx:38` — `App`: screen state, last room view for the evening summary; `PartyHall` swaps the hall for Kto z nas? or Tajna misja
- `apps/web/src/net.ts:168` — `watchRoom`, `watchLive`, `watchReact`, `createRoom`, `joinRoom`, `createParty`, `resumeRoom`, `savedLook`, error texts
- `apps/web/src/resume.ts:18` — `resume` after a reload
- `apps/web/src/Dev.tsx:9` — `/dev?n=4`: frames `/?dev=N`, each with its own token and nick
- `apps/web/src/live.ts`, `apps/web/src/moments.ts` — `live` throttle; moments, reactions
- `apps/web/src/vibrate.ts:4` `VIBRATE`, `:72` `decisionKey`, `apps/web/src/stimulus.ts`, `apps/web/src/clock.ts` — stimulus frame, `?zegar` probe
- `apps/web/src/party.ts` — saved party, `:42` `pickScreen`, `:54` `watchHall` (3 s, only while visible); `apps/web/src/partyTable.ts` `PartyTableContext`; `apps/web/src/chunk.ts` `lazyScreen`
- `apps/web/src/phoneResults.ts` — `usePhoneResults`: one-phone results, sent until the server answers
- `apps/web/src/ktoZNasNet.ts` — polling for Kto z nas?
- `apps/web/src/link.ts` — `gameInLink`, `pageBefore`

## Invariants
- A reload waits for the server up to 2 minutes and never drops the session token.
- `live` is a decorative client number; it never touches rules, results or records.

## Decisions
- `harmedNow` (`apps/web/src/vibrate.ts:103`): harm arriving with my turn wins, because a new `vibrate` cuts the old pattern (14).
- The game page a player came from is read from `document.referrer` (39).

## Rejected
- Service worker.

## Pitfalls
- The SDK never reconnects a connection younger than 5 s (`minUptime`): the phone lands on Home; not fixed (37-17).
- `localStorage` may throw (site data blocked): go through `read`/`write` in `net.ts` or wrap in try.
- `/api/ryby` goes through the Vite proxy in dev, because its cookie must be same-origin; other API calls use `serverUrl` (27-07).
- Disconnected test seats keep a room 10 minutes and count against `ROOMS_PER_IP`, also after a restart, because rooms are restored; use a fresh `DB_PATH` per run.
- Playwright tabs share `localStorage`: the second player enters via `http://127.0.0.1:5173` (other origin), Vite with `--host`.

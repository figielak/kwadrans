<!-- telos-area: commit 2bd0bf149ff67ec3556109719520835888b99758 · 2026-12-29 · paths: Dockerfile, .dockerignore, .github/, package.json, pnpm-lock.yaml, pnpm-workspace.yaml, tsconfig.base.json, tools/load/ -->
# infra

## Purpose
Workspace config, CI, the Docker image and deployment to the Raspberry Pi through a Cloudflare tunnel.

## Entry points
- `.github/workflows/ci.yml` — typecheck and tests; on `master` builds and pushes the image to GHCR
- `Dockerfile` — image, tagged with the full commit SHA
- Production stack, tunnel config, database path and backups: `stacks/kwadrans/` and `docs/services/kwadrans.md` in the `homelab` repo
- `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json` — workspace scripts and shared TS settings
- `tools/load/rooms.mjs` — load test with bots (`tools/load/README.md`); the limit of 80 rooms comes from it: p95 25 ms, 66 MB on the Pi (39-05)

## Invariants
- A push to `master` builds the image; production changes only when `homelab` pins its SHA. Work on a branch, the user pushes.
- The container is read-only except `/app/data` (SQLite, bind mount) and `/tmp`.
- No new dependencies without the user's consent.

## Decisions
- Locally-managed tunnel created with the CLI; the house is behind CGNAT. Details: `.claude/memory/hosting-setup.md`.
- `TZ` decides when the daily challenge changes (Polish midnight); it is set in the `homelab` stack and was lost once in the move (2026-12-23).
- `@fontsource-variable/geist-mono` removed from the web app (20-04): fonts are files in `apps/web/public/fonts/`.

## Rejected
- Cloudflare Zero Trust tunnel or `TUNNEL_TOKEN` — the user has no Zero Trust.
- Port forwarding — no public IP.

## Pitfalls
- Never run `docker compose` in `~/kwadrans` on the Pi: it starts an old game with an old database and a second tunnel.

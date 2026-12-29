<!-- telos-area: commit 4d9cef0591ab50078b5e6bf1701b2bb724f5a554 · 2026-12-29 · paths: KONCEPT.md, ZASADY-GIER.md, ZASADY.md, DESIGN.md, README.md, .claude/, .agents/, design/przebudowa/, POMYSLY-NA-GRY.md, skills-lock.json -->
# docs

## Purpose
Sources of truth for rules, platform and look, and the agent memory kept in the repo.

## Entry points
- `KONCEPT.md` — platform, game catalogue, `GameDefinition` contract, platform rules
- `ZASADY-GIER.md` — exact rules: table at the top, one section per game
- `ZASADY.md` — §1 before a new game, §2 tests, §3 rule consistency, §4 look, §5 animations and vibration, §6 wiring and acceptance
- `DESIGN.md` — visual style; `README.md` — dev and deploy
- `POMYSLY-NA-GRY.md` — game ideas; a finished one becomes a short „Zrobione” link. `.agents/skills/` and `skills-lock.json` — installed agent skills
- `design/przebudowa/` — interface rebuild (31): audits, `lista.md` (accepted changes), `spis.md` (screen states), `skrypt/` (screenshots and behaviour checks); `zrzuty/` is not in git
- `.claude/memory/` — hosting, Kampus Tour economy, dev-server habit

## Invariants
- On conflict the sources win over `.telos/` and over each other in this order: KONCEPT, ZASADY-GIER, ZASADY, DESIGN (ZASADY wins over DESIGN).
- Platform rules of the daily challenge, streak, duels, table record and tile look live in `KONCEPT.md` §1 and §3; token values in `DESIGN.md` §2 (19).
- A change of rules, constants or UI words updates `ZASADY-GIER.md` (and `ZASADY.md`/`DESIGN.md` for UI) in the same task; `KONCEPT.md` only for the catalogue or platform rules.

## Decisions
- `DESIGN.md` is style G "Ciepłe drewno" (20-14, replaced the mockup folder `design/`, removed): §2 is the only token and radius catalogue, §6 lists exceptions (dense boards, content colours in `games/colors.ts`, off-scale radii, Statki, Kampus 2.5D, wide report) and layouts to keep.
- `ZASADY.md` §4-5 speak of the tray (`StickyBar`), Bricolage Grotesque and Martian Mono; tests read `DESIGN.md` and `ZASADY.md` strings, so a rewrite keeps the tested phrases.
- Phase 21 wrote the result screen, Home order, reward and mini-game tray into KONCEPT §1/§3, DESIGN §3.1/§3.2/§3.5 and ZASADY §4-5; `FORMAT` now lives in `apps/web/src/screens/format.ts` (21-09).
- Phase 22 wrote the main-game header and result layout into DESIGN and ZASADY (22-11).
- Phase files 18-22, the checklists of phases 20 and 22 and the plans of dropped games live in git at `9107dc5`; the screenshots were deleted.
- Audit M1 (phases 01-05) lives in git at `fb0f5d2`; the post-audit digests (audit summary, proposals, games digest, lessons) were archived in git when telos moved to areas.
- Texts of public pages are plain: what you do in the game, no slogans (39-02).

## Rejected
- Game drafts in `plany/` — rules live only in `ZASADY-GIER.md`.

## Pitfalls
- Na ryby is described in `ZASADY-GIER.md` §19 and `KONCEPT.md` §2.6 (a game without a room); its look in `DESIGN.md` §2.
- `design/przebudowa/skrypt/*.mjs` test the built client, so run `pnpm --filter web build` first; two scripts at once need different `PORT0`. Screenshots show only the state after animations.
- Old code maps and drafts can be outdated; the documents win.

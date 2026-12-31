<!-- telos-area: commit 2ea23253fec43c6b8bcbf83f5aaee1366ecd9ec1 · 2026-12-31 · paths: KONCEPT.md, ZASADY-GIER.md, ZASADY.md, DESIGN.md, README.md, PREFERENCJE.md, .claude/, .agents/, design/przebudowa/, POMYSLY-NA-GRY.md, skills-lock.json -->
# docs

## Purpose
Sources of truth for rules, platform and look, and the agent memory kept in the repo.

## Entry points
- `KONCEPT.md` — platform, game catalogue, `GameDefinition` contract, platform rules
- `ZASADY-GIER.md` — exact rules: table at the top, one section per game
- `ZASADY.md` — §1 before a new game, §2 tests, §3 rule consistency, §4 look, §5 animations and vibration, §6 wiring and acceptance
- `DESIGN.md` — visual style; `README.md` — dev and deploy
- `PREFERENCJE.md` — what the owner likes and dislikes, collected after each game
- `POMYSLY-NA-GRY.md` — game ideas; a finished one becomes a link to its rules. `.agents/skills/` and `skills-lock.json` — installed agent skills
- `design/przebudowa/` — interface rebuild (31): audits, `lista.md` (accepted changes), `spis.md` (screen states), `skrypt/` (screenshots and behaviour checks); `zrzuty/` is not in git

## Invariants
- On conflict the sources win over `.telos/` and over each other in this order: KONCEPT, ZASADY-GIER, ZASADY, DESIGN (ZASADY wins over DESIGN).
- Platform rules of the daily challenge, streak, duels, table record and tile look live in `KONCEPT.md` §1 and §3; token values in `DESIGN.md` §2 (19).
- A change of rules, constants or UI words updates `ZASADY-GIER.md` (and `ZASADY.md`/`DESIGN.md` for UI) in the same task; `KONCEPT.md` only for the catalogue or platform rules.

## Decisions
- `DESIGN.md` is style G "Ciepłe drewno" (20-14, replaced the mockup folder `design/`, removed): §2 is the only token and radius catalogue, §6 lists exceptions (dense boards, content colours in `games/colors.ts`, off-scale radii, Statki, Kampus 2.5D, wide report) and layouts to keep.
- `ZASADY.md` §4-5 speak of the tray (`StickyBar`), Bricolage Grotesque and Martian Mono; tests read `DESIGN.md` and `ZASADY.md` strings, so a rewrite keeps the tested phrases.
- Phase 21 wrote the result screen, Home order, reward and mini-game tray into KONCEPT §1/§3, DESIGN §3.1/§3.2/§3.5 and ZASADY §4-5; `FORMAT` now lives in `apps/web/src/screens/format.ts` (21-09).
- Old phase files and plans: git `9107dc5` (18-22), audit M1 `fb0f5d2`.
- `ZASADY-GIER.md` §20 Impreza, §21-30 party games in order of arrival. Paper outside card games is allowed only for Czółko and Tajniacy, because their words are cards from a deck (`DESIGN.md` §3.4a, §3.4b); Bez filtra is a card game (§3.4c).
- Texts of public pages are plain: what you do in the game, no slogans.
- `README.md` lists every game, so a new main game adds a row there too.

## Rejected
- Game drafts in `plany/`; rules live in `ZASADY-GIER.md`.

## Pitfalls
- Na ryby is described in `ZASADY-GIER.md` §19 and `KONCEPT.md` §2.6 (a game without a room); its look in `DESIGN.md` §2.
- `design/przebudowa/skrypt/*.mjs` test the built client, so run `pnpm --filter web build` first; two scripts at once need different `PORT0`. Screenshots show only the state after animations.

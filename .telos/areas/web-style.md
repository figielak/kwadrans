<!-- telos-area: commit 6c883b7db7c66e2d898f5fe4a939327ef3e89edb · 2026-12-29 · paths: apps/web/src/index.css, apps/web/src/a11y.test.ts, apps/web/src/animations.test.ts, apps/web/src/tokens.test.ts, apps/web/src/words.test.ts, apps/web/src/states.test.ts, apps/web/src/hierarchy.test.ts, apps/web/src/descriptions.test.ts, apps/web/src/style-guard.test.ts, apps/web/src/games/colors.ts, apps/web/src/fresh.test.ts, apps/web/src/numbers.test.ts -->
# web-style

## Purpose
Tokens, classes and keyframes in `index.css`, plus tests that enforce `ZASADY.md` §4-5.

## Entry points
- `apps/web/src/index.css` — tokens, `.tile .label .btn .field .tray .glow .paper-card .sheet`, keyframes
- `apps/web/src/style-guard.test.ts` — no fixed colours, off-scale radii, blur or old names outside `index.css` and `games/colors.ts`
- `apps/web/src/tokens.test.ts` (P4-050), `animations.test.ts` (keyframes vs `ZASADY.md` §5), `words.test.ts`, `numbers.test.ts`,
  `a11y.test.ts`, `states.test.ts`, `hierarchy.test.ts`, `fresh.test.ts`, `descriptions.test.ts` in `apps/web/src/`

## Invariants
- The style-guard exception list stays empty (20-13); content colours only in `games/colors.ts` (Na ryby: `RYBY_*`).

## Decisions
- Tokens test (36): a `.btn` never uses `text-bg`; a player action takes `btn-player`.
- Style G (20): browns `bg`/`surface`/`raised`, peach `accent` with `accent-ink`, `warning` for bars, `warning-text` for text.
- Fonts: Bricolage Grotesque for words, Martian Mono for numbers (1-2 px smaller, `tabular-nums`).
- Statki swaps boards with a plain timer (`SWAP_MS`); the `::view-transition-group(statki-*)` rules were removed because the fly-over overlapped the boards (22-06).
- Radii named by role (`--radius-sheet … --radius-oval`); exceptions in `DESIGN.md` §6.
- `record-pop` (`apps/web/src/index.css:1052`, 0.6 s, glow in the player colour) marks a personal reward; it sits in `ZASADY.md` §5 with `VIBRATE.record` (21-05). Since 22 it also rewards the winner of a main game, once, after the reveal.
- (31) curves `--ease-settle|travel|spring`, `.press` for every tappable tile, `.taps`/`.tap` for buttons without a background, hover only for a mouse, `--tray` keeps focus above the tray.
- Chart colours `--color-series-*` validated on `surface` and `bg`.

- Bez filtra (41): `--color-censor`, `.bf-*`.
- Tajniacy (37): `.spy-cover` and `.spy-key` take the card colour from `--spy`.

## Rejected
- Light theme.

## Pitfalls
- Entry keyframes that scale up (`title-pop`, `stone-pop`) reach past the screen; `#root` has `overflow-x: clip`. Not `hidden`: it would break sticky bars (31).
- `cqh` is 0 inside a `container-type: size` element stretched by flex in Chromium; put the container on an inner `absolute inset-0` layer (`.card-table`, 14).
- `.still` (`apps/web/src/index.css:1413`) freezes frame 0; `.still-at` (`:1421`) uses a negative delay for games whose frame 0 is empty.
- A new keyframe or duration must be added to the table in `ZASADY.md` §5, or `animations.test.ts` fails (05-35).
- A semi-transparent background disappears on a grid; use `color-mix` with the field background.
- Martian Mono is wide: numbers need `whitespace-nowrap` and column padding (20-13).

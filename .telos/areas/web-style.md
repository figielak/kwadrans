<!-- telos-area: commit 254610e9c10ee55d4ce4063d5adfcb05f1dc7fdc · 2026-12-22 · paths: apps/web/src/index.css, apps/web/src/a11y.test.ts, apps/web/src/animations.test.ts, apps/web/src/tokens.test.ts, apps/web/src/words.test.ts, apps/web/src/states.test.ts, apps/web/src/hierarchy.test.ts, apps/web/src/descriptions.test.ts, apps/web/src/style-guard.test.ts, apps/web/src/games/colors.ts, apps/web/src/fresh.test.ts, apps/web/src/numbers.test.ts -->
# web-style

## Purpose
Design tokens, classes and keyframes in `index.css`, plus the consistency tests that enforce `ZASADY.md` §4-5.

## Entry points
- `apps/web/src/index.css` — tokens, `.tile .label .btn .field .tray .glow .paper-card .sheet`, keyframes
- `apps/web/src/style-guard.test.ts` — no fixed colours, off-scale radii, blur or old names outside `index.css` and `games/colors.ts`
- `apps/web/src/tokens.test.ts` (P4-050), `animations.test.ts` (keyframes vs `ZASADY.md` §5), `words.test.ts`, `numbers.test.ts`,
  `a11y.test.ts`, `states.test.ts`, `hierarchy.test.ts`, `fresh.test.ts`, `descriptions.test.ts` in `apps/web/src/`

## Invariants
- Dark theme only, colours from tokens, Polish texts without em-dashes, player colour for own actions, touch targets ≥ 48 px.
- The style-guard exception list stays empty (20-13); content colours only in `games/colors.ts`.

## Decisions
- Style G (20): browns `bg`/`surface`/`raised`, peach `accent` with `accent-ink`, `warning` for bars, `warning-text` for text. Old token names were removed, not aliased.
- Local OFL fonts: Bricolage Grotesque for words, Martian Mono for numbers (1-2 px smaller, `tabular-nums`).
- Statki swaps boards with a plain timer (`SWAP_MS`); the `::view-transition-group(statki-*)` rules were removed because the fly-over overlapped the boards (22-06).
- Radii named by role (`--radius-sheet … --radius-oval`); exceptions in `DESIGN.md` §6.
- Tone, not outline; shadows only on paper cards (Licytacja, Memory, Poprawka) and the Kampus 2.5D table (`.kampus-table`, `.kampus-pawn`, `.kampus-halo`).
- `record-pop` (`apps/web/src/index.css:591`, 0.6 s, glow in the player colour) is the only reward keyframe; it sits in `ZASADY.md` §5 with `VIBRATE.record` (21-05). Since 22 it also rewards the winner of a main game, once, after the reveal.
- Chart colours `--color-series-*` validated on `surface` and `bg` (worst CVD ΔE 9.4).

## Rejected
- Light theme.

## Pitfalls
- `cqh` is 0 inside a `container-type: size` element stretched by flex in Chromium; put the container on an inner `absolute inset-0` layer (`.card-table`, 14).
- `.still` (`apps/web/src/index.css:716`) freezes frame 0; `.still-at` (`:724`) uses a negative delay for games whose frame 0 is empty.
- A new keyframe or duration must be added to the table in `ZASADY.md` §5, or `animations.test.ts` fails (05-35).
- A semi-transparent background disappears on a grid; use `color-mix` with the field background.
- Martian Mono is wide: numbers need `whitespace-nowrap` and column padding (20-13).
- `border-transparent` on a child of `divide-*` also hides its divider; colour only the side you need (`border-l-transparent`).

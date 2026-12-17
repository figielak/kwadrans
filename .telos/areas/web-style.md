<!-- telos-area: commit c63fb3e1abfbfd98b57e743183261d2d59a13136 · 2026-11-19 · paths: apps/web/src/index.css, apps/web/src/a11y.test.ts, apps/web/src/animations.test.ts, apps/web/src/tokens.test.ts, apps/web/src/words.test.ts, apps/web/src/states.test.ts, apps/web/src/hierarchy.test.ts, apps/web/src/descriptions.test.ts, apps/web/src/style-guard.test.ts, apps/web/src/games/colors.ts, apps/web/src/fresh.test.ts, apps/web/src/numbers.test.ts -->
# web-style

## Purpose
Design tokens, classes and keyframes in `index.css`, plus the consistency tests that enforce `ZASADY.md` §4-5.

## Entry points
- `apps/web/src/index.css` — tokens, `.tile .label .btn .field .tray .glow .paper-card .sheet`, keyframes
- `apps/web/src/style-guard.test.ts` — no fixed colours, off-scale radii, blur or old names outside `index.css` and `games/colors.ts`
- `apps/web/src/tokens.test.ts` — token roles, player action colour (P4-050)
- `apps/web/src/animations.test.ts` — keyframes match the table in `ZASADY.md` §5 (P4-041)
- `apps/web/src/words.test.ts`, `apps/web/src/numbers.test.ts` — vocabulary roles (P4-047), numbers and labels (P4-049)
- `apps/web/src/a11y.test.ts`, `apps/web/src/states.test.ts`, `apps/web/src/hierarchy.test.ts` — a11y, loading/disconnect states, one filled accent (P4-051..053)
- `apps/web/src/fresh.test.ts`, `apps/web/src/descriptions.test.ts` — no animation on a found state, descriptions match games (P4-046, P4-054)

## Invariants
- Dark theme only, colours from tokens, Polish texts without em-dashes, player colour instead of red for own actions, touch targets at least 48 px.

## Decisions
- Style G "Ciepłe drewno" (phase 20): warm browns `bg` #1a1411, `surface` #261d18, `raised` #33271f; accent is peach #ff9e80 (`accent-ink` text on it); `warning` #ff4d6d for bars and frames, `warning-text` #ff8399 for text and icons. Old names (`surface-raised`, `surface-inset`, `surface-glass`, `accent-hover`, `accent-fg`, `line-hover`, `rounded-inset`) are removed, not aliased.
- Fonts are local variable woff2 files in `apps/web/public/fonts/` (OFL): Bricolage Grotesque speaks, Martian Mono counts (`tabular-nums`, 1-2 px smaller than surrounding text because it is wide).
- Radii are named by role (`--radius-sheet/preview/tile/btn/icon/chip/card/pip/oval`); exceptions listed in `DESIGN.md` §6.
- Layers by tone, not outline; no shadows except paper cards and the Kampus Tour 2.5D table (`.kampus-table`, `.kampus-pawn`, `.kampus-halo`). Actions live in the tray (`.tray` via `StickyBar`); turn glow `.glow` and `.my-turn-frame`.
- Content colours (Simon, Kolor liter, Odcień, Kalambury inks, Kampus Tour groups and corners) live only in `games/colors.ts`; Kampus colours are tested at ≥ 3:1 on their tile.
- `style-guard.test.ts` scans all non-test `.ts/.tsx` for hex/rgb, arbitrary colour values, off-scale radii, blur, old fonts and tokens; its exception list is empty since 20-13 and a test keeps it empty.
- Chart colours are the three `--color-series-*` tokens, validated on `surface` and `bg` (dataviz validator, worst CVD pair ΔE 9.4).
- `DESIGN.md` is a model, not a limit; `ZASADY.md` wins on conflict.

## Rejected
- Light theme.

## Pitfalls
- `.still` (`index.css:441`) pauses animations at their first frame; `.still-at` (`:449`) sets a negative delay through `--still-at` for games whose frame 0 is empty.
- A new keyframe or duration must be added to the table in `ZASADY.md` §5, or `animations.test.ts` fails (05-35).
- A semi-transparent background disappears on a grid; use `color-mix` with the field background.
- Martian Mono is wide: numbers in tables and tiles need `whitespace-nowrap` and column padding, or they wrap or glue to the next column (20-13).
- `border-transparent` on a child of `divide-*` also hides its divider; colour only the side you need (`border-l-transparent`).

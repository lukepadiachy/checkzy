# @checkzy/ui

Design system for Checkzy (v1 canvas, "Components & tokens" board). Presentational only:
no app logic, routing or data access (enforced by dependency-cruiser).

- **Tokens**: light + dark CSS variables (`--ck-*`) mapped into a Tailwind v4 `@theme`
  (`bg-surface`, `text-muted`, `bg-primary-soft`, ...). Dark follows `prefers-color-scheme`;
  `data-theme="light|dark"` on `<html>` forces one. `src/tokens.test.ts` checks every
  text/background pair for WCAG AA in both themes, and that `bg` matches the native
  window/splash colours.
- **Type**: Space Grotesk (display, money) and Inter (body), bundled from fontsource
  (no Google Fonts: the app is offline-first). All sizes are rem so Android's font scale applies.
- **Components**: `Button` (primary, highlight, secondary, tonal, text, destructive), `Chip`,
  `FilterChip`, `Card` (default, hero, callout), `IconTile`, `ListRow` + `RowList`, `Amount`,
  `BottomSheet` (Radix Dialog), `ScreenHeader` (with back affordance), `BackButton`, `ProgressSteps`,
  `PageDots` (onboarding step indicator), `CheckzyMark` (the logo),
  and the icon set (`HomeIcon`, `CartIcon`, ...; Lucide glyphs). Interactive parts have
  visible focus rings and 48 dp touch targets.
- **Brand surface**: `bg-brand` / `text-on-brand` / `bg-brand-deep` for the full-bleed teal of
  01 Welcome (a deep teal in dark mode rather than the bright dark-mode `primary`).
- **Dates**: `formatCycleRange(start, end)` shows a payday cycle as `25 Nov → 24 Dec`.
- **Money**: `formatRand(cents)` is the only Rand formatter: `124050` gives `R1 240.50`,
  `-34260` gives `−R342.60` (U+2212). It takes integer cents, like `Money` in core.

Use it from the app's entry:

```ts
import "@checkzy/ui/fonts";
```

```css
@import "tailwindcss";
@import "@checkzy/ui/styles.css";
```

`BottomSheet` is controlled. The app closes it from the Android back button by registering
it on the back stack (`useBackHandler(open, close)` in `apps/mobile/src/app`).

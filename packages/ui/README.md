# @checkzy/ui

Design system for Checkzy. Brand tokens from the v1 design canvas as CSS
variables (light + dark) mapped into a Tailwind v4 `@theme`, shared components,
and the only Rand formatter in the codebase (`formatRand(cents)` gives `R1 240.50`).

Use it from the app's CSS entry, after Tailwind:

```css
@import "tailwindcss";
@import "@checkzy/ui/styles.css";
```

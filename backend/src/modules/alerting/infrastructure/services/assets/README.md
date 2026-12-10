# Bundled fonts

## Inter-Regular.ttf / Inter-Bold.ttf

**Inter** is the TFO theme's primary font (the app body font, and the face used by
`.tfo-time-cell`). These two static weights (Regular 400, Bold 700 — the weights
the alert-snapshot SVG actually renders) are bundled so the SVG→PNG rasterization
(`snapshotPng.ts`, `@resvg/resvg-js`) produces text in the correct theme font
deterministically in ALL environments — including the production runtime image
(`node:24-alpine`), which ships with **no system fonts**.

Without a bundled font, resvg cannot resolve `font-family="Inter, sans-serif"`
and every `<text>` in the snapshot (title, current value, threshold, axis labels,
footer) renders blank, producing a broken/text-less PNG.

- **Family:** Inter
- **Weights:** 400 (Regular), 700 (Bold)
- **Source:** https://rsms.me/inter/ (via `@expo-google-fonts/inter`, static TTFs)
- **License:** SIL Open Font License 1.1 — free to bundle and redistribute.
  See https://github.com/rsms/inter/blob/master/LICENSE.txt

These files are copied into `dist/` at build time via the `**/*.ttf` asset rule in
`nest-cli.json`, and loaded by path (`__dirname/assets/Inter-*.ttf`) so they
resolve in both dev (ts source) and prod (compiled dist).

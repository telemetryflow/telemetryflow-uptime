// =============================================================================
// Global Chart Color Palette — 100 distinct colors for series rotation.
// Ported verbatim from frontend/src/utils/chartColors.ts (v1).
//
// Used by TfoChart, TfoSparkline, TfoGauge, and any multi-series ECharts
// visualization. Ensures consecutive series are always visually distinct.
//
// Layout: 10 rounds × 10 hue families = 100 colors
//   Round 0: primary shades   (vivid, ~500)
//   Round 1: darker shades    (~600-700)
//   Round 2: lighter shades   (~400)
//   Round 3: very light       (~300)
//   Round 4: deep shades      (~700-800)
//   Round 5: very deep        (~800-900)
//   Round 6: extra light      (~100)
//   Round 7: shifted hues     (adjacent hue families)
//   Round 8: muted midtones   (slightly desaturated)
//   Round 9: soft pastels     (gentle, high-lightness)
// =============================================================================

export const SERIES_COLORS = [
  // ── Round 0: primary (vivid ~500) ────────────────────────────────────────
  '#3b82f6', // blue
  '#22c55e', // green
  '#f59e0b', // amber
  '#ef4444', // red
  '#8b5cf6', // purple
  '#06b6d4', // cyan
  '#f97316', // orange
  '#ec4899', // pink
  '#14b8a6', // teal
  '#6366f1', // indigo

  // ── Round 1: darker shades (~600-700) ────────────────────────────────────
  '#1d4ed8',
  '#16a34a',
  '#d97706',
  '#dc2626',
  '#7c3aed',
  '#0891b2',
  '#ea580c',
  '#db2777',
  '#0d9488',
  '#4f46e5',

  // ── Round 2: lighter shades (~400) ───────────────────────────────────────
  '#60a5fa',
  '#4ade80',
  '#fbbf24',
  '#f87171',
  '#a78bfa',
  '#22d3ee',
  '#fb923c',
  '#f472b6',
  '#2dd4bf',
  '#818cf8',

  // ── Round 3: very light (~300) ───────────────────────────────────────────
  '#93c5fd',
  '#86efac',
  '#fde68a',
  '#fca5a5',
  '#c4b5fd',
  '#67e8f9',
  '#fdba74',
  '#f9a8d4',
  '#5eead4',
  '#a5b4fc',

  // ── Round 4: deep shades (~700-800) ──────────────────────────────────────
  '#1e40af',
  '#15803d',
  '#b45309',
  '#b91c1c',
  '#6d28d9',
  '#0e7490',
  '#c2410c',
  '#be185d',
  '#0f766e',
  '#4338ca',

  // ── Round 5: very deep (~800-900) ────────────────────────────────────────
  '#1e3a8a',
  '#14532d',
  '#92400e',
  '#7f1d1d',
  '#4c1d95',
  '#164e63',
  '#7c2d12',
  '#831843',
  '#134e4a',
  '#312e81',

  // ── Round 6: extra light (~100) ──────────────────────────────────────────
  '#dbeafe',
  '#dcfce7',
  '#fef3c7',
  '#fee2e2',
  '#ede9fe',
  '#cffafe',
  '#ffedd5',
  '#fce7f3',
  '#ccfbf1',
  '#e0e7ff',

  // ── Round 7: adjacent / shifted hue families ─────────────────────────────
  '#0ea5e9',
  '#84cc16',
  '#eab308',
  '#f43f5e',
  '#7c5cfc',
  '#38bdf8',
  '#ff5722',
  '#e879f9',
  '#00c9a7',
  '#5c6bc0',

  // ── Round 8: muted midtones (slightly desaturated) ───────────────────────
  '#4d7cc7',
  '#3da858',
  '#c99016',
  '#cc3333',
  '#8855cc',
  '#1aa8c0',
  '#d86018',
  '#cc3377',
  '#15a090',
  '#5558cc',

  // ── Round 9: soft pastels (gentle, high-lightness) ───────────────────────
  '#b8d4fc',
  '#b8f0c8',
  '#fce0a0',
  '#fcc0c0',
  '#d8c0f8',
  '#b0eaf8',
  '#fcd0a0',
  '#fcc0e0',
  '#b0f0e8',
  '#c8c8f8',
] as const

export type SeriesColor = (typeof SERIES_COLORS)[number]

/** Get a color by index, cycling through the palette. */
export function getSeriesColor(index: number): string {
  return (SERIES_COLORS[index % SERIES_COLORS.length] as string) ?? '#3b82f6'
}

/** Assign rotation colors to raw series data. */
export function withSeriesColors<T extends { name: string; color?: string }>(raw: T[]): T[] {
  if (!raw?.length) return []
  return raw.map((s, i) => ({ ...s, color: SERIES_COLORS[i % SERIES_COLORS.length] }))
}

/** First N colors — useful for small charts that only need a few series. */
export function seriesColors(n: number): string[] {
  return Array.from({ length: n }, (_, i) => SERIES_COLORS[i % SERIES_COLORS.length] as string)
}

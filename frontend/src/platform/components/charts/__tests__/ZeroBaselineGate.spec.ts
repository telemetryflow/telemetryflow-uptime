import { describe, it, expect } from 'vitest'

// Direct unit test of the gate logic mirrored from TfoChart.vue
function hasUsableAxis(axis: unknown): boolean {
  if (Array.isArray(axis)) return axis.length > 0
  return axis != null
}
function needsZeroBaseline(series: unknown, hasCartesianAxis: boolean): boolean {
  if (Array.isArray(series) && series.length > 0) {
    const lineOrBar = (series as any[]).filter((s) => s?.type === 'line' || s?.type === 'bar')
    if (lineOrBar.length === 0) return false
    return lineOrBar.every((s) => !Array.isArray(s.data) || s.data.length === 0)
  }
  return hasCartesianAxis
}

describe('zero-baseline gate (incident: xAxis "0" not found)', () => {
  it('does NOT inject for empty-series option without axes (ResourcesSection loading state)', () => {
    const opt = { series: [] }
    const gate = hasUsableAxis((opt as any).xAxis) || hasUsableAxis((opt as any).yAxis)
    expect(needsZeroBaseline(opt.series, gate)).toBe(false)
  })
  it('does NOT inject for xAxis: [] (empty array)', () => {
    const opt = { series: [], xAxis: [] as unknown[] }
    const gate = hasUsableAxis(opt.xAxis)
    expect(needsZeroBaseline(opt.series, gate)).toBe(false)
  })
  it('injects for empty series WITH a declared axis', () => {
    const opt = { series: [], xAxis: { type: 'time' } }
    expect(needsZeroBaseline(opt.series, hasUsableAxis(opt.xAxis))).toBe(true)
  })
  it('injects when all line series are data-empty on an axis chart', () => {
    const opt = { xAxis: { type: 'time' }, series: [{ type: 'line', data: [] }] }
    expect(needsZeroBaseline(opt.series, hasUsableAxis((opt as any).xAxis))).toBe(true)
  })
  it('never injects into pie-only series', () => {
    const opt = { series: [{ type: 'pie', data: [] }] }
    expect(needsZeroBaseline(opt.series, hasUsableAxis((opt as any).xAxis))).toBe(false)
  })
})

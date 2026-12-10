import { describe, it, expect } from 'vitest'
import { fmtAxisNum, fmtAxisMs, fmtAxisPct, formatStatValue } from './format'

describe('fmtAxisNum — human-readable axis/tooltip values', () => {
  it('abbreviates large values', () => {
    expect(fmtAxisNum(1234)).toBe('1.234K')
    expect(fmtAxisNum(1_500_000)).toBe('1.5M')
    expect(fmtAxisNum(2_300_000_000)).toBe('2.3B')
  })

  it('formats small decimals (<1) with SI prefixes, short not long', () => {
    expect(fmtAxisNum(0.0077)).toBe('7.7m')
    expect(fmtAxisNum(0.12)).toBe('120m')
    expect(fmtAxisNum(0.5)).toBe('500m')
    expect(fmtAxisNum(0.0000234)).toBe('23.4µ')
  })

  it('keeps negatives readable', () => {
    expect(fmtAxisNum(-0.0077)).toBe('-7.7m')
    expect(fmtAxisNum(-1234)).toBe('-1.234K')
  })

  it('zero and integers stay plain', () => {
    expect(fmtAxisNum(0)).toBe('0')
    expect(fmtAxisNum(42)).toBe('42')
  })
})

describe('fmtAxisMs — millisecond axis/tooltip values', () => {
  it('abbreviates large ms', () => {
    expect(fmtAxisMs(2500)).toBe('2.5K')
    expect(fmtAxisMs(1_200_000)).toBe('1.2M')
  })

  it('sub-millisecond uses SI prefixes (never long trailing digits)', () => {
    expect(fmtAxisMs(0.0077)).toBe('7.7m')
    expect(fmtAxisMs(0.5)).toBe('500m')
    expect(fmtAxisMs(0.0000234)).toBe('23.4µ')
  })

  it('whole milliseconds stay plain', () => {
    expect(fmtAxisMs(0)).toBe('0')
    expect(fmtAxisMs(420)).toBe('420')
  })
})

describe('formatStatValue — human-readable KPI stat-card values', () => {
  it('compacts large magnitudes to uppercase K/M/B/T (≤3 decimals)', () => {
    expect(formatStatValue(1500)).toBe('1.5K')
    expect(formatStatValue(45000)).toBe('45K')
    expect(formatStatValue(1_234_567)).toBe('1.235M')
    expect(formatStatValue(2_300_000_000)).toBe('2.3B')
    expect(formatStatValue(1e12)).toBe('1T')
  })

  it('keeps 1..1000 as plain decimals (≤3 decimals, zeros trimmed)', () => {
    expect(formatStatValue(42)).toBe('42')
    expect(formatStatValue(999)).toBe('999')
    expect(formatStatValue(3.14159)).toBe('3.142')
  })

  it('uses SI small prefixes (m/µ/n/p) for sub-unit magnitudes', () => {
    expect(formatStatValue(0.5)).toBe('500m')
    expect(formatStatValue(0.015)).toBe('15m')
    expect(formatStatValue(-0.015)).toBe('-15m')
    expect(formatStatValue(0.00015)).toBe('150µ')
    expect(formatStatValue(0.0000234)).toBe('23.4µ')
    expect(formatStatValue(0.0000000234)).toBe('23.4n')
  })

  it('falls back to scientific only beyond the ladder', () => {
    expect(formatStatValue(1.5e18)).toBe('1.5e18')
    expect(formatStatValue(5e-15)).toBe('5e-15')
  })

  it('never renders blank/NaN — zero, null and non-finite fall back to "0"', () => {
    expect(formatStatValue(0)).toBe('0')
    expect(formatStatValue(NaN)).toBe('0')
    expect(formatStatValue(Infinity)).toBe('0')
    expect(formatStatValue(null as unknown as number)).toBe('0')
  })

  it('parses numeric strings', () => {
    expect(formatStatValue('2500')).toBe('2.5K')
  })
})

describe('fmtAxisPct', () => {
  it('trims decimals', () => {
    expect(fmtAxisPct(1)).toBe('1%')
    expect(fmtAxisPct(1.5)).toBe('1.5%')
    expect(fmtAxisPct(45.25)).toBe('45.3%')
  })
})

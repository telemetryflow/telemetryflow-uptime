import { describe, expect, it } from 'vitest'
import { CARBON_ALIASES, resolveIconAlias } from './icon-aliases'
import carbon from '@iconify-json/carbon/icons.json'
import logos from '@iconify-json/logos/icons.json'

// The icon JSON types are exact-key objects — cast for dynamic lookups.
const carbonIcons = carbon.icons as Record<string, unknown>
const logosIcons = logos.icons as Record<string, unknown>

describe('icon-aliases', () => {
  it('every alias target exists in its collection', () => {
    const missing: string[] = []
    for (const [from, to] of Object.entries(CARBON_ALIASES)) {
      const exists = to.startsWith('logos:')
        ? !!logosIcons[to.slice('logos:'.length)]
        : !!carbonIcons[to]
      if (!exists) missing.push(`${from} → ${to}`)
    }
    expect(missing).toEqual([])
  })

  it('passes unknown names through untouched', () => {
    expect(resolveIconAlias('dashboard')).toBe('dashboard')
    expect(resolveIconAlias('mdi:home')).toBe('mdi:home')
  })

  it('resolves known dead names to verified replacements', () => {
    expect(resolveIconAlias('database')).toBe('data-base')
    expect(resolveIconAlias('impact')).toBe('ai-business-impact-assessment')
    expect(resolveIconAlias('sync')).toBe('renew')
  })

  it('resolves cross-collection brand targets with their prefix', () => {
    expect(resolveIconAlias('logo-docker')).toBe('logos:docker-icon')
  })
})

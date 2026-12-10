/**
 * Tests for Firewall Monitoring — Security Operations console
 * (views/network/firewall/index.vue).
 *
 * The Wave 1 page:
 *  - calls getFirewallOverview() and listFirewallThreats() on mount
 *    (via useFirewallOpsData)
 *  - renders the mandatory 8-card FwmStatPanels KPI row (TfoStatCard)
 *  - renders the threat-type breakdown, top-sources list, and the recent
 *    threats data table
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { createRouter, createMemoryHistory } from 'vue-router'
import { createPinia, setActivePinia } from 'pinia'

// ── Mocks ──────────────────────────────────────────────────────────────────

const mockGetFirewallOverview = vi.fn()
const mockListFirewallThreats = vi.fn()

vi.mock('@/api/firewall-monitoring', () => ({
  getFirewallOverview: (...args: unknown[]) => mockGetFirewallOverview(...args),
  listFirewallThreats: (...args: unknown[]) => mockListFirewallThreats(...args),
}))

// Platform barrel — stub the pieces the ops page composes so the spec is
// independent of their internals.
vi.mock('@/platform', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>()
  return {
    ...actual,
    TfoTopListCard: defineComponent({
      name: 'TfoTopListCard',
      props: ['title', 'icon', 'items', 'loading'],
      template: '<div class="stub-top-list" :data-title="title" :data-count="items?.length ?? 0" />',
    }),
  }
})

// ── Fixtures ───────────────────────────────────────────────────────────────

function makeOverview(overrides = {}) {
  return {
    summary: {
      devices: 6,
      threatsToday: 1284,
      criticalThreats: 37,
      blockedToday: 1102,
      allowedToday: 182,
      unusedRules: 44,
      permissiveRules: 12,
    },
    topThreatTypes: [
      { type: 'vulnerability', count: 421 },
      { type: 'spyware', count: 318 },
    ],
    topSources: [
      { srcIp: '185.220.101.34', count: 312 },
      { srcIp: '45.155.205.211', count: 274 },
    ],
    ...overrides,
  }
}

function makeThreatList(count = 3) {
  return {
    items: Array.from({ length: count }, (_, i) => ({
      timestamp: '2026-07-11T08:00:00Z',
      deviceId: 'fw-1',
      vendor: 'Palo Alto',
      severity: i === 0 ? 'critical' : 'high',
      threatType: 'vulnerability',
      srcIp: '203.0.113.10',
      srcPort: 4444,
      dstIp: '10.0.0.5',
      dstPort: 443,
      protocol: 'tcp',
      application: 'ssl',
      urlCategory: 'malware',
      action: 'block',
      ruleName: 'block-c2',
      threatId: `TID-${i}`,
      threatName: `sig-${i}`,
      mitreTechnique: 'T1190',
      repeatCount: 2,
    })),
    total: count,
  }
}

// ── Global stubs ───────────────────────────────────────────────────────────

const globalStubs = {
  TfoPageHeader: { template: '<div class="stub-page-header"><slot name="actions" /></div>' },
  TfoStatCard: {
    template: '<div class="stub-stat-card" :data-title="title" :data-value="value" />',
    props: ['title', 'label', 'value', 'accent', 'icon', 'valueColor'],
  },
  TfoSectionCard: { template: '<div class="stub-section-card"><slot /></div>', props: ['title', 'subtitle', 'icon', 'accent', 'collapsed'] },
  TfoUsageMeter: { template: '<div class="stub-usage-meter" :data-count="items?.length ?? 0" />', props: ['items'] },
  TfoDataTable: { template: '<div class="stub-data-table" />' },
  TfoEmptyState: { template: '<div class="stub-empty-state" />' },
  TfoButton: { template: '<button><slot /></button>' },
  TfoIcon: true,
}

// ── Router ─────────────────────────────────────────────────────────────────

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/network/firewall', component: { template: '<div />' } },
      { path: '/network/firewall/threats', component: { template: '<div />' } },
      { path: '/network/firewall/rules', component: { template: '<div />' } },
    ],
  })
}

// ── Subject import ─────────────────────────────────────────────────────────

import FirewallPage from '../firewall/index.vue'

function mountPage() {
  const router = makeRouter()
  return mount(FirewallPage, { global: { plugins: [router, createPinia()], stubs: globalStubs } })
}

// ── Tests ──────────────────────────────────────────────────────────────────

describe('Firewall Monitoring — Security Operations page', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    mockGetFirewallOverview.mockResolvedValue(makeOverview())
    mockListFirewallThreats.mockResolvedValue(makeThreatList())
  })

  it('mounts without errors', () => {
    expect(() => mountPage()).not.toThrow()
  })

  it('calls getFirewallOverview and listFirewallThreats on mount', async () => {
    mountPage()
    await flushPromises()
    expect(mockGetFirewallOverview).toHaveBeenCalledOnce()
    expect(mockListFirewallThreats).toHaveBeenCalledOnce()
  })

  it('renders the mandatory 8-card stat row', async () => {
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.findAll('.stub-stat-card')).toHaveLength(8)
  })

  it('renders the top-sources list from the overview', async () => {
    const wrapper = mountPage()
    await flushPromises()
    const topList = wrapper.find('.stub-top-list')
    expect(topList.exists()).toBe(true)
    expect(topList.attributes('data-count')).toBe('2')
  })

  it('renders the recent-threats data table', async () => {
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.find('.stub-data-table').exists()).toBe(true)
  })

  it('handles API error gracefully without crashing', async () => {
    mockGetFirewallOverview.mockRejectedValue(new Error('Server error'))
    mockListFirewallThreats.mockRejectedValue(new Error('Server error'))
    expect(() => mountPage()).not.toThrow()
    await flushPromises()
  })
})

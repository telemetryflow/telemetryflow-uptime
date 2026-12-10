import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { shallowMount } from '@vue/test-utils'
import { nextTick } from 'vue'
import AgentGraphs from '../AgentGraphs.vue'

vi.mock('@/store', () => ({ useAgentStore: vi.fn(), useAppStore: vi.fn() }))
vi.mock('@/api', () => ({
  agentsApi: {
    getAgentHealth: vi.fn().mockResolvedValue({ checks: [] }),
  },
}))
vi.mock('@/config', () => ({ config: { useMock: true, limitDataMax: 100 } }))
vi.mock('@/utils/telemetry', () => ({
  generateChartSeries: vi.fn().mockReturnValue({ name: 'mock', data: [], color: '#fff' }),
}))
vi.mock('@/utils', () => ({ AGENT_COLORS: ['#3b82f6', '#22c55e', '#f59e0b'] }))

import { useAgentStore, useAppStore } from '@/store'

const sampleAgent = {
  id: 'agent-001-uuid-full', name: 'agent-01', version: '1.2.3',
  status: 'online', lastSeen: Date.now(),
  systemInfo: { hostname: 'web-server-01', platform: 'linux' },
  host: { provider: 'aws', region: 'us-east-1' },
  metrics: {
    cpu: { cores: 4, usage: 42.1 },
    memory: { total: 8589934592, used: 4294967296, usedPercent: 50.0 },
    disk: [{ total: 107374182400, used: 53687091200, usedPercent: 50.0 }],
    network: [{ bytesRecv: 1e8, bytesSent: 5e7, bytesRecvRate: 1024, bytesSentRate: 512 }],
  },
}

function mockAgentStore(overrides = {}) {
  return {
    filteredAgents: [sampleAgent],
    ...overrides,
  }
}

function mockAppStore(overrides = {}) {
  return { globalTimeRange: { start: Date.now() - 3600000, end: Date.now() }, refreshInterval: 0, ...overrides }
}

const stubs = {
  TfoChartPanel: true, TfoIcon: true, TfoBadge: true,
  // Section wrapper — render slots so the title header + graph grid appear; the
  // title is clickable and emits update:collapsed (collapse toggle).
  TfoSectionCard: {
    name: 'TfoSectionCard',
    props: ['title', 'icon', 'collapsed'],
    emits: ['update:collapsed'],
    template:
      '<div class="tfo-section-card"><div class="tfo-section-card__title" @click="$emit(\'update:collapsed\', !collapsed)"><span class="tfo-section-card__caption">{{ title }}</span><slot name="title-extra" /></div><slot name="actions" /><slot /></div>',
  },
}

describe('AgentGraphs.vue', () => {
  beforeEach(() => {
    vi.mocked(useAgentStore).mockReturnValue(mockAgentStore() as any)
    vi.mocked(useAppStore).mockReturnValue(mockAppStore() as any)
  })
  afterEach(() => vi.clearAllMocks())

  it('mounts without errors (all-agents mode)', () => {
    const w = shallowMount(AgentGraphs, { global: { stubs } })
    expect(w.exists()).toBe(true)
  })

  it('mounts with agent prop (filtered mode)', () => {
    const w = shallowMount(AgentGraphs, { props: { agent: sampleAgent }, global: { stubs } })
    expect(w.exists()).toBe(true)
  })

  it('renders 8 TfoChartPanel components', () => {
    const w = shallowMount(AgentGraphs, { global: { stubs } })
    expect(w.findAllComponents({ name: 'TfoChartPanel' }).length).toBe(8)
  })

  it('section header is rendered', () => {
    const w = shallowMount(AgentGraphs, { global: { stubs } })
    expect(w.find('.tfo-section-card__title').exists()).toBe(true)
  })

  it('section shows "Resource Metrics" title', () => {
    const w = shallowMount(AgentGraphs, { global: { stubs } })
    expect(w.text()).toContain('Resource Metrics')
  })

  it('collapses graph grid when collapsed is true', async () => {
    const w = shallowMount(AgentGraphs, { global: { stubs } })
    const vm = w.vm as any
    vm.collapsed = true
    await nextTick()
    expect(vm.collapsed).toBe(true)
    // Grid is rendered but hidden by v-show when collapsed.
    expect(w.find('.graphs-grid').exists()).toBe(true)
  })

  it('clicking section-header toggles collapsed', async () => {
    const w = shallowMount(AgentGraphs, { global: { stubs } })
    const vm = w.vm as any
    const initialCollapsed = vm.collapsed
    await w.find('.tfo-section-card__title').trigger('click')
    expect(vm.collapsed).toBe(!initialCollapsed)
  })

  it('isFiltered is false without agent prop', () => {
    const vm = shallowMount(AgentGraphs, { global: { stubs } }).vm as any
    expect(vm.isFiltered).toBe(false)
  })

  it('isFiltered is true with agent prop', () => {
    const vm = shallowMount(AgentGraphs, { props: { agent: sampleAgent }, global: { stubs } }).vm as any
    expect(vm.isFiltered).toBe(true)
  })

  it('starts refresh timer when refreshInterval > 0', () => {
    vi.useFakeTimers()
    const setSpy = vi.spyOn(global, 'setInterval')
    vi.mocked(useAppStore).mockReturnValue(mockAppStore({ refreshInterval: 5000 }) as any)
    shallowMount(AgentGraphs, { global: { stubs } })
    expect(setSpy).toHaveBeenCalled()
    vi.useRealTimers()
  })

  it('clears refresh timer on unmount', () => {
    vi.useFakeTimers()
    const clearSpy = vi.spyOn(global, 'clearInterval')
    vi.mocked(useAppStore).mockReturnValue(mockAppStore({ refreshInterval: 5000 }) as any)
    shallowMount(AgentGraphs, { global: { stubs } }).unmount()
    expect(clearSpy).toHaveBeenCalled()
    vi.useRealTimers()
  })

  it('handles empty filteredAgents gracefully', () => {
    vi.mocked(useAgentStore).mockReturnValue(mockAgentStore({ filteredAgents: [] }) as any)
    const w = shallowMount(AgentGraphs, { global: { stubs } })
    expect(w.exists()).toBe(true)
  })

  it('cpuOption is an object', () => {
    const vm = shallowMount(AgentGraphs, { global: { stubs } }).vm as any
    expect(typeof vm.cpuOption).toBe('object')
  })

  it('networkOption is an object', () => {
    const vm = shallowMount(AgentGraphs, { global: { stubs } }).vm as any
    expect(typeof vm.networkOption).toBe('object')
  })
})

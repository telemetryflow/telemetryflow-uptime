import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { shallowMount } from '@vue/test-utils'
import { nextTick } from 'vue'
import AgentIndexView from '../index.vue'

const mockPush = vi.fn()
vi.mock('vue-router', () => ({ useRouter: () => ({ push: mockPush }) }))
vi.mock('@/store', () => ({ useAgentStore: vi.fn(), useAppStore: vi.fn() }))
vi.mock('@/config', () => ({
  config: { useMock: true, limitDataMax: 100 },
  brandDefaults: { companyName: 'TelemetryFlow' },
}))
vi.mock('@/utils/export', () => ({
  exportToCSV: vi.fn(), exportToJSON: vi.fn(), getExportFilename: vi.fn().mockReturnValue('test'),
}))
vi.mock('@/composables/useStatPanelsFromRegistry', () => ({
  useStatPanelsFromRegistry: vi.fn().mockReturnValue([
    { title: 'Total', value: 10, icon: 'carbon:bot', color: 'primary', size: 'default' },
    { title: 'Online', value: 8, icon: 'carbon:bot', color: 'success', size: 'default' },
    { title: 'Warning', value: 1, icon: 'carbon:bot', color: 'warning', size: 'default' },
    { title: 'Offline', value: 1, icon: 'carbon:bot', color: 'error', size: 'default' },
  ]),
}))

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
    network: [{ bytesRecv: 1e8, bytesSent: 5e7 }],
  },
}

function mockAgentStore(overrides = {}) {
  return {
    loading: false, agents: [sampleAgent], filteredAgents: [sampleAgent],
    agentCount: 1, filteredAgentCount: 1, onlineAgents: 1, offlineAgents: 0, warningAgents: 0,
    filteredOnlineAgents: 1, filteredOfflineAgents: 0, filteredWarningAgents: 0,
    filteredAvgCPUUsage: 42.1, filteredAvgMemoryUsage: 50.0, filteredTotalCPU: 4, filteredTotalMemory: 8589934592,
    providers: ['aws'], regions: ['us-east-1'], availableStatuses: ['online', 'offline', 'warning'],
    availableOS: ['linux'], availableTags: ['production'], instanceTypes: ['t3.medium'], vmNames: ['web-server-01'],
    selectedProvider: [], selectedRegion: [], selectedStatus: [], selectedOS: [],
    selectedTag: [], selectedInstanceType: [], selectedRole: [], selectedVMFilter: [],
    setProvider: vi.fn(), setRegion: vi.fn(), setStatus: vi.fn(), setOS: vi.fn(),
    setTag: vi.fn(), setInstanceType: vi.fn(), setRole: vi.fn(), setVMFilter: vi.fn(),
    fetchAgents: vi.fn(), refreshData: vi.fn(), resetAllFilters: vi.fn(),
    ...overrides,
  }
}

function mockAppStore(overrides = {}) {
  return { globalTimeRange: { start: Date.now() - 3600000, end: Date.now() }, refreshInterval: 0, ...overrides }
}

const stubs = {
  TfoPageHeader: true, TfoDataTable: true, TfoStatCard: true, TfoEmptyState: true,
  TfoSpinner: true, TfoBadge: true, TfoIcon: true, TfoChartPanel: true,
  TfoFilterSection: true, TfoTableActions: true, TfoCard: true,
  AgentDetailsPanel: true, AgentGraphs: true, AgentTopConsumers: true,
  TagBadge: true,
  NButton: true, NSelect: true, NInput: true, NButtonGroup: true, NTag: true,
}

describe('agent/index.vue', () => {
  beforeEach(() => {
    vi.mocked(useAgentStore).mockReturnValue(mockAgentStore() as any)
    vi.mocked(useAppStore).mockReturnValue(mockAppStore() as any)
    mockPush.mockClear()
  })
  afterEach(() => vi.clearAllMocks())

  it('mounts without errors', () => {
    expect(shallowMount(AgentIndexView, { global: { stubs } }).exists()).toBe(true)
  })

  it('renders TfoPageHeader', () => {
    expect(shallowMount(AgentIndexView, { global: { stubs } }).findComponent({ name: 'TfoPageHeader' }).exists()).toBe(true)
  })

  it('calls fetchAgents on mount', () => {
    const store = mockAgentStore()
    vi.mocked(useAgentStore).mockReturnValue(store as any)
    shallowMount(AgentIndexView, { global: { stubs } })
    expect(store.fetchAgents).toHaveBeenCalled()
  })

  it('renders TfoStatCard components from registry', () => {
    const w = shallowMount(AgentIndexView, { global: { stubs } })
    expect(w.findAllComponents({ name: 'TfoStatCard' }).length).toBeGreaterThanOrEqual(4)
  })

  it('renders TfoFilterSection', () => {
    expect(shallowMount(AgentIndexView, { global: { stubs } }).findComponent({ name: 'TfoFilterSection' }).exists()).toBe(true)
  })

  it('renders AgentTopConsumers', () => {
    expect(shallowMount(AgentIndexView, { global: { stubs } }).findComponent({ name: 'AgentTopConsumers' }).exists()).toBe(true)
  })

  it('renders AgentGraphs', () => {
    expect(shallowMount(AgentIndexView, { global: { stubs } }).findComponent({ name: 'AgentGraphs' }).exists()).toBe(true)
  })

  it('renders TfoDataTable', () => {
    expect(shallowMount(AgentIndexView, { global: { stubs } }).findComponent({ name: 'TfoDataTable' }).exists()).toBe(true)
  })

  it('renders AgentDetailsPanel', () => {
    expect(shallowMount(AgentIndexView, { global: { stubs } }).findComponent({ name: 'AgentDetailsPanel' }).exists()).toBe(true)
  })

  it('viewAgentDetail sets selectedAgent and shows panel', async () => {
    const w = shallowMount(AgentIndexView, { global: { stubs } })
    const vm = w.vm as any
    vm.viewAgentDetail(sampleAgent)
    await nextTick()
    expect(vm.selectedAgent).toEqual(sampleAgent)
    expect(vm.showDetailPanel).toBe(true)
  })

  it('handleRowClick delegates to viewAgentDetail', async () => {
    const w = shallowMount(AgentIndexView, { global: { stubs } })
    const vm = w.vm as any
    vm.handleRowClick(sampleAgent)
    await nextTick()
    expect(vm.showDetailPanel).toBe(true)
  })

  it('filteredAgents filters by search query', async () => {
    const w = shallowMount(AgentIndexView, { global: { stubs } })
    const vm = w.vm as any
    vm.searchQuery = 'agent-01'
    await nextTick()
    expect(vm.filteredAgents.length).toBeGreaterThanOrEqual(1)
  })

  it('search with no match returns empty array', async () => {
    const w = shallowMount(AgentIndexView, { global: { stubs } })
    const vm = w.vm as any
    vm.searchQuery = 'zzz-no-agent'
    await nextTick()
    expect(vm.filteredAgents.length).toBe(0)
  })

  // NOTE: export is handled by TfoDataTable's built-in `exportable` prop
  // (see index.vue `<TfoDataTable exportable export-filename="agent-monitoring">`),
  // not by component-level handleExportCSV/handleExportJSON methods (removed in the
  // Agent monitoring refactor). The obsolete tests for those methods were dropped.

  it('resetFilters calls agentStore.resetAllFilters', () => {
    const store = mockAgentStore()
    vi.mocked(useAgentStore).mockReturnValue(store as any)
    ;(shallowMount(AgentIndexView, { global: { stubs } }).vm as any).resetFilters()
    expect(store.resetAllFilters).toHaveBeenCalled()
  })

  it('appliedFilterLabels includes provider when selected', () => {
    const store = mockAgentStore({ selectedProvider: ['aws'] })
    vi.mocked(useAgentStore).mockReturnValue(store as any)
    const vm = shallowMount(AgentIndexView, { global: { stubs } }).vm as any
    expect(vm.appliedFilterLabels.some((l: string) => l.includes('AWS'))).toBe(true)
  })

  it('handleViewLogs pushes Logs route with TFQL query', async () => {
    const w = shallowMount(AgentIndexView, { global: { stubs } })
    const vm = w.vm as any
    vm.selectedAgent = sampleAgent
    vm.showDetailPanel = true
    vm.handleViewLogs()
    await nextTick()
    expect(mockPush).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Logs',
        query: expect.objectContaining({ q: expect.stringContaining('resource.service.name:') }),
      }),
    )
  })

  it('clears refresh timer on unmount', () => {
    vi.useFakeTimers()
    const spy = vi.spyOn(global, 'clearInterval')
    vi.mocked(useAppStore).mockReturnValue(mockAppStore({ refreshInterval: 5000 }) as any)
    shallowMount(AgentIndexView, { global: { stubs } }).unmount()
    expect(spy).toHaveBeenCalled()
    vi.useRealTimers()
  })
})

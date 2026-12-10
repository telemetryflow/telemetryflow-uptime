import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { shallowMount } from '@vue/test-utils'
import { nextTick } from 'vue'
import OverviewView from '../overview.vue'

const mockPush = vi.fn()
vi.mock('vue-router', () => ({ useRouter: () => ({ push: mockPush }) }))
vi.mock('@/store', () => ({ useInfraStore: vi.fn(), useAgentStore: vi.fn(), useAppStore: vi.fn() }))
vi.mock('@/config', () => ({ config: { useMock: true }, brandDefaults: { companyName: 'TelemetryFlow' } }))
vi.mock('@/composables/useStatPanelsFromRegistry', () => ({
  useStatPanelsFromRegistry: vi.fn().mockReturnValue([
    { title: 'Total VMs', value: 10, icon: 'carbon:virtual-machine', color: 'primary' },
    { title: 'Online Agents', value: 5, icon: 'carbon:bot', color: 'success' },
    { title: 'CPU Usage', value: 45, icon: 'carbon:chip', color: 'warning' },
    { title: 'Memory Usage', value: 60, icon: 'ph:memory-fill', color: 'error' },
  ]),
}))
vi.mock('@/utils', () => ({ getTimeRangeTitleSuffix: vi.fn().mockReturnValue('(1h)') }))

import { useInfraStore, useAgentStore, useAppStore } from '@/store'

const sampleVM = {
  id: 'vm-001', name: 'srv-01', status: 'running', provider: 'aws', region: 'us-east-1',
  instanceType: 't3.medium', privateIp: '10.0.0.1', publicIp: null,
  cpu: { cores: 4, usage: 70 },
  memory: { total: 8e9, used: 4e9, usedPercent: 50 },
  disk: { total: 1e11, used: 5e10, usedPercent: 50 },
  network: { bytesIn: 5e8, bytesOut: 2e8 },
  k8s: null,
}

const sampleAgent = {
  id: 'agent-001', name: 'agent-01', version: '1.0', status: 'online',
  lastSeen: new Date().toISOString(),
  systemInfo: { hostname: 'srv-01', platform: 'linux' },
  host: { provider: 'aws', region: 'us-east-1' },
  metrics: { cpu: { cores: 2, usage: 30 }, memory: { total: 4e9, used: 2e9, usedPercent: 50 }, disk: [], network: [] },
}

function mockInfraStore(overrides = {}) {
  return {
    loading: false, virtualMachines: [sampleVM], filteredVMs: [sampleVM],
    metrics: { runningVMs: 5, stoppedVMs: 1, totalCPU: 20, totalMemory: 64e9, usedMemory: 32e9, totalDisk: 1e12, usedDisk: 5e11, usedCPU: 10, networkIn: 5e8, networkOut: 2e8 },
    providers: ['aws'], regions: ['us-east-1'], instanceTypes: ['t3.medium'],
    availableStatuses: ['running', 'stopped'], vmNames: ['srv-01'],
    selectedProvider: [], selectedRegion: [], selectedInstanceType: [],
    selectedStatus: [], selectedRole: [], selectedVMFilter: [],
    setProvider: vi.fn(), setRegion: vi.fn(), setInstanceType: vi.fn(),
    setStatus: vi.fn(), setRole: vi.fn(), setVMFilter: vi.fn(),
    fetchVirtualMachines: vi.fn(), refreshData: vi.fn().mockResolvedValue(undefined), resetAllFilters: vi.fn(),
    ...overrides,
  }
}

function mockAgentStore(overrides = {}) {
  return {
    loading: false, agents: [sampleAgent], filteredAgents: [sampleAgent],
    agentCount: 1, filteredAgentCount: 1, onlineAgents: 1, offlineAgents: 0, warningAgents: 0,
    providers: ['aws'], regions: ['us-east-1'], availableStatuses: ['online'],
    availableOS: ['linux'], availableTags: [], instanceTypes: [], vmNames: [],
    selectedProvider: [], selectedRegion: [], selectedStatus: [], selectedOS: [],
    selectedTag: [], selectedInstanceType: [], selectedRole: [], selectedVMFilter: [],
    setProvider: vi.fn(), setRegion: vi.fn(), setStatus: vi.fn(), setOS: vi.fn(),
    setTag: vi.fn(), setInstanceType: vi.fn(), setRole: vi.fn(), setVMFilter: vi.fn(),
    fetchAgents: vi.fn(), refreshData: vi.fn().mockResolvedValue(undefined), resetAllFilters: vi.fn(),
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
  StatPanel: true,
  AgentSection: true, InfraSection: true, ResourcesSection: true,
  AnalyticsSection: true, LatestAgentsSection: true,
  NButton: true, NSelect: true, NInput: true, NButtonGroup: true, NTag: true,
}

describe('overview.vue', () => {
  beforeEach(() => {
    vi.mocked(useInfraStore).mockReturnValue(mockInfraStore() as any)
    vi.mocked(useAgentStore).mockReturnValue(mockAgentStore() as any)
    vi.mocked(useAppStore).mockReturnValue(mockAppStore() as any)
    mockPush.mockClear()
  })
  afterEach(() => vi.clearAllMocks())

  it('mounts without errors', () => {
    expect(shallowMount(OverviewView, { global: { stubs } }).exists()).toBe(true)
  })

  it('renders TfoPageHeader', () => {
    expect(shallowMount(OverviewView, { global: { stubs } }).findComponent({ name: 'TfoPageHeader' }).exists()).toBe(true)
  })

  it('renders StatPanel cards from registry', () => {
    const w = shallowMount(OverviewView, { global: { stubs } })
    expect(w.findAllComponents({ name: 'TfoStatCard' }).length).toBeGreaterThanOrEqual(4)
  })

  it('renders AgentSection', () => {
    expect(shallowMount(OverviewView, { global: { stubs } }).findComponent({ name: 'AgentSection' }).exists()).toBe(true)
  })

  it('renders InfraSection', () => {
    expect(shallowMount(OverviewView, { global: { stubs } }).findComponent({ name: 'InfraSection' }).exists()).toBe(true)
  })

  it('renders ResourcesSection', () => {
    expect(shallowMount(OverviewView, { global: { stubs } }).findComponent({ name: 'ResourcesSection' }).exists()).toBe(true)
  })

  it('renders AnalyticsSection', () => {
    expect(shallowMount(OverviewView, { global: { stubs } }).findComponent({ name: 'AnalyticsSection' }).exists()).toBe(true)
  })

  it('renders LatestAgentsSection', () => {
    expect(shallowMount(OverviewView, { global: { stubs } }).findComponent({ name: 'LatestAgentsSection' }).exists()).toBe(true)
  })

  it('calls fetchVirtualMachines on mount', () => {
    const store = mockInfraStore()
    vi.mocked(useInfraStore).mockReturnValue(store as any)
    shallowMount(OverviewView, { global: { stubs } })
    expect(store.fetchVirtualMachines).toHaveBeenCalled()
  })

  it('calls fetchAgents on mount', () => {
    const store = mockAgentStore()
    vi.mocked(useAgentStore).mockReturnValue(store as any)
    shallowMount(OverviewView, { global: { stubs } })
    expect(store.fetchAgents).toHaveBeenCalled()
  })

  it('cpuUtilization is 0 when totalCPU is 0', () => {
    const store = mockInfraStore()
    store.metrics.totalCPU = 0
    vi.mocked(useInfraStore).mockReturnValue(store as any)
    const vm = shallowMount(OverviewView, { global: { stubs } }).vm as any
    expect(vm.cpuUtilization).toBe(0)
  })

  it('cpuUtilization computed correctly', () => {
    const vm = shallowMount(OverviewView, { global: { stubs } }).vm as any
    expect(vm.cpuUtilization).toBe(50)
  })

  it('memoryUtilization computed correctly', () => {
    const vm = shallowMount(OverviewView, { global: { stubs } }).vm as any
    expect(vm.memoryUtilization).toBe(50)
  })

  it('navigateToResource pushes correct route', () => {
    const vm = shallowMount(OverviewView, { global: { stubs } }).vm as any
    vm.navigateToResource('cpu')
    expect(mockPush).toHaveBeenCalledWith('/monitoring/infra/cpu')
  })

  it('navigateToAgent pushes agent route', () => {
    const vm = shallowMount(OverviewView, { global: { stubs } }).vm as any
    vm.navigateToAgent()
    expect(mockPush).toHaveBeenCalledWith('/monitoring/agent')
  })

  it('topCPUConsumers sorted by cpu.usage descending', () => {
    const highVM = { ...sampleVM, id: 'vm-high', cpu: { cores: 4, usage: 95 } }
    vi.mocked(useInfraStore).mockReturnValue(mockInfraStore({ filteredVMs: [sampleVM, highVM] }) as any)
    const vm = shallowMount(OverviewView, { global: { stubs } }).vm as any
    expect(vm.topCPUConsumers[0].cpu.usage).toBe(95)
  })

  it('latestAgents sorted by lastSeen descending', () => {
    const oldAgent = { ...sampleAgent, id: 'agent-old', lastSeen: new Date(Date.now() - 7200000).toISOString() }
    vi.mocked(useAgentStore).mockReturnValue(mockAgentStore({ filteredAgents: [oldAgent, sampleAgent] }) as any)
    const vm = shallowMount(OverviewView, { global: { stubs } }).vm as any
    expect(vm.latestAgents[0].id).toBe('agent-001')
  })

  it('clears refresh timer on unmount', () => {
    vi.useFakeTimers()
    const spy = vi.spyOn(global, 'clearInterval')
    vi.mocked(useAppStore).mockReturnValue(mockAppStore({ refreshInterval: 5000 }) as any)
    shallowMount(OverviewView, { global: { stubs } }).unmount()
    expect(spy).toHaveBeenCalled()
    vi.useRealTimers()
  })

  // NOTE: the Overview page intentionally no longer exposes a "reset all filters"
  // affordance (its InfraVmFilterSection only emits apply/refresh; per-metric reset
  // moved into useInfraMetricData on the cpu/ram/… pages). The former
  // `resetFilters → infraStore.resetAllFilters` test was removed with that feature.
})

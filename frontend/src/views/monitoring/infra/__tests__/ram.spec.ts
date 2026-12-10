import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { shallowMount } from '@vue/test-utils'
import { nextTick } from 'vue'
import RamView from '../ram.vue'

vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/store', () => ({ useInfraStore: vi.fn(), useAppStore: vi.fn() }))
vi.mock('@/config', () => ({ config: { useMock: true }, brandDefaults: { companyName: 'TelemetryFlow' } }))
vi.mock('@/utils/export', () => ({
  exportToCSV: vi.fn(), exportToJSON: vi.fn(), getExportFilename: vi.fn().mockReturnValue('test'),
}))

import { defineComponent } from 'vue'
import { useInfraStore, useAppStore } from '@/store'
import { exportToCSV, exportToJSON } from '@/utils/export'
import { useInfraMetricData } from '../useInfraMetricData'

// Search / export / reset logic lives in the shared useInfraMetricData
// composable (delegated by the view to TfoDataTable + InfraVmFilterSection),
// so exercise it through a lightweight host.
function mountComposable() {
  let api: any
  const Host = defineComponent({
    setup() {
      api = useInfraMetricData({ exportSlug: 'test', statCards: () => [] })
      return () => null
    },
  })
  shallowMount(Host)
  return api
}

const sampleVM = {
  id: 'vm-001', name: 'mem-server', status: 'running', provider: 'aws', region: 'us-east-1',
  instanceType: 't3.medium', privateIp: '10.0.0.1', publicIp: null,
  cpu: { cores: 4, usage: 20 },
  memory: { total: 8589934592, used: 6442450944, usedPercent: 75.0 },
  disk: { total: 1e11, used: 5e10, usedPercent: 50 },
  network: { bytesIn: 1e8, bytesOut: 5e7 },
  k8s: null,
}

function mockInfraStore(overrides = {}) {
  return {
    loading: false, virtualMachines: [sampleVM], filteredVMs: [sampleVM],
    metrics: { runningVMs: 3, stoppedVMs: 1, totalCPU: 16, totalMemory: 128e9, usedMemory: 64e9, totalDisk: 1e12, usedDisk: 5e11, usedCPU: 8, networkIn: 0, networkOut: 0 },
    providers: ['aws'], regions: ['us-east-1'], instanceTypes: ['t3.medium'],
    availableStatuses: ['running', 'stopped'], vmNames: ['mem-server'],
    selectedProvider: [], selectedRegion: [], selectedInstanceType: [],
    selectedStatus: [], selectedRole: [], selectedVMFilter: [],
    setProvider: vi.fn(), setRegion: vi.fn(), setInstanceType: vi.fn(),
    setStatus: vi.fn(), setRole: vi.fn(), setVMFilter: vi.fn(),
    fetchVirtualMachines: vi.fn(), refreshData: vi.fn().mockResolvedValue(undefined), resetAllFilters: vi.fn(),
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
  StatPanel: true, InfraVMDetailsPanel: true, VMRamGraphs: true,
  NButton: true, NSelect: true, NInput: true, NButtonGroup: true, NTag: true, TagBadge: true,
}

describe('ram.vue', () => {
  beforeEach(() => {
    vi.mocked(useInfraStore).mockReturnValue(mockInfraStore() as any)
    vi.mocked(useAppStore).mockReturnValue(mockAppStore() as any)
  })
  afterEach(() => vi.clearAllMocks())

  it('mounts without errors', () => {
    expect(shallowMount(RamView, { global: { stubs } }).exists()).toBe(true)
  })

  it('renders TfoPageHeader with Memory title', () => {
    const w = shallowMount(RamView, { global: { stubs } })
    const h = w.findComponent({ name: 'TfoPageHeader' })
    expect(h.exists()).toBe(true)
    expect(h.attributes('title')).toContain('Memory')
  })

  it('calls fetchVirtualMachines on mount', () => {
    const store = mockInfraStore()
    vi.mocked(useInfraStore).mockReturnValue(store as any)
    shallowMount(RamView, { global: { stubs } })
    expect(store.fetchVirtualMachines).toHaveBeenCalled()
  })

  it('renders TfoDataTable', () => {
    expect(shallowMount(RamView, { global: { stubs } }).findComponent({ name: 'TfoDataTable' }).exists()).toBe(true)
  })

  it('passes loading to TfoDataTable', () => {
    vi.mocked(useInfraStore).mockReturnValue(mockInfraStore({ loading: true }) as any)
    const w = shallowMount(RamView, { global: { stubs } })
    expect(w.findComponent({ name: 'TfoDataTable' }).props('loading')).toBe(true)
  })

  it('renders VMRamGraphs', () => {
    expect(shallowMount(RamView, { global: { stubs } }).findComponent({ name: 'RAMGraphs' }).exists()).toBe(true)
  })

  it('renders InfraVMDetailsPanel', () => {
    expect(shallowMount(RamView, { global: { stubs } }).findComponent({ name: 'InfraVMDetailsPanel' }).exists()).toBe(true)
  })

  it('renders InfraVmFilterSection', () => {
    expect(shallowMount(RamView, { global: { stubs } }).findComponent({ name: 'InfraVmFilterSection' }).exists()).toBe(true)
  })

  it('renders StatPanel components for memory metrics', () => {
    const w = shallowMount(RamView, { global: { stubs } })
    expect(w.findAllComponents({ name: 'TfoStatCard' }).length).toBeGreaterThanOrEqual(4)
  })

  it('handleRowClick shows detail panel', async () => {
    const w = shallowMount(RamView, { global: { stubs } })
    const vm = w.vm as any
    vm.handleRowClick(sampleVM)
    await nextTick()
    expect(vm.showDetailPanel).toBe(true)
    expect(vm.detailVM).toEqual(sampleVM)
  })

  it('search query filters by VM name', async () => {
    const w = shallowMount(RamView, { global: { stubs } })
    const vm = w.vm as any
    vm.searchQuery = 'mem-server'
    await nextTick()
    expect(vm.filteredData.length).toBeGreaterThanOrEqual(1)
  })

  it('search with no match returns empty', async () => {
    const api = mountComposable()
    api.searchQuery.value = 'nonexistent-zzz'
    await nextTick()
    expect(api.filteredData.value.length).toBe(0)
  })

  it('avgMemoryUsage computed from running VMs', () => {
    // avg memory usage surfaces as the avgMemoryUsage stat card (index 5)
    const w = shallowMount(RamView, { global: { stubs } })
    const avgCard = (w.vm as any).statCards[5]
    expect(parseFloat(avgCard.value)).toBeCloseTo(75.0)
  })

  it('highMemoryVMs counts VMs with usedPercent > 80', () => {
    const highVM = { ...sampleVM, id: 'vm-high', memory: { ...sampleVM.memory, usedPercent: 90 } }
    vi.mocked(useInfraStore).mockReturnValue(mockInfraStore({ filteredVMs: [sampleVM, highVM] }) as any)
    const w = shallowMount(RamView, { global: { stubs } })
    // highMemoryVms count surfaces as stat card index 6
    expect((w.vm as any).statCards[6].value).toBe(1)
  })

  it('memoryUtilization is 0 when totalMemory is 0', () => {
    const store = mockInfraStore()
    store.metrics.totalMemory = 0
    vi.mocked(useInfraStore).mockReturnValue(store as any)
    const w = shallowMount(RamView, { global: { stubs } })
    // memoryUtilization surfaces as stat card index 4
    expect(parseFloat((w.vm as any).statCards[4].value)).toBe(0)
  })

  it('handleExportCSV calls exportToCSV', () => {
    const api = mountComposable()
    api.handleExportCSV()
    expect(exportToCSV).toHaveBeenCalled()
  })

  it('handleExportJSON calls exportToJSON', () => {
    const api = mountComposable()
    api.handleExportJSON()
    expect(exportToJSON).toHaveBeenCalled()
  })

  it('resetFilters calls store.resetAllFilters', () => {
    const store = mockInfraStore()
    vi.mocked(useInfraStore).mockReturnValue(store as any)
    const api = mountComposable()
    api.resetFilters()
    expect(store.resetAllFilters).toHaveBeenCalled()
  })

  it('clears refresh timer on unmount', () => {
    vi.useFakeTimers()
    const clearSpy = vi.spyOn(global, 'clearInterval')
    vi.mocked(useAppStore).mockReturnValue(mockAppStore({ refreshInterval: 5000 }) as any)
    const w = shallowMount(RamView, { global: { stubs } })
    w.unmount()
    expect(clearSpy).toHaveBeenCalled()
    vi.useRealTimers()
  })
})

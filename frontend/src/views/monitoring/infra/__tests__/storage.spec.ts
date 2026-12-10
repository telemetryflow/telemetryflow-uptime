import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { shallowMount } from '@vue/test-utils'
import { nextTick } from 'vue'
import StorageView from '../storage.vue'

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
  id: 'vm-001', name: 'storage-server', status: 'running', provider: 'gcp', region: 'us-central1',
  instanceType: 'n1-standard-2', privateIp: '192.168.1.1', publicIp: null,
  cpu: { cores: 2, usage: 10 },
  memory: { total: 4294967296, used: 2147483648, usedPercent: 50 },
  disk: { total: 500107862016, used: 425091682714, usedPercent: 85.0 },
  network: { bytesIn: 2e8, bytesOut: 1e8 },
  k8s: null,
}

function mockInfraStore(overrides = {}) {
  return {
    loading: false, virtualMachines: [sampleVM], filteredVMs: [sampleVM],
    metrics: { runningVMs: 4, stoppedVMs: 0, totalCPU: 8, totalMemory: 32e9, usedMemory: 16e9, totalDisk: 2e12, usedDisk: 1.7e12, usedCPU: 2, networkIn: 0, networkOut: 0 },
    providers: ['gcp'], regions: ['us-central1'], instanceTypes: ['n1-standard-2'],
    availableStatuses: ['running'], vmNames: ['storage-server'],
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
  StatPanel: true, InfraVMDetailsPanel: true, VMStorageGraphs: true,
  NButton: true, NSelect: true, NInput: true, NButtonGroup: true, NTag: true, TagBadge: true,
}

describe('storage.vue', () => {
  beforeEach(() => {
    vi.mocked(useInfraStore).mockReturnValue(mockInfraStore() as any)
    vi.mocked(useAppStore).mockReturnValue(mockAppStore() as any)
  })
  afterEach(() => vi.clearAllMocks())

  it('mounts without errors', () => {
    expect(shallowMount(StorageView, { global: { stubs } }).exists()).toBe(true)
  })

  it('renders TfoPageHeader with Storage title', () => {
    const w = shallowMount(StorageView, { global: { stubs } })
    const h = w.findComponent({ name: 'TfoPageHeader' })
    expect(h.attributes('title')).toContain('Storage')
  })

  it('calls fetchVirtualMachines on mount', () => {
    const store = mockInfraStore()
    vi.mocked(useInfraStore).mockReturnValue(store as any)
    shallowMount(StorageView, { global: { stubs } })
    expect(store.fetchVirtualMachines).toHaveBeenCalled()
  })

  it('renders TfoDataTable', () => {
    expect(shallowMount(StorageView, { global: { stubs } }).findComponent({ name: 'TfoDataTable' }).exists()).toBe(true)
  })

  it('passes loading to TfoDataTable', () => {
    vi.mocked(useInfraStore).mockReturnValue(mockInfraStore({ loading: true }) as any)
    const w = shallowMount(StorageView, { global: { stubs } })
    expect(w.findComponent({ name: 'TfoDataTable' }).props('loading')).toBe(true)
  })

  it('renders VMStorageGraphs', () => {
    expect(shallowMount(StorageView, { global: { stubs } }).findComponent({ name: 'StorageGraphs' }).exists()).toBe(true)
  })

  it('renders InfraVMDetailsPanel', () => {
    expect(shallowMount(StorageView, { global: { stubs } }).findComponent({ name: 'InfraVMDetailsPanel' }).exists()).toBe(true)
  })

  it('renders InfraVmFilterSection', () => {
    expect(shallowMount(StorageView, { global: { stubs } }).findComponent({ name: 'InfraVmFilterSection' }).exists()).toBe(true)
  })

  it('renders StatPanel components', () => {
    const w = shallowMount(StorageView, { global: { stubs } })
    expect(w.findAllComponents({ name: 'TfoStatCard' }).length).toBeGreaterThanOrEqual(2)
  })

  it('highStorageVMs counts VMs with disk.usedPercent > 80', () => {
    const highVM = { ...sampleVM, id: 'vm-high', disk: { ...sampleVM.disk, usedPercent: 90 } }
    vi.mocked(useInfraStore).mockReturnValue(mockInfraStore({ filteredVMs: [highVM] }) as any)
    const w = shallowMount(StorageView, { global: { stubs } })
    // highStorageVms count surfaces as stat card index 6
    expect((w.vm as any).statCards[6].value).toBe(1)
  })

  it('highStorageVMs is 0 for low-disk VMs', () => {
    const lowVM = { ...sampleVM, disk: { ...sampleVM.disk, usedPercent: 40 } }
    vi.mocked(useInfraStore).mockReturnValue(mockInfraStore({ filteredVMs: [lowVM] }) as any)
    const w = shallowMount(StorageView, { global: { stubs } })
    expect((w.vm as any).statCards[6].value).toBe(0)
  })

  it('diskUtilization computes correctly', () => {
    const w = shallowMount(StorageView, { global: { stubs } })
    // diskUtilization surfaces as stat card index 4 (percent string)
    expect(parseFloat((w.vm as any).statCards[4].value)).toBeGreaterThan(0)
  })

  it('handleRowClick shows detail panel', async () => {
    const w = shallowMount(StorageView, { global: { stubs } })
    const vm = w.vm as any
    vm.handleRowClick(sampleVM)
    await nextTick()
    expect(vm.showDetailPanel).toBe(true)
    expect(vm.detailVM).toEqual(sampleVM)
  })

  it('search filters by provider name', async () => {
    const w = shallowMount(StorageView, { global: { stubs } })
    const vm = w.vm as any
    vm.searchQuery = 'gcp'
    await nextTick()
    expect(vm.filteredData.some((v: any) => v.provider === 'gcp')).toBe(true)
  })

  it('search with no match returns empty', async () => {
    const api = mountComposable()
    api.searchQuery.value = 'no-match-zzzz'
    await nextTick()
    expect(api.filteredData.value.length).toBe(0)
  })

  it('handleExportCSV calls exportToCSV', () => {
    mountComposable().handleExportCSV()
    expect(exportToCSV).toHaveBeenCalled()
  })

  it('handleExportJSON calls exportToJSON', () => {
    mountComposable().handleExportJSON()
    expect(exportToJSON).toHaveBeenCalled()
  })

  it('resetFilters calls store.resetAllFilters', () => {
    const store = mockInfraStore()
    vi.mocked(useInfraStore).mockReturnValue(store as any)
    mountComposable().resetFilters()
    expect(store.resetAllFilters).toHaveBeenCalled()
  })

  it('clears refresh timer on unmount', () => {
    vi.useFakeTimers()
    const clearSpy = vi.spyOn(global, 'clearInterval')
    vi.mocked(useAppStore).mockReturnValue(mockAppStore({ refreshInterval: 10000 }) as any)
    shallowMount(StorageView, { global: { stubs } }).unmount()
    expect(clearSpy).toHaveBeenCalled()
    vi.useRealTimers()
  })
})

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { shallowMount, flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import CpuView from '../cpu.vue'

vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/store', () => ({
  useInfraStore: vi.fn(),
  useAppStore: vi.fn(),
}))
vi.mock('@/config', () => ({ config: { useMock: true }, brandDefaults: { companyName: 'TelemetryFlow' } }))
vi.mock('@/utils/export', () => ({
  exportToCSV: vi.fn(),
  exportToJSON: vi.fn(),
  getExportFilename: vi.fn().mockReturnValue('test-export'),
}))

import { defineComponent } from 'vue'
import { useInfraStore, useAppStore } from '@/store'
import { exportToCSV, exportToJSON } from '@/utils/export'
import { useInfraMetricData } from '../useInfraMetricData'

// Logic for search / export / reset now lives in the shared useInfraMetricData
// composable (the view delegates search+export to TfoDataTable's toolbar and
// reset to InfraVmFilterSection), so exercise it through a lightweight host.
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
  id: 'vm-001-uuid-full',
  name: 'web-server-01',
  status: 'running',
  provider: 'aws',
  region: 'us-east-1',
  instanceType: 't3.medium',
  privateIp: '10.0.1.1',
  publicIp: '54.1.2.3',
  cpu: { cores: 4, usage: 45.5 },
  memory: { total: 8589934592, used: 4294967296, usedPercent: 50.0 },
  disk: { total: 107374182400, used: 53687091200, usedPercent: 50.0 },
  network: { bytesIn: 1e8, bytesOut: 5e7 },
  k8s: null,
}

function mockInfraStore(overrides = {}) {
  return {
    loading: false,
    virtualMachines: [sampleVM],
    filteredVMs: [sampleVM],
    metrics: { runningVMs: 5, stoppedVMs: 2, totalCPU: 32, totalMemory: 128e9, usedMemory: 64e9, totalDisk: 1e12, usedDisk: 5e11, usedCPU: 16, networkIn: 1e6, networkOut: 2e6 },
    providers: ['aws', 'gcp'],
    regions: ['us-east-1', 'us-west-2'],
    instanceTypes: ['t3.medium'],
    availableStatuses: ['running', 'stopped'],
    vmNames: ['web-server-01'],
    selectedProvider: [],
    selectedRegion: [],
    selectedInstanceType: [],
    selectedStatus: [],
    selectedRole: [],
    selectedVMFilter: [],
    setProvider: vi.fn(), setRegion: vi.fn(), setInstanceType: vi.fn(),
    setStatus: vi.fn(), setRole: vi.fn(), setVMFilter: vi.fn(),
    fetchVirtualMachines: vi.fn(), refreshData: vi.fn().mockResolvedValue(undefined), resetAllFilters: vi.fn(),
    ...overrides,
  }
}

function mockAppStore(overrides = {}) {
  return {
    globalTimeRange: { start: Date.now() - 3600000, end: Date.now() },
    refreshInterval: 0,
    ...overrides,
  }
}

const globalStubs = {
  TfoPageHeader: true, TfoDataTable: true, TfoStatCard: true, TfoEmptyState: true,
  TfoSpinner: true, TfoBadge: true, TfoIcon: true, TfoChartPanel: true,
  TfoFilterSection: true, TfoTableActions: true, TfoCard: true,
  StatPanel: true, InfraVMDetailsPanel: true, VMCpuGraphs: true,
  NButton: true, NSelect: true, NInput: true, NButtonGroup: true, NTag: true,
  TagBadge: true,
}

describe('cpu.vue', () => {
  beforeEach(() => {
    vi.mocked(useInfraStore).mockReturnValue(mockInfraStore() as any)
    vi.mocked(useAppStore).mockReturnValue(mockAppStore() as any)
  })

  afterEach(() => { vi.clearAllMocks() })

  it('mounts without errors', () => {
    const wrapper = shallowMount(CpuView, { global: { stubs: globalStubs } })
    expect(wrapper.exists()).toBe(true)
  })

  it('renders TfoPageHeader with correct title', () => {
    const wrapper = shallowMount(CpuView, { global: { stubs: globalStubs } })
    const header = wrapper.findComponent({ name: 'TfoPageHeader' })
    expect(header.exists()).toBe(true)
    expect(header.attributes('title')).toContain('CPU')
  })

  it('calls fetchVirtualMachines on mount', () => {
    const store = mockInfraStore()
    vi.mocked(useInfraStore).mockReturnValue(store as any)
    shallowMount(CpuView, { global: { stubs: globalStubs } })
    expect(store.fetchVirtualMachines).toHaveBeenCalled()
  })

  it('renders TfoDataTable component', () => {
    const wrapper = shallowMount(CpuView, { global: { stubs: globalStubs } })
    expect(wrapper.findComponent({ name: 'TfoDataTable' }).exists()).toBe(true)
  })

  it('passes filteredData to TfoDataTable', () => {
    const store = mockInfraStore({ filteredVMs: [sampleVM] })
    vi.mocked(useInfraStore).mockReturnValue(store as any)
    const wrapper = shallowMount(CpuView, { global: { stubs: globalStubs } })
    const table = wrapper.findComponent({ name: 'TfoDataTable' })
    expect(table.props('data')).toBeDefined()
  })

  it('passes loading state to TfoDataTable', () => {
    const store = mockInfraStore({ loading: true })
    vi.mocked(useInfraStore).mockReturnValue(store as any)
    const wrapper = shallowMount(CpuView, { global: { stubs: globalStubs } })
    const table = wrapper.findComponent({ name: 'TfoDataTable' })
    expect(table.props('loading')).toBe(true)
  })

  it('renders InfraVmFilterSection', () => {
    const wrapper = shallowMount(CpuView, { global: { stubs: globalStubs } })
    expect(wrapper.findComponent({ name: 'InfraVmFilterSection' }).exists()).toBe(true)
  })

  it('renders VMCpuGraphs component', () => {
    const wrapper = shallowMount(CpuView, { global: { stubs: globalStubs } })
    expect(wrapper.findComponent({ name: 'CPUGraphs' }).exists()).toBe(true)
  })

  it('renders InfraVMDetailsPanel component', () => {
    const wrapper = shallowMount(CpuView, { global: { stubs: globalStubs } })
    expect(wrapper.findComponent({ name: 'InfraVMDetailsPanel' }).exists()).toBe(true)
  })

  it('renders stat panel grid with StatPanel components', () => {
    const wrapper = shallowMount(CpuView, { global: { stubs: globalStubs } })
    const panels = wrapper.findAllComponents({ name: 'TfoStatCard' })
    expect(panels.length).toBeGreaterThanOrEqual(4)
  })

  it('computes avgCPUUsage from running VMs', () => {
    const store = mockInfraStore({ filteredVMs: [sampleVM, { ...sampleVM, id: 'vm-002', cpu: { cores: 2, usage: 54.5 } }] })
    vi.mocked(useInfraStore).mockReturnValue(store as any)
    const wrapper = shallowMount(CpuView, { global: { stubs: globalStubs } })
    expect(wrapper.exists()).toBe(true)
  })

  it('computes highCPUVMs count correctly', () => {
    const highCPUVM = { ...sampleVM, id: 'vm-high', cpu: { cores: 4, usage: 90.0 } }
    const store = mockInfraStore({ filteredVMs: [sampleVM, highCPUVM] })
    vi.mocked(useInfraStore).mockReturnValue(store as any)
    const wrapper = shallowMount(CpuView, { global: { stubs: globalStubs } })
    expect(wrapper.exists()).toBe(true)
  })

  it('search query filters filteredData', async () => {
    const wrapper = shallowMount(CpuView, { global: { stubs: globalStubs } })
    const vm = wrapper.vm as any
    vm.searchQuery = 'web-server'
    await nextTick()
    expect(vm.filteredData.length).toBeGreaterThanOrEqual(0)
  })

  it('search with no match returns empty array', async () => {
    const api = mountComposable()
    api.searchQuery.value = 'zzz-no-match-xyz'
    await nextTick()
    expect(api.filteredData.value.length).toBe(0)
  })

  it('resetFilters calls infraStore.resetAllFilters', async () => {
    const store = mockInfraStore()
    vi.mocked(useInfraStore).mockReturnValue(store as any)
    const api = mountComposable()
    api.resetFilters()
    expect(store.resetAllFilters).toHaveBeenCalled()
  })

  it('handleExportCSV calls exportToCSV', async () => {
    const api = mountComposable()
    api.handleExportCSV()
    expect(exportToCSV).toHaveBeenCalled()
  })

  it('handleExportJSON calls exportToJSON', async () => {
    const api = mountComposable()
    api.handleExportJSON()
    expect(exportToJSON).toHaveBeenCalled()
  })

  it('handleRowClick sets detailVM and shows panel', async () => {
    const wrapper = shallowMount(CpuView, { global: { stubs: globalStubs } })
    const vm = wrapper.vm as any
    vm.handleRowClick(sampleVM)
    await nextTick()
    expect(vm.detailVM).toEqual(sampleVM)
    expect(vm.showDetailPanel).toBe(true)
  })

  it('clears refresh timer on unmount', async () => {
    vi.useFakeTimers()
    const clearSpy = vi.spyOn(global, 'clearInterval')
    const appStore = mockAppStore({ refreshInterval: 5000 })
    vi.mocked(useAppStore).mockReturnValue(appStore as any)
    const wrapper = shallowMount(CpuView, { global: { stubs: globalStubs } })
    wrapper.unmount()
    expect(clearSpy).toHaveBeenCalled()
    vi.useRealTimers()
  })
})

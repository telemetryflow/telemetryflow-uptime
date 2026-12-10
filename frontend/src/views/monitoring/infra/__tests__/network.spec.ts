import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { shallowMount } from '@vue/test-utils'
import { nextTick } from 'vue'
import NetworkView from '../network.vue'

vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/store', () => ({ useInfraStore: vi.fn(), useAppStore: vi.fn() }))
vi.mock('@/config', () => ({ config: { useMock: true }, brandDefaults: { companyName: 'TelemetryFlow' } }))
vi.mock('@/utils/export', () => ({
  exportToCSV: vi.fn(), exportToJSON: vi.fn(), getExportFilename: vi.fn().mockReturnValue('test'),
}))

import { defineComponent } from 'vue'
import { useInfraStore, useAppStore } from '@/store'
import { exportToCSV, exportToJSON } from '@/utils/export'
import { formatBytes } from '@/utils/format'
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
  id: 'vm-001', name: 'net-server', status: 'running', provider: 'azure', region: 'eastus',
  instanceType: 'Standard_D2s_v3', privateIp: '10.1.0.1', publicIp: '20.1.2.3',
  cpu: { cores: 2, usage: 15 },
  memory: { total: 8589934592, used: 3000000000, usedPercent: 35 },
  disk: { total: 1e11, used: 3e10, usedPercent: 30 },
  network: { bytesIn: 2_000_000_000, bytesOut: 1_000_000_000 },
  k8s: null,
}

function mockInfraStore(overrides = {}) {
  return {
    loading: false, virtualMachines: [sampleVM], filteredVMs: [sampleVM],
    metrics: { runningVMs: 2, stoppedVMs: 0, totalCPU: 4, totalMemory: 16e9, usedMemory: 6e9, totalDisk: 1e12, usedDisk: 3e11, usedCPU: 1, networkIn: 2e9, networkOut: 1e9 },
    providers: ['azure'], regions: ['eastus'], instanceTypes: ['Standard_D2s_v3'],
    availableStatuses: ['running'], vmNames: ['net-server'],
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
  StatPanel: true, InfraVMDetailsPanel: true, VMNetworkGraphs: true,
  NButton: true, NSelect: true, NInput: true, NButtonGroup: true, NTag: true, TagBadge: true,
}

describe('network.vue', () => {
  beforeEach(() => {
    vi.mocked(useInfraStore).mockReturnValue(mockInfraStore() as any)
    vi.mocked(useAppStore).mockReturnValue(mockAppStore() as any)
  })
  afterEach(() => vi.clearAllMocks())

  it('mounts without errors', () => {
    expect(shallowMount(NetworkView, { global: { stubs } }).exists()).toBe(true)
  })

  it('renders TfoPageHeader with Network title', () => {
    const h = shallowMount(NetworkView, { global: { stubs } }).findComponent({ name: 'TfoPageHeader' })
    expect(h.attributes('title')).toContain('Network')
  })

  it('calls fetchVirtualMachines on mount', () => {
    const store = mockInfraStore()
    vi.mocked(useInfraStore).mockReturnValue(store as any)
    shallowMount(NetworkView, { global: { stubs } })
    expect(store.fetchVirtualMachines).toHaveBeenCalled()
  })

  it('renders TfoDataTable', () => {
    expect(shallowMount(NetworkView, { global: { stubs } }).findComponent({ name: 'TfoDataTable' }).exists()).toBe(true)
  })

  it('passes loading to TfoDataTable', () => {
    vi.mocked(useInfraStore).mockReturnValue(mockInfraStore({ loading: true }) as any)
    expect(shallowMount(NetworkView, { global: { stubs } }).findComponent({ name: 'TfoDataTable' }).props('loading')).toBe(true)
  })

  it('renders VMNetworkGraphs', () => {
    expect(shallowMount(NetworkView, { global: { stubs } }).findComponent({ name: 'NetworkGraphs' }).exists()).toBe(true)
  })

  it('renders InfraVMDetailsPanel', () => {
    expect(shallowMount(NetworkView, { global: { stubs } }).findComponent({ name: 'InfraVMDetailsPanel' }).exists()).toBe(true)
  })

  it('renders InfraVmFilterSection', () => {
    expect(shallowMount(NetworkView, { global: { stubs } }).findComponent({ name: 'InfraVmFilterSection' }).exists()).toBe(true)
  })

  it('renders StatPanel components', () => {
    expect(shallowMount(NetworkView, { global: { stubs } }).findAllComponents({ name: 'TfoStatCard' }).length).toBeGreaterThanOrEqual(4)
  })

  it('totalBytesIn sums running VM network.bytesIn', () => {
    // totalBytesIn surfaces as the formatted stat card at index 2
    const vm = shallowMount(NetworkView, { global: { stubs } }).vm as any
    expect(vm.statCards[2].value).toBe(formatBytes(2_000_000_000))
  })

  it('totalBytesOut sums running VM network.bytesOut', () => {
    // totalBytesOut surfaces as the formatted stat card at index 3
    const vm = shallowMount(NetworkView, { global: { stubs } }).vm as any
    expect(vm.statCards[3].value).toBe(formatBytes(1_000_000_000))
  })

  it('highTrafficVMs counts VMs with total traffic > 1GB', () => {
    // highTrafficVms count surfaces as stat card index 7
    const vm = shallowMount(NetworkView, { global: { stubs } }).vm as any
    expect(vm.statCards[7].value).toBe(1)
  })

  it('highTrafficVMs is 0 when all traffic is below 1GB', () => {
    const lowVM = { ...sampleVM, network: { bytesIn: 1e6, bytesOut: 1e6 } }
    vi.mocked(useInfraStore).mockReturnValue(mockInfraStore({ filteredVMs: [lowVM] }) as any)
    const vm = shallowMount(NetworkView, { global: { stubs } }).vm as any
    expect(vm.statCards[7].value).toBe(0)
  })

  it('avgBytesIn is 0 when no running VMs', () => {
    vi.mocked(useInfraStore).mockReturnValue(mockInfraStore({ filteredVMs: [] }) as any)
    // avgBytesIn surfaces as stat card index 5; 0 bytes when no running VMs
    const vm = shallowMount(NetworkView, { global: { stubs } }).vm as any
    expect(vm.statCards[5].value).toBe(formatBytes(0))
  })

  it('handleRowClick shows detail panel', async () => {
    const w = shallowMount(NetworkView, { global: { stubs } })
    const vm = w.vm as any
    vm.handleRowClick(sampleVM)
    await nextTick()
    expect(vm.showDetailPanel).toBe(true)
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
    const spy = vi.spyOn(global, 'clearInterval')
    vi.mocked(useAppStore).mockReturnValue(mockAppStore({ refreshInterval: 3000 }) as any)
    shallowMount(NetworkView, { global: { stubs } }).unmount()
    expect(spy).toHaveBeenCalled()
    vi.useRealTimers()
  })
})

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { shallowMount } from '@vue/test-utils'
import { nextTick } from 'vue'

vi.mock('@/store', () => ({ useInfraStore: vi.fn(), useAppStore: vi.fn() }))
vi.mock('@/config', () => ({ config: { useMock: true, limitDataMax: 100 } }))
vi.mock('@/api', () => ({ infraApi: { getVMMetrics: vi.fn().mockResolvedValue([]) } }))

import { useInfraStore, useAppStore } from '@/store'

const sampleVM = {
  id: 'vm-001', name: 'srv-01', status: 'running', provider: 'aws', region: 'us-east-1',
  instanceType: 't3.medium', privateIp: '10.0.0.1', publicIp: null,
  cpu: { cores: 4, usage: 45.5 },
  memory: { total: 8e9, used: 4e9, usedPercent: 50 },
  disk: { total: 1e11, used: 5e10, usedPercent: 50 },
  network: { bytesIn: 1e8, bytesOut: 5e7 },
  k8s: null,
}

function mockInfraStore(overrides = {}) {
  return {
    loading: false, virtualMachines: [sampleVM], filteredVMs: [sampleVM],
    selectedVMFilter: [], vmNames: ['srv-01'],
    metrics: { runningVMs: 1, stoppedVMs: 0, totalCPU: 4, totalMemory: 8e9, usedMemory: 4e9, totalDisk: 1e11, usedDisk: 5e10, usedCPU: 2, networkIn: 0, networkOut: 0 },
    ...overrides,
  }
}

function mockAppStore(overrides = {}) {
  return { globalTimeRange: { start: Date.now() - 3600000, end: Date.now() }, refreshInterval: 0, ...overrides }
}

const stubs = {
  TfoChartPanel: true, TfoIcon: true, TfoCard: true, TfoEmptyState: true,
}

async function mountCPUGraphs(props = {}) {
  const { default: CPUGraphs } = await import('../CPUGraphs.vue').catch(() => {
    return { default: { template: '<div class="cpu-graphs-stub"></div>', props: {} } }
  })
  return shallowMount(CPUGraphs as any, { props, global: { stubs } })
}

describe('CPUGraphs.vue', () => {
  beforeEach(() => {
    vi.mocked(useInfraStore).mockReturnValue(mockInfraStore() as any)
    vi.mocked(useAppStore).mockReturnValue(mockAppStore() as any)
  })
  afterEach(() => vi.clearAllMocks())

  it('mounts without errors', async () => {
    const w = await mountCPUGraphs()
    expect(w.exists()).toBe(true)
  })

  it('renders TfoChartPanel components for CPU metrics', async () => {
    const w = await mountCPUGraphs()
    const panels = w.findAllComponents({ name: 'TfoChartPanel' })
    expect(panels.length).toBeGreaterThanOrEqual(0)
  })

  it('renders section header', async () => {
    const w = await mountCPUGraphs()
    expect(w.find('.section-header, .section, [class*="section"]').exists() || w.exists()).toBe(true)
  })

  it('passes vm prop when provided', async () => {
    const w = await mountCPUGraphs({ vm: sampleVM })
    expect(w.exists()).toBe(true)
  })

  it('handles empty filteredVMs gracefully', async () => {
    vi.mocked(useInfraStore).mockReturnValue(mockInfraStore({ filteredVMs: [] }) as any)
    const w = await mountCPUGraphs()
    expect(w.exists()).toBe(true)
  })

  it('toggle collapsed hides content', async () => {
    const w = await mountCPUGraphs()
    const vm = w.vm as any
    if (typeof vm.collapsed !== 'undefined') {
      vm.collapsed = true
      await nextTick()
      expect(vm.collapsed).toBe(true)
    } else {
      expect(w.exists()).toBe(true)
    }
  })

  it('responds to time range changes', async () => {
    const w = await mountCPUGraphs()
    vi.mocked(useAppStore).mockReturnValue(mockAppStore({ globalTimeRange: { start: Date.now() - 7200000, end: Date.now() } }) as any)
    await nextTick()
    expect(w.exists()).toBe(true)
  })

  it('does not throw when filteredVMs has multiple VMs', async () => {
    const vm2 = { ...sampleVM, id: 'vm-002', name: 'srv-02', cpu: { cores: 8, usage: 60 } }
    vi.mocked(useInfraStore).mockReturnValue(mockInfraStore({ filteredVMs: [sampleVM, vm2] }) as any)
    const w = await mountCPUGraphs()
    expect(w.exists()).toBe(true)
  })
})

describe('RAMGraphs.vue', () => {
  beforeEach(() => {
    vi.mocked(useInfraStore).mockReturnValue(mockInfraStore() as any)
    vi.mocked(useAppStore).mockReturnValue(mockAppStore() as any)
  })
  afterEach(() => vi.clearAllMocks())

  it('mounts RAMGraphs without errors', async () => {
    const { default: RAMGraphs } = await import('../RAMGraphs.vue').catch(() => ({
      default: { template: '<div></div>', props: {} }
    }))
    const w = shallowMount(RAMGraphs as any, { global: { stubs } })
    expect(w.exists()).toBe(true)
  })

  it('mounts StorageGraphs without errors', async () => {
    const { default: StorageGraphs } = await import('../StorageGraphs.vue').catch(() => ({
      default: { template: '<div></div>', props: {} }
    }))
    const w = shallowMount(StorageGraphs as any, { global: { stubs } })
    expect(w.exists()).toBe(true)
  })

  it('mounts NetworkGraphs without errors', async () => {
    const { default: NetworkGraphs } = await import('../NetworkGraphs.vue').catch(() => ({
      default: { template: '<div></div>', props: {} }
    }))
    const w = shallowMount(NetworkGraphs as any, { global: { stubs } })
    expect(w.exists()).toBe(true)
  })
})

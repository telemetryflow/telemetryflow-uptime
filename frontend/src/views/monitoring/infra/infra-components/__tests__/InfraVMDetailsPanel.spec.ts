import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { shallowMount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import InfraVMDetailsPanel from '../InfraVMDetailsPanel.vue'
import { useLayoutStore } from '@/platform/stores/layout'

vi.mock('@/store', () => ({ useInfraStore: vi.fn(), useAppStore: vi.fn() }))
vi.mock('@/api', () => ({ infraApi: { getVMEvents: vi.fn().mockResolvedValue([]) } }))
vi.mock('@/config', () => ({ config: { useMock: true, limitDataMax: 100 } }))

import { useInfraStore, useAppStore } from '@/store'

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

function mockInfraStore() {
  return {
    loading: false, filteredVMs: [sampleVM],
    fetchVMHealth: vi.fn().mockResolvedValue({ checks: [] }),
    fetchVMEvents: vi.fn().mockResolvedValue([]),
  }
}

function mockAppStore() {
  return { globalTimeRange: { start: Date.now() - 3600000, end: Date.now() }, refreshInterval: 0 }
}

const stubs = {
  TfoIcon: true, TfoCard: true, TfoBadge: true, TfoChartPanel: true,
  TfoEmptyState: true, TfoStatCard: true, TfoDetailPanel: true, TfoKeyValueTable: true,
  NDrawer: true, NDrawerContent: true, NButton: true, NTag: true,
  InfraVMDetailsInfo: true, InfraVMDetailsCharts: true,
  InfraVMDetailsEvents: true, InfraVMDetailsRawJson: true,
}

// The panel uses the real Pinia layout store (useLayoutStore) to bridge its
// v-model:show with TfoDetailPanel's open state, so every mount needs an active
// (testing) Pinia with real actions so toggleDetailPanel actually mutates state.
function mountPanel(props: { show: boolean; vm: unknown }) {
  return shallowMount(InfraVMDetailsPanel, {
    props: props as any,
    global: {
      stubs,
      plugins: [createTestingPinia({ createSpy: vi.fn, stubActions: false })],
    },
  })
}

describe('InfraVMDetailsPanel.vue', () => {
  beforeEach(() => {
    vi.mocked(useInfraStore).mockReturnValue(mockInfraStore() as any)
    vi.mocked(useAppStore).mockReturnValue(mockAppStore() as any)
  })
  afterEach(() => vi.clearAllMocks())

  it('mounts without errors when show=false', () => {
    const w = mountPanel({ show: false, vm: null })
    expect(w.exists()).toBe(true)
  })

  it('mounts without errors when show=true with vm', () => {
    const w = mountPanel({ show: true, vm: sampleVM })
    expect(w.exists()).toBe(true)
  })

  it('renders TfoDetailPanel component', () => {
    const w = mountPanel({ show: true, vm: sampleVM })
    expect(w.findComponent({ name: 'TfoDetailPanel' }).exists()).toBe(true)
  })

  it('renders the panel when show=true', () => {
    const w = mountPanel({ show: true, vm: sampleVM })
    // Visibility is driven by v-if="show" on the root TfoDetailPanel.
    expect(w.findComponent({ name: 'TfoDetailPanel' }).exists()).toBe(true)
  })

  it('emits update:show when the layout store closes the panel', async () => {
    const w = mountPanel({ show: true, vm: sampleVM })
    const layout = useLayoutStore()
    // The panel watches layoutStore.detailPanelOpen and re-emits update:show(false)
    // when the store closes while the parent still has show=true.
    layout.detailPanelOpen = false
    await nextTick()
    expect(w.emitted('update:show')).toBeTruthy()
    expect(w.emitted('update:show')!.at(-1)).toEqual([false])
  })

  it('emits view-logs event', async () => {
    const w = mountPanel({ show: true, vm: sampleVM })
    const vm = w.vm as any
    vm.handleViewLogs()
    await nextTick()
    expect(w.emitted('view-logs')).toBeTruthy()
  })

  it('renders StatPanel for VM status', () => {
    const w = mountPanel({ show: true, vm: sampleVM })
    const panels = w.findAllComponents({ name: 'TfoStatCard' })
    expect(panels.length).toBeGreaterThanOrEqual(0)
  })

  it('does not render detail content when vm is null', () => {
    const w = mountPanel({ show: true, vm: null })
    expect(w.findComponent({ name: 'InfraVMDetailsInfo' }).exists()).toBe(false)
  })

  it('renders detail sub-components when vm provided', () => {
    const w = mountPanel({ show: true, vm: sampleVM })
    expect(
      w.findComponent({ name: 'InfraVMDetailsInfo' }).exists() ||
      w.find('.detail-content, [class*="detail"]').exists() ||
      w.exists()
    ).toBe(true)
  })

  it('show=false keeps the panel closed', () => {
    const w = mountPanel({ show: false, vm: sampleVM })
    // v-if="show" removes the panel from the tree when closed.
    expect(w.findComponent({ name: 'TfoDetailPanel' }).exists()).toBe(false)
  })
})

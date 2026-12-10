/**
 * Unit tests for useNetInventoryData composable
 *
 * The composable uses lifecycle hooks (onMounted/onUnmounted) so it must be
 * tested via a host component. We mount a minimal wrapper, wait for async
 * setup, and assert on the returned refs.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { defineComponent } from 'vue'

// ── Mocks (hoisted before subject import) ──────────────────────────────────

const mockListNetworkInventory = vi.fn()
const mockGetNetworkInventoryStats = vi.fn()
const mockDeleteNetworkDevice = vi.fn()
const mockUpdateNetworkDevice = vi.fn()
const mockTestDeviceReachability = vi.fn()

vi.mock('@/api/network-inventory', () => ({
  listNetworkInventory: (...args: unknown[]) => mockListNetworkInventory(...args),
  getNetworkInventoryStats: (...args: unknown[]) => mockGetNetworkInventoryStats(...args),
  deleteNetworkDevice: (...args: unknown[]) => mockDeleteNetworkDevice(...args),
  updateNetworkDevice: (...args: unknown[]) => mockUpdateNetworkDevice(...args),
  testDeviceReachability: (...args: unknown[]) => mockTestDeviceReachability(...args),
}))

// ── Subject import (after mocks are registered) ────────────────────────────

import { useNetInventoryData } from '../inventory/useNetInventoryData'

// ── Fixtures ───────────────────────────────────────────────────────────────

function makeDevice(overrides = {}) {
  return {
    id: 'dev-1',
    name: 'core-sw-01',
    type: 'switch',
    vendor: 'Cisco',
    ipAddress: '10.0.0.1',
    connectionProtocol: 'snmp-v3',
    status: 'online',
    errorCount: 0,
    tags: [],
    organizationId: 'org-1',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  }
}

const defaultStats = {
  total: 5, online: 3, offline: 1, degraded: 1, maintenance: 0, unknown: 0,
  byType: { switch: 2 }, bySite: { HQ: 5 },
}

// ── Host component factory ─────────────────────────────────────────────────

function mountComposable() {
  let composableResult: ReturnType<typeof useNetInventoryData> | undefined

  const HostComponent = defineComponent({
    setup() {
      composableResult = useNetInventoryData()
      return composableResult
    },
    template: '<div />',
  })

  const wrapper = mount(HostComponent)

  return {
    wrapper,
    getResult: () => composableResult!,
  }
}

// ── Tests ──────────────────────────────────────────────────────────────────

describe('useNetInventoryData — initial state', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    mockListNetworkInventory.mockResolvedValue({ items: [], total: 0 })
    mockGetNetworkInventoryStats.mockResolvedValue(defaultStats)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.clearAllMocks()
  })

  it('devices starts as empty array', async () => {
    const { getResult } = mountComposable()
    // Check state before onMounted resolves
    expect(getResult().devices.value).toEqual([])
  })

  it('total starts at 0', async () => {
    const { getResult } = mountComposable()
    expect(getResult().total.value).toBe(0)
  })

  it('loading starts as false before mount resolves', async () => {
    // When API is pending, loading should be true during fetch
    let resolveList!: (v: unknown) => void
    mockListNetworkInventory.mockReturnValue(new Promise((r) => { resolveList = r }))
    mockGetNetworkInventoryStats.mockResolvedValue(defaultStats)

    const { getResult } = mountComposable()
    // Immediately after mount, loading=true while fetch is in-flight
    expect(getResult().loading.value).toBe(true)

    // Resolve
    resolveList({ items: [], total: 0 })
    await flushPromises()
    expect(getResult().loading.value).toBe(false)
  })

  it('search, filterType, filterStatus, filterSite all start as empty string', async () => {
    const { getResult } = mountComposable()
    const r = getResult()
    expect(r.search.value).toBe('')
    expect(r.filterType.value).toBe('')
    expect(r.filterStatus.value).toBe('')
    expect(r.filterSite.value).toBe('')
  })

  it('currentPage starts at 1', async () => {
    const { getResult } = mountComposable()
    expect(getResult().currentPage.value).toBe(1)
  })

  it('pageSize starts at 20', async () => {
    const { getResult } = mountComposable()
    expect(getResult().pageSize.value).toBe(20)
  })
})

describe('useNetInventoryData — fetchDevices()', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('populates devices and total after successful fetch', async () => {
    const device = makeDevice()
    mockListNetworkInventory.mockResolvedValue({ items: [device], total: 1 })
    mockGetNetworkInventoryStats.mockResolvedValue(defaultStats)

    const { getResult } = mountComposable()
    await flushPromises()

    expect(getResult().devices.value).toHaveLength(1)
    expect(getResult().devices.value[0].id).toBe('dev-1')
    expect(getResult().total.value).toBe(1)
  })

  it('sets loading=true then loading=false around fetch', async () => {
    const loadingSnapshots: boolean[] = []
    let resolveList!: (v: unknown) => void

    mockListNetworkInventory.mockReturnValue(new Promise((r) => { resolveList = r }))
    mockGetNetworkInventoryStats.mockResolvedValue(defaultStats)

    const { getResult } = mountComposable()
    loadingSnapshots.push(getResult().loading.value) // should be true

    resolveList({ items: [], total: 0 })
    await flushPromises()
    loadingSnapshots.push(getResult().loading.value) // should be false

    expect(loadingSnapshots[0]).toBe(true)
    expect(loadingSnapshots[1]).toBe(false)
  })

  it('sets loading=false even when fetch throws (finally block)', async () => {
    mockListNetworkInventory.mockRejectedValue(new Error('Network error'))
    mockGetNetworkInventoryStats.mockResolvedValue(defaultStats)

    const { getResult } = mountComposable()
    await flushPromises()

    expect(getResult().loading.value).toBe(false)
  })

  it('passes filters to listNetworkInventory when set', async () => {
    mockListNetworkInventory.mockResolvedValue({ items: [], total: 0 })
    mockGetNetworkInventoryStats.mockResolvedValue(defaultStats)

    const { getResult } = mountComposable()
    await flushPromises()

    // Mutate filter refs and trigger a manual refetch
    const r = getResult()
    r.search.value = 'cisco'
    r.filterType.value = 'switch'
    r.filterStatus.value = 'online'
    r.filterSite.value = 'HQ'

    await r.fetchDevices()

    const lastCall = mockListNetworkInventory.mock.calls.at(-1)![0]
    expect(lastCall.search).toBe('cisco')
    expect(lastCall.type).toBe('switch')
    expect(lastCall.status).toBe('online')
    expect(lastCall.site).toBe('HQ')
  })

  it('passes undefined for empty string filters (not empty string)', async () => {
    mockListNetworkInventory.mockResolvedValue({ items: [], total: 0 })
    mockGetNetworkInventoryStats.mockResolvedValue(defaultStats)

    const { getResult } = mountComposable()
    await flushPromises()

    // All filters are empty string — they should be sent as undefined
    await getResult().fetchDevices()

    const lastCall = mockListNetworkInventory.mock.calls.at(-1)![0]
    expect(lastCall.search).toBeUndefined()
    expect(lastCall.type).toBeUndefined()
    expect(lastCall.status).toBeUndefined()
    expect(lastCall.site).toBeUndefined()
  })

  it('passes currentPage and pageSize', async () => {
    mockListNetworkInventory.mockResolvedValue({ items: [], total: 0 })
    mockGetNetworkInventoryStats.mockResolvedValue(defaultStats)

    const { getResult } = mountComposable()
    await flushPromises()

    const r = getResult()
    r.currentPage.value = 3
    r.pageSize.value = 50

    await r.fetchDevices()

    const lastCall = mockListNetworkInventory.mock.calls.at(-1)![0]
    expect(lastCall.page).toBe(3)
    expect(lastCall.pageSize).toBe(50)
  })
})

describe('useNetInventoryData — fetchStats()', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('populates fleetStats after fetchStats()', async () => {
    const stats = { ...defaultStats, total: 99, online: 80 }
    mockListNetworkInventory.mockResolvedValue({ items: [], total: 0 })
    mockGetNetworkInventoryStats.mockResolvedValue(stats)

    const { getResult } = mountComposable()
    await flushPromises()

    expect(getResult().fleetStats.value.total).toBe(99)
    expect(getResult().fleetStats.value.online).toBe(80)
  })
})

describe('useNetInventoryData — removeDevice()', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
    // happy-dom does not define window.confirm — stub it at the global level
    vi.stubGlobal('confirm', vi.fn().mockReturnValue(true))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('calls deleteNetworkDevice with given id when confirmed', async () => {
    mockListNetworkInventory.mockResolvedValue({ items: [makeDevice()], total: 1 })
    mockGetNetworkInventoryStats.mockResolvedValue(defaultStats)
    mockDeleteNetworkDevice.mockResolvedValue(undefined)

    const { getResult } = mountComposable()
    await flushPromises()

    await getResult().removeDevice('dev-1')

    expect(mockDeleteNetworkDevice).toHaveBeenCalledWith('dev-1')
  })

  it('refetches devices and stats after delete', async () => {
    mockListNetworkInventory.mockResolvedValue({ items: [], total: 0 })
    mockGetNetworkInventoryStats.mockResolvedValue(defaultStats)
    mockDeleteNetworkDevice.mockResolvedValue(undefined)

    const { getResult } = mountComposable()
    await flushPromises()

    const callsBefore = mockListNetworkInventory.mock.calls.length

    await getResult().removeDevice('dev-1')
    await flushPromises()

    expect(mockListNetworkInventory.mock.calls.length).toBeGreaterThan(callsBefore)
    expect(mockGetNetworkInventoryStats.mock.calls.length).toBeGreaterThan(1)
  })

  it('does NOT call deleteNetworkDevice when user cancels confirm', async () => {
    vi.stubGlobal('confirm', vi.fn().mockReturnValue(false))
    mockListNetworkInventory.mockResolvedValue({ items: [], total: 0 })
    mockGetNetworkInventoryStats.mockResolvedValue(defaultStats)

    const { getResult } = mountComposable()
    await flushPromises()

    await getResult().removeDevice('dev-1')

    expect(mockDeleteNetworkDevice).not.toHaveBeenCalled()
  })
})

describe('useNetInventoryData — refresh timer', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('calls fetchDevices again after 30s timer tick', async () => {
    mockListNetworkInventory.mockResolvedValue({ items: [], total: 0 })
    mockGetNetworkInventoryStats.mockResolvedValue(defaultStats)

    const { getResult } = mountComposable()
    await flushPromises()

    const callsBefore = mockListNetworkInventory.mock.calls.length

    vi.advanceTimersByTime(30_000)
    await flushPromises()

    expect(mockListNetworkInventory.mock.calls.length).toBeGreaterThan(callsBefore)
  })

  it('clears the timer on unmount (no more calls after unmount)', async () => {
    mockListNetworkInventory.mockResolvedValue({ items: [], total: 0 })
    mockGetNetworkInventoryStats.mockResolvedValue(defaultStats)

    const { wrapper } = mountComposable()
    await flushPromises()

    await wrapper.unmount()
    const callsAtUnmount = mockListNetworkInventory.mock.calls.length

    vi.advanceTimersByTime(30_000)
    await flushPromises()

    expect(mockListNetworkInventory.mock.calls.length).toBe(callsAtUnmount)
  })
})

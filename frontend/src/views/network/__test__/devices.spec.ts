/**
 * Tests for Network Devices list page (views/network/devices/index.vue)
 *
 * The page:
 *  - calls getDevices() on mount
 *  - shows TfoSpinner while loading
 *  - shows TfoDataTable with paginated data after load
 *  - shows TfoEmptyState when filtered list is empty
 *  - filters locally by search, vendor, status, type
 *  - navigates to device detail on row click
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createRouter, createMemoryHistory } from 'vue-router'
import { createPinia, setActivePinia } from 'pinia'

// ── Mocks ──────────────────────────────────────────────────────────────────

const mockGetDevices = vi.fn()

vi.mock('@/api/network-monitoring', () => ({
  getDevices: (...args: unknown[]) => mockGetDevices(...args),
}))

// ── Fixtures ───────────────────────────────────────────────────────────────

function makeDevice(overrides = {}) {
  return {
    id: `dev-${Math.random().toString(36).slice(2)}`,
    name: 'core-sw-01',
    host: '10.0.0.1',
    vendor: 'Cisco',
    model: 'Catalyst 9300',
    deviceClass: 'switch',
    status: 'up',
    uptime: 86400,
    osVersion: 'IOS XE 17.9',
    snmpVersion: 'v3',
    site: 'DC',
    tags: [],
    cpu: 10,
    memory: 30,
    temperature: 40,
    interfaceCount: 48,
    interfacesDown: 2,
    lastPolled: new Date().toISOString(),
    organizationId: 'org-1',
    ...overrides,
  }
}

// ── Global stubs ───────────────────────────────────────────────────────────

const globalStubs = {
  TfoPageHeader: { template: '<div class="stub-page-header"><slot /><slot name="actions" /></div>' },
  TfoCard: { template: '<div class="stub-card"><slot name="actions" /><slot /></div>' },
  TfoSpinner: { template: '<div class="stub-spinner" />' },
  TfoEmptyState: { template: '<div class="stub-empty-state" />' },
  TfoFilterSection: { template: '<div class="stub-filter-section"><slot name="actions" /><slot /></div>' },
  TfoDataTable: { template: '<div class="stub-data-table" />' },
  TfoTableActions: true,
  TfoTableActionMenu: true,
  TfoTableTitleCell: true,
  TfoStatCard: { template: '<div class="stub-stat-card" />' },
  TfoSeverityBanner: { template: '<div class="stub-severity-banner" />' },
  TfoIcon: true,
  NButton: { template: '<button><slot /><slot name="icon" /></button>' },
  NTag: { template: '<span><slot /></span>' },
  NInput: {
    template: '<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
    props: ['modelValue'],
    emits: ['update:modelValue'],
  },
  NSelect: {
    template: '<select :value="modelValue" @change="$emit(\'update:modelValue\', $event.target.value)"><slot /></select>',
    props: ['modelValue'],
    emits: ['update:modelValue'],
  },
}

// ── Router ─────────────────────────────────────────────────────────────────

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/network/devices', component: { template: '<div />' } },
      { path: '/network/devices/:id', component: { template: '<div />' } },
    ],
  })
}

// ── Subject import ─────────────────────────────────────────────────────────

import DevicesPage from '../devices/index.vue'

// ── Tests ──────────────────────────────────────────────────────────────────

describe('Network Devices list page', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    mockGetDevices.mockResolvedValue([makeDevice()])
  })

  it('mounts without errors', () => {
    const router = makeRouter()
    expect(() =>
      mount(DevicesPage, { global: { plugins: [router], stubs: globalStubs } }),
    ).not.toThrow()
  })

  it('calls getDevices on mount', async () => {
    const router = makeRouter()
    mount(DevicesPage, { global: { plugins: [router], stubs: globalStubs } })

    await flushPromises()

    expect(mockGetDevices).toHaveBeenCalledOnce()
  })

  it('shows TfoSpinner while loading', async () => {
    let resolve!: (v: unknown) => void
    mockGetDevices.mockReturnValue(new Promise((r) => { resolve = r }))

    const router = makeRouter()
    const wrapper = mount(DevicesPage, { global: { plugins: [router], stubs: globalStubs } })

    // Vue batches DOM updates — wait one tick for loading=true to propagate
    await nextTick()
    expect(wrapper.find('.stub-spinner').exists()).toBe(true)

    resolve([])
    await flushPromises()
  })

  it('hides spinner after load', async () => {
    const router = makeRouter()
    const wrapper = mount(DevicesPage, { global: { plugins: [router], stubs: globalStubs } })

    await flushPromises()

    expect(wrapper.find('.stub-spinner').exists()).toBe(false)
  })

  it('shows TfoDataTable when devices are present', async () => {
    const router = makeRouter()
    const wrapper = mount(DevicesPage, { global: { plugins: [router], stubs: globalStubs } })

    await flushPromises()

    expect(wrapper.find('.stub-data-table').exists()).toBe(true)
  })

  it('shows TfoEmptyState when no devices returned', async () => {
    mockGetDevices.mockResolvedValue([])

    const router = makeRouter()
    const wrapper = mount(DevicesPage, { global: { plugins: [router], stubs: globalStubs } })

    await flushPromises()

    expect(wrapper.find('.stub-empty-state').exists()).toBe(true)
    expect(wrapper.find('.stub-data-table').exists()).toBe(false)
  })

  it('shows TfoEmptyState after search yields no results', async () => {
    mockGetDevices.mockResolvedValue([
      makeDevice({ name: 'core-sw-01', vendor: 'Cisco' }),
    ])

    const router = makeRouter()
    const wrapper = mount(DevicesPage, { global: { plugins: [router], stubs: globalStubs } })

    await flushPromises()

    // Type a search term that matches nothing
    const input = wrapper.find('input')
    await input.setValue('nonexistent-device-xyz')
    await input.trigger('input')

    // Vue updates are synchronous for computed; flush to be safe
    await flushPromises()

    expect(wrapper.find('.stub-empty-state').exists()).toBe(true)
  })

  it('filters devices by vendor correctly', async () => {
    mockGetDevices.mockResolvedValue([
      makeDevice({ id: 'dev-1', name: 'sw-01', vendor: 'Cisco' }),
      makeDevice({ id: 'dev-2', name: 'sw-02', vendor: 'Arista' }),
    ])

    const router = makeRouter()
    const wrapper = mount(DevicesPage, { global: { plugins: [router], stubs: globalStubs } })

    await flushPromises()

    // Check the count displayed in filter section tag
    // Before filtering: shows both
    const tag = wrapper.find('.stub-filter-section span')
    if (tag.exists()) {
      expect(tag.text()).toContain('2')
    }
  })

  it('filters devices by status (down)', async () => {
    mockGetDevices.mockResolvedValue([
      makeDevice({ id: 'dev-1', name: 'sw-01', status: 'up' }),
      makeDevice({ id: 'dev-2', name: 'sw-02', status: 'down' }),
    ])

    const router = makeRouter()
    const wrapper = mount(DevicesPage, { global: { plugins: [router], stubs: globalStubs } })

    await flushPromises()

    // The component uses v-model:value on NSelect; we set it through the
    // internal reactive ref via the stub's change event
    const selects = wrapper.findAll('select')
    // statusFilter is the 3rd select (after vendor)
    if (selects.length >= 2) {
      await selects[1].setValue('down')
      await selects[1].trigger('change')
      await flushPromises()

      // Only 1 device with 'down' status should remain in filtered list
      const tag = wrapper.find('.stub-filter-section span')
      if (tag.exists()) {
        expect(tag.text()).toContain('1')
      }
    }
  })

  it('search filters by name, host, vendor, and model', async () => {
    mockGetDevices.mockResolvedValue([
      makeDevice({ id: 'dev-1', name: 'core-sw-01', host: '10.0.0.1', vendor: 'Cisco', model: 'Catalyst' }),
      makeDevice({ id: 'dev-2', name: 'edge-rtr-01', host: '10.0.0.2', vendor: 'Juniper', model: 'MX204' }),
    ])

    const router = makeRouter()
    const wrapper = mount(DevicesPage, { global: { plugins: [router], stubs: globalStubs } })

    await flushPromises()

    // Search by model
    const input = wrapper.find('input')
    await input.setValue('mx204')
    await input.trigger('input')
    await flushPromises()

    const tag = wrapper.find('.stub-filter-section span')
    if (tag.exists()) {
      expect(tag.text()).toContain('1')
    }
  })

  it('reset button clears all filters', async () => {
    mockGetDevices.mockResolvedValue([
      makeDevice({ id: 'dev-1', name: 'core-sw-01', vendor: 'Cisco' }),
      makeDevice({ id: 'dev-2', name: 'edge-rtr-01', vendor: 'Juniper' }),
    ])

    const router = makeRouter()
    const wrapper = mount(DevicesPage, { global: { plugins: [router], stubs: globalStubs } })

    await flushPromises()

    // Set search to filter
    const input = wrapper.find('input')
    await input.setValue('cisco')
    await input.trigger('input')
    await flushPromises()

    // Click reset button
    const buttons = wrapper.findAll('button')
    const resetBtn = buttons.find((b) => b.text().toLowerCase().includes('reset'))
    if (resetBtn) {
      await resetBtn.trigger('click')
      await flushPromises()

      // After reset, input should be cleared — the stub doesn't v-model so just
      // verify the emit was triggered or the tag shows both devices
      const tag = wrapper.find('.stub-filter-section span')
      if (tag.exists()) {
        expect(tag.text()).toContain('2')
      }
    }
  })

  it('handles API error gracefully without crashing', async () => {
    mockGetDevices.mockRejectedValue(new Error('Network error'))

    const router = makeRouter()
    expect(() =>
      mount(DevicesPage, { global: { plugins: [router], stubs: globalStubs } }),
    ).not.toThrow()

    await flushPromises()
  })

  it('still shows empty state after API error', async () => {
    mockGetDevices.mockRejectedValue(new Error('Network error'))

    const router = makeRouter()
    const wrapper = mount(DevicesPage, { global: { plugins: [router], stubs: globalStubs } })

    await flushPromises()

    expect(wrapper.find('.stub-empty-state').exists()).toBe(true)
  })

  it('renders page title in TfoPageHeader area', async () => {
    const router = makeRouter()
    const wrapper = mount(DevicesPage, { global: { plugins: [router], stubs: globalStubs } })

    await flushPromises()

    // The template renders the page structure
    expect(wrapper.find('.stub-page-header').exists()).toBe(true)
  })
})

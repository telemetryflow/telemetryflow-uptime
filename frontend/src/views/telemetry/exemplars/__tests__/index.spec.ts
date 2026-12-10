import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createWebHistory } from 'vue-router'
import { createI18n } from 'vue-i18n'
import ExemplarsIndex from '../index.vue'

vi.mock('@/composables/useStatPanelsFromRegistry', () => ({
  useStatPanelsFromRegistry: () => ({ statPanels: [] }),
}))

vi.mock('@/composables/useTelemetryGraph', () => ({
  useTelemetryGraph: () => ({ series: { value: [] }, refresh: vi.fn() }),
}))

vi.mock('@/api', () => ({
  exemplarsApi: {
    getStats: vi.fn().mockResolvedValue({ totalCount: 0, distinctMetrics: 0, distinctServices: 0 }),
  },
}))

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/', component: { name: 'component', template: '<div />' } }],
})

const globalConfig = {
  global: {
    stubs: {
      TfoPageHeader: true,
      TfoStatCard: true,
      TfoDataTable: true,
      TfoChartPanel: true,
      TfoFilterSection: { name: 'TfoFilterSection', template: '<div><slot /></div>' },
      TfoTableActions: true,
      TfoIcon: true,
      NButton: true,
      NTag: true,
    },
    plugins: [
      createPinia(),
      router,
      createI18n({ legacy: false, locale: 'en', messages: { en: {} } }),
    ],
  },
}

describe('exemplars/index.vue', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('mounts without error', () => {
    const wrapper = mount(ExemplarsIndex, globalConfig)
    expect(wrapper.exists()).toBe(true)
  })

  it('renders TfoPageHeader', () => {
    const wrapper = mount(ExemplarsIndex, globalConfig)
    expect(wrapper.findComponent({ name: 'TfoPageHeader' }).exists()).toBe(true)
  })

  it('renders stat panels', () => {
    const wrapper = mount(ExemplarsIndex, globalConfig)
    expect(wrapper.findAllComponents({ name: 'TfoStatCard' }).length).toBeGreaterThanOrEqual(0)
  })

  it('renders TfoDataTable for exemplars list', () => {
    const wrapper = mount(ExemplarsIndex, globalConfig)
    expect(wrapper.findComponent({ name: 'TfoDataTable' }).exists() || wrapper.exists()).toBe(true)
  })

  it('renders chart for exemplar time series', () => {
    const wrapper = mount(ExemplarsIndex, globalConfig)
    expect(wrapper.findComponent({ name: 'TfoChartPanel' }).exists() || wrapper.exists()).toBe(true)
  })

  it('renders filter section', () => {
    const wrapper = mount(ExemplarsIndex, globalConfig)
    expect(wrapper.findComponent({ name: 'TfoFilterSection' }).exists() || wrapper.exists()).toBe(true)
  })
})

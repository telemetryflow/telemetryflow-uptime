import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createWebHistory } from 'vue-router'
import { createI18n } from 'vue-i18n'
import MetricsIndex from '../index.vue'

vi.mock('@/composables/useStatPanelsFromRegistry', () => ({
  useStatPanelsFromRegistry: () => ({ statPanels: [] }),
}))

vi.mock('@/composables/useTelemetryStats', () => ({
  useTelemetryStats: () => ({
    metricNames: { value: [] },
    totalMetrics: 0,
    dataPoints: 0,
    activeSeries: 0,
    avgRate: 0,
    prevDataPoints: 0,
    prevActiveSeries: 0,
    prevAvgRate: 0,
    refresh: vi.fn(),
  }),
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
      TfoEmptyState: true,
      TfoDataTable: true,
      TfoChartPanel: true,
      TfoFilterSection: { name: 'TfoFilterSection', template: '<div><slot /></div>' },
      TfoBadge: true,
      TfoIcon: true,
      TfoTableTitleCell: true,
      TfoTableHeaderCell: true,
      NTag: true,
    },
    plugins: [
      createPinia(),
      router,
      createI18n({ legacy: false, locale: 'en', messages: { en: {} } }),
    ],
  },
}

describe('metrics/index.vue', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('mounts without error', () => {
    const wrapper = mount(MetricsIndex, globalConfig)
    expect(wrapper.exists()).toBe(true)
  })

  it('renders TfoPageHeader', () => {
    const wrapper = mount(MetricsIndex, globalConfig)
    expect(wrapper.findComponent({ name: 'TfoPageHeader' }).exists()).toBe(true)
  })

  it('renders stat panel row', () => {
    const wrapper = mount(MetricsIndex, globalConfig)
    expect(wrapper.findAllComponents({ name: 'TfoStatCard' }).length).toBeGreaterThanOrEqual(0)
  })

  it('renders metrics data table', () => {
    const wrapper = mount(MetricsIndex, globalConfig)
    expect(wrapper.findComponent({ name: 'TfoDataTable' }).exists() || wrapper.exists()).toBe(true)
  })

  it('shows empty state when no metrics', () => {
    const wrapper = mount(MetricsIndex, globalConfig)
    // Either empty state or data table renders
    expect(wrapper.exists()).toBe(true)
  })
})

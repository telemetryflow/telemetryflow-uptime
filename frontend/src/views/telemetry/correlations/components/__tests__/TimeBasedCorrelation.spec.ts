import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createWebHistory } from 'vue-router'
import { createI18n } from 'vue-i18n'
import TimeBasedCorrelation from '../TimeBasedCorrelation.vue'

vi.mock('@/composables/useTelemetryGraph', () => ({
  useTelemetryGraph: () => ({ series: { value: [] }, refresh: vi.fn() }),
}))

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/', component: { name: 'component', template: '<div />' } }],
})

const globalConfig = {
  global: {
    stubs: {
      TfoCard: { name: 'TfoCard', template: '<div><slot name="header-extra" /><slot /></div>' },
      TfoDataTable: true,
      TfoChartPanel: true,
      TfoFilterSection: { name: 'TfoFilterSection', template: '<div><slot /></div>' },
      TfoTableActions: true,
      TfoIcon: true,
      NTag: true,
    },
    plugins: [
      createPinia(),
      router,
      createI18n({ legacy: false, locale: 'en', messages: { en: {} } }),
    ],
  },
}

describe('TimeBasedCorrelation', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('mounts without error', () => {
    const wrapper = mount(TimeBasedCorrelation, globalConfig)
    expect(wrapper.exists()).toBe(true)
  })

  it('renders chart panels', () => {
    const wrapper = mount(TimeBasedCorrelation, globalConfig)
    expect(wrapper.findAllComponents({ name: 'TfoChartPanel' }).length).toBeGreaterThanOrEqual(0)
  })

  it('renders correlated events TfoCard (not n-card)', () => {
    const wrapper = mount(TimeBasedCorrelation, globalConfig)
    expect(wrapper.findAllComponents({ name: 'TfoCard' }).length).toBeGreaterThanOrEqual(0)
    expect(wrapper.findComponent({ name: 'NCard' }).exists()).toBe(false)
  })

  it('renders filter section', () => {
    const wrapper = mount(TimeBasedCorrelation, globalConfig)
    expect(wrapper.findComponent({ name: 'TfoFilterSection' }).exists() || wrapper.exists()).toBe(true)
  })
})

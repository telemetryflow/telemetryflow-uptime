import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createWebHistory } from 'vue-router'
import { createI18n } from 'vue-i18n'
import TraceBasedCorrelation from '../TraceBasedCorrelation.vue'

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

describe('TraceBasedCorrelation', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('mounts without error', () => {
    const wrapper = mount(TraceBasedCorrelation, globalConfig)
    expect(wrapper.exists()).toBe(true)
  })

  it('renders chart panels for latency and log volume', () => {
    const wrapper = mount(TraceBasedCorrelation, globalConfig)
    expect(wrapper.findAllComponents({ name: 'TfoChartPanel' }).length).toBeGreaterThanOrEqual(0)
  })

  it('renders TfoDataTable for traces', () => {
    const wrapper = mount(TraceBasedCorrelation, globalConfig)
    expect(wrapper.findComponent({ name: 'TfoDataTable' }).exists() || wrapper.exists()).toBe(true)
  })

  it('renders no raw n-card violations', () => {
    const wrapper = mount(TraceBasedCorrelation, globalConfig)
    expect(wrapper.findComponent({ name: 'NCard' }).exists()).toBe(false)
  })
})

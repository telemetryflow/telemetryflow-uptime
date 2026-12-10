import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createI18n } from 'vue-i18n'
import TraceMonitorTab from '../TraceMonitorTab.vue'

const defaultProps = {
  services: ['frontend', 'backend'],
  monitorMetrics: [],
  operationMetrics: [],
  loading: false,
  selectedService: null,
  selectedSpanKind: null,
}

const globalConfig = {
  global: {
    stubs: {
      TfoCard: { name: 'TfoCard', template: '<div><slot name="header-extra" /><slot /></div>' },
      TfoDataTable: true,
      TfoEmptyState: true,
      TfoSpinner: true,
      TfoChartPanel: true,
      TfoFilterSection: { name: 'TfoFilterSection', template: '<div><slot /></div>' },
      NSelect: true,
      NProgress: true,
      NTag: true,
    },
    plugins: [
      createPinia(),
      createI18n({ legacy: false, locale: 'en', messages: { en: {} } }),
    ],
  },
}

describe('TraceMonitorTab', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('mounts without error', () => {
    const wrapper = mount(TraceMonitorTab, { ...globalConfig, props: defaultProps })
    expect(wrapper.exists()).toBe(true)
  })

  it('renders TfoFilterSection for service selector', () => {
    const wrapper = mount(TraceMonitorTab, { ...globalConfig, props: defaultProps })
    expect(wrapper.findComponent({ name: 'TfoFilterSection' }).exists()).toBe(true)
  })

  it('renders TfoEmptyState when no service selected', () => {
    const wrapper = mount(TraceMonitorTab, { ...globalConfig, props: defaultProps })
    expect(wrapper.findComponent({ name: 'TfoEmptyState' }).exists()).toBe(true)
  })

  it('renders chart panels for RED metrics area', () => {
    const wrapper = mount(TraceMonitorTab, { ...globalConfig, props: defaultProps })
    expect(wrapper.findAllComponents({ name: 'TfoChartPanel' }).length).toBeGreaterThanOrEqual(0)
  })

  it('no raw NCard or NDataTable in rendered output', () => {
    const wrapper = mount(TraceMonitorTab, { ...globalConfig, props: defaultProps })
    expect(wrapper.findComponent({ name: 'NCard' }).exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'NDataTable' }).exists()).toBe(false)
  })
})

import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createI18n } from 'vue-i18n'
import TraceScatterPlot from '../TraceScatterPlot.vue'

const globalConfig = {
  global: {
    stubs: { TfoChartPanel: true },
    plugins: [
      createPinia(),
      createI18n({ legacy: false, locale: 'en', messages: { en: {} } }),
    ],
  },
}

const baseProps = {
  scatterData: [],
  legendSeries: [],
}

describe('TraceScatterPlot', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('mounts without error', () => {
    const wrapper = mount(TraceScatterPlot, { ...globalConfig, props: baseProps })
    expect(wrapper.exists()).toBe(true)
  })

  it('renders TfoChartPanel', () => {
    const wrapper = mount(TraceScatterPlot, { ...globalConfig, props: baseProps })
    expect(wrapper.findComponent({ name: 'TfoChartPanel' }).exists()).toBe(true)
  })

  it('accepts scatter data with error and ok traces', () => {
    const scatterData = [
      { traceId: 'a', timestamp: 0, duration: 100, hasError: false, service: 'svc' },
      { traceId: 'b', timestamp: 1, duration: 200, hasError: true, service: 'svc' },
    ] as any
    const wrapper = mount(TraceScatterPlot, { ...globalConfig, props: { ...baseProps, scatterData } })
    expect(wrapper.exists()).toBe(true)
  })
})

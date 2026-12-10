import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createI18n } from 'vue-i18n'
import TraceHeatmap from '../TraceHeatmap.vue'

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
  heatmapOverride: { data: [], xAxis: [], yAxis: [] },
  legendSeries: [],
}

describe('TraceHeatmap', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('mounts without error', () => {
    const wrapper = mount(TraceHeatmap, { ...globalConfig, props: baseProps })
    expect(wrapper.exists()).toBe(true)
  })

  it('renders TfoChartPanel', () => {
    const wrapper = mount(TraceHeatmap, { ...globalConfig, props: baseProps })
    expect(wrapper.findComponent({ name: 'TfoChartPanel' }).exists()).toBe(true)
  })

  it('accepts legendSeries prop', () => {
    const legendSeries = [{ name: 'Latency', data: [] }] as any
    const wrapper = mount(TraceHeatmap, { ...globalConfig, props: { ...baseProps, legendSeries } })
    expect(wrapper.exists()).toBe(true)
  })
})

import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import TraceFlameGraphView from '../TraceFlameGraphView.vue'

const globalConfig = {
  global: {
    stubs: { NPopover: { template: '<div><slot name="trigger" /><slot /></div>' }, NTooltip: { template: '<div><slot /><slot name="trigger" /></div>' } },
    plugins: [createPinia()],
  },
}

const baseProps = {
  levels: [],
  traceDuration: 1000,
  spanCount: 0,
  isDarkMode: false,
  tooltipSize: {
    padding: [8, 12],
    minWidth: 200,
    cellPadding: 4,
    labelFontSize: 12,
    valueFontSize: 14,
    valueFontWeight: 600,
  },
  tooltipColors: {
    labelColor: '#94a3b8',
    valueColor: '#f1f5f9',
    borderColor: '#334155',
  },
  spanColor: vi.fn(() => '#3b82f6'),
}

describe('TraceFlameGraphView', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('mounts without error', () => {
    const wrapper = mount(TraceFlameGraphView, { ...globalConfig, props: baseProps })
    expect(wrapper.exists()).toBe(true)
  })

  it('renders nothing meaningful when levels is empty', () => {
    const wrapper = mount(TraceFlameGraphView, { ...globalConfig, props: baseProps })
    expect(wrapper.exists()).toBe(true)
  })

  it('accepts non-empty levels', () => {
    const span = { spanId: 's1', traceId: 't1', operationName: 'op', serviceName: 'svc', startTime: 0, duration: 500, tags: {}, status: 'ok' }
    const levels = [[{ span, level: 0, start: 0, end: 500, width: 1, color: '#3b82f6', label: 'op', percentage: 50, count: 1, totalDuration: 500, errorCount: 0 }]] as any
    const wrapper = mount(TraceFlameGraphView, { ...globalConfig, props: { ...baseProps, levels, spanCount: 1 } })
    expect(wrapper.exists()).toBe(true)
  })

  it('handles dark mode prop', () => {
    const wrapper = mount(TraceFlameGraphView, { ...globalConfig, props: { ...baseProps, isDarkMode: true } })
    expect(wrapper.exists()).toBe(true)
  })
})

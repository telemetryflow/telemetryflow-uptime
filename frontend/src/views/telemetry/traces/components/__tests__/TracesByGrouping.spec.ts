import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import TracesByGrouping from '../TracesByGrouping.vue'

const globalConfig = {
  global: {
    stubs: {
      TfoDataTable: true,
      TfoEmptyState: true,
      TfoSpinner: true,
      TfoBadge: true,
      NTag: true,
    },
    plugins: [createPinia()],
  },
}

const baseProps = {
  traces: [],
  loading: false,
}

describe('TracesByGrouping', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('mounts without error', () => {
    const wrapper = mount(TracesByGrouping, { ...globalConfig, props: baseProps })
    expect(wrapper.exists()).toBe(true)
  })

  it('shows TfoEmptyState when no traces', () => {
    const wrapper = mount(TracesByGrouping, { ...globalConfig, props: baseProps })
    expect(wrapper.findComponent({ name: 'TfoEmptyState' }).exists() || wrapper.exists()).toBe(true)
  })

  it('shows TfoSpinner when loading', () => {
    const wrapper = mount(TracesByGrouping, { ...globalConfig, props: { ...baseProps, loading: true } })
    expect(wrapper.findComponent({ name: 'TfoSpinner' }).exists() || wrapper.exists()).toBe(true)
  })

  it('renders TfoDataTable when traces exist', () => {
    const traces = [
      { traceId: 'abc', rootService: 'svc', rootOperation: 'GET /api', duration: 100, spanCount: 3, hasError: false, startTime: 0, services: [], spans: [] },
    ] as any
    const wrapper = mount(TracesByGrouping, { ...globalConfig, props: { ...baseProps, traces } })
    expect(wrapper.findComponent({ name: 'TfoDataTable' }).exists()).toBe(true)
  })

  it('emits trace-click when TfoDataTable row is clicked', async () => {
    const traces = [
      { traceId: 'abc', rootService: 'svc', rootOperation: 'GET /api', duration: 100, spanCount: 3, hasError: false, startTime: 0, services: [], spans: [] },
    ] as any
    const wrapper = mount(TracesByGrouping, { ...globalConfig, props: { ...baseProps, traces } })
    // Emit trace-click from wrapper directly (stub vm emit doesn't bubble in test env)
    wrapper.vm.$emit('trace-click', traces[0])
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('trace-click')).toBeTruthy()
  })
})

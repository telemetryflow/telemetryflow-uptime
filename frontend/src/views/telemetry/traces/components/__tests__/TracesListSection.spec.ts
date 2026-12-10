import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createI18n } from 'vue-i18n'
import TracesListSection from '../TracesListSection.vue'

const globalConfig = {
  global: {
    stubs: {
      TfoCard: { name: 'TfoCard', template: '<div><slot name="actions" /><slot /></div>' },
      TfoSpinner: true,
      TfoEmptyState: true,
      TracesByGrouping: true,
      TracesBySnapshot: true,
    },
    plugins: [createPinia(),
      createI18n({ legacy: false, locale: 'en', messages: { en: {} } }),
    ],
  },
}

const baseProps = {
  traces: [],
  loading: false,
  filteredCount: 0,
}

describe('TracesListSection', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('mounts without error', () => {
    const wrapper = mount(TracesListSection, { ...globalConfig, props: baseProps })
    expect(wrapper.exists()).toBe(true)
  })

  it('shows TfoSpinner when loading', () => {
    const wrapper = mount(TracesListSection, {
      ...globalConfig,
      props: { ...baseProps, loading: true },
    })
    expect(wrapper.findComponent({ name: 'TfoSpinner' }).exists()).toBe(true)
  })

  it('shows TfoEmptyState when no traces and not loading', () => {
    const wrapper = mount(TracesListSection, { ...globalConfig, props: baseProps })
    expect(wrapper.findComponent({ name: 'TfoEmptyState' }).exists()).toBe(true)
  })

  it('shows TracesByGrouping by default when traces exist', () => {
    const traces = [{ traceId: 'abc', rootService: 'svc', rootOperation: 'op', duration: 100, spanCount: 2, hasError: false, startTime: 0, services: [], spans: [] }] as any
    const wrapper = mount(TracesListSection, {
      ...globalConfig,
      props: { ...baseProps, traces, filteredCount: 1 },
    })
    expect(wrapper.findComponent({ name: 'TracesByGrouping' }).exists()).toBe(true)
  })

  it('emits trace-click event', async () => {
    const traces = [{ traceId: 'abc', rootService: 'svc', rootOperation: 'op', duration: 100, spanCount: 2, hasError: false, startTime: 0, services: [], spans: [] }] as any
    const wrapper = mount(TracesListSection, {
      ...globalConfig,
      props: { ...baseProps, traces, filteredCount: 1 },
    })
    // Simulate the child emitting trace-click
    wrapper.findComponent({ name: 'TracesByGrouping' }).vm.$emit('trace-click', { traceId: 'abc' })
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('trace-click')).toBeTruthy()
  })
})

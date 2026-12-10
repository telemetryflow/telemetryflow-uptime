import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createI18n } from 'vue-i18n'
import TraceNodeGraphCard from '../TraceNodeGraphCard.vue'

const globalConfig = {
  global: {
    stubs: {
      TraceNodeGraph: true,
      TfoIcon: true,
      NButton: true,
    },
    plugins: [
      createPinia(),
      createI18n({ legacy: false, locale: 'en', messages: { en: {} } }),
    ],
  },
}

const baseProps = {
  spans: [],
  traceDuration: 1000,
  serviceCount: 1,
}

describe('TraceNodeGraphCard', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('mounts without error', () => {
    const wrapper = mount(TraceNodeGraphCard, { ...globalConfig, props: baseProps })
    expect(wrapper.exists()).toBe(true)
  })

  it('renders TraceNodeGraph child', () => {
    const wrapper = mount(TraceNodeGraphCard, { ...globalConfig, props: baseProps })
    expect(wrapper.findComponent({ name: 'TraceNodeGraph' }).exists()).toBe(true)
  })

  it('accepts spans and service count props', () => {
    const spans = [
      { spanId: 's1', traceId: 't1', operationName: 'GET /api', serviceName: 'svc-a', startTime: 0, duration: 100, tags: {}, status: 'ok', parentSpanId: null },
    ] as any
    const wrapper = mount(TraceNodeGraphCard, { ...globalConfig, props: { spans, traceDuration: 500, serviceCount: 1 } })
    expect(wrapper.exists()).toBe(true)
  })
})

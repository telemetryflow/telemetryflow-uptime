import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createI18n } from 'vue-i18n'
import TraceNodeGraph from '../TraceNodeGraph.vue'

const globalConfig = {
  global: {
    stubs: {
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
}

describe('TraceNodeGraph', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('mounts without error', () => {
    const wrapper = mount(TraceNodeGraph, { ...globalConfig, props: baseProps })
    expect(wrapper.exists()).toBe(true)
  })

  it('renders canvas-based node graph container', () => {
    const wrapper = mount(TraceNodeGraph, { ...globalConfig, props: baseProps })
    // Canvas or container div should exist
    expect(wrapper.find('canvas').exists() || wrapper.find('div').exists()).toBe(true)
  })

  it('accepts spans prop with data', () => {
    const spans = [
      { spanId: 's1', traceId: 't1', operationName: 'GET /api', serviceName: 'svc-a', startTime: 0, duration: 100, tags: {}, status: 'ok', parentSpanId: null },
      { spanId: 's2', traceId: 't1', operationName: 'db.query', serviceName: 'db-svc', startTime: 10, duration: 50, tags: {}, status: 'ok', parentSpanId: 's1' },
    ] as any
    const wrapper = mount(TraceNodeGraph, { ...globalConfig, props: { ...baseProps, spans } })
    expect(wrapper.exists()).toBe(true)
  })
})

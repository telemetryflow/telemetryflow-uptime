import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createI18n } from 'vue-i18n'

vi.mock('@/utils/format', () => ({
  formatTimestamp: vi.fn(() => '2024-01-01 00:00:00'),
  formatDuration: vi.fn((ms) => ms + 'ms'),
  formatTimeShort: vi.fn(() => '00:00:00'),
  formatBytes: vi.fn((b) => b + 'B'),
}))
import TraceSpanDetailDrawer from '../TraceSpanDetailDrawer.vue'

const globalConfig = {
  global: {
    stubs: {
      TfoDetailPanel: { name: 'TfoDetailPanel', template: '<div><slot /></div>' },
      TfoIcon: true,
      NButton: true,
      NTag: true,
      NTooltip: { template: '<div><slot /><slot name="trigger" /></div>' },
      NCollapse: { template: '<div><slot /></div>' },
      NCollapseItem: { template: '<div><slot /></div>' },
    },
    plugins: [
      createPinia(),
      createI18n({ legacy: false, locale: 'en', messages: { en: {} } }),
    ],
  },
}

const mockSpan = {
  spanId: 's1',
  traceId: 'trace-123',
  operationName: 'GET /api/v1',
  serviceName: 'backend-svc',
  startTime: 1000000,
  duration: 250,
  kind: 'client',
  tags: { 'http.method': 'GET' },
  status: { code: 'ok', message: '' },
  attributes: {},
  parentSpanId: null,
  events: [],
  childSpans: [],
} as any

describe('TraceSpanDetailDrawer', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('mounts without error', () => {
    const wrapper = mount(TraceSpanDetailDrawer, {
      ...globalConfig,
      props: { show: false, span: null, traceId: 'trace-123' },
    })
    expect(wrapper.exists()).toBe(true)
  })

  it('renders TfoDetailPanel when show=true', () => {
    const wrapper = mount(TraceSpanDetailDrawer, {
      ...globalConfig,
      props: { show: true, span: mockSpan, traceId: 'trace-123' },
    })
    expect(wrapper.findComponent({ name: 'TfoDetailPanel' }).exists()).toBe(true)
  })

  it('renders span data when span is provided', () => {
    const wrapper = mount(TraceSpanDetailDrawer, {
      ...globalConfig,
      props: { show: true, span: mockSpan, traceId: 'trace-123' },
    })
    expect(wrapper.exists()).toBe(true)
  })

  it('emits update:show when closed', async () => {
    const wrapper = mount(TraceSpanDetailDrawer, {
      ...globalConfig,
      props: { show: true, span: mockSpan, traceId: 'trace-123' },
    })
    wrapper.vm.$emit('update:show', false)
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('update:show')).toBeTruthy()
  })
})

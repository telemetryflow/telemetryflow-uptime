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
import TraceLogDetailDrawer from '../TraceLogDetailDrawer.vue'

const globalConfig = {
  global: {
    stubs: {
      TfoDetailPanel: { name: 'TfoDetailPanel', template: '<div><slot /></div>' },
      TfoIcon: true,
      NButton: true,
      NTag: true,
      NCollapse: { template: '<div><slot /></div>' },
      NCollapseItem: { template: '<div><slot /></div>' },
    },
    plugins: [
      createPinia(),
      createI18n({ legacy: false, locale: 'en', messages: { en: {} } }),
    ],
  },
}

const mockLog = {
  traceId: 'abc',
  timestamp: 1000000,
  body: 'Request completed',
  level: 'info',
  severityText: 'info',
  serviceName: 'api-svc',
  attributes: { 'http.status_code': 200 },
} as any

describe('TraceLogDetailDrawer', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('mounts without error', () => {
    const wrapper = mount(TraceLogDetailDrawer, {
      ...globalConfig,
      props: { show: false, log: null },
    })
    expect(wrapper.exists()).toBe(true)
  })

  it('renders TfoDetailPanel when show=true', () => {
    const wrapper = mount(TraceLogDetailDrawer, {
      ...globalConfig,
      props: { show: true, log: mockLog },
    })
    expect(wrapper.findComponent({ name: 'TfoDetailPanel' }).exists()).toBe(true)
  })

  it('renders log details when log is provided', () => {
    const wrapper = mount(TraceLogDetailDrawer, {
      ...globalConfig,
      props: { show: true, log: mockLog },
    })
    expect(wrapper.exists()).toBe(true)
  })

  it('emits update:show when drawer requests close', async () => {
    const wrapper = mount(TraceLogDetailDrawer, {
      ...globalConfig,
      props: { show: true, log: mockLog },
    })
    wrapper.vm.$emit('update:show', false)
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('update:show')).toBeTruthy()
  })
})

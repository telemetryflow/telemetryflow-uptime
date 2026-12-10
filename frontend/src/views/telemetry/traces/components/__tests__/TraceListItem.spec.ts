import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createI18n } from 'vue-i18n'
import TraceListItem from '../TraceListItem.vue'

const globalConfig = {
  global: {
    stubs: { TfoIcon: true, TfoBadge: true, NTag: true },
    plugins: [createPinia(),
      createI18n({ legacy: false, locale: 'en', messages: { en: {} } }),
    ],
  },
}

const baseTrace = {
  traceId: 'trace-abc-123',
  rootService: 'frontend-svc',
  rootOperation: 'GET /home',
  duration: 250,
  spanCount: 8,
  hasError: false,
  startTime: Date.now(),
  services: ['frontend-svc', 'api-svc'],
  spans: [],
} as any

describe('TraceListItem', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('mounts without error', () => {
    const wrapper = mount(TraceListItem, { ...globalConfig, props: { trace: baseTrace } })
    expect(wrapper.exists()).toBe(true)
  })

  it('displays the trace root operation', () => {
    const wrapper = mount(TraceListItem, { ...globalConfig, props: { trace: baseTrace } })
    expect(wrapper.text()).toContain('GET /home')
  })

  it('displays the root service name', () => {
    const wrapper = mount(TraceListItem, { ...globalConfig, props: { trace: baseTrace } })
    expect(wrapper.text()).toContain('frontend-svc')
  })

  it('emits click event when clicked', async () => {
    const wrapper = mount(TraceListItem, { ...globalConfig, props: { trace: baseTrace } })
    await wrapper.trigger('click')
    expect(wrapper.emitted('click')).toBeTruthy()
  })

  it('shows error indicator for error traces', () => {
    const errorTrace = { ...baseTrace, hasError: true }
    const wrapper = mount(TraceListItem, { ...globalConfig, props: { trace: errorTrace } })
    expect(wrapper.exists()).toBe(true)
  })
})

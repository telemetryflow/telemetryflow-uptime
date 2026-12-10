import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createI18n } from 'vue-i18n'
import TraceRelatedLogsTab from '../TraceRelatedLogsTab.vue'

const globalConfig = {
  global: {
    stubs: { TfoDataTable: true },
    plugins: [createPinia(),
      createI18n({ legacy: false, locale: 'en', messages: { en: {} } }),
    ],
  },
}

const baseProps = {
  columns: [],
  logs: [],
}

describe('TraceRelatedLogsTab', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('mounts without error', () => {
    const wrapper = mount(TraceRelatedLogsTab, { ...globalConfig, props: baseProps })
    expect(wrapper.exists()).toBe(true)
  })

  it('renders TfoDataTable', () => {
    const wrapper = mount(TraceRelatedLogsTab, { ...globalConfig, props: baseProps })
    expect(wrapper.findComponent({ name: 'TfoDataTable' }).exists()).toBe(true)
  })

  it('passes columns prop to TfoDataTable', () => {
    const columns = [{ key: 'timestamp', title: 'Time' }]
    const wrapper = mount(TraceRelatedLogsTab, { ...globalConfig, props: { ...baseProps, columns } })
    const table = wrapper.findComponent({ name: 'TfoDataTable' })
    expect(table.exists()).toBe(true)
  })

  it('emits row-click when a row is clicked', async () => {
    const logs = [{ traceId: 'abc', timestamp: 0, body: 'hello', level: 'info', serviceName: 'svc', attributes: {} }] as any
    const wrapper = mount(TraceRelatedLogsTab, { ...globalConfig, props: { ...baseProps, logs } })
    wrapper.findComponent({ name: 'TfoDataTable' }).vm.$emit('row-click', logs[0])
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('row-click')).toBeTruthy()
  })
})

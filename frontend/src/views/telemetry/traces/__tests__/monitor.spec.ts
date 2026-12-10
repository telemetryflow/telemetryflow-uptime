import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createI18n } from 'vue-i18n'
import MonitorPage from '../monitor.vue'

const globalConfig = {
  global: {
    stubs: {
      TfoPageHeader: true,
      TraceMonitorTab: true,
      TracesTabNav: true,
      RouterLink: true,
    },
    plugins: [
      createPinia(),
      createI18n({ legacy: false, locale: 'en', messages: { en: {} } }),
    ],
  },
}

describe('traces/monitor.vue', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('mounts without error', () => {
    const wrapper = mount(MonitorPage, globalConfig)
    expect(wrapper.exists()).toBe(true)
  })

  it('renders TfoPageHeader', () => {
    const wrapper = mount(MonitorPage, globalConfig)
    expect(wrapper.findComponent({ name: 'TfoPageHeader' }).exists()).toBe(true)
  })

  it('renders TraceMonitorTab', () => {
    const wrapper = mount(MonitorPage, globalConfig)
    expect(wrapper.findComponent({ name: 'TraceMonitorTab' }).exists()).toBe(true)
  })
})

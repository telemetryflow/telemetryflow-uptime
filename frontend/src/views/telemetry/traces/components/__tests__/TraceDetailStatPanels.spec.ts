import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createI18n } from 'vue-i18n'
import TraceDetailStatPanels from '../TraceDetailStatPanels.vue'

const globalConfig = {
  global: {
    stubs: { TfoStatCard: true },
    plugins: [createPinia(),
      createI18n({ legacy: false, locale: 'en', messages: { en: {} } }),
    ],
  },
}

const baseProps = {
  traceStats: null,
  relatedLogsTotalCount: 0,
  relatedLogsErrorCount: 0,
  hasLogs: false,
}

describe('TraceDetailStatPanels', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('mounts without error', () => {
    const wrapper = mount(TraceDetailStatPanels, { ...globalConfig, props: baseProps })
    expect(wrapper.exists()).toBe(true)
  })

  it('renders nothing when traceStats is null', () => {
    const wrapper = mount(TraceDetailStatPanels, { ...globalConfig, props: baseProps })
    expect(wrapper.findComponent({ name: 'TfoStatCard' }).exists()).toBe(false)
  })

  it('renders stat cards when traceStats is provided', () => {
    const traceStats = {
      duration: '100ms',
      spanCount: 5,
      serviceCount: 2,
      errorCount: 0,
    }
    const wrapper = mount(TraceDetailStatPanels, {
      ...globalConfig,
      props: { ...baseProps, traceStats, hasLogs: false },
    })
    expect(wrapper.findAllComponents({ name: 'TfoStatCard' }).length).toBeGreaterThan(0)
  })

  it('shows log stat cards when hasLogs is true', () => {
    const traceStats = { duration: '100ms', spanCount: 5, serviceCount: 2, errorCount: 0 }
    const wrapper = mount(TraceDetailStatPanels, {
      ...globalConfig,
      props: { ...baseProps, traceStats, hasLogs: true, relatedLogsTotalCount: 10, relatedLogsErrorCount: 2 },
    })
    expect(wrapper.findAllComponents({ name: 'TfoStatCard' }).length).toBeGreaterThan(4)
  })
})

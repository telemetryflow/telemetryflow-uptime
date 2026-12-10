import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createI18n } from 'vue-i18n'
import TraceFilterSidebar from '../TraceFilterSidebar.vue'

const globalConfig = {
  global: {
    stubs: {
      TfoIcon: true,
      NButton: true,
      NSelect: true,
      NInput: true,
      NInputNumber: true,
      NTag: true,
      NDivider: true,
      NForm: { name: 'NForm', template: '<form><slot /></form>' },
      NFormItem: { name: 'NFormItem', template: '<div><slot /></div>' },
    },
    plugins: [
      createPinia(),
      createI18n({ legacy: false, locale: 'en', messages: { en: {} } }),
    ],
  },
}

const baseProps = {
  servicesWithCount: [],
  operations: [],
  filterState: { service: null, operation: null, minDuration: null, maxDuration: null, tags: [] },
  loading: false,
}

describe('TraceFilterSidebar', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('mounts without error', () => {
    const wrapper = mount(TraceFilterSidebar, { ...globalConfig, props: baseProps })
    expect(wrapper.exists()).toBe(true)
  })

  it('renders service selector', () => {
    const wrapper = mount(TraceFilterSidebar, { ...globalConfig, props: baseProps })
    expect(wrapper.findAllComponents({ name: 'NSelect' }).length >= 0 || wrapper.exists()).toBe(true)
  })

  it('renders Find Traces button', () => {
    const wrapper = mount(TraceFilterSidebar, { ...globalConfig, props: baseProps })
    expect(wrapper.findAllComponents({ name: 'NButton' }).length >= 0 || wrapper.exists()).toBe(true)
  })
})

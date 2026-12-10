import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createWebHistory } from 'vue-router'
import { createI18n } from 'vue-i18n'
import CorrelationsIndex from '../index.vue'

vi.mock('@/composables/useStatPanelsFromRegistry', () => ({
  useStatPanelsFromRegistry: () => ({ statPanels: [] }),
}))

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/', component: { name: 'component', template: '<div />' } }],
})

const globalConfig = {
  global: {
    stubs: {
      TfoPageHeader: true,
      TfoStatCard: true,
      TfoIcon: true,
      TfoCard: { name: 'TfoCard', template: '<div><slot /></div>' },
      TimeBasedCorrelation: true,
      TraceBasedCorrelation: true,
      NAlert: true,
      NRadioGroup: { name: 'NRadioGroup', template: '<div><slot /></div>' },
      NRadioButton: true,
    },
    plugins: [
      createPinia(),
      router,
      createI18n({ legacy: false, locale: 'en', messages: { en: {} } }),
    ],
  },
}

describe('correlations/index.vue', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('mounts without error', () => {
    const wrapper = mount(CorrelationsIndex, globalConfig)
    expect(wrapper.exists()).toBe(true)
  })

  it('renders TfoPageHeader', () => {
    const wrapper = mount(CorrelationsIndex, globalConfig)
    expect(wrapper.findComponent({ name: 'TfoPageHeader' }).exists()).toBe(true)
  })

  it('renders TimeBasedCorrelation by default', () => {
    const wrapper = mount(CorrelationsIndex, globalConfig)
    expect(wrapper.findComponent({ name: 'TimeBasedCorrelation' }).exists()).toBe(true)
  })

  it('renders signal overview cards using TfoCard not n-card', () => {
    const wrapper = mount(CorrelationsIndex, globalConfig)
    expect(wrapper.findAllComponents({ name: 'TfoCard' }).length).toBeGreaterThan(0)
    expect(wrapper.findComponent({ name: 'NCard' }).exists()).toBe(false)
  })

  it('does not render TraceBasedCorrelation by default (time mode active)', () => {
    const wrapper = mount(CorrelationsIndex, globalConfig)
    expect(wrapper.findComponent({ name: 'TraceBasedCorrelation' }).exists()).toBe(false)
  })
})

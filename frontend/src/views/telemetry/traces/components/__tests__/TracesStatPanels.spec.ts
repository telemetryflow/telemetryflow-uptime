import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import TracesStatPanels from '../TracesStatPanels.vue'

const globalConfig = {
  global: {
    stubs: { TfoStatCard: true },
    plugins: [createPinia()],
  },
}

describe('TracesStatPanels', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('mounts without error', () => {
    const wrapper = mount(TracesStatPanels, { ...globalConfig, props: { statCards: [] } })
    expect(wrapper.exists()).toBe(true)
  })

  it('renders one TfoStatCard per stat card', () => {
    const statCards = [
      { title: 'Total Traces', value: 100, icon: 'flow' },
      { title: 'Services', value: 5, icon: 'cube' },
    ]
    const wrapper = mount(TracesStatPanels, { ...globalConfig, props: { statCards } })
    expect(wrapper.findAllComponents({ name: 'TfoStatCard' })).toHaveLength(2)
  })

  it('renders no stat cards when array is empty', () => {
    const wrapper = mount(TracesStatPanels, { ...globalConfig, props: { statCards: [] } })
    expect(wrapper.findAllComponents({ name: 'TfoStatCard' })).toHaveLength(0)
  })

  it('renders a grid container', () => {
    const wrapper = mount(TracesStatPanels, { ...globalConfig, props: { statCards: [] } })
    expect(wrapper.find('.grid').exists()).toBe(true)
  })
})

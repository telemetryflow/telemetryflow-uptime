import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createWebHistory } from 'vue-router'
import { createI18n } from 'vue-i18n'
import TracesIndex from '../index.vue'

vi.mock('../useTracesData', () => ({
  useTracesData: () => ({
    mappedStatCards: [],
    scatterLegendSeries: [],
    heatmapOverride: { data: [], xAxis: [], yAxis: [] },
    heatmapLegendSeries: [],
    handleFilterUpdate: vi.fn(),
    handleServiceChange: vi.fn(),
    handleFindTraces: vi.fn(),
  }),
}))

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/', component: { name: 'component', template: '<div />' } }],
})

const globalConfig = {
  global: {
    stubs: {
      TfoCard: { name: 'TfoCard', template: '<div><slot /></div>' },
      TfoPageHeader: true,
      TfoSidebarLayout: { name: 'TfoSidebarLayout', template: '<div><slot name="sidebar" /><slot /></div>' },
      TraceFilterSidebar: true,
      TracesStatPanels: true,
      TracesListSection: true,
      TraceScatterPlot: true,
      TraceHeatmap: true,
      RouterView: true,
      RouterLink: true,
    },
    plugins: [
      createPinia(),
      router,
      createI18n({ legacy: false, locale: 'en', messages: { en: {} } }),
    ],
  },
}

describe('traces/index.vue', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('mounts without error', () => {
    const wrapper = mount(TracesIndex, globalConfig)
    expect(wrapper.exists()).toBe(true)
  })

  it('renders TfoPageHeader', () => {
    const wrapper = mount(TracesIndex, globalConfig)
    expect(wrapper.findComponent({ name: 'TfoPageHeader' }).exists()).toBe(true)
  })

  it('renders TfoSidebarLayout', () => {
    const wrapper = mount(TracesIndex, globalConfig)
    expect(wrapper.findComponent({ name: 'TfoSidebarLayout' }).exists()).toBe(true)
  })

  it('renders TraceFilterSidebar in sidebar slot', () => {
    const wrapper = mount(TracesIndex, globalConfig)
    expect(wrapper.findComponent({ name: 'TraceFilterSidebar' }).exists()).toBe(true)
  })

  it('renders TracesListSection', () => {
    const wrapper = mount(TracesIndex, globalConfig)
    expect(wrapper.findComponent({ name: 'TracesListSection' }).exists()).toBe(true)
  })

  it('renders stat panels and charts', () => {
    const wrapper = mount(TracesIndex, globalConfig)
    expect(wrapper.findComponent({ name: 'TracesStatPanels' }).exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'TraceScatterPlot' }).exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'TraceHeatmap' }).exists()).toBe(true)
  })
})

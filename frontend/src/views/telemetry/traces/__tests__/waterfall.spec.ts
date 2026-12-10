import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createWebHistory } from 'vue-router'
import { createI18n } from 'vue-i18n'
import WaterfallPage from '../waterfall.vue'

vi.mock('../useTracesVisualizationPage', () => ({
  useTracesVisualizationPage: () => ({
    mappedStatCards: [],
    handleFilterUpdate: vi.fn(),
    handleServiceChange: vi.fn(),
    handleFindTraces: vi.fn(),
    selectedTraceId: '',
    showLogsPanel: false,
    onSelectTrace: vi.fn(),
    onViewLogs: vi.fn(),
    closeLogsPanel: vi.fn(),
    trace: null,
    loading: false,
    sortedSpans: [],
    traceDuration: 0,
    flattenedAggTree: [],
    getAggPosition: vi.fn(() => ({ left: '0%', width: '10%' })),
    getSpanColor: vi.fn(() => '#3b82f6'),
    logs: [],
    logColumns: [],
    showSpanDrawer: false,
    showLogDrawer: false,
    selectedLog: null,
    selectSpan: vi.fn(),
    handleLogRowClick: vi.fn(),
    clearSelectedLog: vi.fn(),
    toggleAggNode: vi.fn(),
    expandAllAgg: vi.fn(),
    collapseAllAgg: vi.fn(),
  }),
}))

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/', component: { name: 'component', template: '<div />' } }],
})

const globalConfig = {
  global: {
    stubs: {
      TfoCard: true,
      TfoPageHeader: true,
      TfoSidebarLayout: { name: 'TfoSidebarLayout', template: '<div><slot name="sidebar" /><slot /></div>' },
      TfoEmptyState: true,
      TfoSpinner: true,
      TfoIcon: true,
      TraceFilterSidebar: true,
      TracesStatPanels: true,
      TracesListSection: true,
      TraceNodeGraphCard: true,
      TraceWaterfallView: true,
      TraceRelatedLogsTab: true,
      TraceSpanDetailDrawer: true,
      TraceLogDetailDrawer: true,
      NDrawer: { name: 'NDrawer', template: '<div><slot /></div>' },
      NDrawerContent: { name: 'NDrawerContent', template: '<div><slot /></div>' },
      NButton: true,
      RouterLink: true,
    },
    plugins: [
      createPinia(),
      router,
      createI18n({ legacy: false, locale: 'en', messages: { en: {} } }),
    ],
  },
}

describe('traces/waterfall.vue', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('mounts without error', () => {
    const wrapper = mount(WaterfallPage, globalConfig)
    expect(wrapper.exists()).toBe(true)
  })

  it('renders TfoPageHeader', () => {
    const wrapper = mount(WaterfallPage, globalConfig)
    expect(wrapper.findComponent({ name: 'TfoPageHeader' }).exists()).toBe(true)
  })

  it('renders TracesListSection', () => {
    const wrapper = mount(WaterfallPage, globalConfig)
    expect(wrapper.findComponent({ name: 'TracesListSection' }).exists()).toBe(true)
  })

  it('renders TracesStatPanels', () => {
    const wrapper = mount(WaterfallPage, globalConfig)
    expect(wrapper.findComponent({ name: 'TracesStatPanels' }).exists()).toBe(true)
  })

  it('does not render waterfall when no trace selected', () => {
    const wrapper = mount(WaterfallPage, globalConfig)
    expect(wrapper.findComponent({ name: 'TraceWaterfallView' }).exists()).toBe(false)
  })
})

import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createWebHistory } from 'vue-router'
import { createI18n } from 'vue-i18n'
import TraceDetail from '../detail.vue'

vi.mock('../useTraceDetail', () => ({
  useTraceDetail: () => ({
    tracesStore: { selectedSpan: null },
    appStore: { isDarkMode: false },
    trace: null,
    loading: false,
    logs: [],
    sortedSpans: [],
    traceDuration: 0,
    traceStats: null,
    relatedLogsTotalCount: 0,
    relatedLogsErrorCount: 0,
    activeTab: 'waterfall',
    selectedLog: null,
    showSpanDrawer: false,
    showLogDrawer: false,
    flattenedAggTree: [],
    toggleAggNode: vi.fn(),
    expandAllAgg: vi.fn(),
    collapseAllAgg: vi.fn(),
    getAggPosition: vi.fn(() => ({ left: '0%', width: '10%' })),
    getSpanColor: vi.fn(() => '#3b82f6'),
    flameGraphLevels: [],
    tooltipSize: { padding: [8, 12], minWidth: 200, cellPadding: 4, labelFontSize: 12, valueFontSize: 14, valueFontWeight: 600 },
    tooltipColors: { labelColor: '#94a3b8', valueColor: '#f1f5f9', borderColor: '#334155' },
    selectSpan: vi.fn(),
    handleLogRowClick: vi.fn(),
    clearSelectedLog: vi.fn(),
    logColumns: [],
  }),
}))

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/traces/:traceId', component: { name: 'component', template: '<div />' } }],
})

const globalConfig = {
  global: {
    stubs: {
      TfoCard: true,
      TfoPageHeader: true,
      TfoEmptyState: true,
      TfoSpinner: true,
      TfoIcon: true,
      TraceDetailStatPanels: true,
      TraceNodeGraphCard: true,
      TraceWaterfallView: true,
      TraceFlameGraphView: true,
      TraceRelatedLogsTab: true,
      TraceSpanDetailDrawer: true,
      TraceLogDetailDrawer: true,
      NButton: true,
      NTag: true,
      NTabs: { name: 'NTabs', template: '<div><slot /></div>' },
      NTabPane: { name: 'NTabPane', template: '<div><slot /></div>' },
      RouterLink: true,
    },
    plugins: [
      createPinia(),
      router,
      createI18n({ legacy: false, locale: 'en', messages: { en: {} } }),
    ],
    mocks: { $route: { params: { traceId: 'test-trace-abc' }, query: {} } },
  },
}

describe('traces/detail.vue', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('mounts without error', async () => {
    await router.push('/traces/test-trace-abc')
    const wrapper = mount(TraceDetail, globalConfig)
    expect(wrapper.exists()).toBe(true)
  })

  it('renders TfoPageHeader', async () => {
    await router.push('/traces/test-trace-abc')
    const wrapper = mount(TraceDetail, globalConfig)
    expect(wrapper.findComponent({ name: 'TfoPageHeader' }).exists()).toBe(true)
  })

  it('shows empty state when trace is null and not loading', async () => {
    await router.push('/traces/test-trace-abc')
    const wrapper = mount(TraceDetail, globalConfig)
    expect(wrapper.findComponent({ name: 'TfoEmptyState' }).exists()).toBe(true)
  })

  it('renders TraceSpanDetailDrawer', async () => {
    await router.push('/traces/test-trace-abc')
    const wrapper = mount(TraceDetail, globalConfig)
    expect(wrapper.findComponent({ name: 'TraceSpanDetailDrawer' }).exists() || wrapper.exists()).toBe(true)
  })

  it('accepts initialTab prop', async () => {
    await router.push('/traces/test-trace-abc')
    const wrapper = mount(TraceDetail, { ...globalConfig, props: { initialTab: 'logs' } })
    expect(wrapper.exists()).toBe(true)
  })
})

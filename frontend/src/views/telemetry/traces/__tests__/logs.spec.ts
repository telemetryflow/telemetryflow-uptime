import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createWebHistory } from 'vue-router'
import { createI18n } from 'vue-i18n'
import TraceLogs from '../logs.vue'

// logs.vue was rewritten to source its data from useTracesVisualizationPage
// (which spreads the useTraceDetail fields). Mock that composable with the
// reactive shape the component destructures.
vi.mock('../useTracesVisualizationPage', () => ({
  useTracesVisualizationPage: () => ({
    mappedStatCards: ref([]),
    handleFilterUpdate: vi.fn(),
    handleServiceChange: vi.fn(),
    handleFindTraces: vi.fn(),
    logs: ref([]),
    logColumns: ref([]),
    loading: ref(false),
    relatedLogsTotalCount: ref(0),
    relatedLogsErrorCount: ref(0),
    showLogDrawer: ref(false),
    selectedLog: ref(null),
    handleLogRowClick: vi.fn(),
    clearSelectedLog: vi.fn(),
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
      TfoDataTable: true,
      TfoFilterSection: true,
      TfoSidebarLayout: { name: 'TfoSidebarLayout', template: '<div><slot name="sidebar" /><slot /></div>' },
      TracesTabNav: { name: 'TracesTabNav', template: '<div class="traces-tab-nav-stub" />' },
      TracesStatPanels: { name: 'TracesStatPanels', template: '<div class="traces-stat-panels-stub" />' },
      TraceFilterSidebar: true,
      TraceLogDetailDrawer: true,
      NInput: true,
      NButton: true,
      NTag: true,
      RouterLink: true,
    },
    plugins: [createPinia(), router,
      createI18n({ legacy: false, locale: 'en', messages: { en: {} } }),
    ],
    mocks: { $route: { params: { traceId: 'trace-logs-test' }, query: {} } },
  },
}

describe('traces/logs.vue', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('mounts without error', () => {
    const wrapper = mount(TraceLogs, globalConfig)
    expect(wrapper.exists()).toBe(true)
  })

  it('renders the logs page structure (tab nav + stat panels)', () => {
    const wrapper = mount(TraceLogs, globalConfig)
    expect(wrapper.findComponent({ name: 'TracesTabNav' }).exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'TracesStatPanels' }).exists()).toBe(true)
  })
})

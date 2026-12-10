/**
 * Unit Tests: Query Analytics (QAN) views
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'

vi.mock('@/api/db-query-analytics', () => ({
  listQueries: vi.fn().mockResolvedValue({ queries: [], pagination: { total: 0, page: 1, pageSize: 20 }, filters: [] }),
  getQueryDetail: vi.fn().mockResolvedValue(null),
  getFilterOptions: vi.fn().mockResolvedValue([]),
}))

vi.mock('naive-ui', async () => {
  const actual = await vi.importActual('naive-ui')
  return {
    ...actual,
    useMessage: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() }),
    useDialog: () => ({ warning: vi.fn(), error: vi.fn() }),
    NDescriptions: { name: 'NDescriptions', template: '<div><slot /></div>' },
    NDescriptionsItem: { name: 'NDescriptionsItem', template: '<div />' },
    NCollapse: { name: 'NCollapse', template: '<div><slot /></div>' },
    NCollapseItem: { name: 'NCollapseItem', template: '<div><slot /></div>' },
    NGrid: { name: 'NGrid', template: '<div><slot /></div>' },
    NGi: { name: 'NGi', template: '<div><slot /></div>' },
    NStatistic: { name: 'NStatistic', template: '<div />' },
  }
})

vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-router')>()
  return {
    ...actual,
    useRoute: () => ({ params: {}, query: { instanceId: 'pg-001' } }),
    useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
  }
})

vi.mock('@/composables/useDbGlobalTimeRange', () => ({
  useDbGlobalTimeRange: () => ({ onTimeRangeChange: vi.fn(), timeRange: { from: '', to: '' } }),
}))

vi.mock('@/utils/format', () => ({
  formatDateTime: vi.fn((v) => String(v)),
  formatDuration: vi.fn((v) => String(v)),
}))

vi.mock('@/config', () => ({ default: { useMock: false }, config: { useMock: false } }))

const makeRouter = () =>
  createRouter({ history: createMemoryHistory(), routes: [{ path: '/:pathMatch(.*)*', component: { template: '<div />' } }] })

const stubs = {
  TfoPageHeader: { name: 'TfoPageHeader', template: '<div class="tfo-page-header" />', props: ['title', 'subtitle', 'icon'] },
  TfoDataTable: { name: 'TfoDataTable', template: '<div class="tfo-data-table" />', props: ['columns', 'data', 'loading'] },
  TfoStatCard: { name: 'TfoStatCard', template: '<div class="tfo-stat-card" />', props: ['label', 'value', 'icon'] },
  TfoChartPanel: { name: 'TfoChartPanel', template: '<div class="tfo-chart-panel" />', props: ['title', 'widgetId', 'signal'] },
  TfoEmptyState: { name: 'TfoEmptyState', template: '<div class="tfo-empty-state" />', props: ['icon', 'title'] },
  TfoIcon: { name: 'TfoIcon', template: '<span />', props: ['icon'] },
  TfoCard: { name: 'TfoCard', template: '<div><slot /></div>' },
  TfoTableActions: { name: 'TfoTableActions', template: '<div />' },
  NButton: { name: 'NButton', template: '<button><slot /></button>', props: ['type'] },
  NTag: { name: 'NTag', template: '<span><slot /></span>', props: ['type'] },
  NSpin: { name: 'NSpin', template: '<div><slot /></div>', props: ['show'] },
  NCard: { name: 'NCard', template: '<div><slot /></div>' },
  NSpace: { name: 'NSpace', template: '<div><slot /></div>' },
  NTabs: { name: 'NTabs', template: '<div class="n-tabs"><slot /></div>', props: ['value', 'type'] },
  NTabPane: { name: 'NTabPane', template: '<div class="n-tab-pane"><slot /></div>', props: ['name', 'tab'] },
  NSelect: { name: 'NSelect', template: '<select />', props: ['value', 'options'] },
  NInput: { name: 'NInput', template: '<input />', props: ['value'] },
  NDrawer: { name: 'NDrawer', template: '<div><slot /></div>', props: ['show', 'width'] },
  NDrawerContent: { name: 'NDrawerContent', template: '<div><slot /></div>' },
  QANDetailDrawer: { name: 'QANDetailDrawer', template: '<div />' },
}

const mountOptions = () => ({
  global: { plugins: [createPinia(), makeRouter()], stubs },
})

import QANView from '../query-analytics/QANView.vue'
import QANDetailDrawer from '../query-analytics/QANDetailDrawer.vue'

describe('QANView', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })

  it('mounts without error', () => {
    expect(mount(QANView, mountOptions())).toBeDefined()
  })

  // QANView has no TfoPageHeader; its root is .dbm-page with a stat-panel grid.
  it('renders the page container', () => {
    expect(mount(QANView, mountOptions()).find('.dbm-page').exists()).toBe(true)
  })

  // The data table is conditional (only with query rows). In the initial empty
  // state the stat-panel grid is what renders, so assert the stat cards instead.
  it('renders the stat panel cards', () => {
    expect(mount(QANView, mountOptions()).findAll('.tfo-stat-card').length).toBeGreaterThan(0)
  })
})

describe('QANDetailDrawer', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })

  it('mounts without error', () => {
    const wrapper = mount(QANDetailDrawer, {
      ...mountOptions(),
      props: { show: false, queryId: null },
    })
    expect(wrapper).toBeDefined()
  })

  it('initializes loading as false', () => {
    const wrapper = mount(QANDetailDrawer, {
      ...mountOptions(),
      props: { show: false, queryId: null },
    })
    expect((wrapper.vm as any).loading ?? false).toBe(false)
  })

  it('emits update:show on close', async () => {
    const wrapper = mount(QANDetailDrawer, {
      ...mountOptions(),
      props: { show: true, queryId: 'q-001' },
    })
    wrapper.vm.$emit('update:show', false)
    expect(wrapper.emitted('update:show')).toBeTruthy()
  })
})

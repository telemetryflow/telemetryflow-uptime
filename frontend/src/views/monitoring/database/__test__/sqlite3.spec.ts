/**
 * Unit Tests: SQLite3 database monitoring views
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'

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
    useRoute: () => ({ params: { id: 'db-001' }, query: {} }),
    useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
  }
})

vi.mock('@/composables/useDbGlobalTimeRange', () => ({
  useDbGlobalTimeRange: () => ({ onTimeRangeChange: vi.fn(), timeRange: { from: '', to: '' } }),
}))

vi.mock('@/composables/useStatPanelsFromRegistry', () => ({
  useStatPanelsFromRegistry: () => [],
}))

vi.mock('@/utils/format', () => ({ formatDateTime: vi.fn((v) => String(v)) }))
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
  NModal: { name: 'NModal', template: '<div><slot /></div>', props: ['show'] },
  NSelect: { name: 'NSelect', template: '<select />', props: ['value', 'options'] },
  NInput: { name: 'NInput', template: '<input />', props: ['value'] },
}

const mountOptions = () => ({
  global: { plugins: [createPinia(), makeRouter()], stubs },
})

vi.mock('@/api/db-monitoring-sqlite3', () => ({
  dbMonitoringSqlite3Api: {
    getInstances: vi.fn().mockResolvedValue({ databases: [], total: 0, page: 1, totalPages: 1 }),
    getInstanceById: vi.fn().mockResolvedValue(null),
    getOverview: vi.fn().mockResolvedValue(null),
    getMetrics: vi.fn().mockResolvedValue({ series: [] }),
    getTables: vi.fn().mockResolvedValue({ tables: [] }),
    getPragmas: vi.fn().mockResolvedValue({ pragmas: [] }),
    createInstance: vi.fn().mockResolvedValue({}),
    updateInstance: vi.fn().mockResolvedValue({}),
    registerInstance: vi.fn().mockResolvedValue({}),
    deleteInstance: vi.fn().mockResolvedValue({}),
  },
}))

import Sqlite3OverviewView from '../sqlite3/Sqlite3OverviewView.vue'
import Sqlite3InstanceListView from '../sqlite3/Sqlite3InstanceListView.vue'

describe('SQLite3 OverviewView', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => { expect(mount(Sqlite3OverviewView, mountOptions())).toBeDefined() })
})

describe('SQLite3 InstanceListView', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => { expect(mount(Sqlite3InstanceListView, mountOptions())).toBeDefined() })
})

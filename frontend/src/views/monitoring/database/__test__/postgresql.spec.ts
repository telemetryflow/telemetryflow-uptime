/**
 * Unit Tests: PostgreSQL database monitoring views
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'

vi.mock('@/api/db-monitoring-postgresql', () => ({
  dbMonitoringPostgresqlApi: {
    listInstances: vi.fn().mockResolvedValue({ instances: [], total: 0 }),
    getInstance: vi.fn().mockResolvedValue(null),
    getOverview: vi.fn().mockResolvedValue(null),
    getMetrics: vi.fn().mockResolvedValue([]),
    getQueries: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
    getTables: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
    getIndexes: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
    getVacuumStatus: vi.fn().mockResolvedValue(null),
    getReplicationStatus: vi.fn().mockResolvedValue(null),
    getLockInfo: vi.fn().mockResolvedValue(null),
    registerInstance: vi.fn().mockResolvedValue({}),
    deleteInstance: vi.fn().mockResolvedValue({}),
  },
}))

vi.mock('@/api/db-monitoring-inventory', () => ({
  dbMonitoringInventoryApi: {
    listInstances: vi.fn().mockResolvedValue({ instances: [], total: 0 }),
  },
}))

vi.mock('naive-ui', async () => {
  const actual = await vi.importActual('naive-ui')
  return {
    ...actual,
    useMessage: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() }),
    useDialog: () => ({ warning: vi.fn(), error: vi.fn() }),
  }
})

vi.mock('@/composables/useDbGlobalTimeRange', () => ({
  useDbGlobalTimeRange: () => ({ onTimeRangeChange: vi.fn(), timeRange: { from: '', to: '' } }),
}))

vi.mock('@/composables/useStatPanelsFromRegistry', () => ({
  useStatPanelsFromRegistry: () => [],
}))

vi.mock('@/composables/useDataTableFromRegistry', () => ({
  useDataTableFromRegistry: () => ({ columns: [], pagination: { page: 1, pageSize: 20 } }),
}))

vi.mock('@/components/db-monitoring', () => ({
  DbEmptyState: { template: '<div class="db-empty-state" />' },
  QANCheckDrawer: { template: '<div />' },
  DbInstanceFilter: { template: '<div />' },
  InstanceStatusBadge: { template: '<span />' },
  BulkActionDropdown: { template: '<div />' },
}))

vi.mock('@/utils/format', () => ({
  formatDateTime: vi.fn((v) => String(v)),
  formatBytes: vi.fn((v) => String(v)),
  formatDuration: vi.fn((v) => String(v)),
}))

vi.mock('@/config', () => ({ default: { useMock: false }, config: { useMock: false } }))

const makeRouter = () =>
  createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:pathMatch(.*)*', component: { template: '<div />' } }],
  })

const stubs = {
  TfoPageHeader: { name: 'TfoPageHeader', template: '<div class="tfo-page-header" />', props: ['title', 'subtitle', 'icon'] },
  TfoCard: { name: 'TfoCard', template: '<div class="tfo-card"><slot /></div>' },
  TfoStatCard: { name: 'TfoStatCard', template: '<div class="tfo-stat-card" />', props: ['label', 'value', 'icon', 'accent'] },
  TfoDataTable: { name: 'TfoDataTable', template: '<div class="tfo-data-table" />', props: ['columns', 'data', 'loading', 'pagination'] },
  TfoChartPanel: { name: 'TfoChartPanel', template: '<div class="tfo-chart-panel" />', props: ['title', 'widgetId', 'signal'] },
  TfoEmptyState: { name: 'TfoEmptyState', template: '<div class="tfo-empty-state" />', props: ['icon', 'title', 'body'] },
  TfoIcon: { name: 'TfoIcon', template: '<span class="tfo-icon" />', props: ['icon', 'size'] },
  TfoBadge: { name: 'TfoBadge', template: '<span />', props: ['type', 'label'] },
  TfoTableActions: { name: 'TfoTableActions', template: '<div />' },
  NTabs: { name: 'NTabs', template: '<div class="n-tabs"><slot /></div>', props: ['value', 'type'] },
  NTabPane: { name: 'NTabPane', template: '<div class="n-tab-pane"><slot /></div>', props: ['name', 'tab'] },
  NButton: { name: 'NButton', template: '<button><slot /></button>', props: ['type', 'size'] },
  NTag: { name: 'NTag', template: '<span><slot /></span>', props: ['type', 'size'] },
  NSpin: { name: 'NSpin', template: '<div><slot /></div>', props: ['show'] },
  NCard: { name: 'NCard', template: '<div class="n-card"><slot /></div>' },
  NAlert: { name: 'NAlert', template: '<div><slot /></div>', props: ['type'] },
  NSpace: { name: 'NSpace', template: '<div><slot /></div>' },
  NSelect: { name: 'NSelect', template: '<select />', props: ['value', 'options', 'loading'] },
  NInput: { name: 'NInput', template: '<input />', props: ['value'] },
  NModal: { name: 'NModal', template: '<div><slot /></div>', props: ['show'] },
  NResult: { name: 'NResult', template: '<div />', props: ['status', 'title'] },
  NDescriptions: { name: 'NDescriptions', template: '<div><slot /></div>', props: ['label-placement', 'column'] },
  NDescriptionsItem: { name: 'NDescriptionsItem', template: '<div />', props: ['label'] },
  NCollapse: { name: 'NCollapse', template: '<div><slot /></div>' },
  NCollapseItem: { name: 'NCollapseItem', template: '<div><slot /></div>', props: ['title', 'name'] },
  DbEmptyState: { name: 'DbEmptyState', template: '<div class="db-empty-state" />' },
  DbInstanceFilter: { name: 'DbInstanceFilter', template: '<div />' },
  InstanceStatPanels: { name: 'InstanceStatPanels', template: '<div />' },
  RegisterInstanceModal: { name: 'RegisterInstanceModal', template: '<div />' },
  CoreMetricsSection: { name: 'CoreMetricsSection', template: '<div />' },
  BGWriterSection: { name: 'BGWriterSection', template: '<div />' },
  WALSection: { name: 'WALSection', template: '<div />' },
  OverviewTab: { name: 'OverviewTab', template: '<div />' },
  QueriesTab: { name: 'QueriesTab', template: '<div />' },
  TablesTab: { name: 'TablesTab', template: '<div />' },
  VacuumTab: { name: 'VacuumTab', template: '<div />' },
  ReplicationTab: { name: 'ReplicationTab', template: '<div />' },
  LocksTab: { name: 'LocksTab', template: '<div />' },
  ReplicationTopology: { name: 'ReplicationTopology', template: '<div />' },
  ReplicationSection: { name: 'ReplicationSection', template: '<div />' },
  VacuumSection: { name: 'VacuumSection', template: '<div />' },
  DbMetricsRenderer: { name: 'DbMetricsRenderer', template: '<div />' },
}

const mountOptions = () => ({
  global: {
    plugins: [createPinia(), makeRouter()],
    stubs,
  },
})

import PostgreSQLOverview from '../postgresql/PostgreSQLOverview.vue'

describe('PostgreSQLOverview', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })

  it('mounts without error', () => { expect(mount(PostgreSQLOverview, mountOptions())).toBeDefined() })
  it('initializes showRegisterModal as false', () => {
    expect((mount(PostgreSQLOverview, mountOptions()).vm as any).showRegisterModal).toBe(false)
  })
})


import QueryAnalytics from '../postgresql/QueryAnalytics.vue'

describe('PostgreSQL QueryAnalytics', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })

  it('mounts without error', () => { expect(mount(QueryAnalytics, mountOptions())).toBeDefined() })
})

import ReplicationView from '../postgresql/ReplicationView.vue'

describe('PostgreSQL ReplicationView', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })

  it('mounts without error', () => { expect(mount(ReplicationView, mountOptions())).toBeDefined() })
})

import VacuumMonitor from '../postgresql/VacuumMonitor.vue'

describe('PostgreSQL VacuumMonitor', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })

  it('mounts without error', () => { expect(mount(VacuumMonitor, mountOptions())).toBeDefined() })
})

import InstanceStatPanelsComponent from '../postgresql/components/InstanceStatPanels.vue'

describe('PostgreSQL InstanceStatPanels', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })

  it('mounts without error', () => {
    expect(mount(InstanceStatPanelsComponent, { ...mountOptions(), props: { instanceId: 'pg-001' } as any })).toBeDefined()
  })
})


const mockInstance = { id: 'pg-001', host: 'localhost', port: 5432, name: 'mydb', status: 'active', version: '16.0', created_at: '2026-01-01T00:00:00Z' }






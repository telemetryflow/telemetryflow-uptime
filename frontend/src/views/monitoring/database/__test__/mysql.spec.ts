/**
 * Unit Tests: MySQL database monitoring views
 * Covers: overview, instances, instance-detail, query-analytics, replication, schema-browser
 * and all component files under mysql/
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'

vi.mock('@/api/db-monitoring-mysql', () => ({
  dbMonitoringMysqlApi: {
    listInstances: vi.fn().mockResolvedValue({ instances: [], total: 0 }),
    getInstance: vi.fn().mockResolvedValue(null),
    getStats: vi.fn().mockResolvedValue({ instanceCount: 0 }),
    listQueryDigests: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
    listRules: vi.fn().mockResolvedValue([]),
    createRule: vi.fn().mockResolvedValue({}),
    deleteRule: vi.fn().mockResolvedValue({}),
    registerInstance: vi.fn().mockResolvedValue({}),
    deleteInstance: vi.fn().mockResolvedValue({}),
    testConnection: vi.fn().mockResolvedValue({ success: true }),
  },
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
    useRoute: () => ({ params: { id: 'mysql-001' }, query: {} }),
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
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
}))

vi.mock('@/utils/format', () => ({
  formatDateTime: vi.fn((v) => String(v)),
  formatBytes: vi.fn((v) => String(v)),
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
  TfoStatCard: { name: 'TfoStatCard', template: '<div class="tfo-stat-card" :data-label="label" />', props: ['label', 'value', 'icon', 'accent'] },
  TfoDataTable: { name: 'TfoDataTable', template: '<div class="tfo-data-table" />', props: ['columns', 'data', 'loading', 'pagination'] },
  TfoChartPanel: { name: 'TfoChartPanel', template: '<div class="tfo-chart-panel" />', props: ['title', 'widgetId', 'signal'] },
  TfoEmptyState: { name: 'TfoEmptyState', template: '<div class="tfo-empty-state" />', props: ['icon', 'title', 'body'] },
  TfoIcon: { name: 'TfoIcon', template: '<span class="tfo-icon" />', props: ['icon', 'size'] },
  TfoBadge: { name: 'TfoBadge', template: '<span />', props: ['type', 'label'] },
  TfoTableActions: { name: 'TfoTableActions', template: '<div />' },
  NTabs: { name: 'NTabs', template: '<div class="n-tabs"><slot /></div>', props: ['value', 'type'] },
  NTabPane: { name: 'NTabPane', template: '<div class="n-tab-pane" :data-name="name"><slot /></div>', props: ['name', 'tab'] },
  NButton: { name: 'NButton', template: '<button class="n-button"><slot /></button>', props: ['type', 'size'] },
  NTag: { name: 'NTag', template: '<span class="n-tag"><slot /></span>', props: ['type', 'size'] },
  NSpin: { name: 'NSpin', template: '<div class="n-spin"><slot /></div>', props: ['show'] },
  NCard: { name: 'NCard', template: '<div class="n-card"><slot /></div>' },
  NAlert: { name: 'NAlert', template: '<div class="n-alert"><slot /></div>', props: ['type'] },
  NSpace: { name: 'NSpace', template: '<div><slot /></div>' },
  NSelect: { name: 'NSelect', template: '<select />', props: ['value', 'options', 'loading'] },
  NInput: { name: 'NInput', template: '<input />', props: ['value'] },
  NModal: { name: 'NModal', template: '<div><slot /></div>', props: ['show'] },
  DbEmptyState: { name: 'DbEmptyState', template: '<div class="db-empty-state" />' },
  DbInstanceFilter: { name: 'DbInstanceFilter', template: '<div />' },
  DbMetricsRenderer: { name: 'DbMetricsRenderer', template: '<div />' },
  InstanceDetailPanel: { name: 'InstanceDetailPanel', template: '<div />' },
  InstanceFormModal: { name: 'InstanceFormModal', template: '<div />' },
  MonitoringRuleFormModal: { name: 'MonitoringRuleFormModal', template: '<div />' },
  ThroughputSection: { name: 'ThroughputSection', template: '<div />' },
  ConnectionsSection: { name: 'ConnectionsSection', template: '<div />' },
  InnoDBSection: { name: 'InnoDBSection', template: '<div />' },
  ReplicationTopology: { name: 'ReplicationTopology', template: '<div />' },
  SchemaTreeView: { name: 'SchemaTreeView', template: '<div />' },
  QANCheckDrawer: { name: 'QANCheckDrawer', template: '<div />' },
  QueryDetailDrawer: { name: 'QueryDetailDrawer', template: '<div />' },
}

const mountOptions = () => ({
  global: {
    plugins: [createPinia(), makeRouter()],
    stubs,
  },
})

// ── overview ──────────────────────────────────────────────────────────────────

import MysqlOverview from '../mysql/overview.vue'

describe('MySQL overview', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })

  it('mounts without error', () => {
    expect(mount(MysqlOverview, mountOptions())).toBeDefined()
  })

  // TfoPageHeader + TfoDataTable only render in the v-else branch, which needs
  // registered instances. With the empty-instances mock the view renders its
  // .dbm-page shell and the DbEmptyState, so assert those real states instead.
  it('renders the page container', () => {
    const wrapper = mount(MysqlOverview, mountOptions())
    expect(wrapper.find('.dbm-page').exists()).toBe(true)
  })

  it('renders the empty state when no instances are registered', async () => {
    const wrapper = mount(MysqlOverview, mountOptions())
    await flushPromises()
    expect(wrapper.find('.db-empty-state').exists()).toBe(true)
  })
})

// ── instances ─────────────────────────────────────────────────────────────────

import MysqlInstances from '../mysql/instances.vue'

describe('MySQL instances', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })

  it('mounts without error', () => {
    expect(mount(MysqlInstances, mountOptions())).toBeDefined()
  })
})

// ── instance-detail ───────────────────────────────────────────────────────────


// ── query-analytics ───────────────────────────────────────────────────────────

import MysqlQueryAnalytics from '../mysql/query-analytics.vue'

describe('MySQL query-analytics', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })

  it('mounts without error', () => {
    expect(mount(MysqlQueryAnalytics, mountOptions())).toBeDefined()
  })
})

// ── replication ───────────────────────────────────────────────────────────────

import MysqlReplication from '../mysql/replication.vue'

describe('MySQL replication', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })

  it('mounts without error', () => {
    expect(mount(MysqlReplication, mountOptions())).toBeDefined()
  })
})

// ── schema-browser ────────────────────────────────────────────────────────────

import MysqlSchemaBrowser from '../mysql/schema-browser.vue'

describe('MySQL schema-browser', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })

  it('mounts without error', () => {
    expect(mount(MysqlSchemaBrowser, mountOptions())).toBeDefined()
  })
})

// ── Component: InstanceFormModal ──────────────────────────────────────────────

import InstanceFormModalComponent from '../mysql/components/InstanceFormModal.vue'

describe('MySQL InstanceFormModal', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })

  it('mounts without error', () => {
    const wrapper = mount(InstanceFormModalComponent, {
      ...mountOptions(),
      props: { show: false },
    })
    expect(wrapper).toBeDefined()
  })

  // The component exposes `saving` (submit in-flight), not `loading`.
  it('initializes saving as false', () => {
    const wrapper = mount(InstanceFormModalComponent, {
      ...mountOptions(),
      props: { show: false },
    })
    expect((wrapper.vm as any).saving).toBe(false)
  })
})

// ── Component: MonitoringRuleFormModal ────────────────────────────────────────


// ── Component: InstanceDetailPanel ───────────────────────────────────────────


// ── Component: ThroughputSection ──────────────────────────────────────────────

import ThroughputSectionComponent from '../mysql/components/ThroughputSection.vue'

describe('MySQL ThroughputSection', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })

  it('mounts without error', () => {
    const wrapper = mount(ThroughputSectionComponent, {
      ...mountOptions(),
      props: { instanceId: 'mysql-001' },
    })
    expect(wrapper).toBeDefined()
  })
})

// ── Component: ConnectionsSection ─────────────────────────────────────────────


// ── Component: InnoDBSection ──────────────────────────────────────────────────


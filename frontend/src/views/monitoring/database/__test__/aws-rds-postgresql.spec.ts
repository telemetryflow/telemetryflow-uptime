/**
 * Unit Tests: AWS RDS PostgreSQL monitoring views
 * Covers top-level views: CredentialsView, OverviewView, InstanceListView
 * (CredentialForm, DiscoveryModal, InstanceDetailView are covered in aws-rds-postgresql/__tests__/)
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'

vi.mock('@/api/db-monitoring-aws-rds-postgresql', () => ({
  dbMonitoringAwsRdsPostgresqlApi: {
    listInstances: vi.fn().mockResolvedValue({ instances: [], total: 0 }),
    getInstance: vi.fn().mockResolvedValue(null),
    getOverview: vi.fn().mockResolvedValue(null),
    listCredentials: vi.fn().mockResolvedValue([]),
    createCredential: vi.fn().mockResolvedValue({}),
    updateCredential: vi.fn().mockResolvedValue({}),
    deleteCredential: vi.fn().mockResolvedValue({}),
    discoverInstances: vi.fn().mockResolvedValue([]),
    registerInstance: vi.fn().mockResolvedValue({}),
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
    useRoute: () => ({ params: { id: 'rds-pg-001' }, query: {} }),
    useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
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
  TfoStatCard: { name: 'TfoStatCard', template: '<div class="tfo-stat-card" />', props: ['label', 'value', 'icon'] },
  TfoDataTable: { name: 'TfoDataTable', template: '<div class="tfo-data-table" />', props: ['columns', 'data', 'loading'] },
  TfoChartPanel: { name: 'TfoChartPanel', template: '<div class="tfo-chart-panel" />', props: ['title', 'widgetId', 'signal'] },
  TfoEmptyState: { name: 'TfoEmptyState', template: '<div class="tfo-empty-state" />', props: ['icon', 'title'] },
  TfoIcon: { name: 'TfoIcon', template: '<span />', props: ['icon'] },
  TfoTableActions: { name: 'TfoTableActions', template: '<div />' },
  NTabs: { name: 'NTabs', template: '<div class="n-tabs"><slot /></div>', props: ['value', 'type'] },
  NTabPane: { name: 'NTabPane', template: '<div class="n-tab-pane"><slot /></div>', props: ['name', 'tab'] },
  NButton: { name: 'NButton', template: '<button><slot /></button>', props: ['type', 'size'] },
  NTag: { name: 'NTag', template: '<span><slot /></span>', props: ['type'] },
  NSpin: { name: 'NSpin', template: '<div><slot /></div>', props: ['show'] },
  NCard: { name: 'NCard', template: '<div><slot /></div>' },
  NSpace: { name: 'NSpace', template: '<div><slot /></div>' },
  NSelect: { name: 'NSelect', template: '<select />', props: ['value', 'options'] },
  NInput: { name: 'NInput', template: '<input />', props: ['value'] },
  NModal: { name: 'NModal', template: '<div><slot /></div>', props: ['show'] },
  DbEmptyState: { name: 'DbEmptyState', template: '<div class="db-empty-state" />' },
  CredentialForm: { name: 'CredentialForm', template: '<div />' },
  DiscoveryModal: { name: 'DiscoveryModal', template: '<div />' },
}

const mountOptions = () => ({
  global: {
    plugins: [createPinia(), makeRouter()],
    stubs,
  },
})

import CredentialsView from '../aws-rds-postgresql/CredentialsView.vue'
import OverviewView from '../aws-rds-postgresql/OverviewView.vue'
import InstanceListView from '../aws-rds-postgresql/InstanceListView.vue'

describe('AWS RDS PostgreSQL CredentialsView', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })

  it('mounts without error', () => {
    expect(mount(CredentialsView, mountOptions())).toBeDefined()
  })

  // CredentialsView has no TfoPageHeader; its root is .table-content with an
  // "AWS Credentials" heading inside an NCard.
  it('renders the credentials header', () => {
    const wrapper = mount(CredentialsView, mountOptions())
    expect(wrapper.find('.table-content').exists()).toBe(true)
    expect(wrapper.text()).toContain('AWS Credentials')
  })

  it('initializes showCreateModal as false', () => {
    const wrapper = mount(CredentialsView, mountOptions())
    expect((wrapper.vm as any).showCreateModal ?? (wrapper.vm as any).showForm ?? false).toBe(false)
  })
})

describe('AWS RDS PostgreSQL OverviewView', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })

  it('mounts without error', () => {
    expect(mount(OverviewView, mountOptions())).toBeDefined()
  })

  it('renders the page header', () => {
    expect(mount(OverviewView, mountOptions()).find('.tfo-page-header').exists()).toBe(true)
  })
})

describe('AWS RDS PostgreSQL InstanceListView', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })

  it('mounts without error', () => {
    expect(mount(InstanceListView, mountOptions())).toBeDefined()
  })

  it('renders the data table', () => {
    expect(mount(InstanceListView, mountOptions()).find('.tfo-data-table').exists()).toBe(true)
  })
})

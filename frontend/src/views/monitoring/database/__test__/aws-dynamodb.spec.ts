/**
 * Unit Tests: AWS DynamoDB monitoring views
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'

vi.mock('@/api/db-monitoring-aws-dynamodb', () => ({
  dbMonitoringAwsDynamodbApi: {
    listInstances: vi.fn().mockResolvedValue({ instances: [], total: 0 }),
    getInstance: vi.fn().mockResolvedValue(null),
    listTables: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    getTableMetrics: vi.fn().mockResolvedValue([]),
    getCapacityData: vi.fn().mockResolvedValue(null),
    getIndexMetrics: vi.fn().mockResolvedValue(null),
    listAlerts: vi.fn().mockResolvedValue([]),
    createAlert: vi.fn().mockResolvedValue({}),
    deleteAlert: vi.fn().mockResolvedValue({}),
    listStreams: vi.fn().mockResolvedValue([]),
  },
}))

vi.mock('naive-ui', async () => {
  const actual = await vi.importActual('naive-ui')
  const stub = (name: string) => ({ name, template: `<div class="${name.toLowerCase()}" />`, props: [] })
  const slotStub = (name: string) => ({ name, template: `<div class="${name.toLowerCase()}"><slot /></div>`, props: [] })
  return {
    ...actual,
    useMessage: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() }),
    useDialog: () => ({ warning: vi.fn(), error: vi.fn() }),
    NDescriptions: slotStub('NDescriptions'),
    NDescriptionsItem: stub('NDescriptionsItem'),
    NCollapse: slotStub('NCollapse'),
    NCollapseItem: slotStub('NCollapseItem'),
  }
})

vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-router')>()
  return {
    ...actual,
    useRoute: () => ({ params: { id: 'dynamodb-001' }, query: {} }),
    useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
  }
})

vi.mock('@/composables/useDbGlobalTimeRange', () => ({
  useDbGlobalTimeRange: () => ({ onTimeRangeChange: vi.fn(), timeRange: { from: '', to: '' } }),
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
  TfoStatCard: { name: 'TfoStatCard', template: '<div class="tfo-stat-card" />', props: ['label', 'value', 'icon'] },
  TfoDataTable: { name: 'TfoDataTable', template: '<div class="tfo-data-table" />', props: ['columns', 'data', 'loading'] },
  TfoChartPanel: { name: 'TfoChartPanel', template: '<div class="tfo-chart-panel" />', props: ['title', 'widgetId', 'signal'] },
  TfoHealthDonut: { name: 'TfoHealthDonut', template: '<div class="tfo-health-donut" />', props: ['title', 'icon', 'segments', 'loading', 'totalLabel'] },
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
  NResult: { name: 'NResult', template: '<div />', props: ['status', 'title'] },
  NDescriptions: { name: 'NDescriptions', template: '<div><slot /></div>' },
  NDescriptionsItem: { name: 'NDescriptionsItem', template: '<div />', props: ['label'] },
  NCollapse: { name: 'NCollapse', template: '<div><slot /></div>' },
  NCollapseItem: { name: 'NCollapseItem', template: '<div><slot /></div>', props: ['title', 'name'] },
  NAlert: { name: 'NAlert', template: '<div><slot /></div>', props: ['type'] },
  NInput: { name: 'NInput', template: '<input />', props: ['value'] },
  NFormItem: { name: 'NFormItem', template: '<div><slot /></div>', props: ['label'] },
  NForm: { name: 'NForm', template: '<form><slot /></form>' },
  NModal: { name: 'NModal', template: '<div><slot /></div>', props: ['show'] },
  NSwitch: { name: 'NSwitch', template: '<div />', props: ['value'] },
  NDatePicker: { name: 'NDatePicker', template: '<input />' },
  InstanceDetailHeader: { name: 'InstanceDetailHeader', template: '<div />' },
  OverviewTab: { name: 'OverviewTab', template: '<div />' },
  CapacityTab: { name: 'CapacityTab', template: '<div />' },
  IndexesTab: { name: 'IndexesTab', template: '<div />' },
  AlertsTab: { name: 'AlertsTab', template: '<div />' },
  StreamsTab: { name: 'StreamsTab', template: '<div />' },
  ConfigurationTab: { name: 'ConfigurationTab', template: '<div />' },
}

const mountOptions = () => ({
  global: {
    plugins: [createPinia(), makeRouter()],
    stubs,
  },
})

import OverviewView from '../aws-dynamodb/OverviewView.vue'
import InstanceListView from '../aws-dynamodb/InstanceListView.vue'

describe('DynamoDB OverviewView', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => { expect(mount(OverviewView, mountOptions())).toBeDefined() })
})

describe('DynamoDB InstanceListView', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => { expect(mount(InstanceListView, mountOptions())).toBeDefined() })
})

// ── Components ─────────────────────────────────────────────────────────────────


const mockDynamoInstance = {
  id: 'dynamodb-001',
  name: 'my-table',
  region: 'us-east-1',
  status: 'active',
  billingMode: 'PAY_PER_REQUEST',
  streamEnabled: false,
  streamViewType: null,
  tableClass: 'STANDARD',
  pointInTimeRecovery: false,
  encryptionType: 'DEFAULT',
  itemCount: 0,
  tableSizeBytes: 0,
  readCapacityUnits: 0,
  writeCapacityUnits: 0,
  globalSecondaryIndexes: [],
  localSecondaryIndexes: [],
  created_at: '2026-01-01T00:00:00Z',
  alerts: [],
}

/**
 * Unit Tests: MongoDB Community monitoring views
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'

vi.mock('@/api/db-monitoring-mongodb-community', () => ({
  dbMonitoringMongodbCommunityApi: {
    listInstances: vi.fn().mockResolvedValue({ data: [], total: 0 }),
    getInstance: vi.fn().mockResolvedValue(null),
    getSummary: vi.fn().mockResolvedValue({ instances: [] }),
    listReplicaSets: vi.fn().mockResolvedValue([]),
    getReplicaSet: vi.fn().mockResolvedValue(null),
    listSlowQueries: vi.fn().mockResolvedValue([]),
    listFingerprints: vi.fn().mockResolvedValue([]),
    listCollections: vi.fn().mockResolvedValue([]),
    listIndexes: vi.fn().mockResolvedValue([]),
    getMetrics: vi.fn().mockResolvedValue(null),
    getShardingOverview: vi.fn().mockResolvedValue(null),
    registerInstance: vi.fn().mockResolvedValue({}),
    deleteInstance: vi.fn().mockResolvedValue({}),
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
    useRoute: () => ({ params: { id: 'mongo-001' }, query: {} }),
    useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
  }
})

vi.mock('@/composables/useDbGlobalTimeRange', () => ({
  useDbGlobalTimeRange: () => ({ onTimeRangeChange: vi.fn(), timeRange: { from: '', to: '' } }),
}))

vi.mock('@/utils/format', () => ({ formatDateTime: vi.fn((v) => String(v)) }))
vi.mock('@/config', () => ({ default: { useMock: false }, config: { useMock: false } }))

const makeRouter = () =>
  createRouter({ history: createMemoryHistory(), routes: [{ path: '/:pathMatch(.*)*', component: { template: '<div />' } }] })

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
  NResult: { name: 'NResult', template: '<div />', props: ['status', 'title'] },
}

const mountOptions = () => ({
  global: { plugins: [createPinia(), makeRouter()], stubs },
})

import MongodbCommunityOverviewView from '../mongodb-community/MongodbCommunityOverviewView.vue'
import MongodbCommunityInstanceListView from '../mongodb-community/MongodbCommunityInstanceListView.vue'
import MongodbCommunityCollectionsView from '../mongodb-community/MongodbCommunityCollectionsView.vue'
import MongodbCommunityQueryAnalyticsView from '../mongodb-community/MongodbCommunityQueryAnalyticsView.vue'
import MongodbCommunityReplicaSetView from '../mongodb-community/MongodbCommunityReplicaSetView.vue'
import MongodbCommunityShardingView from '../mongodb-community/MongodbCommunityShardingView.vue'

describe('MongoDB Community OverviewView', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => { expect(mount(MongodbCommunityOverviewView, mountOptions())).toBeDefined() })
})

describe('MongoDB Community InstanceListView', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => { expect(mount(MongodbCommunityInstanceListView, mountOptions())).toBeDefined() })
})

describe('MongoDB Community CollectionsView', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => { expect(mount(MongodbCommunityCollectionsView, mountOptions())).toBeDefined() })
})

describe('MongoDB Community QueryAnalyticsView', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => { expect(mount(MongodbCommunityQueryAnalyticsView, mountOptions())).toBeDefined() })
})

describe('MongoDB Community ReplicaSetView', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => { expect(mount(MongodbCommunityReplicaSetView, mountOptions())).toBeDefined() })
})

describe('MongoDB Community ShardingView', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => { expect(mount(MongodbCommunityShardingView, mountOptions())).toBeDefined() })
})

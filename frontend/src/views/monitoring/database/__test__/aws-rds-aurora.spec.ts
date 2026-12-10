/**
 * Unit Tests: AWS RDS Aurora monitoring views
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'

vi.mock('@/api/db-monitoring-aws-rds-aurora', () => ({
  dbMonitoringAwsRdsAuroraApi: {
    listClusters: vi.fn().mockResolvedValue({ clusters: [], total: 0 }),
    getCluster: vi.fn().mockResolvedValue(null),
    getOverview: vi.fn().mockResolvedValue(null),
    getTopology: vi.fn().mockResolvedValue(null),
    getMetrics: vi.fn().mockResolvedValue([]),
    getPerformanceInsights: vi.fn().mockResolvedValue(null),
    getServerlessStatus: vi.fn().mockResolvedValue(null),
    getGlobalDatabase: vi.fn().mockResolvedValue(null),
    listEvents: vi.fn().mockResolvedValue({ events: [], total: 0 }),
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
    useRoute: () => ({ params: { id: 'aurora-cluster-001' }, query: {} }),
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
  DbEmptyState: { name: 'DbEmptyState', template: '<div class="db-empty-state" />' },
  AuroraInstanceCard: { name: 'AuroraInstanceCard', template: '<div />' },
  AuroraTopologyDiagram: { name: 'AuroraTopologyDiagram', template: '<div />' },
  ACUGauge: { name: 'ACUGauge', template: '<div />' },
  GlobalRegionMap: { name: 'GlobalRegionMap', template: '<div />' },
  WaitEventBreakdown: { name: 'WaitEventBreakdown', template: '<div />' },
  InstanceDetailStatPanels: { name: 'InstanceDetailStatPanels', template: '<div />' },
  InstanceDetailHeader: { name: 'InstanceDetailHeader', template: '<div />' },
  OverviewTab: { name: 'OverviewTab', template: '<div />' },
  InstancesTab: { name: 'InstancesTab', template: '<div />' },
  PerformanceTab: { name: 'PerformanceTab', template: '<div />' },
  ServerlessTab: { name: 'ServerlessTab', template: '<div />' },
  GlobalTab: { name: 'GlobalTab', template: '<div />' },
  EventsTab: { name: 'EventsTab', template: '<div />' },
}

const mountOptions = () => ({
  global: {
    plugins: [createPinia(), makeRouter()],
    stubs,
  },
})

import OverviewView from '../aws-rds-aurora/OverviewView.vue'
import InstanceListView from '../aws-rds-aurora/InstanceListView.vue'
import EventsView from '../aws-rds-aurora/EventsView.vue'
import GlobalDatabase from '../aws-rds-aurora/GlobalDatabase.vue'
import PerformanceInsights from '../aws-rds-aurora/PerformanceInsights.vue'
import ServerlessCapacity from '../aws-rds-aurora/ServerlessCapacity.vue'
import TopologyView from '../aws-rds-aurora/TopologyView.vue'

describe('Aurora OverviewView', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => { expect(mount(OverviewView, mountOptions())).toBeDefined() })
})

describe('Aurora InstanceListView', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => { expect(mount(InstanceListView, mountOptions())).toBeDefined() })
})

describe('Aurora EventsView', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => { expect(mount(EventsView, mountOptions())).toBeDefined() })
})

describe('Aurora GlobalDatabase', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => { expect(mount(GlobalDatabase, mountOptions())).toBeDefined() })
})

describe('Aurora PerformanceInsights', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => { expect(mount(PerformanceInsights, mountOptions())).toBeDefined() })
})

describe('Aurora ServerlessCapacity', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => { expect(mount(ServerlessCapacity, mountOptions())).toBeDefined() })
})

describe('Aurora TopologyView', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => { expect(mount(TopologyView, mountOptions())).toBeDefined() })
})

// ── Components ─────────────────────────────────────────────────────────────────


const mockAuroraCluster = { clusterIdentifier: 'aurora-1', clusterArn: 'arn:aws:rds::cluster', clusterStatus: 'available', engine: 'aurora-postgresql', engineVersion: '15.3', endpoint: 'ep', readerEndpoint: 're', multiAz: true, instances: [], databaseName: 'db', port: 5432, preferredBackupWindow: '02:00', preferredMaintenanceWindow: 'sun:05:00', deletionProtection: false, backupRetentionPeriod: 7, storageEncrypted: true, kmsKeyId: null, enabledCloudwatchLogsExports: [], created_at: '2026-01-01T00:00:00Z' }

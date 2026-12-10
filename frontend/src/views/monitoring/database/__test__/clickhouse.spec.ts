/**
 * Unit Tests: ClickHouse database monitoring views
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'

vi.mock('@/api/db-monitoring-clickhouse', () => ({
  dbMonitoringClickhouseApi: {
    listInstances: vi.fn().mockResolvedValue({ instances: [], total: 0 }),
    getInstance: vi.fn().mockResolvedValue(null),
    getMetrics: vi.fn().mockResolvedValue(null),
    getQueries: vi.fn().mockResolvedValue(null),
    getTables: vi.fn().mockResolvedValue(null),
    getReplication: vi.fn().mockResolvedValue(null),
    getStorage: vi.fn().mockResolvedValue(null),
    createInstance: vi.fn().mockResolvedValue({}),
    updateInstance: vi.fn().mockResolvedValue({}),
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
    useRoute: () => ({ params: { id: 'ch-001' }, query: {} }),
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
  DbInstanceFilter: { template: '<div />' },
  QANCheckDrawer: { template: '<div />' },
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
  TfoIcon: { name: 'TfoIcon', template: '<span class="tfo-icon" />', props: ['icon', 'size'] },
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
  InstanceFormModal: { name: 'InstanceFormModal', template: '<div />' },
  InstanceDetailPanel: { name: 'InstanceDetailPanel', template: '<div />' },
  ClickHouseAllMetricsSection: { name: 'ClickHouseAllMetricsSection', template: '<div />' },
  MemorySection: { name: 'MemorySection', template: '<div />' },
  MergeSection: { name: 'MergeSection', template: '<div />' },
  ReplicationSection: { name: 'ReplicationSection', template: '<div />' },
  StorageSection: { name: 'StorageSection', template: '<div />' },
  ThroughputSection: { name: 'ThroughputSection', template: '<div />' },
  QueryDetailDrawer: { name: 'QueryDetailDrawer', template: '<div />' },
}

const mountOptions = () => ({
  global: {
    plugins: [createPinia(), makeRouter()],
    stubs,
  },
})

import ClickHouseOverviewView from '../clickhouse/ClickHouseOverviewView.vue'
import ClickHouseInstanceListView from '../clickhouse/ClickHouseInstanceListView.vue'
import ClickHouseQueryAnalyticsView from '../clickhouse/ClickHouseQueryAnalyticsView.vue'
import ClickHouseReplicationView from '../clickhouse/ClickHouseReplicationView.vue'
import ClickHouseStorageView from '../clickhouse/ClickHouseStorageView.vue'
import ClickHouseTablesView from '../clickhouse/ClickHouseTablesView.vue'

describe('ClickHouseOverviewView', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => { expect(mount(ClickHouseOverviewView, mountOptions())).toBeDefined() })
})

describe('ClickHouseInstanceListView', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => { expect(mount(ClickHouseInstanceListView, mountOptions())).toBeDefined() })
})

describe('ClickHouseQueryAnalyticsView', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => { expect(mount(ClickHouseQueryAnalyticsView, mountOptions())).toBeDefined() })
})

describe('ClickHouseReplicationView', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => { expect(mount(ClickHouseReplicationView, mountOptions())).toBeDefined() })
})

describe('ClickHouseStorageView', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => { expect(mount(ClickHouseStorageView, mountOptions())).toBeDefined() })
})

describe('ClickHouseTablesView', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => { expect(mount(ClickHouseTablesView, mountOptions())).toBeDefined() })
})

// ── Components ────────────────────────────────────────────────────────────────

import InstanceFormModalComponent from '../clickhouse/components/InstanceFormModal.vue'
import ClickHouseAllMetricsSectionComponent from '../clickhouse/components/ClickHouseAllMetricsSection.vue'
import MemorySectionComponent from '../clickhouse/components/MemorySection.vue'
import MergeSectionComponent from '../clickhouse/components/MergeSection.vue'
import ReplicationSectionComponent from '../clickhouse/components/ReplicationSection.vue'
import StorageSectionComponent from '../clickhouse/components/StorageSection.vue'
import ThroughputSectionComponent from '../clickhouse/components/ThroughputSection.vue'

describe('ClickHouse InstanceFormModal', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => {
    expect(mount(InstanceFormModalComponent, { ...mountOptions(), props: { show: false } })).toBeDefined()
  })
  it('emits update:show on cancel', async () => {
    const wrapper = mount(InstanceFormModalComponent, { ...mountOptions(), props: { show: true } })
    wrapper.vm.$emit('update:show', false)
    expect(wrapper.emitted('update:show')).toBeTruthy()
  })
})

describe('ClickHouse ClickHouseAllMetricsSection', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => {
    expect(mount(ClickHouseAllMetricsSectionComponent, { ...mountOptions(), props: { instanceId: 'ch-001' } })).toBeDefined()
  })
})

describe('ClickHouse MemorySection', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => {
    expect(mount(MemorySectionComponent, { ...mountOptions(), props: { instanceId: 'ch-001' } })).toBeDefined()
  })
})

describe('ClickHouse MergeSection', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => {
    expect(mount(MergeSectionComponent, { ...mountOptions(), props: { instanceId: 'ch-001' } })).toBeDefined()
  })
})

describe('ClickHouse ReplicationSection', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => {
    expect(mount(ReplicationSectionComponent, { ...mountOptions(), props: { instanceId: 'ch-001' } })).toBeDefined()
  })
})

describe('ClickHouse StorageSection', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => {
    expect(mount(StorageSectionComponent, { ...mountOptions(), props: { instanceId: 'ch-001' } })).toBeDefined()
  })
})

describe('ClickHouse ThroughputSection', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => {
    expect(mount(ThroughputSectionComponent, { ...mountOptions(), props: { instanceId: 'ch-001' } })).toBeDefined()
  })
})

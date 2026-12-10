/**
 * Unit Tests: Database Inventory views
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'

vi.mock('@/api/db-monitoring-inventory', () => ({
  dbMonitoringInventoryApi: {
    listInstances: vi.fn().mockResolvedValue({ instances: [], total: 0, page: 1, totalPages: 1 }),
    getInstance: vi.fn().mockResolvedValue(null),
    getTypes: vi.fn().mockResolvedValue([]),
    getStats: vi.fn().mockResolvedValue({}),
    getStatsByType: vi.fn().mockResolvedValue([]),
    getStatsByProvider: vi.fn().mockResolvedValue([]),
    getStatsByStatus: vi.fn().mockResolvedValue([]),
    testConnection: vi.fn().mockResolvedValue({ success: true }),
    testConnectionAdHoc: vi.fn().mockResolvedValue({ success: true }),
    registerInstance: vi.fn().mockResolvedValue({}),
    updateInstance: vi.fn().mockResolvedValue({}),
    deleteInstance: vi.fn().mockResolvedValue({}),
    bulkOperate: vi.fn().mockResolvedValue({}),
    createRule: vi.fn().mockResolvedValue({}),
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
    useRoute: () => ({ params: { id: 'inv-001' }, query: {} }),
    useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
  }
})

vi.mock('@/utils/format', () => ({
  formatDateTime: vi.fn((v) => String(v)),
  formatBytes: vi.fn((v) => String(v)),
}))

vi.mock('@/config', () => ({ default: { useMock: false }, config: { useMock: false } }))

vi.mock('@/components/db-monitoring', () => ({
  InstanceStatusBadge: { template: '<span />' },
  BulkActionDropdown: { template: '<div />' },
  DbEmptyState: { template: '<div class="db-empty-state" />' },
  QANCheckDrawer: { template: '<div />' },
  DbInstanceFilter: { template: '<div />' },
  CollectionConfigForm: { template: '<div />' },
  ConnectionConfigForm: { template: '<div />' },
  TagEditor: { template: '<div />' },
}))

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
  TfoEmptyState: { name: 'TfoEmptyState', template: '<div class="tfo-empty-state" />', props: ['icon', 'title'] },
  TfoIcon: { name: 'TfoIcon', template: '<span />', props: ['icon'] },
  TfoBadge: { name: 'TfoBadge', template: '<span />', props: ['type', 'label'] },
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
  NForm: { name: 'NForm', template: '<form><slot /></form>' },
  NFormItem: { name: 'NFormItem', template: '<div><slot /></div>' },
  InstanceStatusBadge: { name: 'InstanceStatusBadge', template: '<span />' },
  BulkActionDropdown: { name: 'BulkActionDropdown', template: '<div />' },
  DbEmptyState: { name: 'DbEmptyState', template: '<div class="db-empty-state" />' },
  InventoryDetailHeader: { name: 'InventoryDetailHeader', template: '<div />' },
  InventoryDetailOverviewTab: { name: 'InventoryDetailOverviewTab', template: '<div />' },
  InventoryDetailActivityTab: { name: 'InventoryDetailActivityTab', template: '<div />' },
  InventoryDetailCollectionTab: { name: 'InventoryDetailCollectionTab', template: '<div />' },
  InventoryDetailConnectionTab: { name: 'InventoryDetailConnectionTab', template: '<div />' },
  InventoryDetailRulesTab: { name: 'InventoryDetailRulesTab', template: '<div />' },
  InventoryDetailTagsTab: { name: 'InventoryDetailTagsTab', template: '<div />' },
}

const mountOptions = () => ({
  global: {
    plugins: [createPinia(), makeRouter()],
    stubs,
  },
})

import InventoryIndex from '../inventory/index.vue'
import InventoryFleet from '../inventory/fleet.vue'
import InventoryDetail from '../inventory/detail.vue'
import InventoryAdd from '../inventory/add.vue'

describe('Inventory index', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => { expect(mount(InventoryIndex, mountOptions())).toBeDefined() })
})

describe('Inventory fleet', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => { expect(mount(InventoryFleet, mountOptions())).toBeDefined() })
})

describe('Inventory detail', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => { expect(mount(InventoryDetail, mountOptions())).toBeDefined() })
})

describe('Inventory add', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => { expect(mount(InventoryAdd, mountOptions())).toBeDefined() })
})

// ── Components ─────────────────────────────────────────────────────────────────

import InventoryDetailHeader from '../inventory/components/InventoryDetailHeader.vue'
import InventoryDetailOverviewTab from '../inventory/components/InventoryDetailOverviewTab.vue'
import InventoryDetailActivityTab from '../inventory/components/InventoryDetailActivityTab.vue'
import InventoryDetailCollectionTab from '../inventory/components/InventoryDetailCollectionTab.vue'
import InventoryDetailConnectionTab from '../inventory/components/InventoryDetailConnectionTab.vue'
import InventoryDetailRulesTab from '../inventory/components/InventoryDetailRulesTab.vue'
import InventoryDetailTagsTab from '../inventory/components/InventoryDetailTagsTab.vue'

const mockInventoryInstance = { id: 'inv-001', displayName: 'My DB', name: 'mydb', host: 'localhost', port: 5432, dbType: 'postgresql', provider: 'aws', status: 'active', version: '16.0', tags: [], created_at: '2026-01-01T00:00:00Z' }

describe('Inventory InventoryDetailHeader', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => {
    expect(mount(InventoryDetailHeader, { ...mountOptions(), props: { instance: mockInventoryInstance } as any })).toBeDefined()
  })
})

describe('Inventory InventoryDetailOverviewTab', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => {
    expect(mount(InventoryDetailOverviewTab, { ...mountOptions(), props: { instance: mockInventoryInstance } as any })).toBeDefined()
  })
})

describe('Inventory InventoryDetailActivityTab', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => {
    expect(mount(InventoryDetailActivityTab, { ...mountOptions(), props: { instanceId: 'inv-001' } as any })).toBeDefined()
  })
})

describe('Inventory InventoryDetailCollectionTab', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => {
    expect(mount(InventoryDetailCollectionTab, { ...mountOptions(), props: { instanceId: 'inv-001' } as any })).toBeDefined()
  })
})

describe('Inventory InventoryDetailConnectionTab', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => {
    expect(mount(InventoryDetailConnectionTab, { ...mountOptions(), props: { instance: mockInventoryInstance } as any })).toBeDefined()
  })
})

describe('Inventory InventoryDetailRulesTab', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => {
    expect(mount(InventoryDetailRulesTab, { ...mountOptions(), props: { instance: { ...mockInventoryInstance, rules: [] } } as any })).toBeDefined()
  })
})

describe('Inventory InventoryDetailTagsTab', () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
  it('mounts without error', () => {
    expect(mount(InventoryDetailTagsTab, { ...mountOptions(), props: { instance: mockInventoryInstance } as any })).toBeDefined()
  })
})

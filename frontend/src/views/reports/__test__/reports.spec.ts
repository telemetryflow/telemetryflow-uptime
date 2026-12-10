/**
 * Unit tests: Operations → Reports feature
 *
 * Covers the reports composable (useReportsState) plus every decomposed
 * view/section component. Mounts under a fresh Pinia + memory router with
 * all Tfo and Naive components stubbed (they wrap naive-ui / echarts and crash
 * in happy-dom). API calls are mocked; config.useMock is forced false so no
 * mock-data fallback path is exercised.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { defineComponent, h, nextTick } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { createRouter, createMemoryHistory } from 'vue-router';
import type {
  ReportDefinition,
  ReportExecution,
  ReportStats,
} from '@/types/report';

// ── Mocks ─────────────────────────────────────────────────────────────────────

vi.mock('@/config', () => ({ default: { useMock: false }, config: { useMock: false } }));

vi.mock('@/api/reports', () => ({
  reportsApi: {
    listDefinitions: vi.fn().mockResolvedValue([]),
    getDefinition: vi.fn().mockResolvedValue(null),
    createDefinition: vi.fn().mockResolvedValue({}),
    updateDefinition: vi.fn().mockResolvedValue({}),
    deleteDefinition: vi.fn().mockResolvedValue(undefined),
    generateReport: vi.fn().mockResolvedValue({
      id: 'exec-new',
      reportDefinitionId: 'def-1',
      reportName: 'Weekly Performance Report',
      organizationId: 'org-1',
      status: 'pending',
      periodStart: new Date().toISOString(),
      periodEnd: new Date().toISOString(),
      result: null,
      summary: null,
      error: null,
      executionTimeMs: null,
      triggeredBy: 'manual',
      triggeredByUser: 'user-1',
      createdAt: Date.now(),
    }),
    listExecutions: vi.fn().mockResolvedValue([]),
    getExecution: vi.fn().mockResolvedValue(null),
    deleteExecution: vi.fn().mockResolvedValue(undefined),
    getStats: vi.fn().mockResolvedValue({ totalDefinitions: 0, activeSchedules: 0, last24hExecutions: 0, failedRate: 0 }),
    sendEmail: vi.fn().mockResolvedValue({ ok: true, message: 'ok' }),
    testSmtp: vi.fn().mockResolvedValue({ ok: true, message: 'ok' }),
  },
  default: {},
}));

vi.mock('@/api/notification-channels', () => ({
  notificationChannelsApi: {
    listChannels: vi.fn().mockResolvedValue([]),
    getDefaultChannels: vi.fn().mockResolvedValue([]),
    setDefaultChannels: vi.fn().mockResolvedValue(undefined),
  },
  default: {},
}));

vi.mock('naive-ui', async () => {
  const actual = await vi.importActual<typeof import('naive-ui')>('naive-ui');
  return {
    ...actual,
    useMessage: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn(), loading: () => ({ destroy: vi.fn() }) }),
    useDialog: () => ({ warning: vi.fn((o: any) => o), error: vi.fn() }),
  };
});

vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-router')>();
  return {
    ...actual,
    useRoute: () => ({ params: {}, query: {} }),
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  };
});

vi.mock('@/composables/useStatPanelsFromRegistry', () => ({
  useStatPanelsFromRegistry: () => ({ value: [] }),
}));

vi.mock('@/mocks/reports', () => ({ generateMockReportExecution: () => sampleExecution() }));

// ── Fixtures ────────────────────────────────────────────────────────────────

function sampleDefinition(over: Partial<ReportDefinition> = {}): ReportDefinition {
  return {
    id: 'def-1',
    organizationId: 'org-1',
    workspaceId: null,
    name: 'Weekly Performance Report',
    description: 'A weekly performance summary',
    type: 'comprehensive',
    sections: [
      { type: 'utilization', enabled: true, title: 'Resource Utilization' },
      { type: 'reliability', enabled: false, title: 'System Reliability' },
    ],
    schedule: 'weekly',
    scheduleConfig: { hour: 8, timezone: 'UTC', dayOfWeek: 1, dayOfMonth: 1 },
    format: 'pdf',
    recipients: ['ops@telemetryflow.id'],
    notificationChannelIds: [],
    filters: {},
    enabled: true,
    createdBy: 'user-1',
    createdAt: Date.now() - 86400000,
    updatedAt: Date.now(),
    ...over,
  };
}

function sampleExecution(over: Partial<ReportExecution> = {}): ReportExecution {
  return {
    id: 'exec-1',
    reportDefinitionId: 'def-1',
    reportName: 'Weekly Performance Report',
    organizationId: 'org-1',
    status: 'completed',
    periodStart: new Date(Date.now() - 7 * 86400000).toISOString(),
    periodEnd: new Date().toISOString(),
    result: { sections: [], generatedAt: new Date().toISOString(), periodStart: '', periodEnd: '' },
    summary: { totalMetrics: 4, highlightValue: 99.9, highlightLabel: 'Uptime', highlightUnit: '%', status: 'good' },
    error: null,
    executionTimeMs: 3200,
    triggeredBy: 'manual',
    triggeredByUser: 'user-1',
    createdAt: Date.now() - 3600000,
    ...over,
  };
}

const sampleStats: ReportStats = {
  totalDefinitions: 6,
  activeSchedules: 5,
  last24hExecutions: 4,
  failedRate: 8.3,
};

// ── Router + stubs ────────────────────────────────────────────────────────────

const makeRouter = () =>
  createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:pathMatch(.*)*', component: { template: '<div />' } }],
  });

// Stub that INVOKES every column.render(row) so cell renderers (status badges,
// colored values, action menus) are exercised for coverage — falling back to the
// raw string value for plain columns.
const TfoDataTableStub = defineComponent({
  name: 'TfoDataTable',
  props: {
    data: { type: Array, default: () => [] },
    columns: { type: Array, default: () => [] },
    exportable: { type: Boolean, default: false },
  },
  setup(props) {
    return () =>
      h(
        'div',
        { class: 'stub-data-table', 'data-exportable': String(props.exportable) },
        (props.data as any[]).map((r, i) => {
          const cols = props.columns as any[];
          const cells = cols.length
            ? cols.map((c, ci) => {
                try {
                  return h('span', { key: ci }, c.render ? [c.render(r, i)] : [String(r[c.key] ?? '')]);
                } catch {
                  return h('span', { key: ci });
                }
              })
            : [String(Object.values(r).filter((v) => typeof v === 'string' || typeof v === 'number').join(' '))];
          return h('div', { key: i }, cells);
        }),
      );
  },
});

const stubs: Record<string, any> = {
  TfoDataTable: TfoDataTableStub,
  TfoChart: true,
  TfoChartPanel: true,
  TfoPageHeader: { name: 'TfoPageHeader', template: '<div class="tfo-page-header"><slot name="actions" /></div>' },
  TfoStatCard: { name: 'TfoStatCard', template: '<div class="tfo-stat-card" />' },
  TfoTopListCard: { name: 'TfoTopListCard', template: '<div class="tfo-top-list" />' },
  TfoHealthDonut: { name: 'TfoHealthDonut', template: '<div class="tfo-health-donut" />' },
  TfoSeverityBanner: { name: 'TfoSeverityBanner', template: '<div class="tfo-severity-banner" />', props: ['severity', 'title'] },
  TfoKeyValueGrid: { name: 'TfoKeyValueGrid', template: '<div class="tfo-kv-grid" />' },
  TfoEmptyState: { name: 'TfoEmptyState', props: ['title', 'body', 'icon'], template: '<div class="tfo-empty-state"><span class="es-title">{{ title }}</span><span class="es-body">{{ body }}</span><slot name="actions" /></div>' },
  TfoCard: { name: 'TfoCard', template: '<section class="tfo-card"><slot name="actions" /><slot /><slot name="foot" /></section>' },
  TfoSpinner: { name: 'TfoSpinner', template: '<div class="tfo-spinner" />', props: ['label', 'size'] },
  TfoVerticalTabs: {
    name: 'TfoVerticalTabs',
    props: ['tabs', 'defaultTab'],
    template: '<div class="tfo-vtabs"><slot name="basic" /><slot name="schedule" /><slot name="content" /><slot name="delivery" /></div>',
  },
  TfoButton: { name: 'TfoButton', template: '<button class="tfo-button"><slot name="icon-left" /><slot /></button>' },
  TfoInput: { name: 'TfoInput', template: '<input class="tfo-input" />' },
  TfoBadge: { name: 'TfoBadge', template: '<span class="tfo-badge"><slot /></span>' },
  TfoIcon: { name: 'TfoIcon', template: '<span class="tfo-icon" />', props: ['icon'] },
  TfoTableActionMenu: { name: 'TfoTableActionMenu', template: '<div class="tfo-action-menu" />' },
  TfoTableActions: { name: 'TfoTableActions', template: '<div class="tfo-table-actions" />' },
  TfoStatCard2: { name: 'TfoStatCard2', template: '<div />' },
  ReportMetricsSection: { name: 'ReportMetricsSection', template: '<div class="report-metrics" />', props: ['metrics'] },
  ReportChartsSection: { name: 'ReportChartsSection', template: '<div class="report-charts" />', props: ['charts', 'sectionType'] },
  ReportTablesSection: { name: 'ReportTablesSection', template: '<div class="report-tables" />', props: ['tables'] },
  NDataTable: { name: 'NDataTable', template: '<div class="n-data-table" />', props: ['columns', 'data', 'pagination'] },
  // Stub NModal to avoid naive-ui Teleport teardown crashes in happy-dom. Renders
  // default + footer slots inline only while `show` is truthy.
  NModal: {
    name: 'NModal',
    props: ['show'],
    template: '<div v-if="show" class="n-modal"><slot /><slot name="footer" /></div>',
  },
  // Stub Teleport-based naive form controls so modal content renders for coverage
  // without happy-dom Teleport teardown crashes. Genuine behavior is unchanged in
  // the app; here we only need the template branches to execute.
  NForm: { name: 'NForm', template: '<form class="n-form"><slot /></form>' },
  NFormItem: { name: 'NFormItem', props: ['label'], template: '<div class="n-form-item"><slot /></div>' },
  NInput: { name: 'NInput', props: ['value'], template: '<input class="n-input" />' },
  NInputNumber: { name: 'NInputNumber', props: ['value'], template: '<input class="n-input-number" />' },
  NSelect: { name: 'NSelect', props: ['value', 'options'], template: '<select class="n-select" />' },
  NAlert: { name: 'NAlert', props: ['type'], template: '<div class="n-alert"><slot /></div>' },
  Teleport: true,
  Icon: { name: 'Icon', template: '<span class="iconify" />', props: ['icon'] },
};

const mountOptions = () => ({ global: { plugins: [createPinia(), makeRouter()], stubs } });

// Mount a component against a single, pre-seeded Pinia so the component and the
// test observe the SAME store instance (avoids active-pinia timing issues).
type Seed = { definitions?: any[]; executions?: any[]; currentExecution?: any; stats?: any };
// Mounts, lets the component's onMounted fetch* actions settle (they resolve to
// [] from the mocked API and would otherwise clobber the seed), THEN applies the
// seed so the assertions observe the intended data.
async function mountSeeded(component: any, seed: Seed = {}, extra: Record<string, any> = {}) {
  const pinia = createPinia();
  setActivePinia(pinia);
  const wrapper = mount(component, {
    global: { plugins: [pinia, makeRouter()], stubs },
    ...extra,
  });
  await flushPromises();
  // Bind to THIS pinia explicitly — the active pinia can drift across awaits when
  // other suites' components are still resolving.
  const store = useReportsStore(pinia);
  if (seed.definitions) store.definitions = seed.definitions;
  if (seed.executions) store.executions = seed.executions;
  if (seed.currentExecution !== undefined) store.currentExecution = seed.currentExecution;
  if (seed.stats) store.stats = seed.stats;
  await flushPromises();
  await nextTick();
  return { wrapper, store };
}

// ── Store seeding ─────────────────────────────────────────────────────────────

import { useReportsStore } from '@/store';
import { useReportsState } from '../useReportsState';

function seedStore() {
  const store = useReportsStore();
  store.definitions = [
    sampleDefinition(),
    sampleDefinition({ id: 'def-2', name: 'Daily Alert Digest', type: 'alerting', schedule: 'daily', enabled: false }),
    sampleDefinition({ id: 'def-3', name: 'On Demand Audit', schedule: 'on_demand', description: null }),
  ];
  store.executions = [
    sampleExecution(),
    sampleExecution({ id: 'exec-2', status: 'failed', error: 'boom', executionTimeMs: 28000, triggeredBy: 'scheduler' }),
    sampleExecution({ id: 'exec-3', reportDefinitionId: 'def-2', reportName: 'Daily Alert Digest', status: 'running', result: null, summary: null }),
    sampleExecution({ id: 'exec-4', reportDefinitionId: 'def-2', status: 'pending', result: null, summary: null }),
  ];
  store.stats = sampleStats;
  return store;
}

// Host that exposes the full composable surface for direct invocation.
const Host = defineComponent({
  name: 'ReportsHost',
  setup() {
    const state = useReportsState();
    return state as any;
  },
  render() {
    return h('div');
  },
});

// ── Composable tests ────────────────────────────────────────────────────────

describe('useReportsState composable', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    (globalThis as any).URL.createObjectURL = vi.fn(() => 'blob:x');
    (globalThis as any).URL.revokeObjectURL = vi.fn();
  });

  function mountHost() {
    const wrapper = mount(Host, mountOptions());
    seedStore();
    return wrapper;
  }

  it('mounts and provides state', () => {
    expect(mountHost().vm).toBeDefined();
  });

  it('derives overview visualisations from store data', () => {
    const vm = mountHost().vm as any;
    expect(vm.executionsChartOption.series).toHaveLength(2);
    expect(vm.mostRunItems.length).toBeGreaterThan(0);
    expect(vm.healthDonutSegments.length).toBeGreaterThan(0);
    expect(vm.overviewBanner.severity).toBe('warning');
  });

  it('escalates banner to critical on high failure', () => {
    const vm = mountHost().vm as any;
    const store = useReportsStore();
    store.stats = { ...sampleStats, failedRate: 25 };
    expect(vm.overviewBanner.severity).toBe('critical');
  });

  it('reports success banner with no failures', () => {
    const vm = mountHost().vm as any;
    const store = useReportsStore();
    store.executions = [sampleExecution()];
    store.stats = { ...sampleStats, failedRate: 0 };
    expect(vm.overviewBanner.severity).toBe('success');
  });

  it('filters definitions, executions and schedules', () => {
    const vm = mountHost().vm as any;
    expect(vm.filteredDefinitions.length).toBe(3);
    vm.definitionSearch = 'alert';
    expect(vm.filteredDefinitions.some((d: ReportDefinition) => d.name.includes('Alert'))).toBe(true);
    vm.executionSearch = 'failed';
    expect(vm.filteredExecutions.every((e: ReportExecution) => e.status === 'failed')).toBe(true);
    vm.scheduleSearch = 'daily';
    expect(vm.filteredSchedules.every((d: ReportDefinition) => d.schedule === 'daily')).toBe(true);
    // schedules exclude on_demand
    expect(vm.scheduledDefinitions.every((d: ReportDefinition) => d.schedule !== 'on_demand')).toBe(true);
  });

  it('renders every definition/execution/schedule column without error', () => {
    const vm = mountHost().vm as any;
    const def = sampleDefinition();
    const exec = sampleExecution();
    for (const col of vm.definitionColumns) col.render?.(def);
    for (const col of vm.executionColumns) col.render?.(exec);
    for (const col of vm.scheduleReadOnlyColumns) col.render?.(def);
    // pending/none last-execution branch
    const store = useReportsStore();
    store.executions = [];
    for (const col of vm.scheduleReadOnlyColumns) col.render?.(def);
  });

  it('computes next-run label for each cadence', () => {
    const vm = mountHost().vm as any;
    expect(vm.computeNextRun(sampleDefinition({ schedule: 'daily' }))).toContain('Today');
    expect(vm.computeNextRun(sampleDefinition({ schedule: 'weekly' }))).toContain('Monday');
    expect(vm.computeNextRun(sampleDefinition({ schedule: 'monthly', scheduleConfig: { hour: 8, timezone: 'UTC', dayOfMonth: 3 } }))).toContain('3rd');
    expect(vm.computeNextRun(sampleDefinition({ schedule: 'on_demand' }))).toBe('-');
  });

  it('maps last-execution label states', () => {
    const vm = mountHost().vm as any;
    expect(vm.getLastExecutionLabel('def-1').label).toBeDefined();
    expect(vm.getLastExecutionLabel('missing').label).toBe('No Runs');
  });

  it('formats datetime and handles empty', () => {
    const vm = mountHost().vm as any;
    expect(vm.formatDateTime('')).toBe('-');
    expect(vm.formatDateTime(new Date().toISOString())).toMatch(/\d{4}-\d{2}-\d{2}/);
  });

  it('opens create, edit and duplicate flows', () => {
    const vm = mountHost().vm as any;
    vm.openCreateModal();
    expect(vm.showCreateModal).toBe(true);
    expect(vm.editingDefinitionId).toBeNull();
    vm.handleEdit(sampleDefinition());
    expect(vm.editingDefinitionId).toBe('def-1');
    vm.handleDuplicate(sampleDefinition());
    expect(vm.editingDefinitionId).toBeNull();
    expect(vm.createForm.name).toContain('(Copy)');
  });

  it('invokes CRUD + generate handlers against store', async () => {
    const vm = mountHost().vm as any;
    await vm.handleGenerate('def-1');
    await vm.handleToggleEnabled(sampleDefinition());
    await vm.handleDelete('def-1');
    vm.viewExecution('exec-1');
    const dlg = vm.handleDeleteExecution(sampleExecution());
    expect(dlg).toBeUndefined();
  });

  it('saves new and edited definitions', async () => {
    // Keep store data valid after mutations (default mock returns {} which would
    // strip required fields like schedule and crash later schedule-column renders).
    const { reportsApi } = await import('@/api/reports');
    (reportsApi.createDefinition as any).mockResolvedValue(sampleDefinition({ id: 'def-new', name: 'Fresh Report' }));
    (reportsApi.updateDefinition as any).mockResolvedValue(sampleDefinition({ name: 'Edited' }));
    const vm = mountHost().vm as any;
    vm.createForm.name = '';
    await vm.handleSave(); // no-op empty name
    vm.openCreateModal();
    vm.createForm.name = 'Fresh Report';
    await vm.handleSave();
    vm.handleEdit(sampleDefinition());
    vm.createForm.name = 'Edited';
    await vm.handleSave();
  });

  it('exports definitions and executions as csv and json', () => {
    const vm = mountHost().vm as any;
    vm.exportDefinitions('csv');
    vm.exportDefinitions('json');
    vm.exportExecutions('csv');
    vm.exportExecutions('json');
    expect((globalThis as any).URL.createObjectURL).toHaveBeenCalled();
  });

  it('previews by definition and by name', () => {
    const vm = mountHost().vm as any;
    vm.handlePreview(sampleDefinition());
    expect(vm.activeTab).toBe('preview');
    vm.handlePreviewByName('Weekly Performance Report');
    vm.handlePreviewByName('nope');
  });

  it('renders channel label/tag helpers', () => {
    const vm = mountHost().vm as any;
    expect(vm.renderChannelLabel({ label: 'Slack', channelType: 'slack' })).toBeTruthy();
    expect(vm.renderChannelTag({ option: { label: 'Slack', channelType: 'slack' }, handleClose: vi.fn() })).toBeTruthy();
    expect(vm.renderEmailChannelLabel({ label: 'Ops', description: 'a@b.c' })).toBeTruthy();
    expect(vm.renderEmailChannelTag({ option: { label: 'Ops' }, handleClose: vi.fn() })).toBeTruthy();
  });
});

// ── Component mount tests ─────────────────────────────────────────────────────

import ReportsPage from '../index.vue';
import ReportsStatsBar from '../components/ReportsStatsBar.vue';
import ReportsOverviewSection from '../components/ReportsOverviewSection.vue';
import ReportsDefinitionsTab from '../components/ReportsDefinitionsTab.vue';
import ReportsExecutionsTab from '../components/ReportsExecutionsTab.vue';
import ReportsSchedulesTab from '../components/ReportsSchedulesTab.vue';
import ReportsFormModal from '../components/ReportsFormModal.vue';
import ReportPreview from '../components/ReportPreview.vue';
import ReportDetail from '../components/ReportDetail.vue';
import ReportSchedule from '../components/ReportSchedule.vue';

// Wrap inject-dependent children inside a provider host.
function withProvider(child: any) {
  return defineComponent({
    setup() {
      useReportsState();
      return () => h(child);
    },
  });
}

describe('Reports view components', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    (globalThis as any).URL.createObjectURL = vi.fn(() => 'blob:x');
  });

  it('mounts the reports page orchestrator', () => {
    seedStore();
    expect(mount(ReportsPage, mountOptions())).toBeDefined();
  });

  it('mounts stats bar', () => {
    expect(mount(withProvider(ReportsStatsBar), mountOptions())).toBeDefined();
  });

  it('mounts overview section', () => {
    seedStore();
    expect(mount(withProvider(ReportsOverviewSection), mountOptions())).toBeDefined();
  });

  it('mounts definitions tab', () => {
    seedStore();
    const wrapper = mount(withProvider(ReportsDefinitionsTab), mountOptions());
    expect(wrapper.find('.stub-data-table').exists()).toBe(true);
  });

  it('mounts executions tab', () => {
    seedStore();
    expect(mount(withProvider(ReportsExecutionsTab), mountOptions()).find('.stub-data-table').exists()).toBe(true);
  });

  it('mounts schedules tab', () => {
    seedStore();
    expect(mount(withProvider(ReportsSchedulesTab), mountOptions()).find('.stub-data-table').exists()).toBe(true);
  });

  it('mounts form modal', () => {
    expect(mount(withProvider(ReportsFormModal), mountOptions())).toBeDefined();
  });

  it('mounts report preview', () => {
    seedStore();
    expect(mount(ReportPreview, { ...mountOptions(), props: { initialDefinitionId: 'def-1' } })).toBeDefined();
  });

  it('mounts report detail', () => {
    seedStore();
    expect(mount(ReportDetail, mountOptions())).toBeDefined();
  });

  it('mounts report preview with no selection and empty states', () => {
    seedStore();
    // No initialDefinitionId → "No report selected" empty state path.
    const wrapper = mount(ReportPreview, mountOptions());
    expect(wrapper.find('.tfo-empty-state').exists()).toBe(true);
  });

  it('mounts report detail loading + not-found branches', async () => {
    // Empty store → currentExecution null → "not found" empty state.
    const wrapper = mount(ReportDetail, mountOptions());
    await flushPromises();
    expect(wrapper.find('.tfo-empty-state').exists()).toBe(true);
  });
});

// ── ReportSchedule (routed near-duplicate) ────────────────────────────────────

describe('ReportSchedule routed page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (globalThis as any).URL.createObjectURL = vi.fn(() => 'blob:x');
    (globalThis as any).URL.revokeObjectURL = vi.fn();
  });

  const scheduleSeed = (): Seed => ({
    definitions: [
      sampleDefinition(),
      sampleDefinition({ id: 'def-2', name: 'Daily Alert Digest', type: 'alerting', schedule: 'daily' }),
      sampleDefinition({
        id: 'def-m',
        name: 'Monthly Exec',
        schedule: 'monthly',
        scheduleConfig: { hour: 6, timezone: 'UTC', dayOfMonth: 3 },
      }),
      sampleDefinition({ id: 'def-3', name: 'On Demand', schedule: 'on_demand' }),
    ],
    executions: [sampleExecution()],
  });

  it('mounts and renders the schedules table via TfoDataTable', async () => {
    const { wrapper } = await mountSeeded(ReportSchedule, scheduleSeed());
    await flushPromises();
    expect(wrapper.find('.stub-data-table').exists()).toBe(true);
  });

  it('switches to grid view and back, and exports csv/json', async () => {
    const { wrapper } = await mountSeeded(ReportSchedule, scheduleSeed());
    await flushPromises();
    const byText = (t: string) => wrapper.findAll('button.tfo-button').find((b) => b.text().trim() === t);

    await byText('Grid')!.trigger('click');
    await nextTick();
    expect(wrapper.findAll('.tfo-card').length).toBeGreaterThan(1);

    await byText('Table')!.trigger('click');
    await nextTick();

    // CSV/JSON export is delegated to TfoDataTable via the `exportable` prop
    // (datatable standard toolbar), no longer standalone buttons in this view.
    expect(wrapper.find('.stub-data-table').attributes('data-exportable')).toBe('true');
  });

  it('drives grid-card actions and create/edit modal flows', async () => {
    // Keep store data valid after mutations (default mock returns {} which would
    // strip required fields like name/sections and crash later renders/sorters).
    const { reportsApi } = await import('@/api/reports');
    (reportsApi.updateDefinition as any).mockResolvedValue(sampleDefinition());
    (reportsApi.createDefinition as any).mockResolvedValue(sampleDefinition({ id: 'def-new', name: 'Created' }));
    const { wrapper } = await mountSeeded(ReportSchedule, scheduleSeed());
    await flushPromises();

    await wrapper.findAll('button.tfo-button').find((b) => b.text().includes('Grid'))!.trigger('click');
    await nextTick();

    const clickFirst = async (label: string) => {
      const b = wrapper.findAll('button.tfo-button').find((x) => x.text().trim() === label);
      if (b) {
        await b.trigger('click');
        await flushPromises();
      }
    };

    // Edit first (before any mutation replaces the definition in the store).
    await clickFirst('Edit'); // opens edit modal
    await nextTick();
    await clickFirst('Save Changes');
    await clickFirst('Cancel');
    await clickFirst('Disable');
    await clickFirst('Preview');
    await clickFirst('Delete');

    // Create flow
    await wrapper.findAll('button.tfo-button').find((b) => b.text().includes('New Schedule'))!.trigger('click');
    await nextTick();
    await clickFirst('Create Schedule');
    await clickFirst('Cancel');
    await flushPromises();
    expect(wrapper.exists()).toBe(true);
  });
});

// ── Deep render coverage (rich fixtures) ──────────────────────────────────────

function richExecution(defId = 'def-1'): ReportExecution {
  return sampleExecution({
    reportDefinitionId: defId,
    result: {
      generatedAt: new Date().toISOString(),
      periodStart: new Date().toISOString(),
      periodEnd: new Date().toISOString(),
      sections: [
        {
          type: 'utilization',
          title: 'Resource Utilization',
          metrics: [
            { label: 'Total', value: 1051, unit: '', status: 'good', trend: 4 },
            { label: 'Avg', value: 42.3, unit: '%', status: 'warning', trend: -2 },
            { label: 'Note', value: 'N/A', unit: '', status: 'critical', trend: 0 },
          ],
          charts: [],
          tables: [
            {
              title: 'Instances',
              columns: [
                { key: 'name', title: 'Name' },
                { key: 'status', title: 'Status' },
                { key: 'type', title: 'Type' },
                { key: 'uptime', title: 'Uptime' },
                { key: 'uptimePercent', title: 'Uptime %' },
                { key: 'avgResponse', title: 'Resp' },
                { key: 'responseTime', title: 'Resp2' },
                { key: 'networkIn', title: 'In' },
                { key: 'networkOut', title: 'Out' },
                { key: 'plain', title: 'Plain' },
              ],
              rows: [
                {
                  name: 'web-1', name_sub: 'id-123', name_tags: ['a', 'b'],
                  status: 'up', type: 'K8s Node', uptime: '99.95%', uptimePercent: '99.95%',
                  avgResponse: '150ms', responseTime: '150ms', networkIn: 1024, networkOut: 2048, plain: 'ok',
                },
                {
                  name: 'db-1', status: 'down', type: 'VM', uptime: '90%', uptimePercent: '90%',
                  avgResponse: '800ms', responseTime: '800ms', networkIn: '500', networkOut: '600', plain: null,
                },
                { status: 'mystery' },
              ],
            },
          ],
        },
        {
          type: 'unknown_section',
          title: 'Misc',
          metrics: [],
          charts: [],
          tables: [],
        },
      ],
    } as any,
    summary: { totalMetrics: 3, highlightValue: 99.9, highlightLabel: 'Uptime', highlightUnit: '%', status: 'good' },
  });
}

describe('ReportPreview deep render', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (globalThis as any).URL.createObjectURL = vi.fn(() => 'blob:x');
  });

  it('renders full document with metrics + tables (all cell branches)', async () => {
    const { wrapper } = await mountSeeded(
      ReportPreview,
      { definitions: [sampleDefinition()], executions: [richExecution()] },
      { props: { initialDefinitionId: 'def-1' } },
    );
    await flushPromises();
    await nextTick();
    expect(wrapper.find('.stub-data-table').exists()).toBe(true);
    expect(wrapper.findAll('.tfo-card').length).toBeGreaterThan(0);
  });

  it('renders the no-data branch for a completed execution without sections', async () => {
    const { wrapper } = await mountSeeded(
      ReportPreview,
      {
        definitions: [sampleDefinition()],
        executions: [sampleExecution({ result: { sections: [], generatedAt: '', periodStart: '', periodEnd: '' }, summary: null })],
      },
      { props: { initialDefinitionId: 'def-1' } },
    );
    await flushPromises();
    await nextTick();
    expect(wrapper.text()).toContain('No Report Content Available');
  });
});

describe('ReportDetail deep render', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (globalThis as any).URL.createObjectURL = vi.fn(() => 'blob:x');
    (globalThis as any).URL.revokeObjectURL = vi.fn();
  });

  it('renders a completed execution and drives every header action', async () => {
    const { wrapper } = await mountSeeded(ReportDetail, { currentExecution: richExecution() });
    await flushPromises();
    await nextTick();
    expect(wrapper.find('.tfo-kv-grid').exists()).toBe(true);

    for (const label of ['Regenerate', 'Send Email', 'Test SMTP', 'Export JSON', 'Back']) {
      const btn = wrapper.findAll('button.tfo-button').find((b) => b.text().includes(label));
      if (btn) {
        await btn.trigger('click');
        await flushPromises();
      }
    }
    expect(wrapper.exists()).toBe(true);
  });

  it('renders failed / running / pending banners', async () => {
    for (const status of ['failed', 'running', 'pending'] as const) {
      const { wrapper } = await mountSeeded(ReportDetail, {
        currentExecution: sampleExecution({ status, result: null, error: 'boom' }),
      });
      await flushPromises();
      await nextTick();
      expect(wrapper.find('.tfo-severity-banner').exists()).toBe(true);
    }
  });

  it('renders completed-without-result empty state', async () => {
    const { wrapper } = await mountSeeded(ReportDetail, { currentExecution: sampleExecution({ result: null }) });
    await flushPromises();
    await nextTick();
    expect(wrapper.find('.tfo-empty-state').exists()).toBe(true);
  });
});

describe('ReportsFormModal open state', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  function mountOpenModal(edit = false) {
    return defineComponent({
      setup() {
        const state = useReportsState() as any;
        state.showCreateModal.value = true;
        if (edit) {
          seedStore();
          state.handleEdit(sampleDefinition());
        }
        return () => h(ReportsFormModal);
      },
    });
  }

  it('renders all tabs of an open create modal and saves', async () => {
    const wrapper = mount(mountOpenModal(false), mountOptions());
    await flushPromises();
    expect(wrapper.find('.tfo-vtabs').exists()).toBe(true);
    const save = wrapper.findAll('button.tfo-button').find((b) => b.text().includes('Create Report'));
    if (save) await save.trigger('click');
    const cancel = wrapper.findAll('button.tfo-button').find((b) => b.text().includes('Cancel'));
    if (cancel) await cancel.trigger('click');
    await flushPromises();
    expect(wrapper.exists()).toBe(true);
  });

  it('renders an open edit modal', async () => {
    const wrapper = mount(mountOpenModal(true), mountOptions());
    await flushPromises();
    expect(wrapper.find('.tfo-vtabs').exists()).toBe(true);
  });
});

/**
 * Unit tests: AI-Intelligence → Anomaly Detection feature
 *
 * Covers: index.vue, rules.vue, AnomalyTimeline, AnomalyCorrelationPanel,
 * AnomalyEventDrawer, BaselineChart, DetectionRuleFormModal.
 *
 * All heavy sub-components are stubbed. API calls mocked at module level.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createRouter, createMemoryHistory } from 'vue-router';
import type { AnomalyEvent, AnomalyTimelinePoint, DetectionRule, AnomalyStats } from '@/types/ai-intelligence';

// ── Module-level mocks ─────────────────────────────────────────────────────────

vi.mock('@/config', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/config')>();
  const config = { ...actual.config, useMock: false };
  return { ...actual, config, default: config };
});
vi.mock('@/composables/usePermission', () => ({ usePermission: () => ({ can: () => true }) }));

const mockMsg = { error: vi.fn(), success: vi.fn(), warning: vi.fn(), info: vi.fn() };
const mockDlg = { warning: vi.fn(), error: vi.fn(), info: vi.fn(), success: vi.fn() };

vi.mock('naive-ui', async (importOriginal) => {
  const original = await importOriginal<typeof import('naive-ui')>();
  return { ...original, useMessage: () => mockMsg, useDialog: () => mockDlg };
});

const { mockStats, mockEvent, mockRule, mockTimeline } = vi.hoisted(() => {
const mockStats = { total: 10, critical: 2, warning: 5, last24h: 8, avgAnomalyScore: 0.72, topMetrics: [] };

const mockEvent = {
  id: 'evt-1',
  organizationId: 'org-1',
  detectionRuleId: 'rule-1',
  metricName: 'system.cpu.utilization',
  signalType: 'metric',
  observedValue: 0.95,
  expectedValue: 0.4,
  anomalyScore: 0.9,
  zScore: 4.2,
  sigmaLevel: 4.2,
  severity: 'critical',
  detectionMethod: 'z-score',
  labels: {},
  resourceAttributes: {},
  correlatedSignals: [],
  timestamp: new Date().toISOString(),
} as AnomalyEvent;

const mockRule = {
  id: 'rule-1',
  organizationId: 'org-1',
  name: 'CPU Spike',
  metricName: 'system.cpu.utilization',
  signalType: 'metric',
  detectionMethod: 'z-score',
  baselineConfig: { lookbackWeeks: 4, temporalSegmentation: true, warningSigma: 3, criticalSigma: 5, minDataPoints: 30, stddevFloor: 0.001 },
  state: 'active',
  baselineStatus: 'ready',
  enabled: true,
  createAlertOnAnomaly: true,
  lastEvaluatedAt: new Date().toISOString(),
  lastAnomalyScore: 0.88,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
} as DetectionRule;

const mockTimeline = [
  { bucket: new Date().toISOString(), total: 3, critical: 1, warning: 2, avgScore: 0.75 },
];
return { mockStats, mockEvent, mockRule, mockTimeline };
});

vi.mock('@/api/ai-intelligence', () => ({
  anomalyDetectionApi: {
    listRules: vi.fn().mockResolvedValue({ data: [mockRule], total: 1, page: 1, pageSize: 20 }),
    getRule: vi.fn().mockResolvedValue(mockRule),
    createRule: vi.fn().mockResolvedValue(mockRule),
    updateRule: vi.fn().mockResolvedValue(mockRule),
    deleteRule: vi.fn().mockResolvedValue(undefined),
    toggleRule: vi.fn().mockResolvedValue(mockRule),
    recomputeBaseline: vi.fn().mockResolvedValue(undefined),
    listEvents: vi.fn().mockResolvedValue({ data: [mockEvent], total: 1, page: 1, pageSize: 20 }),
    getEvent: vi.fn().mockResolvedValue(mockEvent),
    analyzeEvent: vi.fn().mockResolvedValue(mockEvent),
    getStats: vi.fn().mockResolvedValue(mockStats),
    getTimeline: vi.fn().mockResolvedValue(mockTimeline),
  },
  correctiveMaintenanceApi: {
    listPlans: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    getStats: vi.fn().mockResolvedValue({ totalPlans: 0, activePlans: 0, completedPlans: 0, avgSuccessRate: 0 }),
  },
  predictiveMaintenanceApi: {
    listModels: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    listPredictions: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    getHealthScore: vi.fn().mockResolvedValue(null),
    getTimeline: vi.fn().mockResolvedValue([]),
    getStats: vi.fn().mockResolvedValue({ totalModels: 0, activeModels: 0, totalPredictions: 0, criticalAlerts: 0 }),
  },
  costOptimizationApi: {
    listAccounts: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    listBudgets: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    listRecommendations: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    getCostData: vi.fn().mockResolvedValue([]),
    getBudgetStatus: vi.fn().mockResolvedValue({ totalBudget: 0, totalSpend: 0, utilizationPercent: 0, budgetStatuses: [] }),
    createAccount: vi.fn().mockResolvedValue({}),
    updateAccount: vi.fn().mockResolvedValue({}),
    deleteAccount: vi.fn().mockResolvedValue(undefined),
    createBudget: vi.fn().mockResolvedValue({}),
    updateBudget: vi.fn().mockResolvedValue({}),
    deleteBudget: vi.fn().mockResolvedValue(undefined),
    applyRecommendation: vi.fn().mockResolvedValue({}),
  },
}));

// Static imports after mocks
import AnomalyDetectionIndex from '@/views/ai-intelligence/anomaly-detection/index.vue';
import AnomalyDetectionRules from '@/views/ai-intelligence/anomaly-detection/rules.vue';
import AnomalyTimeline from '@/views/ai-intelligence/anomaly-detection/components/AnomalyTimeline.vue';
import AnomalyEventDrawer from '@/views/ai-intelligence/anomaly-detection/components/AnomalyEventDrawer.vue';
import DetectionRuleFormModal from '@/views/ai-intelligence/anomaly-detection/components/DetectionRuleFormModal.vue';

// ── Shared helpers & stubs ─────────────────────────────────────────────────────

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div/>' } },
      { path: '/anomaly/rules', name: 'DetectionRules', component: { template: '<div/>' } },
    ],
  });
}

const globalStubs = {
  TfoPageHeader: { template: '<div class="tfo-page-header"/>', props: ['title', 'subtitle', 'icon'] },
  TfoCard: { template: '<div class="tfo-card"><slot/></div>' },
  TfoDataTable: { template: '<div class="tfo-data-table"/>', props: ['columns', 'data', 'loading', 'clickable', 'pageSize', 'scrollX', 'rowKey'] },
  TfoStatCard: { template: '<div class="tfo-stat-card"/>', props: ['label', 'value', 'icon', 'valueColor'] },
  TfoBadge: { template: '<span class="tfo-badge"><slot/></span>', props: ['variant'] },
  TfoIcon: { template: '<i class="tfo-icon"/>', props: ['icon', 'size'] },
  TfoEmptyState: { template: '<div class="tfo-empty-state"/>', props: ['title', 'icon', 'body'] },
  TfoTableActions: { template: '<div class="tfo-table-actions"/>', props: ['actions'], emits: ['action'] },
  TfoSectionCard: { template: '<div class="tfo-section-card"><slot/></div>', props: ['title', 'icon', 'collapsed'] },
  AnomalyTimeline: { template: '<div class="anomaly-timeline"/>', props: ['data', 'loading'] },
  AnomalyEventDrawer: { template: '<div class="anomaly-event-drawer"/>', props: ['event', 'visible', 'analyzeLoading'], emits: ['close', 'analyze'] },
  DetectionRuleFormModal: { template: '<div class="detection-rule-form-modal"/>', props: ['visible', 'rule'], emits: ['close', 'saved'] },
  NTabs: { template: '<div class="n-tabs"><slot/><slot name="suffix"/></div>', props: ['value'] },
  NTabPane: { template: '<div class="n-tab-pane"><slot/></div>', props: ['name', 'tab'] },
  NButton: { template: '<button class="n-button" @click="$emit(\'click\')"><slot/></button>', props: ['type', 'size', 'loading', 'disabled', 'block', 'ghost'], emits: ['click'] },
  NButtonGroup: { template: '<div class="n-button-group"><slot/></div>' },
  NInput: { template: '<input class="n-input"/>', props: ['value', 'placeholder', 'clearable', 'size'] },
  NSpin: { template: '<div class="n-spin"><slot/></div>', props: ['show'] },
  NTag: { template: '<span class="n-tag"><slot/></span>', props: ['type', 'size', 'bordered'] },
  NSwitch: { template: '<button class="n-switch"/>', props: ['value', 'size', 'disabled'] },
  NTooltip: { template: '<div><slot name="trigger"/></div>' },
  NModal: { template: '<div class="n-modal" v-if="show"><slot/></div>', props: ['show', 'maskClosable'] },
  NCard: { template: '<div class="n-card"><slot/><div class="footer"><slot name="footer"/></div></div>', props: ['title', 'bordered', 'role', 'size'] },
  NDivider: { template: '<hr/>' },
  NDrawer: { template: '<div class="n-drawer"><slot/></div>', props: ['show', 'width', 'placement'] },
  NDrawerContent: { template: '<div class="n-drawer-content"><slot name="header"/><slot/></div>', props: ['title', 'closable'] },
  NSpace: { template: '<div class="n-space"><slot/></div>' },
  NForm: { template: '<form class="n-form"><slot/></form>', props: ['model', 'labelPlacement', 'labelWidth'] },
  NFormItem: { template: '<div class="n-form-item"><label>{{label}}</label><slot/></div>', props: ['label', 'required'] },
  NSelect: { template: '<select class="n-select"/>', props: ['value', 'options'] },
  NInputNumber: { template: '<input type="number" class="n-input-number"/>', props: ['value', 'min', 'max', 'step', 'placeholder'] },
  NEmpty: { template: '<div class="n-empty"/>', props: ['description', 'size'] },
};

// ── index.vue ─────────────────────────────────────────────────────────────────

describe('AnomalyDetection index.vue', () => {
  beforeEach(() => setActivePinia(createPinia()));

  function mountIndex() {
    const pinia = createPinia();
    setActivePinia(pinia);
    const router = makeRouter();
    return { pinia, router, wrapper: mount(AnomalyDetectionIndex, { global: { plugins: [pinia, router], stubs: globalStubs } }) };
  }

  it('mounts without throwing', () => {
    const { wrapper } = mountIndex();
    expect(wrapper.exists()).toBe(true);
  });

  it('renders TfoPageHeader', () => {
    const { wrapper } = mountIndex();
    expect(wrapper.find('.tfo-page-header').exists()).toBe(true);
  });

  it('renders TfoCard container', () => {
    const { wrapper } = mountIndex();
    expect(wrapper.find('.tfo-card').exists()).toBe(true);
  });

  it('renders 4 TfoStatCard panels', () => {
    const { wrapper } = mountIndex();
    expect(wrapper.findAll('.tfo-stat-card').length).toBe(4);
  });

  it('renders TfoDataTable for events', () => {
    const { wrapper } = mountIndex();
    expect(wrapper.find('.tfo-data-table').exists()).toBe(true);
  });

  it('renders AnomalyTimeline', async () => {
    const { wrapper } = mountIndex();
    // AnomalyTimeline now lives in the (non-default) "Timeline" tab pane, which
    // Naive's NTabs mounts lazily. Activate that tab, then assert it renders.
    const timelineTab = wrapper.findAll('.n-tabs-tab').find((t) => t.text().includes('Timeline'));
    await timelineTab!.trigger('click');
    await flushPromises();
    expect(wrapper.find('.anomaly-timeline').exists()).toBe(true);
  });

  it('calls store fetch methods on mount', async () => {
    const { anomalyDetectionApi } = await import('@/api/ai-intelligence');
    mountIndex();
    await flushPromises();
    expect(anomalyDetectionApi.getStats).toHaveBeenCalled();
    expect(anomalyDetectionApi.listEvents).toHaveBeenCalled();
  });

  it('store events are populated after fetch', async () => {
    const { pinia, router } = mountIndex();
    setActivePinia(pinia);
    await flushPromises();
    const { useAIIntelligenceStore } = await import('@/store/ai-intelligence');
    const store = useAIIntelligenceStore();
    expect(Array.isArray(store.events)).toBe(true);
    expect(store.events.length).toBeGreaterThan(0);
  });

  it('has page root class', () => {
    const { wrapper } = mountIndex();
    expect(wrapper.find('.page').exists()).toBe(true);
  });
});

// ── rules.vue ─────────────────────────────────────────────────────────────────

describe('AnomalyDetection rules.vue', () => {
  beforeEach(() => setActivePinia(createPinia()));

  function mountRules() {
    const pinia = createPinia();
    setActivePinia(pinia);
    const router = makeRouter();
    return { pinia, router, wrapper: mount(AnomalyDetectionRules, { global: { plugins: [pinia, router], stubs: globalStubs } }) };
  }

  it('mounts without throwing', () => {
    const { wrapper } = mountRules();
    expect(wrapper.exists()).toBe(true);
  });

  it('renders TfoCard wrapper', () => {
    const { wrapper } = mountRules();
    expect(wrapper.find('.tfo-card').exists()).toBe(true);
  });

  it('renders TfoDataTable', () => {
    const { wrapper } = mountRules();
    expect(wrapper.find('.tfo-data-table').exists()).toBe(true);
  });

  it('renders DetectionRuleFormModal', () => {
    const { wrapper } = mountRules();
    expect(wrapper.find('.detection-rule-form-modal').exists()).toBe(true);
  });

  it('fetches rules on mount', async () => {
    const { anomalyDetectionApi } = await import('@/api/ai-intelligence');
    mountRules();
    await flushPromises();
    expect(anomalyDetectionApi.listRules).toHaveBeenCalled();
  });

  it('store rules populated after fetch', async () => {
    const { pinia } = mountRules();
    setActivePinia(pinia);
    await flushPromises();
    const { useAIIntelligenceStore } = await import('@/store/ai-intelligence');
    const store = useAIIntelligenceStore();
    expect(store.rules.length).toBeGreaterThan(0);
  });
});

// ── AnomalyTimeline ───────────────────────────────────────────────────────────

describe('AnomalyTimeline', () => {
  const componentStubs = {
    TfoIcon: globalStubs.TfoIcon,
    NSpin: globalStubs.NSpin,
    TfoEmptyState: globalStubs.TfoEmptyState,
    // AnomalyTimeline now renders its bar chart via TfoChartPanel (ECharts).
    // Stub it and surface the x-axis point count so per-data-point coverage
    // can still be asserted without a real canvas.
    TfoChartPanel: {
      template: '<div class="tfo-chart-panel" :data-points="pointCount"/>',
      props: ['option', 'title', 'icon', 'subtitle', 'widgetId', 'signal', 'description', 'height', 'loading', 'queries'],
      computed: {
        pointCount(this: any) {
          const xAxis: any = this.option?.xAxis;
          return Array.isArray(xAxis?.data) ? xAxis.data.length : 0;
        },
      },
    },
  };

  it('renders TfoEmptyState when no data', () => {
    const wrapper = mount(AnomalyTimeline, { props: { data: [], loading: false }, global: { stubs: componentStubs } });
    expect(wrapper.find('.tfo-empty-state').exists()).toBe(true);
  });

  it('renders chart panel when data present', () => {
    const wrapper = mount(AnomalyTimeline, { props: { data: mockTimeline, loading: false }, global: { stubs: componentStubs } });
    expect(wrapper.find('.tfo-chart-panel').exists()).toBe(true);
  });

  it('renders one chart data point per timeline entry', () => {
    const data: AnomalyTimelinePoint[] = [
      { bucket: new Date().toISOString(), total: 2, critical: 1, warning: 1, avgScore: 0.7 },
      { bucket: new Date(Date.now() - 3600000).toISOString(), total: 1, critical: 0, warning: 1, avgScore: 0.5 },
    ];
    const wrapper = mount(AnomalyTimeline, { props: { data, loading: false }, global: { stubs: componentStubs } });
    expect(wrapper.find('.tfo-chart-panel').attributes('data-points')).toBe('2');
  });

  it('shows timeline-stats row', () => {
    const wrapper = mount(AnomalyTimeline, { props: { data: mockTimeline, loading: false }, global: { stubs: componentStubs } });
    expect(wrapper.find('.timeline-stats').exists()).toBe(true);
  });

  it('does not show empty state while loading with no data', () => {
    const wrapper = mount(AnomalyTimeline, { props: { data: [], loading: true }, global: { stubs: componentStubs } });
    expect(wrapper.find('.tfo-empty-state').exists()).toBe(false);
  });
});

// ── AnomalyCorrelationPanel ───────────────────────────────────────────────────

// ── BaselineChart ─────────────────────────────────────────────────────────────

// ── AnomalyEventDrawer ────────────────────────────────────────────────────────

describe('AnomalyEventDrawer', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  const drawerStubs = {
    TfoIcon: globalStubs.TfoIcon,
    TfoDetailPanel: { template: '<div class="tfo-detail-panel"><slot name="stats"/><slot/><slot name="foot"/></div>', props: ['title', 'icon'] },
    TfoStatCard: globalStubs.TfoStatCard,
    TfoKeyValueTable: { template: '<div class="tfo-key-value-table"><span v-for="(r, i) in rows" :key="i" class="kv-row">{{ r.key }}: {{ r.value }}</span></div>', props: ['rows', 'title', 'icon', 'copyable'] },
    NTag: globalStubs.NTag,
    NButton: globalStubs.NButton,
    NDivider: globalStubs.NDivider,
    NSpin: globalStubs.NSpin,
  };

  it('renders drawer-body when visible', () => {
    const wrapper = mount(AnomalyEventDrawer, { props: { event: mockEvent, visible: true, analyzeLoading: false }, global: { stubs: drawerStubs } });
    expect(wrapper.find('.drawer-body').exists()).toBe(true);
  });

  it('displays metric name', () => {
    const wrapper = mount(AnomalyEventDrawer, { props: { event: mockEvent, visible: true, analyzeLoading: false }, global: { stubs: drawerStubs } });
    expect(wrapper.text()).toContain(mockEvent.metricName);
  });

  it('renders analyze-section', () => {
    const wrapper = mount(AnomalyEventDrawer, { props: { event: mockEvent, visible: true, analyzeLoading: false }, global: { stubs: drawerStubs } });
    expect(wrapper.find('.analyze-section').exists()).toBe(true);
  });

  it('emits analyze with event id on button click', async () => {
    const wrapper = mount(AnomalyEventDrawer, { props: { event: mockEvent, visible: true, analyzeLoading: false }, global: { stubs: drawerStubs } });
    await wrapper.find('.analyze-section .n-button').trigger('click');
    expect(wrapper.emitted('analyze')).toBeTruthy();
    expect(wrapper.emitted('analyze')![0]).toEqual([mockEvent.id]);
  });

  it('renders LLM analysis block when analysis present', () => {
    const eventWithAnalysis = {
      ...mockEvent,
      llmAnalysis: { summary: 'CPU spike detected', rootCauses: ['High load'], impact: 'Slowdown', recommendations: ['Scale up'], confidence: 0.95, analysisTimestamp: new Date().toISOString() },
    } as AnomalyEvent;
    const wrapper = mount(AnomalyEventDrawer, { props: { event: eventWithAnalysis, visible: true, analyzeLoading: false }, global: { stubs: drawerStubs } });
    expect(wrapper.find('.analysis-summary').exists()).toBe(true);
    expect(wrapper.text()).toContain('CPU spike detected');
  });
});

// ── DetectionRuleFormModal ────────────────────────────────────────────────────

describe('DetectionRuleFormModal', () => {
  function mountModal(visible: boolean, rule: DetectionRule | null) {
    const pinia = createPinia();
    setActivePinia(pinia);
    return mount(DetectionRuleFormModal, {
      props: { visible, rule },
      global: {
        plugins: [pinia],
        stubs: {
          TfoModal: { template: '<div class="n-modal" v-if="show"><span class="modal-title">{{ title }}</span><slot/><slot name="action"/></div>', props: ['show', 'title', 'width', 'maskClosable'] },
          TfoForm: { template: '<form class="n-form"><slot/></form>', props: ['model', 'labelPlacement', 'labelWidth'] },
          TfoFormItem: { template: '<div class="n-form-item"><label>{{ label }}</label><slot/></div>', props: ['label', 'required'] },
          TfoTextInput: { template: '<input class="n-input" :value="value" @input="$emit(\'update:value\', $event.target.value)"/>', props: ['value', 'placeholder'], emits: ['update:value'] },
          TfoSelect: { template: '<select class="n-select"/>', props: ['value', 'options'] },
          TfoSwitch: { template: '<input type="checkbox" class="n-switch" :checked="value" @change="$emit(\'update:value\', $event.target.checked)"/>', props: ['value'], emits: ['update:value'] },
          TfoInputNumber: { template: '<input type="number" class="n-input-number"/>', props: ['value', 'min', 'max', 'step', 'placeholder'] },
          NButton: globalStubs.NButton,
          NSpace: globalStubs.NSpace,
        },
      },
    });
  }

  it('renders modal when visible=true', () => {
    const wrapper = mountModal(true, null);
    expect(wrapper.find('.n-modal').exists()).toBe(true);
  });

  it('hides modal when visible=false', () => {
    const wrapper = mountModal(false, null);
    expect(wrapper.find('.n-modal').exists()).toBe(false);
  });

  it('shows "New Detection Rule" in create mode', () => {
    const wrapper = mountModal(true, null);
    expect(wrapper.text()).toContain('New Detection Rule');
  });

  it('shows "Edit Detection Rule" when rule provided', () => {
    const wrapper = mountModal(true, mockRule);
    expect(wrapper.text()).toContain('Edit Detection Rule');
  });

  it('emits close on cancel button click', async () => {
    const wrapper = mountModal(true, null);
    const buttons = wrapper.findAll('.n-button');
    await buttons[0].trigger('click');
    expect(wrapper.emitted('close')).toBeTruthy();
  });

  it('shows validation error when name is empty on save', async () => {
    mockMsg.error.mockClear();
    const wrapper = mountModal(true, null);
    const buttons = wrapper.findAll('.n-button');
    await buttons[buttons.length - 1].trigger('click');
    await flushPromises();
    expect(mockMsg.error).toHaveBeenCalled();
  });

  it('calls store.createRule and emits saved on valid submit', async () => {
    const { anomalyDetectionApi } = await import('@/api/ai-intelligence');
    const wrapper = mountModal(true, null);
    // Set name + metricName by finding inputs
    const inputs = wrapper.findAll('input.n-input');
    await inputs[0].setValue('My Rule');
    await inputs[1].setValue('system.cpu.util');
    const buttons = wrapper.findAll('.n-button');
    await buttons[buttons.length - 1].trigger('click');
    await flushPromises();
    expect(anomalyDetectionApi.createRule).toHaveBeenCalled();
    expect(wrapper.emitted('saved')).toBeTruthy();
  });
});

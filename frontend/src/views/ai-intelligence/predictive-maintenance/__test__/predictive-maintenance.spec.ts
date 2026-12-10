import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { ref, computed, unref } from "vue";

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

vi.mock("@/config", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/config")>();
  const config = { ...actual.config, useMock: false };
  return { ...actual, config, default: config };
});

// The composable calls useI18n() directly (outside a component setup), which
// vue-i18n forbids in Composition mode. Bridge it to the app's global composer
// so real translations still resolve in both component mounts and direct calls.
vi.mock("vue-i18n", async (importOriginal) => {
  const actual = await importOriginal<typeof import("vue-i18n")>();
  const { i18n } = await import("@/platform/i18n");
  return { ...actual, useI18n: () => i18n.global };
});

vi.mock("naive-ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("naive-ui")>();
  return {
    ...actual,
    useMessage: () => ({
      success: vi.fn(),
      error: vi.fn(),
      warning: vi.fn(),
      info: vi.fn(),
    }),
    useDialog: () => ({
      warning: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
    }),
  };
});

vi.mock("vue-router", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useRoute: () => ({ params: {}, query: {} }),
}));

vi.mock("@/composables/usePermission", () => ({
  usePermission: () => ({ can: vi.fn(() => true) }),
}));

vi.mock("@/composables/usePagination", () => ({
  usePagination: () => ({ paginationConfig: { pageSize: 20 } }),
}));

vi.mock("@/utils/format", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/utils/format")>();
  return {
    ...actual,
    formatDateTime: (v: string) => v ?? "",
  };
});

// Store mock
const mockStore = {
  predictions: [] as any[],
  predictionsLoading: false,
  healthScores: [] as any[],
  models: [] as any[],
  modelsLoading: false,
  timeline: [] as any[],
  enabledModels: [] as any[],
  criticalResources: [] as any[],
  selectedModel: null,
  fetchPredictions: vi.fn().mockResolvedValue(undefined),
  fetchHealthScores: vi.fn().mockResolvedValue(undefined),
  fetchTimeline: vi.fn().mockResolvedValue(undefined),
  fetchModels: vi.fn().mockResolvedValue(undefined),
  toggleModel: vi.fn().mockResolvedValue(undefined),
  runModel: vi.fn().mockResolvedValue(undefined),
  deleteModel: vi.fn().mockResolvedValue(undefined),
  createModel: vi.fn().mockResolvedValue(undefined),
  updateModel: vi.fn().mockResolvedValue(undefined),
  selectModel: vi.fn(),
};

vi.mock("@/store/ai-intelligence", () => ({
  usePredictiveMaintenanceStore: () => mockStore,
}));

// Stub heavy platform components
vi.mock("@/platform/components/cards/TfoCard.vue", () => ({
  default: {
    name: "TfoCard",
    template: '<div class="tfo-card"><slot /><slot name="actions" /></div>',
    props: ["title", "icon"],
  },
}));

vi.mock("@/platform/components/tables/TfoDataTable.vue", () => ({
  default: {
    name: "TfoDataTable",
    template: '<div class="tfo-data-table"><slot name="actions" /></div>',
    props: ["columns", "data", "loading", "pageSize", "scrollX", "size", "title", "icon"],
  },
}));

vi.mock("@/platform/components/cards/TfoStatCard.vue", () => ({
  default: {
    name: "TfoStatCard",
    template: '<div class="tfo-stat-card" />',
    props: ["label", "value", "icon", "valueColor"],
  },
}));

vi.mock("@/platform/components/icons/TfoIcon.vue", () => ({
  default: {
    name: "TfoIcon",
    template: '<span class="tfo-icon" />',
    props: ["icon", "size"],
  },
}));

vi.mock("@/platform/components/empty-state/TfoEmptyState.vue", () => ({
  default: {
    name: "TfoEmptyState",
    template: '<div class="tfo-empty-state" />',
    props: ["title", "icon"],
  },
}));

// Stub child views components
// PredictionTimeline is NOT mocked at module level so it can be tested directly.

vi.mock(
  "/Users/dfdenni/Repositories/TelemetryFlow/telemetryflow-platform-monolith/frontend/src/views/ai-intelligence/predictive-maintenance/components/PredictionDetailDrawer.vue",
  () => ({
    default: {
      name: "PredictionDetailDrawer",
      template: '<div class="drawer-stub" />',
      props: ["show", "prediction"],
      emits: ["update:show"],
    },
  }),
);

// ResourceHealthCard is NOT mocked at module level so it can be tested directly.

vi.mock(
  "/Users/dfdenni/Repositories/TelemetryFlow/telemetryflow-platform-monolith/frontend/src/views/ai-intelligence/predictive-maintenance/components/PredictionModelFormModal.vue",
  () => ({
    default: {
      name: "PredictionModelFormModal",
      template: '<div class="modal-stub" />',
      props: ["model"],
      emits: ["saved", "cancel"],
    },
  }),
);

// HealthScoreGauge is NOT mocked at module level so it can be tested directly.

// ---------------------------------------------------------------------------
// Import modules under test
// ---------------------------------------------------------------------------

import IndexView from "../index.vue";
import ModelsView from "../models.vue";
import { usePredictiveMaintenanceData } from "../usePredictiveMaintenanceData";
import HealthScoreGauge from "../components/HealthScoreGauge.vue";
import PredictionTimeline from "../components/PredictionTimeline.vue";
import ResourceHealthCard from "../components/ResourceHealthCard.vue";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function mountWithPinia(component: any, propsData?: Record<string, any>) {
  return mount(component, {
    props: propsData,
    global: {
      plugins: [createPinia()],
      stubs: {
        NButton: { template: '<button><slot /><slot name="icon" /></button>' },
        NTag: { template: '<span class="n-tag"><slot /></span>' },
        NProgress: { template: '<div class="n-progress" />' },
        NSwitch: { template: '<input type="checkbox" />', props: ["value", "disabled"] },
        NDrawer: { template: '<div><slot /></div>', props: ["show", "width"] },
        NDrawerContent: { template: '<div><slot /><slot name="footer" /></div>', props: ["title", "closable"] },
        NModal: { template: '<div><slot /></div>', props: ["show"] },
        NForm: { template: '<form><slot /></form>', props: ["model", "rules", "labelPlacement"] },
        NFormItem: { template: '<div><slot /></div>', props: ["label", "path"] },
        NInput: { template: '<input />', props: ["value", "type", "rows", "placeholder"] },
        NInputNumber: { template: '<input type="number" />', props: ["value", "min", "max", "step", "precision"] },
        NSelect: { template: '<select />', props: ["value", "options", "multiple"] },
        NSpin: { template: '<div><slot /></div>', props: ["show"] },
        NTooltip: { template: '<div><slot name="trigger" /><slot /></div>' },
        NSpace: { template: '<div><slot /></div>', props: ["align", "size", "justify"] },
        NDivider: { template: '<hr />' },
        NDescriptions: { template: '<dl><slot /></dl>', props: ["labelPlacement", "column", "bordered", "size"] },
        NDescriptionsItem: { template: '<dd><slot /></dd>', props: ["label"] },
        NCard: { template: '<div class="n-card"><slot /><slot name="footer" /></div>', props: ["title", "style", "closable"] },
        NEmpty: { template: '<div class="n-empty" />', props: ["description"] },
        TfoCard: { template: '<div class="tfo-card"><slot /><slot name="actions" /></div>', props: ["title", "icon"] },
        TfoDataTable: { template: '<div class="tfo-data-table"><slot name="actions" /></div>', props: ["columns", "data", "loading", "pageSize", "scrollX", "size", "title", "icon"] },
        TfoStatCard: { template: '<div class="tfo-stat-card" />', props: ["label", "value", "icon", "valueColor"] },
        TfoIcon: { template: '<span class="tfo-icon" />', props: ["icon", "size"] },
        TfoEmptyState: { template: '<div class="tfo-empty-state" />', props: ["title", "icon"] },
        TfoTableActions: { template: '<div class="tfo-table-actions" />', props: ["actions"], emits: ["action"] },
        PredictionTimeline: { template: '<div />', props: ["data", "loading"] },
        PredictionDetailDrawer: { template: '<div />', props: ["show", "prediction"] },
        ResourceHealthCard: { template: '<div />', props: ["healthScore"] },
        PredictionModelFormModal: { template: '<div />', props: ["model"] },
        HealthScoreGauge: { template: '<div />', props: ["score", "status", "size"] },
      },
    },
  });
}

// ---------------------------------------------------------------------------
// Tests: index.vue
// ---------------------------------------------------------------------------

describe("Predictive Maintenance index.vue", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    mockStore.predictions = [];
    mockStore.healthScores = [];
    mockStore.enabledModels = [];
    mockStore.criticalResources = [];
    mockStore.timeline = [];
    mockStore.predictionsLoading = false;
  });

  it("renders without crashing", () => {
    const wrapper = mountWithPinia(IndexView);
    expect(wrapper.find(".predictive-maintenance-view").exists()).toBe(true);
  });

  it("calls fetchPredictions, fetchHealthScores, fetchTimeline on mount", async () => {
    mountWithPinia(IndexView);
    await new Promise((r) => setTimeout(r, 10));
    expect(mockStore.fetchPredictions).toHaveBeenCalled();
    expect(mockStore.fetchHealthScores).toHaveBeenCalled();
    expect(mockStore.fetchTimeline).toHaveBeenCalled();
  });

  it("renders 4 stat cards", () => {
    const wrapper = mountWithPinia(IndexView);
    const cards = wrapper.findAll(".tfo-stat-card");
    expect(cards.length).toBe(4);
  });

  it("renders TfoDataTable for predictions", () => {
    const wrapper = mountWithPinia(IndexView);
    expect(wrapper.find(".tfo-data-table").exists()).toBe(true);
  });

  it("hides resource health section when no health scores", () => {
    mockStore.healthScores = [];
    const wrapper = mountWithPinia(IndexView);
    const cards = wrapper.findAll(".health-card-stub");
    expect(cards.length).toBe(0);
  });

  it("shows resource health cards when health scores exist", async () => {
    mockStore.healthScores = [
      { resourceType: "cpu", resourceIdentifier: "node-1", avgHealthScore: 75, minHealthScore: 60, maxHealthScore: 90, predictionCount: 5 },
    ];
    const wrapper = mountWithPinia(IndexView);
    // The TfoCard with health grid should be rendered
    expect(wrapper.html()).toContain("tfo-card");
  });
});

// ---------------------------------------------------------------------------
// Tests: usePredictiveMaintenanceData composable
// ---------------------------------------------------------------------------

describe("usePredictiveMaintenanceData composable", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    mockStore.predictions = [];
    mockStore.healthScores = [];
    mockStore.enabledModels = [];
    mockStore.criticalResources = [];
  });

  it("returns store reference", () => {
    const { store } = usePredictiveMaintenanceData();
    expect(store).toBeDefined();
  });

  it("returns statCards computed", () => {
    mockStore.enabledModels = [{ id: "1" }];
    mockStore.criticalResources = [];
    mockStore.predictions = [{ failureProbability: 0.8, healthScore: 50 }];
    mockStore.healthScores = [];

    const { statCards } = usePredictiveMaintenanceData();
    expect(statCards.value).toHaveLength(4);
    expect(statCards.value[0].label).toBe("Active Models");
    expect(statCards.value[0].value).toBe(1);
    expect(statCards.value[2].label).toBe("High-Risk Predictions");
    expect(statCards.value[2].value).toBe(1);
  });

  it("computes avgHealthScore as — when no health scores", () => {
    mockStore.healthScores = [];
    const { avgHealthScore } = usePredictiveMaintenanceData();
    expect(avgHealthScore.value).toBe("—");
  });

  it("computes avgHealthScore correctly from health scores", () => {
    mockStore.healthScores = [
      { avgHealthScore: 80 },
      { avgHealthScore: 60 },
    ];
    const { avgHealthScore } = usePredictiveMaintenanceData();
    expect(avgHealthScore.value).toBe("70/100");
  });

  it("openDetail sets selectedPrediction and showDetail", () => {
    const { openDetail, selectedPrediction, showDetail } = usePredictiveMaintenanceData();
    const pred = { id: "p1", resourceIdentifier: "node-1" } as any;
    expect(showDetail.value).toBe(false);
    openDetail(pred);
    expect(showDetail.value).toBe(true);
    expect(selectedPrediction.value).toMatchObject(pred);
  });

  it("columns array has correct keys", () => {
    const { columns } = usePredictiveMaintenanceData();
    const keys = (unref(columns) as any[]).map((c) => c.key);
    expect(keys).toContain("timestamp");
    expect(keys).toContain("resourceIdentifier");
    expect(keys).toContain("failureProbability");
    expect(keys).toContain("healthScore");
    expect(keys).toContain("healthStatus");
  });
});

// ---------------------------------------------------------------------------
// Tests: models.vue
// ---------------------------------------------------------------------------

describe("Predictive Maintenance models.vue", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    mockStore.models = [];
    mockStore.modelsLoading = false;
  });

  it("renders without crashing", () => {
    const wrapper = mountWithPinia(ModelsView);
    expect(wrapper.find(".prediction-models-view").exists()).toBe(true);
  });

  it("calls fetchModels on mount", async () => {
    mountWithPinia(ModelsView);
    await new Promise((r) => setTimeout(r, 10));
    expect(mockStore.fetchModels).toHaveBeenCalled();
  });

  it("renders TfoDataTable for models", () => {
    const wrapper = mountWithPinia(ModelsView);
    expect(wrapper.find(".tfo-data-table").exists()).toBe(true);
  });

  it("shows Add Model button when canWrite is true", () => {
    const wrapper = mountWithPinia(ModelsView);
    expect(wrapper.html()).toContain("Add Model");
  });

  it("opens form modal on add button click", async () => {
    const wrapper = mountWithPinia(ModelsView);
    const btn = wrapper.find("button");
    expect(btn.exists()).toBe(true);
    // v-if="showForm" is initially false → no form content
    const beforeCount = wrapper.findAll("div").length;
    await btn.trigger("click");
    await wrapper.vm.$nextTick();
    // After click showForm=true, more divs should render (form stub)
    const afterCount = wrapper.findAll("div").length;
    expect(afterCount).toBeGreaterThan(beforeCount);
  });
});

// ---------------------------------------------------------------------------
// Tests: HealthScoreGauge.vue
// ---------------------------------------------------------------------------

describe("HealthScoreGauge.vue", () => {
  const gaugeStubs = {
    NTooltip: { template: '<div><slot name="trigger" /><slot /></div>' },
  };

  it("renders SVG gauge with score text", () => {
    const wrapper = mount(HealthScoreGauge, {
      props: { score: 75, status: "healthy" },
      global: { stubs: gaugeStubs },
    });
    expect(wrapper.html()).toContain("75");
    expect(wrapper.html()).toContain("gauge-value");
  });

  it("renders with small size (48px ring)", () => {
    const wrapper = mount(HealthScoreGauge, {
      props: { score: 50, status: "warning", size: "small" },
      global: { stubs: gaugeStubs },
    });
    expect(wrapper.html()).toContain("health-gauge");
    expect(wrapper.html()).toContain("48px");
  });

  it("renders with large size (100px ring)", () => {
    const wrapper = mount(HealthScoreGauge, {
      props: { score: 30, status: "critical", size: "large" },
      global: { stubs: gaugeStubs },
    });
    expect(wrapper.html()).toContain("100px");
  });

  it("applies correct color (#dc2626) for failing status", () => {
    const wrapper = mount(HealthScoreGauge, {
      props: { score: 10, status: "failing" },
      global: { stubs: gaugeStubs },
    });
    expect(wrapper.html()).toContain("#dc2626");
  });

  it("renders the gauge value as a number", () => {
    const wrapper = mount(HealthScoreGauge, {
      props: { score: 80, status: "healthy" },
      global: { stubs: gaugeStubs },
    });
    // The gauge-value div shows the score number
    const gaugeHtml = wrapper.html();
    expect(gaugeHtml).toContain("80");
    expect(gaugeHtml).toContain("gauge-value");
  });
});

// ---------------------------------------------------------------------------
// Tests: PredictionTimeline.vue
// ---------------------------------------------------------------------------

describe("PredictionTimeline.vue", () => {
  // The timeline now renders its chart through TfoChartPanel (ECharts). Stub it
  // so happy-dom doesn't try to size a real canvas, and surface the x-axis point
  // count + loading flag so per-point coverage and the loading state stay testable.
  const timelineStubs = {
    TfoChartPanel: {
      template: '<div class="tfo-chart-panel" :data-points="pointCount" :data-loading="loading ? \'true\' : \'false\'" />',
      props: ["option", "title", "icon", "subtitle", "widgetId", "signal", "description", "height", "loading", "queries"],
      computed: {
        pointCount(this: any) {
          const xAxis: any = this.option?.xAxis;
          return Array.isArray(xAxis?.data) ? xAxis.data.length : 0;
        },
      },
    },
    TfoEmptyState: { template: '<div class="tfo-empty-state" />', props: ["title", "icon"] },
    TfoIcon: { template: '<span />', props: ["icon", "size"] },
  };

  it("renders empty state when no data", () => {
    const wrapper = mount(PredictionTimeline, {
      props: { data: [], loading: false },
      global: { stubs: timelineStubs },
    });
    expect(wrapper.find(".tfo-empty-state").exists()).toBe(true);
  });

  it("renders chart panel with one data point per entry when data present", () => {
    const wrapper = mount(PredictionTimeline, {
      props: {
        data: [
          { bucket: "2026-01-01T00:00:00Z", count: 5, avgFailureProbability: 0.3, avgHealthScore: 80 },
          { bucket: "2026-01-01T01:00:00Z", count: 3, avgFailureProbability: 0.6, avgHealthScore: 60 },
        ],
        loading: false,
      },
      global: { stubs: timelineStubs },
    });
    expect(wrapper.find(".tfo-chart-panel").exists()).toBe(true);
    expect(wrapper.find(".tfo-chart-panel").attributes("data-points")).toBe("2");
  });

  it("puts the chart panel in loading state when loading", () => {
    const wrapper = mount(PredictionTimeline, {
      props: { data: [], loading: true },
      global: { stubs: timelineStubs },
    });
    expect(wrapper.find(".tfo-chart-panel").attributes("data-loading")).toBe("true");
  });
});

// ---------------------------------------------------------------------------
// Tests: ResourceHealthCard.vue
// ---------------------------------------------------------------------------

describe("ResourceHealthCard.vue", () => {
  const healthScore = {
    resourceType: "cpu",
    resourceIdentifier: "node-prod-1",
    avgHealthScore: 85,
    minHealthScore: 70,
    maxHealthScore: 95,
    predictionCount: 12,
    hour: new Date().toISOString(),
  };

  it("renders resource identifier", () => {
    const wrapper = mount(ResourceHealthCard, {
      props: { healthScore },
      global: {
        stubs: {
          TfoCard: { template: '<div class="tfo-card"><slot /></div>' },
          TfoIcon: { template: '<span class="tfo-icon" />', props: ["icon", "size"] },
          NTag: { template: '<span class="n-tag"><slot /></span>', props: ["size", "type"] },
          HealthScoreGauge: { template: '<div class="gauge-stub" />', props: ["score", "status", "size"] },
        },
      },
    });
    expect(wrapper.text()).toContain("node-prod-1");
  });

  it("shows correct min/max/prediction count", () => {
    const wrapper = mount(ResourceHealthCard, {
      props: { healthScore },
      global: {
        stubs: {
          TfoCard: { template: '<div class="tfo-card"><slot /></div>' },
          TfoIcon: { template: '<span />', props: ["icon", "size"] },
          NTag: { template: '<span><slot /></span>', props: ["size", "type"] },
          HealthScoreGauge: { template: '<div />', props: ["score", "status", "size"] },
        },
      },
    });
    expect(wrapper.text()).toContain("70"); // min
    expect(wrapper.text()).toContain("95"); // max
    expect(wrapper.text()).toContain("12"); // prediction count
  });

  it("computes status healthy when score >= 80", () => {
    const wrapper = mount(ResourceHealthCard, {
      props: { healthScore: { ...healthScore, avgHealthScore: 90 } },
      global: {
        stubs: {
          TfoCard: { template: '<div class="tfo-card"><slot /></div>' },
          TfoIcon: { template: '<span />', props: ["icon", "size"] },
          NTag: { template: '<span class="n-tag"><slot /></span>', props: ["size", "type"] },
          HealthScoreGauge: { template: '<div />', props: ["score", "status", "size"] },
        },
      },
    });
    // status=healthy → NTag type=success text=healthy
    expect(wrapper.text()).toContain("healthy");
  });

  it("computes status critical when score < 40", () => {
    const wrapper = mount(ResourceHealthCard, {
      props: { healthScore: { ...healthScore, avgHealthScore: 25 } },
      global: {
        stubs: {
          TfoCard: { template: '<div class="tfo-card"><slot /></div>' },
          TfoIcon: { template: '<span />', props: ["icon", "size"] },
          NTag: { template: '<span class="n-tag"><slot /></span>', props: ["size", "type"] },
          HealthScoreGauge: { template: '<div />', props: ["score", "status", "size"] },
        },
      },
    });
    expect(wrapper.text()).toContain("critical");
  });
});

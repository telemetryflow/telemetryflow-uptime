// Unit tests: Cost Optimization component files (CostSankeyChart, CostKpiPanels,
// CostSpendTrendChart, CostByServiceTable, CostAccountsSection, CostBudgetsSection,
// CostRecommendationsSection).
import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { h } from "vue";
import { globalMount } from "./_harness";
import type { CloudAccount, CostBudget, CostRecommendation } from "@/types/ai-intelligence";

vi.mock("@/store", () => ({
  useAppStore: () => ({ theme: "dark" }),
}));
vi.mock("@/utils/format", () => ({ formatDateTime: (v: string) => String(v) }));
vi.mock("@/composables/usePermission", () => ({
  usePermission: () => ({ can: () => true }),
}));
vi.mock("naive-ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("naive-ui")>();
  return { ...actual, useMessage: () => ({ success: vi.fn(), error: vi.fn() }) };
});

// ── CostKpiPanels ─────────────────────────────────────────────────────────────
import CostKpiPanels from "../components/CostKpiPanels.vue";

import type { CostKpi } from "../useCloudCostData";
const KPI_FIXTURE: CostKpi[] = [
  { label: "Total Spend", value: "$5,300", icon: "carbon:piggy-bank", accent: "primary", valueColor: "#3b82f6", delta: { value: "12%", direction: "up" }, deltaLabel: "vs last month" },
  { label: "Forecasted", value: "$7,200", icon: "carbon:trend-up", accent: "warning", valueColor: "#f59e0b" },
];

describe("CostKpiPanels", () => {
  it("renders one TfoStatCard per kpi", () => {
    const wrapper = mount(CostKpiPanels, {
      props: { kpis: KPI_FIXTURE },
      global: globalMount(),
    });
    expect(wrapper.findAll(".stub-stat").length).toBe(2);
  });

  it("renders nothing when kpis array is empty", () => {
    const wrapper = mount(CostKpiPanels, {
      props: { kpis: [] },
      global: globalMount(),
    });
    expect(wrapper.findAll(".stub-stat").length).toBe(0);
  });
});

// ── CostSpendTrendChart ────────────────────────────────────────────────────────
import CostSpendTrendChart from "../components/CostSpendTrendChart.vue";

describe("CostSpendTrendChart", () => {
  it("renders TfoChartPanel stub", () => {
    const wrapper = mount(CostSpendTrendChart, {
      props: { option: { series: [] } },
      global: globalMount(),
    });
    // TfoChartPanel is stubbed to true
    expect(wrapper.exists()).toBe(true);
  });
});

// ── CostSankeyChart ────────────────────────────────────────────────────────────
import CostSankeyChart from "../components/CostSankeyChart.vue";

const SANKEY_DATA = [
  {
    date: "2026-07-01",
    provider: "aws",
    serviceName: "EC2",
    serviceCategory: "compute",
    region: "us-east-1",
    pricingModel: "on-demand",
    totalCostUsd: 1820,
    totalUsage: 720,
  },
  {
    date: "2026-07-01",
    provider: "gcp",
    serviceName: "GKE",
    serviceCategory: "compute",
    region: "us-central1",
    pricingModel: "on-demand",
    totalCostUsd: 540,
    totalUsage: 200,
  },
];

describe("CostSankeyChart", () => {
  const vchartStub = { template: "<canvas class='stub-vchart' />", props: ["option"] };

  it("does NOT show empty-state when data is present", () => {
    const wrapper = mount(CostSankeyChart, {
      props: { data: SANKEY_DATA, height: 360 },
      global: {
        ...globalMount(),
        stubs: { ...globalMount().stubs, VChart: vchartStub },
      },
    });
    expect(wrapper.text()).not.toContain("No cost breakdown data");
  });

  it("shows empty state when data is empty", () => {
    const wrapper = mount(CostSankeyChart, {
      props: { data: [], height: 360 },
      global: {
        ...globalMount(),
        stubs: { ...globalMount().stubs, VChart: vchartStub },
      },
    });
    expect(wrapper.find(".stub-vchart").exists()).toBe(false);
    expect(wrapper.text()).toContain("No cost breakdown data");
  });

  // Height is now forwarded to the chart via TfoChart's `height` prop (not an
  // inline style on the root), and only when data is present. Capture it via a
  // TfoChart stub that surfaces the received height.
  const chartHeightStub = { template: "<canvas class='stub-vchart' :data-height='height' />", props: ["option", "height", "showQueryBar", "showTimeBadge"] };

  it("forwards the height prop to the chart", () => {
    const wrapper = mount(CostSankeyChart, {
      props: { data: SANKEY_DATA, height: 500 },
      global: {
        ...globalMount(),
        stubs: { ...globalMount().stubs, TfoChart: chartHeightStub, VChart: vchartStub },
      },
    });
    expect(wrapper.find(".stub-vchart").attributes("data-height")).toBe("500");
  });

  it("defaults height to 360 when not provided", () => {
    const wrapper = mount(CostSankeyChart, {
      props: { data: SANKEY_DATA },
      global: {
        ...globalMount(),
        stubs: { ...globalMount().stubs, TfoChart: chartHeightStub, VChart: vchartStub },
      },
    });
    expect(wrapper.find(".stub-vchart").attributes("data-height")).toBe("360");
  });

  it("aggregates links across multiple points with same category", () => {
    const doubleData = [
      ...SANKEY_DATA,
      { ...SANKEY_DATA[0], serviceName: "RDS", totalCostUsd: 300 },
    ];
    // With 3 data points the chart should not be empty
    const wrapper = mount(CostSankeyChart, {
      props: { data: doubleData, height: 360 },
      global: {
        ...globalMount(),
        stubs: { ...globalMount().stubs, VChart: vchartStub },
      },
    });
    // VChart rendered (not empty state)
    expect(wrapper.text()).not.toContain("No cost breakdown data");
  });
});

// ── CostByServiceTable ─────────────────────────────────────────────────────────
import CostByServiceTable from "../components/CostByServiceTable.vue";

const SERVICE_ROWS = [
  { id: "s1", serviceName: "EC2", provider: "aws", totalCostUsd: 1820, displayCost: "$1,820", sharePct: 34 },
  { id: "s2", serviceName: "GKE", provider: "gcp", totalCostUsd: 540, displayCost: "$540", sharePct: 10 },
];

describe("CostByServiceTable", () => {
  it("renders stub-data-table with service rows", () => {
    const wrapper = mount(CostByServiceTable, {
      props: { rows: SERVICE_ROWS },
      global: globalMount(),
    });
    expect(wrapper.find(".stub-data-table").exists()).toBe(true);
    expect(wrapper.findAll(".stub-row").length).toBe(2);
  });

  it("renders empty state when no rows", () => {
    const wrapper = mount(CostByServiceTable, {
      props: { rows: [] },
      global: globalMount(),
    });
    expect(wrapper.findAll(".stub-row").length).toBe(0);
  });
});

// ── CostAccountsSection ────────────────────────────────────────────────────────
import CostAccountsSection from "../components/CostAccountsSection.vue";

const ACCOUNT: CloudAccount = {
  id: "acc-1",
  organizationId: "o",
  name: "AWS Prod",
  provider: "aws",
  accountIdentifier: "123",
  syncConfig: {},
  status: "active",
  consecutiveSyncFailures: 0,
  isEnabled: true,
  mtdSpend: 4200,
  spendTrend: [1, 2, 3],
  trendDirection: "up",
  createdAt: "x",
  updatedAt: "x",
};

describe("CostAccountsSection", () => {
  const baseProps = {
    accounts: [ACCOUNT],
    loading: false,
    canWrite: true,
    showModal: false,
    editingId: null,
    formModel: { name: "", provider: "aws", accountIdentifier: "", isEnabled: true },
  };

  it("renders account rows in the table", () => {
    const wrapper = mount(CostAccountsSection, {
      props: baseProps,
      global: globalMount(),
    });
    expect(wrapper.find(".stub-data-table").exists()).toBe(true);
    expect(wrapper.text()).toContain("AWS Prod");
  });

  it("shows Add Account button when canWrite (table actions slot)", () => {
    // Use a stub that renders the #actions slot so we can assert on TfoButton
    const TfoDataTableSlotStub = {
      template: "<div class='stub-data-table'><slot name='actions' /><slot /></div>",
      props: ["data", "columns", "title"],
    };
    const wrapper = mount(CostAccountsSection, {
      props: baseProps,
      global: {
        ...globalMount(),
        stubs: { ...globalMount().stubs, TfoDataTable: TfoDataTableSlotStub },
      },
    });
    expect(wrapper.text()).toContain("Add Account");
  });

  it("hides Add Account button when !canWrite", () => {
    const TfoDataTableSlotStub = {
      template: "<div class='stub-data-table'><slot name='actions' /><slot /></div>",
      props: ["data", "columns", "title"],
    };
    const wrapper = mount(CostAccountsSection, {
      props: { ...baseProps, canWrite: false },
      global: {
        ...globalMount(),
        stubs: { ...globalMount().stubs, TfoDataTable: TfoDataTableSlotStub },
      },
    });
    expect(wrapper.text()).not.toContain("Add Account");
  });

  it("emits create when Add Account button is clicked", async () => {
    const TfoDataTableSlotStub = {
      template: "<div class='stub-data-table'><slot name='actions' /><slot /></div>",
      props: ["data", "columns", "title"],
    };
    const wrapper = mount(CostAccountsSection, {
      props: baseProps,
      global: {
        ...globalMount(),
        stubs: { ...globalMount().stubs, TfoDataTable: TfoDataTableSlotStub },
      },
    });
    await wrapper.find("button").trigger("click");
    expect(wrapper.emitted("create")).toBeTruthy();
  });
});

// ── CostBudgetsSection ─────────────────────────────────────────────────────────
import CostBudgetsSection from "../components/CostBudgetsSection.vue";

const BUDGET: CostBudget = {
  id: "b1",
  organizationId: "o",
  name: "AWS Budget",
  amount: 5000,
  currency: "USD",
  period: "monthly",
  scope: {},
  thresholds: [],
  status: "warning",
  currentSpend: 4200,
  isEnabled: true,
  lastEvaluatedAt: "2026-07-01T00:00:00Z",
  createdAt: "x",
  updatedAt: "x",
};

describe("CostBudgetsSection", () => {
  const baseProps = {
    budgets: [BUDGET],
    loading: false,
    canWrite: true,
    showModal: false,
    editingId: null,
    formModel: { name: "", amount: 0, period: "monthly" },
  };

  it("renders budget rows in the table", () => {
    const wrapper = mount(CostBudgetsSection, {
      props: baseProps,
      global: globalMount(),
    });
    expect(wrapper.find(".stub-data-table").exists()).toBe(true);
    expect(wrapper.text()).toContain("AWS Budget");
  });

  it("shows Add Budget button when canWrite (table actions slot)", () => {
    const TfoDataTableSlotStub = {
      template: "<div class='stub-data-table'><slot name='actions' /><slot /></div>",
      props: ["data", "columns", "title"],
    };
    const wrapper = mount(CostBudgetsSection, {
      props: baseProps,
      global: {
        ...globalMount(),
        stubs: { ...globalMount().stubs, TfoDataTable: TfoDataTableSlotStub },
      },
    });
    expect(wrapper.text()).toContain("Add Budget");
  });
});

// ── CostRecommendationsSection ─────────────────────────────────────────────────
import CostRecommendationsSection from "../components/CostRecommendationsSection.vue";

const RECOMMENDATION: CostRecommendation = {
  id: "r1",
  organizationId: "o",
  category: "rightsizing",
  title: "Downsize EC2",
  estimatedMonthlySavings: 420,
  status: "open",
  effort: "low",
  currentMonthlyCost: 840,
  optimizedMonthlyCost: 420,
  resourceLabel: "i-1",
  affectedResources: [],
  createdAt: "x",
  updatedAt: "x",
};

describe("CostRecommendationsSection", () => {
  const baseProps = {
    recommendations: [RECOMMENDATION],
    loading: false,
    canWrite: true,
    filterCategory: undefined,
    filterStatus: undefined,
  };

  it("renders recommendation rows", () => {
    const wrapper = mount(CostRecommendationsSection, {
      props: baseProps,
      global: globalMount(),
    });
    expect(wrapper.find(".stub-data-table").exists()).toBe(true);
    expect(wrapper.text()).toContain("Downsize EC2");
  });

  it("renders empty when no recommendations", () => {
    const wrapper = mount(CostRecommendationsSection, {
      props: { ...baseProps, recommendations: [] },
      global: globalMount(),
    });
    expect(wrapper.findAll(".stub-row").length).toBe(0);
  });
});

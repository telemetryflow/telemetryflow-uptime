// Unit tests: Cloud Cost overview page + useCloudCostData composable.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";

const mockPush = vi.hoisted(() => vi.fn());
vi.mock("vue-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("vue-router")>();
  return { ...actual, useRouter: () => ({ push: mockPush }) };
});

vi.mock("naive-ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("naive-ui")>();
  return {
    ...actual,
    useMessage: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() }),
  };
});

vi.mock("@/composables/usePermission", () => ({
  usePermission: () => ({ can: () => true }),
}));

const mockApi = vi.hoisted(() => ({
  getCostByProvider: vi.fn(),
  getTopServices: vi.fn(),
  getTrend: vi.fn(),
  getBreakdown: vi.fn(),
  listRecommendations: vi.fn(),
  listBudgets: vi.fn(),
  generateRecommendations: vi.fn(),
}));
vi.mock("@/api/ai-intelligence", () => ({ costOptimizationApi: mockApi }));

import { useCloudCostData, usd } from "../useCloudCostData";
import { harnessFor, harnessGlobal, globalMount } from "./_harness";
import IndexView from "../index.vue";

function seed() {
  mockApi.getCostByProvider.mockResolvedValue([
    { provider: "aws", totalCostUsd: 4200 },
    { provider: "gcp", totalCostUsd: 1100 },
  ]);
  mockApi.getTopServices.mockResolvedValue([
    { serviceName: "EC2", provider: "aws", totalCostUsd: 1820 },
    { serviceName: "RDS", provider: "aws", totalCostUsd: 680 },
  ]);
  mockApi.getTrend.mockResolvedValue([
    { date: "2026-07-01", provider: "all", serviceName: "all", serviceCategory: "all", region: "g", pricingModel: "on-demand", totalCostUsd: 180, totalUsage: 0 },
    { date: "2026-07-02", provider: "all", serviceName: "all", serviceCategory: "all", region: "g", pricingModel: "on-demand", totalCostUsd: 200, totalUsage: 0 },
  ]);
  mockApi.getBreakdown.mockResolvedValue([
    { date: "2026-07-01", provider: "aws", serviceName: "EC2", serviceCategory: "compute", region: "us-east-1", pricingModel: "on-demand", totalCostUsd: 1820, totalUsage: 720 },
    { date: "2026-07-01", provider: "aws", serviceName: "Misc", serviceCategory: "other", region: "us-east-1", pricingModel: "on-demand", totalCostUsd: 200, totalUsage: 1 },
  ]);
  mockApi.listRecommendations.mockResolvedValue({
    data: [{ estimatedMonthlySavings: 420 }, { estimatedMonthlySavings: 850 }],
    total: 2,
    page: 1,
    pageSize: 20,
  });
  mockApi.listBudgets.mockResolvedValue({
    data: [{ status: "warning" }, { status: "ok" }],
    total: 2,
    page: 1,
    pageSize: 20,
  });
  mockApi.generateRecommendations.mockResolvedValue([]);
}

beforeEach(() => {
  vi.clearAllMocks();
  seed();
});

describe("usd formatter", () => {
  it("formats numbers as currency", () => {
    expect(usd(1234)).toBe("$1,234");
    expect(usd(0)).toBe("$0");
  });
});

describe("useCloudCostData", () => {
  it("loads and derives KPIs, top lists and service rows", async () => {
    const wrapper = mount(harnessFor(useCloudCostData as any), { global: harnessGlobal() });
    await flushPromises();
    const vm = wrapper.vm as any;

    expect(mockApi.getCostByProvider).toHaveBeenCalled();
    expect(vm.kpis.length).toBe(8);
    expect(vm.kpis[0].value).toBe("$5,300");
    expect(vm.topServiceItems.length).toBe(2);
    expect(vm.topAccountItems.length).toBe(2);
    expect(vm.serviceRows[0].sharePct).toBeGreaterThan(0);
    expect(vm.showBudgetBanner).toBe(true);
    expect(vm.budgetsOverThreshold).toBe(1);
    expect(vm.spendTrendOption.series[0].data.length).toBe(2);
  });

  it("navigates via goTo and generateRecommendations", async () => {
    const wrapper = mount(harnessFor(useCloudCostData as any), { global: harnessGlobal() });
    await flushPromises();
    const vm = wrapper.vm as any;

    vm.goTo("CostOptimizationAccounts");
    expect(mockPush).toHaveBeenCalledWith({ name: "CostOptimizationAccounts" });

    await vm.generateRecommendations();
    expect(mockApi.generateRecommendations).toHaveBeenCalled();
    expect(mockPush).toHaveBeenCalledWith({ name: "CostOptimizationRecommendations" });
  });

  it("handles load failure without throwing", async () => {
    mockApi.getCostByProvider.mockRejectedValueOnce(new Error("boom"));
    const wrapper = mount(harnessFor(useCloudCostData as any), { global: harnessGlobal() });
    await flushPromises();
    expect((wrapper.vm as any).loading).toBe(false);
  });

  it("surfaces generate errors gracefully", async () => {
    const wrapper = mount(harnessFor(useCloudCostData as any), { global: harnessGlobal() });
    await flushPromises();
    mockApi.generateRecommendations.mockRejectedValueOnce(new Error("nope"));
    await (wrapper.vm as any).generateRecommendations();
    expect(mockApi.generateRecommendations).toHaveBeenCalled();
  });
});

describe("Cloud Cost index view", () => {
  it("mounts and renders sections", async () => {
    const wrapper = mount(IndexView, { global: globalMount() });
    await flushPromises();
    expect(wrapper.find(".page").exists()).toBe(true);
    expect(wrapper.find(".stub-data-table").exists()).toBe(true);
  });
});

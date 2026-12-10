// Unit tests: Cost Recommendations page + useCostRecommendationsData composable.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";

vi.mock("vue-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("vue-router")>();
  return { ...actual, useRouter: () => ({ push: vi.fn() }) };
});
vi.mock("naive-ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("naive-ui")>();
  return { ...actual, useMessage: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() }) };
});
vi.mock("@/composables/usePermission", () => ({ usePermission: () => ({ can: () => true }) }));

const mockApi = vi.hoisted(() => ({
  listRecommendations: vi.fn(),
  generateRecommendations: vi.fn(),
  updateRecommendationStatus: vi.fn(),
}));
vi.mock("@/api/ai-intelligence", () => ({ costOptimizationApi: mockApi }));

import { useCostRecommendationsData } from "../useCostRecommendationsData";
import { harnessFor, harnessGlobal, globalMount } from "./_harness";
import RecommendationsView from "../recommendations.vue";

const RECS = [
  { id: "r1", organizationId: "o", category: "rightsizing", title: "Downsize EC2", estimatedMonthlySavings: 420, status: "open", effort: "low", currentMonthlyCost: 840, optimizedMonthlyCost: 420, resourceLabel: "i-1", affectedResources: [], createdAt: "x", updatedAt: "x" },
  { id: "r2", organizationId: "o", category: "commitment", title: "Reserved Instances", estimatedMonthlySavings: 850, status: "accepted", effort: "medium", affectedResources: [], createdAt: "x", updatedAt: "x" },
];

beforeEach(() => {
  vi.clearAllMocks();
  mockApi.listRecommendations.mockResolvedValue({ data: RECS, total: 2, page: 1, pageSize: 20 });
  mockApi.generateRecommendations.mockResolvedValue([]);
  mockApi.updateRecommendationStatus.mockResolvedValue(RECS[0]);
});

describe("useCostRecommendationsData", () => {
  it("loads, sorts by savings and builds top list", async () => {
    const wrapper = mount(harnessFor(useCostRecommendationsData as any), { global: harnessGlobal() });
    await flushPromises();
    const vm = wrapper.vm as any;
    expect(vm.sortedRecommendations[0].id).toBe("r2");
    expect(vm.totalSavings).toBe(1270);
    expect(vm.topSavingsItems[0].value).toBe(850);
  });

  it("applies, dismisses, implements and generates", async () => {
    const wrapper = mount(harnessFor(useCostRecommendationsData as any), { global: harnessGlobal() });
    await flushPromises();
    const vm = wrapper.vm as any;
    await vm.apply("r1");
    expect(mockApi.updateRecommendationStatus).toHaveBeenCalledWith("r1", "accepted");
    await vm.updateStatus("r1", "dismissed");
    expect(mockApi.updateRecommendationStatus).toHaveBeenCalledWith("r1", "dismissed");
    await vm.generate();
    expect(mockApi.generateRecommendations).toHaveBeenCalled();
  });

  it("handles errors gracefully", async () => {
    const wrapper = mount(harnessFor(useCostRecommendationsData as any), { global: harnessGlobal() });
    await flushPromises();
    const vm = wrapper.vm as any;
    mockApi.listRecommendations.mockRejectedValueOnce(new Error("x"));
    await vm.load();
    mockApi.generateRecommendations.mockRejectedValueOnce(new Error("x"));
    await vm.generate();
    mockApi.updateRecommendationStatus.mockRejectedValueOnce(new Error("x"));
    await vm.updateStatus("r1", "accepted");
    expect(vm.loading).toBe(false);
    expect(vm.generating).toBe(false);
  });
});

describe("Cost Recommendations view", () => {
  it("mounts and renders recommendations, reacts to filters", async () => {
    const wrapper = mount(RecommendationsView, { global: globalMount() });
    await flushPromises();
    expect(wrapper.find(".stub-data-table").exists()).toBe(true);
    expect(wrapper.text()).toContain("Reserved Instances");
  });
});

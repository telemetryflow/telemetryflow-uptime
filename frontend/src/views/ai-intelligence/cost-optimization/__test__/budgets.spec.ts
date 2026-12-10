// Unit tests: Cost Budgets page + useCostBudgetsData composable.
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
vi.mock("@/utils/format", () => ({ formatDateTime: (v: string) => String(v) }));

const mockApi = vi.hoisted(() => ({
  listBudgets: vi.fn(),
  createBudget: vi.fn(),
  updateBudget: vi.fn(),
  deleteBudget: vi.fn(),
}));
vi.mock("@/api/ai-intelligence", () => ({ costOptimizationApi: mockApi }));

import { useCostBudgetsData, spendPercent } from "../useCostBudgetsData";
import { harnessFor, harnessGlobal, globalMount } from "./_harness";
import BudgetsView from "../budgets.vue";

const B1 = { id: "b1", organizationId: "o", name: "AWS", amount: 5000, currency: "USD", period: "monthly", scope: {}, thresholds: [], status: "warning", currentSpend: 4200, isEnabled: true, lastEvaluatedAt: "x", createdAt: "x", updatedAt: "x" };
const B2 = { id: "b2", organizationId: "o", name: "Total", amount: 20000, currency: "USD", period: "quarterly", scope: {}, thresholds: [], status: "ok", currentSpend: 5000, isEnabled: true, createdAt: "x", updatedAt: "x" };

beforeEach(() => {
  vi.clearAllMocks();
  mockApi.listBudgets.mockResolvedValue({ data: [B1, B2], total: 2, page: 1, pageSize: 20 });
  mockApi.createBudget.mockResolvedValue(B1);
  mockApi.updateBudget.mockResolvedValue(B1);
  mockApi.deleteBudget.mockResolvedValue(undefined);
});

describe("spendPercent", () => {
  it("computes clamped utilization", () => {
    expect(spendPercent(B1 as any)).toBe(84);
    expect(spendPercent({ amount: 0, currentSpend: 10 } as any)).toBe(0);
    expect(spendPercent({ amount: 100, currentSpend: 250 } as any)).toBe(100);
  });
});

describe("useCostBudgetsData", () => {
  it("loads budgets, derives utilization and exceeded count", async () => {
    const wrapper = mount(harnessFor(useCostBudgetsData as any), { global: harnessGlobal() });
    await flushPromises();
    const vm = wrapper.vm as any;
    expect(vm.budgets.length).toBe(2);
    expect(vm.exceededCount).toBe(1);
    expect(vm.utilizationItems[0].percent).toBe(84);
  });

  it("creates, edits, updates and deletes budgets", async () => {
    const wrapper = mount(harnessFor(useCostBudgetsData as any), { global: harnessGlobal() });
    await flushPromises();
    const vm = wrapper.vm as any;
    vm.openCreate();
    expect(vm.showModal).toBe(true);
    await vm.save();
    expect(mockApi.createBudget).toHaveBeenCalled();
    vm.openEdit(B1);
    expect(vm.editingId).toBe("b1");
    await vm.save();
    expect(mockApi.updateBudget).toHaveBeenCalled();
    await vm.remove("b1");
    expect(mockApi.deleteBudget).toHaveBeenCalledWith("b1");
  });

  it("handles errors without throwing", async () => {
    const wrapper = mount(harnessFor(useCostBudgetsData as any), { global: harnessGlobal() });
    await flushPromises();
    const vm = wrapper.vm as any;
    mockApi.listBudgets.mockRejectedValueOnce(new Error("x"));
    await vm.load();
    mockApi.createBudget.mockRejectedValueOnce(new Error("x"));
    vm.openCreate();
    await vm.save();
    mockApi.deleteBudget.mockRejectedValueOnce(new Error("x"));
    await vm.remove("z");
    expect(vm.loading).toBe(false);
  });
});

describe("Cost Budgets view", () => {
  it("mounts and renders budgets", async () => {
    const wrapper = mount(BudgetsView, { global: globalMount() });
    await flushPromises();
    expect(wrapper.find(".stub-data-table").exists()).toBe(true);
    expect(wrapper.text()).toContain("AWS");
  });
});

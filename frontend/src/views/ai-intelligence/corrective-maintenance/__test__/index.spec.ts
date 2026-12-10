import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";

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

vi.mock("@/composables/usePagination", () => ({
  usePagination: () => ({ paginationConfig: { pageSize: 15, page: 1 } }),
}));

vi.mock("@/utils/format", () => ({
  formatDateTime: (v: string) => String(v),
}));

const mockStore = vi.hoisted(() => ({
  plans: [] as any[],
  plansLoading: false,
  remediationStats: { total: 10, pendingApproval: 2, successRate: 85 },
  selectedPlan: null as any,
  planActionLoading: false,
  fetchPlans: vi.fn().mockResolvedValue(undefined),
  fetchRemediationStats: vi.fn().mockResolvedValue(undefined),
  fetchPlan: vi.fn().mockResolvedValue(undefined),
  approvePlan: vi.fn().mockResolvedValue(undefined),
  rejectPlan: vi.fn().mockResolvedValue(undefined),
  selectPlan: vi.fn(),
  generatePlan: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/store/ai-intelligence", () => ({
  useAIIntelligenceStore: () => mockStore,
}));

import { useCorrectiveMaintenanceData } from "../useCorrectiveMaintenanceData";
import { harnessFor, harnessGlobal, globalMount } from "./_harness";
import IndexView from "../index.vue";

beforeEach(() => {
  vi.clearAllMocks();
  mockStore.plans = [];
  mockStore.remediationStats = { total: 10, pendingApproval: 2, successRate: 85 };
  mockStore.selectedPlan = null;
  mockStore.fetchPlans.mockResolvedValue(undefined);
  mockStore.fetchRemediationStats.mockResolvedValue(undefined);
  mockStore.approvePlan.mockResolvedValue(undefined);
  mockStore.rejectPlan.mockResolvedValue(undefined);
});

describe("useCorrectiveMaintenanceData", () => {
  it("loads plans and stats on mount", async () => {
    const wrapper = mount(harnessFor(useCorrectiveMaintenanceData as any), {
      global: harnessGlobal(),
    });
    await flushPromises();
    expect(mockStore.fetchPlans).toHaveBeenCalled();
    expect(mockStore.fetchRemediationStats).toHaveBeenCalled();
  });

  it("computes statCards from store", async () => {
    const wrapper = mount(harnessFor(useCorrectiveMaintenanceData as any), {
      global: harnessGlobal(),
    });
    await flushPromises();
    const vm = wrapper.vm as any;
    expect(vm.statCards.length).toBe(4);
    expect(vm.statCards[0].label).toBe("Total Plans");
    expect(vm.statCards[0].value).toBe(10);
    expect(vm.statCards[1].label).toBe("Pending Approval");
    expect(vm.statCards[1].value).toBe(2);
    expect(vm.statCards[2].value).toBe("85%");
  });

  it("computes avgLatency from plans with llmLatencyMs", async () => {
    mockStore.plans = [
      { id: "1", llmLatencyMs: 400 },
      { id: "2", llmLatencyMs: 600 },
    ];
    const wrapper = mount(harnessFor(useCorrectiveMaintenanceData as any), {
      global: harnessGlobal(),
    });
    await flushPromises();
    const vm = wrapper.vm as any;
    expect(vm.statCards[3].value).toBe("500ms");
  });

  it("returns — for avgLatency when no plans have latency", async () => {
    mockStore.plans = [];
    const wrapper = mount(harnessFor(useCorrectiveMaintenanceData as any), {
      global: harnessGlobal(),
    });
    await flushPromises();
    expect((wrapper.vm as any).statCards[3].value).toBe("—");
  });

  it("openDetail sets showDetail and selectPlan", async () => {
    const wrapper = mount(harnessFor(useCorrectiveMaintenanceData as any), {
      global: harnessGlobal(),
    });
    await flushPromises();
    const vm = wrapper.vm as any;
    const plan = { id: "p1", title: "Fix DB" };
    vm.openDetail(plan);
    expect(vm.showDetail).toBe(true);
    expect(mockStore.selectPlan).toHaveBeenCalledWith(plan);
  });

  it("openApproval sets showApprovalModal and action", async () => {
    const wrapper = mount(harnessFor(useCorrectiveMaintenanceData as any), {
      global: harnessGlobal(),
    });
    await flushPromises();
    const vm = wrapper.vm as any;
    const plan = { id: "p1", title: "Fix DB" };
    vm.openApproval(plan, "approve");
    expect(vm.showApprovalModal).toBe(true);
    expect(vm.approvalAction).toBe("approve");
  });

  it("handleApprovalDone approves a plan", async () => {
    mockStore.selectedPlan = { id: "p1", title: "Fix DB" };
    const wrapper = mount(harnessFor(useCorrectiveMaintenanceData as any), {
      global: harnessGlobal(),
    });
    await flushPromises();
    const vm = wrapper.vm as any;
    vm.showApprovalModal = true;
    vm.approvalAction = "approve";
    await vm.handleApprovalDone("looks good");
    expect(mockStore.approvePlan).toHaveBeenCalledWith("p1");
    expect(vm.showApprovalModal).toBe(false);
  });

  it("handleApprovalDone rejects a plan", async () => {
    mockStore.selectedPlan = { id: "p1", title: "Fix DB" };
    const wrapper = mount(harnessFor(useCorrectiveMaintenanceData as any), {
      global: harnessGlobal(),
    });
    await flushPromises();
    const vm = wrapper.vm as any;
    vm.approvalAction = "reject";
    await vm.handleApprovalDone("not safe");
    expect(mockStore.rejectPlan).toHaveBeenCalledWith("p1", "not safe");
  });

  it("handleApprovalDone handles error gracefully without closing modal", async () => {
    mockStore.selectedPlan = { id: "p1" };
    mockStore.approvePlan.mockRejectedValueOnce(new Error("server error"));
    const wrapper = mount(harnessFor(useCorrectiveMaintenanceData as any), {
      global: harnessGlobal(),
    });
    await flushPromises();
    const vm = wrapper.vm as any;
    vm.showApprovalModal = true;
    vm.approvalAction = "approve";
    await vm.handleApprovalDone();
    // On error, modal remains open
    expect(vm.showApprovalModal).toBe(true);
  });

  it("handleApprovalDone does nothing without selectedPlan", async () => {
    mockStore.selectedPlan = null;
    const wrapper = mount(harnessFor(useCorrectiveMaintenanceData as any), {
      global: harnessGlobal(),
    });
    await flushPromises();
    await (wrapper.vm as any).handleApprovalDone();
    expect(mockStore.approvePlan).not.toHaveBeenCalled();
  });

  it("handleGenerated closes trigger modal and refreshes", async () => {
    const wrapper = mount(harnessFor(useCorrectiveMaintenanceData as any), {
      global: harnessGlobal(),
    });
    await flushPromises();
    const vm = wrapper.vm as any;
    vm.showTriggerModal = true;
    await vm.handleGenerated();
    expect(vm.showTriggerModal).toBe(false);
    expect(mockStore.fetchPlans).toHaveBeenCalledTimes(2);
  });

  it("columns includes Action column", async () => {
    const wrapper = mount(harnessFor(useCorrectiveMaintenanceData as any), {
      global: harnessGlobal(),
    });
    await flushPromises();
    const vm = wrapper.vm as any;
    expect(vm.columns.find((c: any) => c.key === "actions")).toBeDefined();
  });
});

describe("Corrective Maintenance index view", () => {
  it("mounts and renders stat cards and table section", async () => {
    const wrapper = mount(IndexView, { global: globalMount() });
    await flushPromises();
    expect(wrapper.find(".page").exists()).toBe(true);
    expect(wrapper.findAll(".stub-stat").length).toBe(4);
    expect(wrapper.find(".stub-plans-table").exists()).toBe(true);
  });

  it("does not show modals by default", async () => {
    const wrapper = mount(IndexView, { global: globalMount() });
    await flushPromises();
    expect(wrapper.find(".stub-approval").exists()).toBe(false);
    expect(wrapper.find(".stub-trigger").exists()).toBe(false);
    expect(wrapper.find(".stub-detail").exists()).toBe(false);
  });
});

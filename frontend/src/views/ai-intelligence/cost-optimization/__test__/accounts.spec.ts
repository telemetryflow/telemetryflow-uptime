// Unit tests: Cloud Accounts page + useCostAccountsData composable.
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
  listAccounts: vi.fn(),
  createAccount: vi.fn(),
  updateAccount: vi.fn(),
  deleteAccount: vi.fn(),
  testConnection: vi.fn(),
  triggerSync: vi.fn(),
}));
vi.mock("@/api/ai-intelligence", () => ({ costOptimizationApi: mockApi }));

import { useCostAccountsData } from "../useCostAccountsData";
import { harnessFor, harnessGlobal, globalMount } from "./_harness";
import AccountsView from "../accounts.vue";

const ACCT = {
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

beforeEach(() => {
  vi.clearAllMocks();
  mockApi.listAccounts.mockResolvedValue({ data: [ACCT], total: 1, page: 1, pageSize: 20 });
  mockApi.createAccount.mockResolvedValue(ACCT);
  mockApi.updateAccount.mockResolvedValue(ACCT);
  mockApi.deleteAccount.mockResolvedValue(undefined);
  mockApi.testConnection.mockResolvedValue({ success: true });
  mockApi.triggerSync.mockResolvedValue({ queued: true });
});

describe("useCostAccountsData", () => {
  it("loads accounts on mount", async () => {
    const wrapper = mount(harnessFor(useCostAccountsData as any), { global: harnessGlobal() });
    await flushPromises();
    expect((wrapper.vm as any).accounts.length).toBe(1);
  });

  it("opens create and edit modal states", async () => {
    const wrapper = mount(harnessFor(useCostAccountsData as any), { global: harnessGlobal() });
    await flushPromises();
    const vm = wrapper.vm as any;
    vm.openCreate();
    expect(vm.showModal).toBe(true);
    expect(vm.editingId).toBe(null);
    vm.openEdit(ACCT);
    expect(vm.editingId).toBe("acc-1");
    expect(vm.formModel.name).toBe("AWS Prod");
  });

  it("creates, updates, deletes, tests and syncs", async () => {
    const wrapper = mount(harnessFor(useCostAccountsData as any), { global: harnessGlobal() });
    await flushPromises();
    const vm = wrapper.vm as any;

    vm.openCreate();
    await vm.save();
    expect(mockApi.createAccount).toHaveBeenCalled();

    vm.openEdit(ACCT);
    await vm.save();
    expect(mockApi.updateAccount).toHaveBeenCalled();

    await vm.remove("acc-1");
    expect(mockApi.deleteAccount).toHaveBeenCalledWith("acc-1");

    await vm.testConnection("acc-1");
    expect(mockApi.testConnection).toHaveBeenCalled();

    await vm.sync("acc-1");
    expect(mockApi.triggerSync).toHaveBeenCalled();
  });

  it("handles a failing connection test and errors", async () => {
    mockApi.testConnection.mockResolvedValueOnce({ success: false, message: "bad" });
    const wrapper = mount(harnessFor(useCostAccountsData as any), { global: harnessGlobal() });
    await flushPromises();
    const vm = wrapper.vm as any;
    await vm.testConnection("acc-1");

    mockApi.listAccounts.mockRejectedValueOnce(new Error("x"));
    await vm.load();
    mockApi.createAccount.mockRejectedValueOnce(new Error("x"));
    vm.openCreate();
    await vm.save();
    mockApi.deleteAccount.mockRejectedValueOnce(new Error("x"));
    await vm.remove("a");
    mockApi.triggerSync.mockRejectedValueOnce(new Error("x"));
    await vm.sync("a");
    mockApi.testConnection.mockRejectedValueOnce(new Error("x"));
    await vm.testConnection("a");
    expect(vm.loading).toBe(false);
  });
});

describe("Cloud Accounts view", () => {
  it("mounts and renders the accounts table", async () => {
    const wrapper = mount(AccountsView, { global: globalMount() });
    await flushPromises();
    expect(wrapper.find(".stub-data-table").exists()).toBe(true);
    expect(wrapper.text()).toContain("AWS Prod");
  });
});

/**
 * Smoke test: Status Page index orchestrator mounts and wires the overview section.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { defineComponent, h } from "vue";

vi.mock("@/api/statuspage", () => ({
  statusPageApi: {
    listStatusPages: vi.fn().mockResolvedValue({ data: [], total: 0, page: 1, pageSize: 100, totalPages: 0, hasNext: false, hasPrevious: false }),
    createStatusPage: vi.fn().mockResolvedValue({}),
    updateStatusPage: vi.fn().mockResolvedValue({}),
    deleteStatusPage: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock("@/composables/useStatPanelsFromRegistry", () => ({
  useStatPanelsFromRegistry: () => [],
}));

vi.mock("@/utils/format", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/utils/format")>()),
  formatDateTime: (v: unknown) => String(v),
}));

vi.mock("naive-ui", async () => {
  const actual = await vi.importActual<typeof import("naive-ui")>("naive-ui");
  return {
    ...actual,
    useMessage: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() }),
    useDialog: () => ({ warning: vi.fn(), error: vi.fn() }),
  };
});

import StatusPageIndex from "../index.vue";

const passthrough = (name: string) =>
  defineComponent({ name, setup: (_, { slots }) => () => h("div", { class: `stub-${name}` }, slots.default?.()) });

const stubs = {
  StatusPageOverviewSection: { name: "StatusPageOverviewSection", template: '<div class="stub-overview" />' },
  StatusPageFormModal: true,
  StatusPageDetailPanel: true,
  TfoPageHeader: passthrough("TfoPageHeader"),
  TfoFilterSection: passthrough("TfoFilterSection"),
  TfoDataTable: true,
  TfoStatCard: true,
  TfoIcon: true,
  NButton: passthrough("NButton"),
  NButtonGroup: passthrough("NButtonGroup"),
  NTag: true,
  NSelect: true,
  NInput: true,
  NSpace: passthrough("NSpace"),
};

describe("Status Page index", () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks(); });

  it("mounts and renders the overview section", async () => {
    const w = mount(StatusPageIndex, { global: { plugins: [createPinia()], stubs } });
    await new Promise((r) => setTimeout(r, 0));
    expect(w.find(".stub-overview").exists()).toBe(true);
  });
});

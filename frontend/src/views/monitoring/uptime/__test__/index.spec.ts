/**
 * Smoke test: Uptime index orchestrator mounts and wires the overview section.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import { defineComponent, h } from "vue";

vi.mock("@/api/uptime", () => ({
  uptimeApi: {
    listMonitors: vi.fn().mockResolvedValue({ data: [], total: 0, page: 1, pageSize: 20, totalPages: 0, hasNext: false, hasPrevious: false }),
    getSSLSummary: vi.fn().mockResolvedValue({ total: 0, nearExpiry: 0, minDays: 0, maxDays: 0, perMonitor: [] }),
    getMonitor: vi.fn().mockResolvedValue(null),
    pauseMonitor: vi.fn().mockResolvedValue({}),
    resumeMonitor: vi.fn().mockResolvedValue({}),
    deleteMonitor: vi.fn().mockResolvedValue({}),
    createMonitor: vi.fn().mockResolvedValue({}),
    updateMonitor: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock("@/api/statuspage", () => ({
  statusPageApi: { listStatusPages: vi.fn().mockResolvedValue({ data: [], total: 0 }) },
}));

vi.mock("@/composables/useStatPanelsFromRegistry", () => ({
  useStatPanelsFromRegistry: () => [],
}));

vi.mock("naive-ui", async () => {
  const actual = await vi.importActual<typeof import("naive-ui")>("naive-ui");
  return {
    ...actual,
    useMessage: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() }),
    useDialog: () => ({ warning: vi.fn(), error: vi.fn() }),
  };
});

import UptimeIndex from "../index.vue";

const passthrough = (name: string) =>
  defineComponent({ name, setup: (_, { slots }) => () => h("div", { class: `stub-${name}` }, slots.default?.()) });

const stubs = {
  UptimeOverviewSection: { name: "UptimeOverviewSection", template: '<div class="stub-overview" />' },
  MonitorFormModal: true,
  MonitorDetailPanel: true,
  UptimeGraphs: true,
  TfoPageHeader: passthrough("TfoPageHeader"),
  TfoFilterSection: passthrough("TfoFilterSection"),
  TfoStatCard: true,
  TfoIcon: true,
  NDataTable: true,
  NButton: passthrough("NButton"),
  NButtonGroup: passthrough("NButtonGroup"),
  NTag: true,
  NSelect: true,
  NInput: true,
  NSpace: passthrough("NSpace"),
};

const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/:p(.*)*", component: { template: "<div/>" } }] });

describe("Uptime index", () => {
  beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks(); });

  it("mounts and renders the overview section", async () => {
    const w = mount(UptimeIndex, { global: { plugins: [router, createPinia()], stubs } });
    await new Promise((r) => setTimeout(r, 0));
    expect(w.find(".stub-overview").exists()).toBe(true);
  });
});

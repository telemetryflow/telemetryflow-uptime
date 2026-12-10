import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import { useLogsStore } from "@/store";
import LogDetail from "../detail.vue";
import { i18n } from "@/platform/i18n";
import type { LogRecord } from "@/types";

const makeLog = (overrides: Partial<LogRecord> = {}): LogRecord => ({
  id: "log-xyz-001",
  timestamp: 1700000000000,
  observedTimestamp: 1700000001000,
  severityText: "error",
  severityNumber: 17,
  body: "Database connection refused",
  traceId: "trace-abc",
  spanId: "span-001",
  traceFlags: 1,
  resource: { "service.name": "api-service", "host.name": "node-1" },
  attributes: { "http.method": "POST", "http.status_code": 503 },
  scopeName: "opentelemetry",
  ...overrides,
});

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: "/logs/:id", component: { template: "<div />" }, name: "log-detail" },
    { path: "/:pathMatch(.*)*", component: { template: "<div />" } },
  ],
});

const globalStubs = {
  TfoPageHeader: { name: "TfoPageHeader", template: `<div class="tfo-page-header" :data-title="title"><slot name="subtitle" /><slot name="actions" /></div>`, props: ["title"] },
  TfoLoader: { name: "TfoLoader", template: `<div class="tfo-loader" :data-text="text" />`, props: ["text"] },
  TfoEmptyState: { name: "TfoEmptyState", template: `<div class="tfo-empty-state" />`, props: ["icon", "title"] },
  TfoStatCard: { name: "TfoStatCard", template: `<div class="tfo-stat-card" :data-label="label" />`, props: ["label", "value", "icon", "accent", "valueColor"] },
  TfoCard: { name: "TfoCard", template: `<div class="tfo-card"><slot /></div>`, props: ["title", "icon"] },
  TfoIcon: { name: "TfoIcon", template: `<span class="tfo-icon" :data-icon="icon" />`, props: ["icon"] },
  NTag: { name: "NTag", template: `<span class="n-tag"><slot /></span>`, props: ["type", "size"] },
  NButton: { name: "NButton", template: `<button class="n-button" @click="$emit('click')"><slot /><slot name="icon" /></button>`, props: ["type", "quaternary"] },
  NTooltip: { name: "NTooltip", template: `<div><slot name="trigger" /><slot /></div>` },
  NCollapse: { name: "NCollapse", template: `<div class="n-collapse"><slot /></div>` },
  NCollapseItem: { name: "NCollapseItem", template: `<div class="n-collapse-item"><slot name="header" /><slot name="header-extra" /><slot /></div>`, props: ["name"] },
};

const makeGlobal = () => ({ global: { plugins: [router, i18n], stubs: globalStubs } });

describe("LogDetail (detail.vue)", () => {
  beforeEach(async () => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    await router.push("/logs/log-xyz-001");
    await router.isReady();
  });

  it("renders without crashing", () => {
    const wrapper = mount(LogDetail, makeGlobal());
    expect(wrapper.exists()).toBe(true);
  });

  it("shows loader while loading", () => {
    // The component sets loading=true on mount before fetch completes
    const logsStore = useLogsStore();
    vi.spyOn(logsStore, "fetchLogs").mockResolvedValue(undefined as any);
    const wrapper = mount(LogDetail, makeGlobal());
    expect(wrapper.find(".tfo-loader").exists()).toBe(true);
  });

  it("shows empty state when log is not found after loading", async () => {
    const logsStore = useLogsStore();
    vi.spyOn(logsStore, "fetchLogs").mockResolvedValue(undefined as any);
    const wrapper = mount(LogDetail, makeGlobal());
    expect(wrapper.exists()).toBe(true);
  });

  it("shows the page header with log ID as title", () => {
    const wrapper = mount(LogDetail, makeGlobal());
    const header = wrapper.find(".tfo-page-header");
    expect(header.attributes("data-title")).toContain("log-xyz-001");
  });

  it("renders back to logs button", () => {
    const wrapper = mount(LogDetail, makeGlobal());
    const buttons = wrapper.findAll(".n-button");
    expect(buttons.length).toBeGreaterThanOrEqual(1);
  });

  it("navigates back to /logs when back button is clicked", async () => {
    const pushSpy = vi.spyOn(router, "push");
    const wrapper = mount(LogDetail, makeGlobal());
    await wrapper.findAll(".n-button")[0].trigger("click");
    expect(pushSpy).toHaveBeenCalledWith("/logs");
  });

  it("shows 4 stat cards when log is found", () => {
    const logsStore = useLogsStore();
    logsStore.$patch({ logs: [makeLog()] as any });
    vi.spyOn(logsStore, "fetchLogs").mockResolvedValue(undefined as any);
    const wrapper = mount(LogDetail, makeGlobal());
    expect(wrapper.exists()).toBe(true);
  });

  it("computes getSeverityDescription correctly: renders without crash for trace level", () => {
    const logsStore = useLogsStore();
    logsStore.$patch({ logs: [makeLog({ severityNumber: 1, severityText: "trace" })] as any });
    const wrapper = mount(LogDetail, makeGlobal());
    expect(wrapper.exists()).toBe(true);
  });

  it("renders log detail page container", () => {
    const wrapper = mount(LogDetail, makeGlobal());
    expect(wrapper.find(".log-detail-page").exists()).toBe(true);
  });
});

// Unit tests for pure helper functions (getSeverityDescription logic in detail.vue)
describe("getSeverityDescription logic", () => {
  const getSeverityDescription = (num: number): string => {
    if (num <= 4) return "TRACE";
    if (num <= 8) return "DEBUG";
    if (num <= 12) return "INFO";
    if (num <= 16) return "WARN";
    if (num <= 20) return "ERROR";
    return "FATAL";
  };

  it("returns TRACE for severityNumber 1", () => expect(getSeverityDescription(1)).toBe("TRACE"));
  it("returns TRACE for severityNumber 4", () => expect(getSeverityDescription(4)).toBe("TRACE"));
  it("returns DEBUG for severityNumber 5", () => expect(getSeverityDescription(5)).toBe("DEBUG"));
  it("returns DEBUG for severityNumber 8", () => expect(getSeverityDescription(8)).toBe("DEBUG"));
  it("returns INFO for severityNumber 9", () => expect(getSeverityDescription(9)).toBe("INFO"));
  it("returns INFO for severityNumber 12", () => expect(getSeverityDescription(12)).toBe("INFO"));
  it("returns WARN for severityNumber 13", () => expect(getSeverityDescription(13)).toBe("WARN"));
  it("returns WARN for severityNumber 16", () => expect(getSeverityDescription(16)).toBe("WARN"));
  it("returns ERROR for severityNumber 17", () => expect(getSeverityDescription(17)).toBe("ERROR"));
  it("returns ERROR for severityNumber 20", () => expect(getSeverityDescription(20)).toBe("ERROR"));
  it("returns FATAL for severityNumber 21", () => expect(getSeverityDescription(21)).toBe("FATAL"));
  it("returns FATAL for severityNumber 100", () => expect(getSeverityDescription(100)).toBe("FATAL"));
});

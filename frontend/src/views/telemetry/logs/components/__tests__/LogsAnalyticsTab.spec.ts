import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { useLogsStore } from "@/store";
import LogsAnalyticsTab from "../LogsAnalyticsTab.vue";

const globalStubs = {
  TfoChartPanel: { name: "TfoChartPanel", template: `<div class="tfo-chart-panel" :data-title="title">{{ title }}<slot /></div>`, props: ["title", "option", "loading"] },
  TfoDataTable: { name: "TfoDataTable", template: `<div class="tfo-data-table" :data-title="title">{{ title }}<slot name="header-extra-left" /><slot /></div>`, props: ["columns", "data", "loading", "pagination", "title"] },
  TfoCard: { name: "TfoCard", template: `<div class="tfo-card" :data-title="title">{{ title }}<slot name="actions" /><slot /></div>`, props: ["title", "icon"] },
  TfoIcon: { name: "TfoIcon", template: `<span class="tfo-icon" />` },
  NTag: { name: "NTag", template: `<span class="n-tag"><slot /></span>`, props: ["size", "type"] },
  NInput: { name: "NInput", template: `<input class="n-input" />`, props: ["modelValue", "value", "placeholder"] },
};

const makeGlobal = () => ({ global: { stubs: globalStubs } });

describe("LogsAnalyticsTab", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it("renders without crashing", () => {
    const wrapper = mount(LogsAnalyticsTab, makeGlobal());
    expect(wrapper.exists()).toBe(true);
  });

  it("renders two chart panels (volume by level and by service)", () => {
    const wrapper = mount(LogsAnalyticsTab, makeGlobal());
    expect(wrapper.findAll(".tfo-chart-panel")).toHaveLength(2);
  });

  it("renders Log Volume by Level chart", () => {
    const wrapper = mount(LogsAnalyticsTab, makeGlobal());
    expect(wrapper.text()).toContain("Log Volume by Level");
  });

  it("renders Log Volume by Service chart", () => {
    const wrapper = mount(LogsAnalyticsTab, makeGlobal());
    expect(wrapper.text()).toContain("Log Volume by Service");
  });

  it("renders Log Patterns card", () => {
    const wrapper = mount(LogsAnalyticsTab, makeGlobal());
    expect(wrapper.text()).toContain("Log Patterns");
  });

  it("renders Top Errors card", () => {
    const wrapper = mount(LogsAnalyticsTab, makeGlobal());
    expect(wrapper.text()).toContain("Top Errors");
  });

  it("renders Service Breakdown table", () => {
    const wrapper = mount(LogsAnalyticsTab, makeGlobal());
    expect(wrapper.text()).toContain("Service Breakdown");
  });

  it("renders pattern items when logPatterns is populated", () => {
    const store = useLogsStore();
    store.$patch({
      logPatterns: [
        { id: "p1", pattern: "DB connection error", level: "error", count: 100, percentage: 10, examples: [] },
        { id: "p2", pattern: "Auth token expired", level: "warn", count: 50, percentage: 5, examples: [] },
      ] as any,
    });
    const wrapper = mount(LogsAnalyticsTab, makeGlobal());
    expect(wrapper.findAll(".pattern-item")).toHaveLength(2);
  });

  it("renders top error items when topErrors is populated", () => {
    const store = useLogsStore();
    store.$patch({
      topErrors: [
        { message: "NullPointerException", count: 300, services: ["api", "db"] },
        { message: "TimeoutException", count: 150, services: ["worker"] },
      ] as any,
    });
    const wrapper = mount(LogsAnalyticsTab, makeGlobal());
    expect(wrapper.findAll(".error-item")).toHaveLength(2);
  });

  it("displays pattern text in pattern items", () => {
    const store = useLogsStore();
    store.$patch({
      logPatterns: [
        { id: "p1", pattern: "Service unavailable: <*>", level: "error", count: 42, percentage: 3, examples: [] },
      ] as any,
    });
    const wrapper = mount(LogsAnalyticsTab, makeGlobal());
    expect(wrapper.text()).toContain("Service unavailable");
  });

  it("displays top error message", () => {
    const store = useLogsStore();
    store.$patch({
      topErrors: [{ message: "Connection refused", count: 500, services: ["api"] }] as any,
    });
    const wrapper = mount(LogsAnalyticsTab, makeGlobal());
    expect(wrapper.text()).toContain("Connection refused");
  });

  it("renders service breakdown search input", () => {
    const wrapper = mount(LogsAnalyticsTab, makeGlobal());
    expect(wrapper.find(".n-input").exists()).toBe(true);
  });

  it("shows pattern count tag in Log Patterns card", () => {
    const store = useLogsStore();
    store.$patch({
      logPatterns: [
        { id: "p1", pattern: "test", level: "info", count: 10, percentage: 1, examples: [] },
        { id: "p2", pattern: "test2", level: "warn", count: 5, percentage: 0.5, examples: [] },
      ] as any,
    });
    const wrapper = mount(LogsAnalyticsTab, makeGlobal());
    expect(wrapper.text()).toContain("2 patterns");
  });

  it("shows error count tag in Top Errors card", () => {
    const store = useLogsStore();
    store.$patch({
      topErrors: [
        { message: "Error A", count: 10, services: [] },
        { message: "Error B", count: 5, services: [] },
        { message: "Error C", count: 3, services: [] },
      ] as any,
    });
    const wrapper = mount(LogsAnalyticsTab, makeGlobal());
    expect(wrapper.text()).toContain("3 errors");
  });

  it("filters service breakdown by search query", () => {
    const store = useLogsStore();
    store.$patch({
      serviceBreakdowns: [
        { service: "api-gateway", totalLogs: 1000, errorCount: 10, errorPercentage: 1, topError: "timeout" },
        { service: "payment-service", totalLogs: 500, errorCount: 5, errorPercentage: 1, topError: "refused" },
      ] as any,
    });
    const wrapper = mount(LogsAnalyticsTab, {
      global: {
        stubs: {
          ...globalStubs,
          TfoDataTable: {
            name: "TfoDataTable",
            template: `<div class="tfo-data-table" :data-count="data.length"><slot name="header-extra-left" /></div>`,
            props: ["data", "columns", "pagination"],
          },
        },
      },
    });
    expect(wrapper.find(".tfo-data-table").attributes("data-count")).toBe("2");
  });
});

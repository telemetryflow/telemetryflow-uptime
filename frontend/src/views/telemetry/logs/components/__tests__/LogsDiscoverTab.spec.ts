import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import { useLogsStore } from "@/store";
import LogsDiscoverTab from "../LogsDiscoverTab.vue";

const router = createRouter({
  history: createMemoryHistory(),
  routes: [{ path: "/:pathMatch(.*)*", component: { template: "<div />" } }],
});

const makeLog = (id: string) => ({
  id,
  timestamp: Date.now(),
  observedTimestamp: Date.now(),
  severityText: "info",
  severityNumber: 9,
  body: `Message ${id}`,
  traceId: null,
  spanId: null,
  resource: { "service.name": "api" },
  attributes: {},
  scopeName: "app",
});

const globalStubs = {
  TfoStatCard: { name: "TfoStatCard", template: `<div class="tfo-stat-card" :data-label="label"><slot /></div>`, props: ["label", "value", "icon", "accent"] },
  TfoDataTable: { name: "TfoDataTable", template: `<div class="tfo-data-table"><slot /></div>`, props: ["columns", "data", "loading", "pagination"] },
  TfoChartPanel: { name: "TfoChartPanel", template: `<div class="tfo-chart-panel"><slot /></div>`, props: ["title", "loading", "option"] },
  TfoCard: { name: "TfoCard", template: `<div class="tfo-card"><slot /></div>` },
  TfoFilterSection: { name: "TfoFilterSection", template: `<div class="tfo-filter-section"><slot /></div>`, props: ["title", "icon"] },
  FieldsSidebar: { name: "FieldsSidebar", template: `<div class="fields-sidebar" />` },
  QueryBar: { name: "QueryBar", template: `<div class="query-bar" />` },
  FilterPills: { name: "FilterPills", template: `<div class="filter-pills" />` },
  LogsExpandedRow: { name: "LogsExpandedRow", template: `<div class="logs-expanded-row" />` },
  NSelect: { name: "NSelect", template: `<select class="n-select" />`, props: ["value", "options", "multiple"] },
  // Kebab-case aliases for unregistered Naive UI tags in test env
  "n-select": { name: "NSelect", template: `<select class="n-select" />`, props: ["value", "options", "multiple"] },
};

const makeGlobal = () => ({ global: { plugins: [router], stubs: globalStubs } });

describe("LogsDiscoverTab", () => {
  beforeEach(async () => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    await router.push("/");
    await router.isReady();
  });

  it("renders without crashing", () => {
    const wrapper = mount(LogsDiscoverTab, makeGlobal());
    expect(wrapper.exists()).toBe(true);
  });

  it("renders the data table", () => {
    const wrapper = mount(LogsDiscoverTab, makeGlobal());
    expect(wrapper.find(".tfo-data-table").exists()).toBe(true);
  });

  it("renders the chart panel for log volume", () => {
    const wrapper = mount(LogsDiscoverTab, makeGlobal());
    expect(wrapper.find(".tfo-chart-panel").exists()).toBe(true);
  });

  it("renders the fields sidebar", () => {
    const wrapper = mount(LogsDiscoverTab, makeGlobal());
    expect(wrapper.find(".fields-sidebar").exists()).toBe(true);
  });

  it("renders the query bar", () => {
    const wrapper = mount(LogsDiscoverTab, makeGlobal());
    expect(wrapper.find(".query-bar").exists()).toBe(true);
  });

  it("renders level stat cards", () => {
    const wrapper = mount(LogsDiscoverTab, makeGlobal());
    const cards = wrapper.findAll(".tfo-stat-card");
    expect(cards.length).toBeGreaterThanOrEqual(6);
  });

  it("passes loading state to data table", () => {
    const store = useLogsStore();
    store.$patch({ loading: true });
    const wrapper = mount(LogsDiscoverTab, {
      global: {
        plugins: [router],
        stubs: {
          ...globalStubs,
          TfoDataTable: {
            name: "TfoDataTable",
            template: `<div class="tfo-data-table" :data-loading="loading" />`,
            props: ["loading", "columns", "data", "pagination"],
          },
        },
      },
    });
    expect(wrapper.find(".tfo-data-table").attributes("data-loading")).toBe("true");
  });

  it("shows filter selects for level, service, and source", () => {
    const wrapper = mount(LogsDiscoverTab, makeGlobal());
    expect(wrapper.findAll(".n-select").length).toBeGreaterThanOrEqual(3);
  });

  it("shows active filter count badge when filters are set", () => {
    const store = useLogsStore();
    store.$patch({ selectedLevels: ["error", "warn"], selectedServices: ["api"], selectedSources: [] });
    const wrapper = mount(LogsDiscoverTab, makeGlobal());
    expect(wrapper.text()).toContain("3 filters active");
  });

  it("does not show filter badge when no filters set", () => {
    const wrapper = mount(LogsDiscoverTab, makeGlobal());
    expect(wrapper.text()).not.toContain("filter");
  });

  it("shows singular 'filter' label when only one filter active", () => {
    const store = useLogsStore();
    store.$patch({ selectedLevels: ["error"], selectedServices: [], selectedSources: [] });
    const wrapper = mount(LogsDiscoverTab, makeGlobal());
    expect(wrapper.text()).toContain("1 filter active");
    expect(wrapper.text()).not.toContain("1 filters");
  });

  it("renders bar chart option when volumeData is empty", () => {
    const store = useLogsStore();
    store.$patch({ volumeData: [] });
    const wrapper = mount(LogsDiscoverTab, makeGlobal());
    expect(wrapper.find(".tfo-chart-panel").exists()).toBe(true);
  });

  it("passes table data from kqlFilteredLogs", () => {
    const logs = [makeLog("1"), makeLog("2")];
    const store = useLogsStore();
    // kqlFilteredLogs is a computed getter — patch the underlying raw state instead
    store.$patch({ logs: logs as any });
    const wrapper = mount(LogsDiscoverTab, {
      global: {
        plugins: [router],
        stubs: {
          ...globalStubs,
          TfoDataTable: {
            name: "TfoDataTable",
            template: `<div class="tfo-data-table" :data-count="data.length" />`,
            props: ["data", "columns", "loading", "pagination"],
          },
        },
      },
    });
    expect(wrapper.find(".tfo-data-table").attributes("data-count")).toBe("2");
  });
});

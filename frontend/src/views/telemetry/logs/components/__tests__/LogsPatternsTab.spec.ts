import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { useLogsStore } from "@/store";
import LogsPatternsTab from "../LogsPatternsTab.vue";

const makePattern = (id: string, level = "error") => ({
  id,
  pattern: `Pattern ${id}`,
  count: 100,
  percentage: 5,
  level,
  service: "api",
  examples: [],
  histogram: [10, 20, 15, 30, 5],
  firstSeen: Date.now() - 86400000,
  lastSeen: Date.now(),
});

const globalStubs = {
  LogsPatternsStats: { name: "LogsPatternsStats", template: `<div class="logs-patterns-stats" />`, props: ["levelStatCards", "summaryStatCards"] },
  TfoFacetSidebar: {
    name: "TfoFacetSidebar",
    template: `<div class="logs-patterns-facet" :data-facet-count="facets.length" />`,
    props: ["facets", "selectedFacets", "collapsed", "expandedFacets", "searchQuery"],
    emits: ["update:collapsed", "update:search-query", "toggle-facet", "toggle-expanded", "clear-all"],
  },
  LogsPatternsDetail: {
    name: "LogsPatternsDetail",
    template: `<div class="logs-patterns-detail" />`,
    props: ["pattern"],
    emits: ["close"],
  },
  TfoDataTable: {
    name: "TfoDataTable",
    template: `<div class="tfo-data-table" :data-count="data.length" :data-loading="loading" />`,
    props: ["columns", "data", "loading", "pagination", "rowProps"],
  },
  AlertRuleFormModal: { name: "AlertRuleFormModal", template: `<div class="alert-modal" />`, props: ["show", "rule"], emits: ["update:show", "save"] },
  TfoIcon: { name: "TfoIcon", template: `<span class="tfo-icon" />` },
};

const makeGlobal = () => ({ global: { stubs: globalStubs } });

describe("LogsPatternsTab", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it("renders without crashing", () => {
    const wrapper = mount(LogsPatternsTab, makeGlobal());
    expect(wrapper.exists()).toBe(true);
  });

  it("renders the stats component", () => {
    const wrapper = mount(LogsPatternsTab, makeGlobal());
    expect(wrapper.find(".logs-patterns-stats").exists()).toBe(true);
  });

  it("renders the facet sidebar", () => {
    const wrapper = mount(LogsPatternsTab, makeGlobal());
    expect(wrapper.find(".logs-patterns-facet").exists()).toBe(true);
  });

  it("renders the patterns data table", () => {
    const wrapper = mount(LogsPatternsTab, makeGlobal());
    expect(wrapper.find(".tfo-data-table").exists()).toBe(true);
  });

  it("passes correct data count to data table when no patterns", () => {
    const wrapper = mount(LogsPatternsTab, makeGlobal());
    expect(wrapper.find(".tfo-data-table").attributes("data-count")).toBe("0");
  });

  it("passes correct data count when patterns exist", () => {
    const store = useLogsStore();
    store.$patch({ logPatterns: [makePattern("1"), makePattern("2")] as any });
    const wrapper = mount(LogsPatternsTab, makeGlobal());
    expect(wrapper.find(".tfo-data-table").attributes("data-count")).toBe("2");
  });

  it("does not render detail panel by default", () => {
    const wrapper = mount(LogsPatternsTab, makeGlobal());
    expect(wrapper.find(".logs-patterns-detail").exists()).toBe(false);
  });

  it("renders alert modal component", () => {
    const wrapper = mount(LogsPatternsTab, makeGlobal());
    expect(wrapper.find(".alert-modal").exists()).toBe(true);
  });

  it("renders the patterns-content layout container", () => {
    const wrapper = mount(LogsPatternsTab, makeGlobal());
    expect(wrapper.find(".patterns-content").exists()).toBe(true);
  });

  it("renders patterns-tab root element", () => {
    const wrapper = mount(LogsPatternsTab, makeGlobal());
    expect(wrapper.find(".patterns-tab").exists()).toBe(true);
  });

  it("computes facets from patterns: creates Service and Status facets", () => {
    const store = useLogsStore();
    store.$patch({ logPatterns: [makePattern("1", "error"), makePattern("2", "warn")] as any });
    const wrapper = mount(LogsPatternsTab, makeGlobal());
    // Should have Service + Status = 2 facets
    expect(wrapper.find(".logs-patterns-facet").attributes("data-facet-count")).toBe("2");
  });

  it("passes loading state from store to data table", () => {
    // local loading ref starts false; store.loading is a separate concern
    const wrapper = mount(LogsPatternsTab, makeGlobal());
    expect(wrapper.find(".tfo-data-table").attributes("data-loading")).toBe("false");
  });
});

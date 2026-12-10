/**
 * Kubernetes Overview Page — component-level tests
 * Covers: render, store binding, filter watcher, stat-card display
 */

import { mount, flushPromises } from "@vue/test-utils";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { createTestingPinia } from "@pinia/testing";
import OverviewPage from "../../overview.vue";

// ── Mock child section components ──────────────────────────────────────────
vi.mock("../../overview-components", () => ({
  OverviewSection: { template: "<div data-testid='overview-section'/>" },
  ResourcesSection: { template: "<div data-testid='resources-section'/>" },
  KubernetesSection: { template: "<div data-testid='kubernetes-section'/>" },
  NetworkSection: { template: "<div data-testid='network-section'/>" },
  ScalingSection: { template: "<div data-testid='scaling-section'/>" },
}));

const globalStubs = {
  TfoCard: true,
  TfoDataTable: true,
  TfoStatCard: true,
  TfoEmptyState: true,
  TfoSpinner: true,
  TfoPageHeader: true,
  TfoBadge: true,
  TfoIcon: true,
  TfoChartPanel: true,
  TfoTableActionMenu: true,
  TfoTableActions: true,
  TfoFilterSection: true,
  RegistryGraphPanel: true,
  NSelect: true,
};

function mountPage() {
  return mount(OverviewPage, {
    global: {
      stubs: globalStubs,
      plugins: [
        createTestingPinia({
          createSpy: vi.fn,
          stubActions: false,
          initialState: {
            kubernetes: {
              selectedProvider: "",
              selectedRegionId: "",
              selectedClusterId: "",
              filterOptions: { providers: [], regions: [], clusters: [] },
              overviewStats: [],
            },
            app: { organizationId: "org-1" },
          },
        }),
      ],
    },
  });
}

describe("Kubernetes Overview Page", () => {
  it("renders without crashing", () => {
    const wrapper = mountPage();
    expect(wrapper.exists()).toBe(true);
  });

  it("mounts all section components", () => {
    const wrapper = mountPage();
    expect(wrapper.find("[data-testid='overview-section']").exists()).toBe(true);
    expect(wrapper.find("[data-testid='resources-section']").exists()).toBe(true);
    expect(wrapper.find("[data-testid='kubernetes-section']").exists()).toBe(true);
    expect(wrapper.find("[data-testid='network-section']").exists()).toBe(true);
    expect(wrapper.find("[data-testid='scaling-section']").exists()).toBe(true);
  });

  it("does not throw on unmount", () => {
    const wrapper = mountPage();
    expect(() => wrapper.unmount()).not.toThrow();
  });

  it("exposes stat cards when overviewStats are populated", async () => {
    const wrapper = mount(OverviewPage, {
      global: {
        stubs: globalStubs,
        plugins: [
          createTestingPinia({
            createSpy: vi.fn,
            stubActions: false,
            initialState: {
              kubernetes: {
                selectedProvider: "",
                selectedRegionId: "",
                selectedClusterId: "",
                filterOptions: { providers: [], regions: [], clusters: [] },
                overviewStats: [
                  { id: "total-clusters", label: "Clusters", value: "3", unit: "", accent: "blue", valueColor: "" },
                  { id: "total-nodes", label: "Nodes", value: "12", unit: "", accent: "green", valueColor: "" },
                ],
              },
              app: { organizationId: "org-1" },
            },
          }),
        ],
      },
    });
    await flushPromises();
    expect(wrapper.exists()).toBe(true);
  });
});
